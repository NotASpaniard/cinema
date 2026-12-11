import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { calculateSeatPrice } from "@/lib/format";
import {
  HOLD_MS,
  MAX_COMBO_QUANTITY,
  MAX_SEATS_PER_BOOKING,
  PAYMENT_METHODS,
  activeBookingWhere,
  bookingTicketInclude,
  generateBookingCode,
  isMockPaymentEnabled,
  lockShowtime,
  toTransferContent,
  type PaymentMethod,
} from "@/lib/booking";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const all = searchParams.get("all") === "true" && session.role === "ADMIN";

    const bookings = await prisma.booking.findMany({
      where: all ? {} : { userId: session.userId },
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { fullName: true, email: true } },
        showtime: {
          include: {
            movie: { select: { title: true, posterUrl: true, ageRating: true } },
            room: { include: { cinema: { select: { name: true, address: true } } } },
          },
        },
        seats: { include: { seat: true } },
        combos: { include: { combo: true } },
      },
    });

    return NextResponse.json({ bookings });
  } catch (error) {
    console.error("GET /api/bookings error:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách vé." },
      { status: 500 }
    );
  }
}

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để đặt vé." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      showtimeId?: unknown;
      seatIds?: unknown;
      combos?: unknown;
      paymentMethod?: unknown;
    } | null;
    if (!body) return badRequest("Dữ liệu gửi lên không hợp lệ.");

    const { showtimeId, seatIds, combos, paymentMethod } = body;

    if (
      typeof showtimeId !== "string" ||
      !Array.isArray(seatIds) ||
      seatIds.length === 0 ||
      !seatIds.every((id) => typeof id === "string")
    ) {
      return badRequest("Vui lòng chọn ít nhất một ghế.");
    }
    if (seatIds.length > MAX_SEATS_PER_BOOKING) {
      return badRequest(`Mỗi lần đặt tối đa ${MAX_SEATS_PER_BOOKING} ghế.`);
    }

    const method = (paymentMethod ?? "VNPAY") as PaymentMethod;
    if (!PAYMENT_METHODS.includes(method)) {
      return badRequest("Phương thức thanh toán không hợp lệ.");
    }
    if (method === "ATM" && !isMockPaymentEnabled()) {
      return badRequest("Hiện chưa hỗ trợ thanh toán bằng thẻ ATM. Vui lòng chọn chuyển khoản QR.");
    }

    const comboRequests: { comboId: string; quantity: number }[] = [];
    if (combos !== undefined && combos !== null) {
      if (!Array.isArray(combos)) return badRequest("Danh sách combo không hợp lệ.");
      const seen = new Set<string>();
      for (const item of combos as { comboId?: unknown; quantity?: unknown }[]) {
        const { comboId, quantity } = item ?? {};
        if (
          typeof comboId !== "string" ||
          seen.has(comboId) ||
          typeof quantity !== "number" ||
          !Number.isInteger(quantity) ||
          quantity < 0 ||
          quantity > MAX_COMBO_QUANTITY
        ) {
          return badRequest(`Số lượng mỗi combo phải là số nguyên từ 0 đến ${MAX_COMBO_QUANTITY}.`);
        }
        seen.add(comboId);
        if (quantity > 0) comboRequests.push({ comboId, quantity });
      }
    }

    const createdBooking = await prisma.$transaction(
      async (tx) => {
        // Khóa suất chiếu trước khi kiểm tra ghế: yêu cầu đặt vé đồng thời cho
        // cùng suất chiếu phải chờ nhau, nên không thể cùng thấy một ghế còn trống.
        await lockShowtime(tx, showtimeId);
        const now = new Date();

        const showtime = await tx.showtime.findUnique({ where: { id: showtimeId } });
        if (!showtime) {
          throw new Error("SHOWTIME_NOT_FOUND");
        }
        if (showtime.startTime <= now) {
          throw new Error("SHOWTIME_STARTED");
        }

        const conflicting = await tx.bookingSeat.findFirst({
          where: {
            showtimeId,
            seatId: { in: seatIds },
            booking: activeBookingWhere(now),
          },
          select: { id: true },
        });
        if (conflicting) {
          throw new Error("SEAT_TAKEN");
        }

        const seats = await tx.seat.findMany({
          where: { id: { in: seatIds }, roomId: showtime.roomId },
        });
        if (seats.length !== seatIds.length) {
          throw new Error("INVALID_SEATS");
        }

        let totalAmount = 0;
        const seatItems = seats.map((s) => {
          const price = calculateSeatPrice(showtime.basePrice, s.type);
          totalAmount += price;
          return { seatId: s.id, showtimeId, price };
        });

        const comboItems: { comboId: string; quantity: number; unitPrice: number }[] = [];
        if (comboRequests.length > 0) {
          const dbCombos = await tx.combo.findMany({
            where: { id: { in: comboRequests.map((c) => c.comboId) }, isActive: true },
          });
          if (dbCombos.length !== comboRequests.length) {
            throw new Error("INVALID_COMBOS");
          }
          const comboMap = new Map(dbCombos.map((c) => [c.id, c]));
          for (const item of comboRequests) {
            const dbCombo = comboMap.get(item.comboId)!;
            totalAmount += dbCombo.price * item.quantity;
            comboItems.push({
              comboId: dbCombo.id,
              quantity: item.quantity,
              unitPrice: dbCombo.price,
            });
          }
        }

        return tx.booking.create({
          data: {
            bookingCode: generateBookingCode(),
            userId: session.userId,
            showtimeId,
            totalAmount,
            status: "PENDING",
            paymentMethod: method,
            expiresAt: new Date(now.getTime() + HOLD_MS),
            qrData: null,
            seats: { create: seatItems },
            combos: { create: comboItems },
          },
          include: bookingTicketInclude,
        });
      },
      // Yêu cầu đang chờ khóa suất chiếu cần thời gian chờ dài hơn mặc định 5 giây.
      { maxWait: 10_000, timeout: 15_000 }
    );

    // Dựng QR thanh toán sau khi transaction đã nhả khóa.
    const transferContent = toTransferContent(createdBooking.bookingCode);
    const bankId = process.env.VIETQR_BANK_ID?.trim();
    const accountNo = process.env.VIETQR_ACCOUNT_NO?.trim();
    const accountName = process.env.VIETQR_ACCOUNT_NAME?.trim() || "";

    let paymentQrData: string;
    if (bankId && accountNo) {
      const params = new URLSearchParams({
        amount: String(createdBooking.totalAmount),
        addInfo: transferContent,
      });
      if (accountName) params.set("accountName", accountName);
      paymentQrData = `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-compact2.png?${params.toString()}`;
    } else {
      paymentQrData = await QRCode.toDataURL(
        JSON.stringify({
          type: "FOX_PAYMENT",
          provider: method,
          bookingCode: createdBooking.bookingCode,
          transferContent,
          amount: createdBooking.totalAmount,
          expiresAt: createdBooking.expiresAt.toISOString(),
        }),
        { width: 240, margin: 1, color: { dark: "#232428", light: "#FFFFFF" } }
      );
    }

    return NextResponse.json(
      {
        booking: {
          ...createdBooking,
          paymentQrData,
          transferContent,
          bankInfo: bankId && accountNo ? { bankId, accountNo, accountName } : null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "SEAT_TAKEN") {
        return NextResponse.json(
          { error: "Một hoặc nhiều ghế anh chọn đã có người đặt. Vui lòng chọn ghế khác." },
          { status: 409 }
        );
      }
      if (error.message === "SHOWTIME_NOT_FOUND") {
        return NextResponse.json(
          { error: "Suất chiếu không tồn tại." },
          { status: 404 }
        );
      }
      if (error.message === "SHOWTIME_STARTED") {
        return NextResponse.json(
          { error: "Suất chiếu đã bắt đầu, không thể đặt vé nữa." },
          { status: 409 }
        );
      }
      if (error.message === "INVALID_SEATS") {
        return badRequest("Danh sách ghế không hợp lệ.");
      }
      if (error.message === "INVALID_COMBOS") {
        return badRequest("Có combo không còn bán. Vui lòng tải lại trang và chọn lại.");
      }
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2028" || error.code === "P2034")
    ) {
      return NextResponse.json(
        { error: "Hệ thống đang bận, vui lòng thử lại sau giây lát." },
        { status: 503 }
      );
    }
    console.error("POST /api/bookings error:", error);
    return NextResponse.json(
      { error: "Không thể hoàn tất đặt vé. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
