import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { bookingTicketInclude, buildTicketQr, isMockPaymentEnabled } from "@/lib/booking";

/**
 * Xác nhận thanh toán GIẢ LẬP (không có giao dịch thật). Chỉ chạy khi
 * `isMockPaymentEnabled()`; khi tắt, vé chỉ được xác nhận qua webhook ngân hàng.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isMockPaymentEnabled()) {
      return NextResponse.json(
        { error: "Vui lòng chuyển khoản theo mã QR. Vé sẽ tự xuất khi ngân hàng xác nhận." },
        { status: 403 }
      );
    }

    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      cardNumber?: string;
      cardHolder?: string;
      otp?: string;
    };

    const now = new Date();
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: bookingTicketInclude,
    });

    if (!booking || (booking.userId !== session.userId && session.role !== "ADMIN")) {
      return NextResponse.json({ error: "Không tìm thấy đơn đặt vé." }, { status: 404 });
    }

    if (booking.status === "CONFIRMED") {
      return NextResponse.json({ booking });
    }

    if (booking.status !== "PENDING") {
      return NextResponse.json(
        { error: "Đơn đặt vé đã bị hủy hoặc hết hạn." },
        { status: 400 }
      );
    }

    if (booking.expiresAt <= now) {
      await prisma.booking.updateMany({
        where: { id: booking.id, status: "PENDING", expiresAt: { lte: now } },
        data: { status: "EXPIRED" },
      });
      return NextResponse.json(
        { error: "Hết thời gian giữ ghế (05:00). Vui lòng chọn lại ghế." },
        { status: 410 }
      );
    }

    if (booking.paymentMethod === "ATM") {
      const digits = (body.cardNumber || "").replace(/\s+/g, "");
      if (!/^\d{16,19}$/.test(digits)) {
        return NextResponse.json(
          { error: "Số thẻ ATM phải gồm 16 đến 19 chữ số." },
          { status: 400 }
        );
      }
      if (!body.cardHolder || body.cardHolder.trim().length < 2) {
        return NextResponse.json(
          { error: "Vui lòng nhập tên chủ thẻ." },
          { status: 400 }
        );
      }
      if (!/^\d{6}$/.test((body.otp || "").trim())) {
        return NextResponse.json(
          { error: "Mã OTP xác thực phải gồm 6 chữ số." },
          { status: 400 }
        );
      }
    }

    const qrData = await buildTicketQr(booking);

    // Chỉ xác nhận nếu đơn vẫn đang giữ ghế; nếu trong lúc đó đơn đã bị hủy,
    // hết hạn hoặc được webhook xác nhận thì không ghi đè.
    await prisma.booking.updateMany({
      where: { id: booking.id, status: "PENDING", expiresAt: { gt: new Date() } },
      data: { status: "CONFIRMED", qrData },
    });

    const fresh = await prisma.booking.findUnique({
      where: { id: booking.id },
      include: bookingTicketInclude,
    });

    if (fresh?.status === "CONFIRMED") {
      return NextResponse.json({ booking: fresh });
    }
    return NextResponse.json(
      { error: "Đơn đặt vé đã bị hủy hoặc hết hạn. Vui lòng chọn lại ghế." },
      { status: 409 }
    );
  } catch (error) {
    console.error("POST /api/bookings/[id]/pay error:", error);
    return NextResponse.json(
      { error: "Không thể xác nhận thanh toán. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
