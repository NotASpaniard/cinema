import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { id } = await context.params;
    const booking = await prisma.booking.findUnique({ where: { id } });

    if (!booking || (booking.userId !== session.userId && session.role !== "ADMIN")) {
      return NextResponse.json({ error: "Không tìm thấy đơn đặt vé." }, { status: 404 });
    }

    // Có điều kiện: đơn vừa được webhook xác nhận thì không bị hủy đè.
    const { count } = await prisma.booking.updateMany({
      where: { id: booking.id, status: "PENDING" },
      data: { status: "CANCELLED" },
    });

    return NextResponse.json({ ok: true, cancelled: count > 0 });
  } catch (error) {
    console.error("POST /api/bookings/[id]/cancel error:", error);
    return NextResponse.json(
      { error: "Không thể hủy giữ ghế." },
      { status: 500 }
    );
  }
}
