import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login?redirect=/admin");
  }
  if (session.role !== "ADMIN") {
    redirect("/");
  }

  const [movies, rooms, showtimes, bookings, revenueAgg] = await Promise.all([
    prisma.movie.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.room.findMany({ include: { cinema: true } }),
    prisma.showtime.findMany({
      take: 30,
      orderBy: { startTime: "asc" },
      include: {
        movie: { select: { title: true } },
        room: { include: { cinema: { select: { name: true } } } },
      },
    }),
    prisma.booking.findMany({
      take: 25,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { fullName: true, email: true } },
        showtime: {
          include: {
            movie: { select: { title: true } },
            room: { include: { cinema: { select: { name: true } } } },
          },
        },
        seats: { include: { seat: true } },
      },
    }),
    prisma.booking.aggregate({
      where: { status: "CONFIRMED" },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
  ]);

  const totalShowtimes = await prisma.showtime.count();

  return (
    <AdminDashboardClient
      stats={{
        totalRevenue: revenueAgg._sum.totalAmount || 0,
        totalBookings: revenueAgg._count.id || 0,
        totalMovies: movies.length,
        totalShowtimes,
      }}
      movies={movies.map((m) => ({
        id: m.id,
        title: m.title,
        genre: m.genre,
        durationMins: m.durationMins,
        status: m.status,
        ageRating: m.ageRating,
      }))}
      rooms={rooms.map((r) => ({
        id: r.id,
        name: r.name,
        format: r.format,
        cinemaName: r.cinema.name,
      }))}
      showtimes={showtimes.map((st) => ({
        id: st.id,
        movieTitle: st.movie.title,
        cinemaName: st.room.cinema.name,
        roomName: st.room.name,
        startTime: st.startTime.toISOString(),
        basePrice: st.basePrice,
        format: st.format,
      }))}
      bookings={bookings.map((b) => ({
        id: b.id,
        bookingCode: b.bookingCode,
        customerName: b.user.fullName,
        customerEmail: b.user.email,
        movieTitle: b.showtime.movie.title,
        cinemaName: b.showtime.room.cinema.name,
        seats: b.seats
          .map((s) => `${s.seat.rowLabel}${s.seat.seatNumber}`)
          .sort()
          .join(", "),
        totalAmount: b.totalAmount,
        status: b.status,
        createdAt: b.createdAt.toISOString(),
      }))}
    />
  );
}
