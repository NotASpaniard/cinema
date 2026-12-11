import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { id } = await context.params;
    const include = { seats: { include: { seat: true } } } as const;
    let booking = await prisma.booking.findUnique({ where: { id }, include });

    if (!booking || (booking.userId !== session.userId && session.role !== "ADMIN")) {
      return NextResponse.json({ error: "Không tìm thấy đơn đặt vé." }, { status: 404 });
    }

    const now = new Date();
    if (booking.status === "PENDING" && booking.expiresAt <= now) {
      // Có điều kiện: nếu webhook vừa xác nhận đơn thì không ghi đè thành EXPIRED.
      await prisma.booking.updateMany({
        where: { id: booking.id, status: "PENDING", expiresAt: { lte: now } },
        data: { status: "EXPIRED" },
      });
      booking = await prisma.booking.findUnique({ where: { id }, include });
      if (!booking) {
        return NextResponse.json({ error: "Không tìm thấy đơn đặt vé." }, { status: 404 });
      }
    }

    if (booking.status === "CONFIRMED") {
      return NextResponse.json({
        status: "CONFIRMED",
        booking: {
          bookingCode: booking.bookingCode,
          totalAmount: booking.totalAmount,
          qrData: booking.qrData,
          seats: booking.seats,
        },
      });
    }

    return NextResponse.json({
      status: booking.status,
      expiresAt: booking.expiresAt,
    });
  } catch (error) {
    console.error("GET /api/bookings/[id]/status error:", error);
    return NextResponse.json(
      { error: "Không thể kiểm tra trạng thái thanh toán." },
      { status: 500 }
    );
  }
}
