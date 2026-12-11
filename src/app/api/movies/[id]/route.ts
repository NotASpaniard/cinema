import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const movie = await prisma.movie.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: {
        showtimes: {
          where: { startTime: { gte: new Date(Date.now() - 3600000) } },
          orderBy: { startTime: "asc" },
          include: {
            room: { include: { cinema: true } },
          },
        },
      },
    });

    if (!movie) {
      return NextResponse.json({ error: "Không tìm thấy phim." }, { status: 404 });
    }
    return NextResponse.json({ movie });
  } catch (error) {
    console.error("GET /api/movies/[id] error:", error);
    return NextResponse.json({ error: "Lỗi máy chủ." }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Không có quyền truy cập." }, { status: 403 });
    }
    const { id } = await context.params;
    await prisma.movie.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/movies/[id] error:", error);
    return NextResponse.json({ error: "Không thể xóa phim." }, { status: 500 });
  }
}
