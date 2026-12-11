import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const MAX_BASE_PRICE = 1_000_000;

/**
 * Ô `datetime-local` gửi "YYYY-MM-DDTHH:mm" không kèm múi giờ. Hiểu đó là giờ
 * Việt Nam (+07:00), không phải giờ của máy chủ (thường là UTC khi deploy).
 */
function parseVNDateTime(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const s = value.trim();
  const local = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(s);
  const d = new Date(local ? `${s.length === 16 ? `${s}:00` : s}+07:00` : s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Không có quyền truy cập." }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const { movieId, roomId, startTime, basePrice } = body;

    if (typeof movieId !== "string" || !movieId || typeof roomId !== "string" || !roomId) {
      return NextResponse.json(
        { error: "Vui lòng điền đầy đủ thông tin suất chiếu." },
        { status: 400 }
      );
    }

    const start = parseVNDateTime(startTime);
    if (!start) {
      return NextResponse.json({ error: "Thời gian bắt đầu không hợp lệ." }, { status: 400 });
    }
    if (start <= new Date()) {
      return NextResponse.json(
        { error: "Không thể tạo suất chiếu trong quá khứ." },
        { status: 400 }
      );
    }

    const price = Number(basePrice);
    if (!Number.isInteger(price) || price <= 0 || price > MAX_BASE_PRICE) {
      return NextResponse.json(
        { error: "Giá vé phải là số nguyên dương, tối đa 1.000.000 ₫." },
        { status: 400 }
      );
    }

    const showtime = await prisma.$transaction(async (tx) => {
      // Khóa phòng để hai lần tạo suất chiếu đồng thời không cùng lọt qua kiểm tra trùng giờ.
      await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${roomId} FOR UPDATE`;

      const [movie, room] = await Promise.all([
        tx.movie.findUnique({ where: { id: movieId } }),
        tx.room.findUnique({ where: { id: roomId } }),
      ]);
      if (!movie || !room) {
        throw new Error("NOT_FOUND");
      }

      const end = new Date(start.getTime() + movie.durationMins * 60000);
      const conflict = await tx.showtime.findFirst({
        where: {
          roomId,
          AND: [{ startTime: { lt: end } }, { endTime: { gt: start } }],
        },
        select: { id: true },
      });
      if (conflict) {
        throw new Error("CONFLICT");
      }

      return tx.showtime.create({
        data: {
          movieId,
          roomId,
          startTime: start,
          endTime: end,
          basePrice: price,
          format: room.format,
        },
      });
    });

    return NextResponse.json({ showtime }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Phim hoặc phòng chiếu không tồn tại." },
        { status: 404 }
      );
    }
    if (error instanceof Error && error.message === "CONFLICT") {
      return NextResponse.json(
        { error: "Phòng chiếu đã có suất chiếu trùng khung giờ này." },
        { status: 409 }
      );
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2028") {
      return NextResponse.json(
        { error: "Hệ thống đang bận, vui lòng thử lại." },
        { status: 503 }
      );
    }
    console.error("POST /api/admin/showtimes error:", error);
    return NextResponse.json(
      { error: "Không thể tạo suất chiếu." },
      { status: 500 }
    );
  }
}
