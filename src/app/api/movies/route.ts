import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { MovieStatus } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const q = searchParams.get("q")?.trim();
    const format = searchParams.get("format");

    const where: Record<string, unknown> = {};
    if (status && Object.values(MovieStatus).includes(status as MovieStatus)) {
      where.status = status;
    }
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { originalTitle: { contains: q, mode: "insensitive" } },
        { genre: { contains: q, mode: "insensitive" } },
      ];
    }
    if (format && format !== "ALL") {
      where.formats = { has: format };
    }

    const movies = await prisma.movie.findMany({
      where,
      orderBy: [{ status: "asc" }, { releaseDate: "desc" }],
    });

    return NextResponse.json({ movies });
  } catch (error) {
    console.error("GET /api/movies error:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách phim." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Không có quyền truy cập." }, { status: 403 });
    }

    const body = await request.json();
    const {
      title,
      originalTitle,
      description,
      director,
      cast,
      durationMins,
      releaseDate,
      genre,
      language,
      ageRating,
      formats,
      status,
      posterUrl,
      backdropUrl,
      trailerUrl,
      ratingScore,
    } = body;

    if (!title || !description || !durationMins || !genre) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ thông tin bắt buộc của phim." },
        { status: 400 }
      );
    }

    const invalid = (message: string) => NextResponse.json({ error: message }, { status: 400 });
    const textFields = { title, originalTitle, description, director, cast, genre, language, ageRating };
    for (const value of Object.values(textFields)) {
      if (value !== undefined && value !== null && typeof value !== "string") {
        return invalid("Thông tin phim không hợp lệ.");
      }
    }
    const duration = Number(durationMins);
    if (!Number.isInteger(duration) || duration < 1 || duration > 600) {
      return invalid("Thời lượng phải là số phút nguyên, từ 1 đến 600.");
    }
    if (status && !Object.values(MovieStatus).includes(status as MovieStatus)) {
      return invalid("Trạng thái phim không hợp lệ.");
    }
    const release = releaseDate ? new Date(releaseDate) : new Date();
    if (Number.isNaN(release.getTime())) {
      return invalid("Ngày khởi chiếu không hợp lệ.");
    }
    const rating = ratingScore === undefined || ratingScore === null || ratingScore === "" ? 8.0 : Number(ratingScore);
    if (!Number.isFinite(rating) || rating < 0 || rating > 10) {
      return invalid("Điểm đánh giá phải từ 0 đến 10.");
    }
    if (
      formats !== undefined &&
      (!Array.isArray(formats) || !formats.every((f) => typeof f === "string" && f.length <= 20))
    ) {
      return invalid("Định dạng chiếu không hợp lệ.");
    }
    // next.config.ts chỉ cho phép ảnh từ images.unsplash.com; ảnh nguồn khác làm lỗi trang.
    for (const url of [posterUrl, backdropUrl]) {
      if (url && (typeof url !== "string" || !url.startsWith("https://images.unsplash.com/"))) {
        return invalid("Ảnh poster và ảnh nền phải là đường dẫn https://images.unsplash.com/….");
      }
    }
    if (trailerUrl && (typeof trailerUrl !== "string" || !trailerUrl.startsWith("https://"))) {
      return invalid("Đường dẫn trailer phải bắt đầu bằng https://.");
    }

    const slugBase = String(title)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const slug = `${slugBase}-${Date.now().toString().slice(-4)}`;

    const movie = await prisma.movie.create({
      data: {
        slug,
        title,
        originalTitle: originalTitle || null,
        description,
        director: director || "Đang cập nhật",
        cast: cast || "Đang cập nhật",
        durationMins: duration,
        releaseDate: release,
        genre,
        language: language || "Phụ đề Việt",
        ageRating: ageRating || "T13",
        formats: Array.isArray(formats) && formats.length > 0 ? formats : ["2D"],
        status: status || MovieStatus.NOW_SHOWING,
        posterUrl:
          posterUrl ||
          "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=800&q=85",
        backdropUrl:
          backdropUrl ||
          "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1920&q=85",
        trailerUrl: trailerUrl || null,
        ratingScore: rating,
      },
    });

    return NextResponse.json({ movie }, { status: 201 });
  } catch (error) {
    console.error("POST /api/movies error:", error);
    return NextResponse.json(
      { error: "Không thể tạo phim mới." },
      { status: 500 }
    );
  }
}
