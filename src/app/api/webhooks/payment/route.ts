import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma, type PaymentEventResult } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  activeBookingWhere,
  bookingTicketInclude,
  buildTicketQr,
  extractBookingCode,
  lockShowtime,
} from "@/lib/booking";

function secretMatches(provided: string, secret: string): boolean {
  // So sánh băm để hai chuỗi cùng độ dài, rồi so sánh thời gian hằng.
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

function pickExternalId(body: Record<string, unknown>): string | null {
  for (const key of ["id", "tid", "transactionId", "reference", "referenceCode"]) {
    const v = body[key];
    if ((typeof v === "string" && v.trim()) || typeof v === "number") {
      return String(v).trim();
    }
  }
  return null;
}

/**
 * Webhook nhận biến động số dư tự động (tương thích SePay / Casso / PayOS dạng phẳng).
 * Xác thực qua header `Authorization: Apikey <PAYMENT_WEBHOOK_SECRET>` hoặc `x-webhook-secret`.
 *
 * Mọi giao dịch tiền vào đều được ghi vào `PaymentEvent` (kể cả không khớp đơn nào),
 * và giao dịch trùng `externalId` (nhà cung cấp gửi lại) chỉ được xử lý một lần.
 * Kết quả `NEEDS_REFUND` / `INSUFFICIENT_AMOUNT` / `ALREADY_PAID` / `NOT_FOUND` /
 * `NO_CODE` là tiền đã vào nhưng không thành vé: cần đối soát và hoàn tiền thủ công.
 */
export async function POST(request: NextRequest) {
  try {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
    if (!secret) {
      return NextResponse.json(
        { error: "Chưa cấu hình PAYMENT_WEBHOOK_SECRET trong .env." },
        { status: 503 }
      );
    }

    const authHeader = request.headers.get("authorization") || "";
    const customHeader = request.headers.get("x-webhook-secret") || "";
    const provided =
      customHeader || authHeader.replace(/^(Apikey|Bearer)\s+/i, "").trim();

    if (!provided || !secretMatches(provided, secret)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const raw: unknown = await request.json().catch(() => null);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const body = raw as Record<string, unknown>;

    // SePay gửi cả giao dịch tiền ra; chỉ xử lý tiền vào.
    if (typeof body.transferType === "string" && body.transferType.toLowerCase() === "out") {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const content = String(body.content ?? body.description ?? body.bookingCode ?? "");
    const amountNum = Number(body.transferAmount ?? body.amount ?? 0);
    const amount = Number.isFinite(amountNum) ? Math.round(amountNum) : 0;
    const externalId = pickExternalId(body);

    if (externalId) {
      const existing = await prisma.paymentEvent.findUnique({ where: { externalId } });
      if (existing) {
        return NextResponse.json({ ok: true, duplicate: true, result: existing.result });
      }
    }

    const bookingCode = extractBookingCode(content);
    const booking = bookingCode
      ? await prisma.booking.findUnique({
          where: { bookingCode },
          include: bookingTicketInclude,
        })
      : null;
    const ticketQr = booking ? await buildTicketQr(booking) : null;

    const result = await prisma.$transaction(
      async (tx) => {
        let outcome: PaymentEventResult;

        if (!bookingCode) {
          outcome = "NO_CODE";
        } else if (!booking || !ticketQr) {
          outcome = "NOT_FOUND";
        } else {
          // Cùng khóa với luồng đặt vé, để việc kiểm tra ghế bên dưới không bị chen ngang.
          await lockShowtime(tx, booking.showtimeId);
          const now = new Date();
          const current = await tx.booking.findUniqueOrThrow({
            where: { id: booking.id },
            select: { status: true, expiresAt: true, totalAmount: true },
          });

          if (current.status === "CONFIRMED") {
            outcome = "ALREADY_PAID";
          } else if (amount < current.totalAmount) {
            outcome = "INSUFFICIENT_AMOUNT";
          } else if (current.status === "PENDING" && current.expiresAt > now) {
            await tx.booking.update({
              where: { id: booking.id },
              data: { status: "CONFIRMED", qrData: ticketQr },
            });
            outcome = "CONFIRMED";
          } else {
            // Tiền đến sau khi hết giờ giữ ghế (hoặc sau khi khách hủy):
            // vẫn xuất vé nếu suất chưa chiếu và các ghế chưa ai lấy.
            const taken = await tx.bookingSeat.findFirst({
              where: {
                showtimeId: booking.showtimeId,
                seatId: { in: booking.seats.map((s) => s.seatId) },
                bookingId: { not: booking.id },
                booking: activeBookingWhere(now),
              },
              select: { id: true },
            });
            if (!taken && booking.showtime.startTime > now) {
              await tx.booking.update({
                where: { id: booking.id },
                data: { status: "CONFIRMED", qrData: ticketQr },
              });
              outcome = "LATE_CONFIRMED";
            } else {
              if (current.status === "PENDING") {
                await tx.booking.update({
                  where: { id: booking.id },
                  data: { status: "EXPIRED" },
                });
              }
              outcome = "NEEDS_REFUND";
            }
          }
        }

        await tx.paymentEvent.create({
          data: {
            externalId,
            bookingId: booking?.id ?? null,
            bookingCode,
            amount,
            content,
            result: outcome,
            payload: body as Prisma.InputJsonObject,
          },
        });

        return outcome;
      },
      { maxWait: 10_000, timeout: 15_000 }
    );

    const matched = result === "CONFIRMED" || result === "LATE_CONFIRMED";
    if (!matched) {
      console.warn(
        `Payment webhook: ${result} (code=${bookingCode ?? "-"}, amount=${amount}, externalId=${externalId ?? "-"})`
      );
    }

    return NextResponse.json({
      ok: true,
      matched,
      result,
      bookingCode,
      ...(result === "INSUFFICIENT_AMOUNT" && booking
        ? { expected: booking.totalAmount, received: amount }
        : {}),
    });
  } catch (error) {
    // Nhà cung cấp gửi lại cùng giao dịch song song: bản ghi đầu đã xử lý xong.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    console.error("POST /api/webhooks/payment error:", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
