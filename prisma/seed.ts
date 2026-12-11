import { PrismaClient, MovieStatus, SeatType, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Bắt đầu nạp dữ liệu mẫu (mock data) vào Neon PostgreSQL...");

  // 1. Users (Admin + Customer mẫu)
  const adminPasswordHash = await bcrypt.hash("admin123", 10);
  const userPasswordHash = await bcrypt.hash("user123", 10);

  await prisma.user.upsert({
    where: { email: "admin@fox.vn" },
    update: {},
    create: {
      email: "admin@fox.vn",
      passwordHash: adminPasswordHash,
      fullName: "Quản Trị Viên",
      phone: "0901000001",
      role: UserRole.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: "khachhang@fox.vn" },
    update: {},
    create: {
      email: "khachhang@fox.vn",
      passwordHash: userPasswordHash,
      fullName: "Nguyễn Minh Anh",
      phone: "0909123456",
      role: UserRole.CUSTOMER,
    },
  });

  // 2. Movies
  const moviesData = [
    {
      slug: "su-menh-bong-dem-tokyo",
      title: "Sứ Mệnh Bóng Đêm: Tokyo 2089",
      originalTitle: "Midnight Protocol: Neo Tokyo",
      description:
        "Giữa màn mưa neon của Tokyo năm 2089, một cựu đặc vụ phải lần theo dấu vết của ký ức bị đánh cắp trước khi thành phố rơi vào bóng tối hoàn toàn.",
      director: "Makoto Takahashi",
      cast: "Kenji Sato, Yuki Tanaka, Hiroshi Abe",
      durationMins: 128,
      releaseDate: new Date("2026-11-20"),
      genre: "Hành động, Anime, Khoa học viễn tưởng",
      language: "Tiếng Nhật - Phụ đề Việt",
      ageRating: "T16",
      formats: ["2D", "IMAX"],
      status: MovieStatus.NOW_SHOWING,
      posterUrl:
        "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=800&q=85",
      backdropUrl:
        "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1920&q=85",
      trailerUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      ratingScore: 9.1,
    },
    {
      slug: "mua-thu-o-kyoto",
      title: "Mùa Thu Ở Kyoto",
      originalTitle: "Autumn Leaves in Kyoto",
      description:
        "Hai con người xa lạ tình cờ gặp lại nhau tại một tiệm chiếu phim cũ ở Kyoto, nơi những cuộn phim nhựa 35mm lưu giữ bí mật của hai thập kỷ trước.",
      director: "Hirokazu Mori",
      cast: "Aoi Miyazaki, Takeru Satoh, Sakura Ando",
      durationMins: 114,
      releaseDate: new Date("2026-12-01"),
      genre: "Tâm lý, Lãng mạn",
      language: "Tiếng Nhật - Phụ đề Việt",
      ageRating: "T13",
      formats: ["2D"],
      status: MovieStatus.NOW_SHOWING,
      posterUrl:
        "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=800&q=85",
      backdropUrl:
        "https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1920&q=85",
      trailerUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      ratingScore: 8.7,
    },
    {
      slug: "duong-dua-khong-gioi-han",
      title: "Đường Đua Không Giới Hạn",
      originalTitle: "Apex Horizon",
      description:
        "Một tay đua trẻ tuổi bước vào giải đấu khốc liệt nhất hành tinh với chiếc xe tự chế, đối đầu với những tượng đài bất bại của làng tốc độ.",
      director: "Daniel Vance",
      cast: "Liam Mercer, Elena Rostova, Marcus Cole",
      durationMins: 136,
      releaseDate: new Date("2026-11-28"),
      genre: "Hành động, Thể thao",
      language: "Tiếng Anh - Phụ đề Việt",
      ageRating: "T13",
      formats: ["2D", "3D", "IMAX"],
      status: MovieStatus.NOW_SHOWING,
      posterUrl:
        "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=800&q=85",
      backdropUrl:
        "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1920&q=85",
      trailerUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      ratingScore: 8.5,
    },
    {
      slug: "thanh-pho-tren-may",
      title: "Thành Phố Trên Mây",
      originalTitle: "Cloud Citadel",
      description:
        "Bộ phim hoạt hình điện ảnh kể về chuyến phiêu lưu của cô bé thợ cơ khí đi tìm lại trái tim năng lượng cho thành phố bay đang dần rơi xuống đại dương.",
      director: "Sora Watanabe",
      cast: "Kana Hanazawa, Yuki Kaji",
      durationMins: 118,
      releaseDate: new Date("2026-12-05"),
      genre: "Anime, Phiêu lưu, Giả tưởng",
      language: "Tiếng Nhật - Lồng tiếng & Phụ đề",
      ageRating: "P",
      formats: ["2D", "IMAX"],
      status: MovieStatus.NOW_SHOWING,
      posterUrl:
        "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=85",
      backdropUrl:
        "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1920&q=85",
      trailerUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      ratingScore: 9.3,
    },
    {
      slug: "bong-ma-nha-hat-cu",
      title: "Bóng Ma Nhà Hát Cũ",
      originalTitle: "The Velvet Curtain",
      description:
        "Đêm tổng duyệt vở kịch cuối cùng tại nhà hát trăm năm tuổi biến thành cơn ác mộng khi từng thành viên đoàn kịch bắt đầu nghe thấy tiếng gọi từ hậu trường.",
      director: "Trần Quốc Bảo",
      cast: "Lan Ngọc, Quang Tuấn, Thanh Hằng",
      durationMins: 106,
      releaseDate: new Date("2026-12-22"),
      genre: "Kinh dị, Bí ẩn",
      language: "Tiếng Việt",
      ageRating: "T18",
      formats: ["2D"],
      status: MovieStatus.COMING_SOON,
      posterUrl:
        "https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?auto=format&fit=crop&w=800&q=85",
      backdropUrl:
        "https://images.unsplash.com/photo-1513106580091-1d82408b8cd6?auto=format&fit=crop&w=1920&q=85",
      trailerUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      ratingScore: 8.2,
    },
    {
      slug: "hanh-trinh-vi-sao-xa",
      title: "Hành Trình Vì Sao Xa",
      originalTitle: "Beyond the Quiet Star",
      description:
        "Phi hành đoàn bốn người thực hiện chuyến du hành một chiều tới rìa hệ mặt trời để giải mã tín hiệu vô tuyến bí ẩn phát ra từ không gian sâu.",
      director: "Claire Nolan",
      cast: "Cillian Vance, Florence Cho, Oscar Reed",
      durationMins: 148,
      releaseDate: new Date("2027-01-08"),
      genre: "Khoa học viễn tưởng, Tâm lý",
      language: "Tiếng Anh - Phụ đề Việt",
      ageRating: "T13",
      formats: ["2D", "IMAX"],
      status: MovieStatus.COMING_SOON,
      posterUrl:
        "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=800&q=85",
      backdropUrl:
        "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1920&q=85",
      trailerUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      ratingScore: 8.9,
    },
  ];

  const movies = [];
  for (const m of moviesData) {
    const movie = await prisma.movie.upsert({
      where: { slug: m.slug },
      update: m,
      create: m,
    });
    movies.push(movie);
  }

  // 3. Cinemas & Rooms & Seats
  const cinemasData = [
    {
      slug: "fox-quan-1",
      name: "F.o.X Đồng Khởi",
      address: "72 Lê Thánh Tôn, Quận 1",
      city: "TP. Hồ Chí Minh",
      phone: "028 3822 1188",
      rooms: [
        { name: "Phòng chiếu 01 - IMAX", format: "IMAX", rows: 8, cols: 10 },
        { name: "Phòng chiếu 02 - 2D Laser", format: "2D", rows: 8, cols: 10 },
      ],
    },
    {
      slug: "fox-thao-dien",
      name: "F.o.X Thảo Điền",
      address: "161 Võ Nguyên Giáp, TP. Thủ Đức",
      city: "TP. Hồ Chí Minh",
      phone: "028 3744 2299",
      rooms: [
        { name: "Phòng chiếu 01 - 2D", format: "2D", rows: 8, cols: 10 },
        { name: "Phòng chiếu 02 - 3D", format: "3D", rows: 8, cols: 10 },
      ],
    },
    {
      slug: "fox-ba-trieu",
      name: "F.o.X Bà Triệu",
      address: "191 Bà Triệu, Hai Bà Trưng",
      city: "Hà Nội",
      phone: "024 3974 3366",
      rooms: [
        { name: "Phòng chiếu 01 - IMAX", format: "IMAX", rows: 8, cols: 10 },
      ],
    },
  ];

  const allRooms: { id: string; format: string }[] = [];
  const rowLabels = ["A", "B", "C", "D", "E", "F", "G", "H"];

  for (const c of cinemasData) {
    const cinema = await prisma.cinema.upsert({
      where: { slug: c.slug },
      update: { name: c.name, address: c.address, city: c.city, phone: c.phone },
      create: {
        slug: c.slug,
        name: c.name,
        address: c.address,
        city: c.city,
        phone: c.phone,
      },
    });

    for (const r of c.rooms) {
      const room = await prisma.room.upsert({
        where: { cinemaId_name: { cinemaId: cinema.id, name: r.name } },
        update: { format: r.format, rows: r.rows, cols: r.cols },
        create: {
          cinemaId: cinema.id,
          name: r.name,
          format: r.format,
          rows: r.rows,
          cols: r.cols,
        },
      });
      allRooms.push({ id: room.id, format: room.format });

      const existingSeats = await prisma.seat.count({ where: { roomId: room.id } });
      if (existingSeats === 0) {
        const seatRecords = [];
        for (let rIdx = 0; rIdx < r.rows; rIdx++) {
          const rowLabel = rowLabels[rIdx];
          for (let col = 1; col <= r.cols; col++) {
            let type: SeatType = SeatType.STANDARD;
            if (rIdx >= 3 && rIdx <= 6 && col >= 2 && col <= 9) {
              type = SeatType.VIP;
            }
            if (rIdx === 7) {
              type = SeatType.COUPLE;
            }
            seatRecords.push({
              roomId: room.id,
              rowLabel,
              seatNumber: col,
              type,
            });
          }
        }
        await prisma.seat.createMany({ data: seatRecords });
      }
    }
  }

  // 4. Combos
  const existingCombos = await prisma.combo.count();
  if (existingCombos === 0) {
    await prisma.combo.createMany({
      data: [
        {
          name: "Combo Solo Classic",
          description: "01 Bắp rang bơ Caramel cỡ vừa + 01 Nước ngọt 22oz",
          price: 85000,
          isActive: true,
        },
        {
          name: "Combo Couple Cinema",
          description: "01 Bắp rang bơ lớn (2 vị) + 02 Nước ngọt 22oz",
          price: 135000,
          isActive: true,
        },
        {
          name: "Combo Sakuga Collector",
          description: "01 Bắp lớn + 02 Nước ngọt + 01 Ly phiên bản Anime giới hạn",
          price: 195000,
          isActive: true,
        },
        {
          name: "Nước Suối Khoáng",
          description: "01 Chai nước suối 500ml ướp lạnh",
          price: 25000,
          isActive: true,
        },
      ],
    });
  }

  // 5. Showtimes (chỉ tạo nếu chưa có suất chiếu nào)
  const existingShowtimes = await prisma.showtime.count();
  if (existingShowtimes === 0) {
    const nowShowingMovies = movies.filter((m) => m.status === MovieStatus.NOW_SHOWING);
    const timeSlots = [10, 13, 16, 19, 21];
    const showtimeRecords = [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
      for (let roomIdx = 0; roomIdx < allRooms.length; roomIdx++) {
        const room = allRooms[roomIdx];
        for (let slotIdx = 0; slotIdx < timeSlots.length; slotIdx++) {
          const movie = nowShowingMovies[(roomIdx + slotIdx + dayOffset) % nowShowingMovies.length];
          const startTime = new Date(today);
          startTime.setDate(today.getDate() + dayOffset);
          startTime.setHours(timeSlots[slotIdx], slotIdx % 2 === 0 ? 0 : 30, 0, 0);

          const endTime = new Date(startTime.getTime() + movie.durationMins * 60000);
          const basePrice = room.format === "IMAX" ? 135000 : room.format === "3D" ? 110000 : 90000;

          showtimeRecords.push({
            movieId: movie.id,
            roomId: room.id,
            startTime,
            endTime,
            basePrice,
            format: room.format,
          });
        }
      }
    }

    await prisma.showtime.createMany({ data: showtimeRecords });
  }

  console.log("Nạp dữ liệu mẫu hoàn tất.");
}

main()
  .catch((e) => {
    console.error("Lỗi khi seed database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
