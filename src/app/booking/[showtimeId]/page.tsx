import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { activeBookingWhere, isMockPaymentEnabled } from "@/lib/booking";
import { formatDateVN, formatTimeVN } from "@/lib/format";
import { BookingClient } from "@/components/BookingClient";

export const dynamic = "force-dynamic";

export default async function BookingPage({
  params,
}: {
  params: Promise<{ showtimeId: string }>;
}) {
  const { showtimeId } = await params;
  const now = new Date();

  const [showtime, combos, session] = await Promise.all([
    prisma.showtime.findUnique({
      where: { id: showtimeId },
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
    }),
    prisma.combo.findMany({
      where: { isActive: true },
      orderBy: { price: "asc" },
    }),
    getSession(),
  ]);

  if (!showtime) {
    notFound();
  }

  if (showtime.startTime <= now) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="sheet ruled px-6 py-12 text-center">
          <p className="text-ink">Suất chiếu này đã bắt đầu, không thể đặt vé nữa.</p>
          <p className="mt-1 text-sm text-ink-2">
            {showtime.movie.title} · {formatTimeVN(showtime.startTime)} {formatDateVN(showtime.startTime)}
          </p>
          <Link
            href={`/movies/${showtime.movie.slug}`}
            className="mt-5 inline-block rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper-hi transition-colors hover:bg-ink-2"
          >
            Chọn suất chiếu khác
          </Link>
        </div>
      </div>
    );
  }

  const activeBookingSeats = await prisma.bookingSeat.findMany({
    where: {
      showtimeId,
      booking: activeBookingWhere(now),
    },
    select: { seatId: true },
  });

  return (
    <>
      <BookingClient
        showtime={{
          id: showtime.id,
          startTime: showtime.startTime.toISOString(),
          basePrice: showtime.basePrice,
          format: showtime.format,
          movie: {
            title: showtime.movie.title,
            ageRating: showtime.movie.ageRating,
            durationMins: showtime.movie.durationMins,
            backdropUrl: showtime.movie.backdropUrl,
          },
          room: {
            name: showtime.room.name,
            cinema: {
              name: showtime.room.cinema.name,
              address: showtime.room.cinema.address,
            },
          },
        }}
        seats={showtime.room.seats}
        occupiedSeatIds={activeBookingSeats.map((bs) => bs.seatId)}
        combos={combos}
        isLoggedIn={Boolean(session)}
        mockPaymentEnabled={isMockPaymentEnabled()}
      />
    </>
  );
}
