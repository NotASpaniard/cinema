import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { activeBookingWhere } from "@/lib/booking";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const now = new Date();

    const showtime = await prisma.showtime.findUnique({
      where: { id },
      include: {
        movie: true,
        room: {
          include: {
            cinema: true,
            seats: {
              orderBy: [{ rowLabel: "asc" }, { seatNumber: "asc" }],
            },
          },
        },
      },
    });

    if (!showtime) {
      return NextResponse.json(
        { error: "Không tìm thấy suất chiếu." },
        { status: 404 }
      );
    }

    const activeBookingSeats = await prisma.bookingSeat.findMany({
      where: {
        showtimeId: id,
        booking: activeBookingWhere(now),
      },
      select: { seatId: true },
    });

    const occupiedSeatIds = activeBookingSeats.map((bs) => bs.seatId);

    return NextResponse.json({
      showtime,
      occupiedSeatIds,
    });
  } catch (error) {
    console.error("GET /api/showtimes/[id]/seats error:", error);
    return NextResponse.json(
      { error: "Không thể tải sơ đồ ghế." },
      { status: 500 }
    );
  }
}
