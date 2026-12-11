import { ColorKey } from "@/components/ColorKey";
import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { MovieStatus } from "@prisma/client";
import { MovieCard } from "@/components/MovieCard";
import { ShowtimePicker } from "@/components/ShowtimePicker";
import { ArrowRight } from "lucide-react";
import { formatFullDateVN } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const now = new Date();
  const horizon = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  const [nowShowing, comingSoon] = await Promise.all([
    prisma.movie.findMany({
      where: { status: MovieStatus.NOW_SHOWING },
      orderBy: { ratingScore: "desc" },
      include: {
        showtimes: {
          where: { startTime: { gte: now, lt: horizon } },
          orderBy: { startTime: "asc" },
          include: { room: { include: { cinema: true } } },
        },
      },
    }),
    prisma.movie.findMany({
      where: { status: MovieStatus.COMING_SOON },
      orderBy: { releaseDate: "asc" },
    }),
  ]);

  // Lead with the first film that can actually be booked; fall back to the top of the list.
  const featured =
    nowShowing.find((m) => m.showtimes.length > 0) ?? nowShowing[0];
  const others = nowShowing.filter((m) => m.id !== featured?.id);

  const featuredShowtimes =
    featured?.showtimes.map((st) => ({
      id: st.id,
      startTime: st.startTime.toISOString(),
      basePrice: st.basePrice,
      format: st.format,
      room: {
        name: st.room.name,
        cinema: {
          id: st.room.cinema.id,
          name: st.room.cinema.name,
          address: st.room.cinema.address,
          city: st.room.cinema.city,
        },
      },
    })) ?? [];

  return (
    <div className="enter">
      {featured && (
        <section className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pt-12">
          <div className="lg:col-span-6 xl:col-span-7">
            <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-end gap-5 sm:gap-8">
              <div>
                <Link
                  href={`/movies/${featured.slug}`}
                  className="regmarks regmarks-interactive group block rounded-md"
                >
                  <div className="relative aspect-[2/3] overflow-hidden rounded-sm bg-paper-lo">
                    <Image
                      src={featured.posterUrl}
                      alt={`Poster phim ${featured.title}`}
                      fill
                      priority
                      sizes="(max-width: 1024px) 40vw, 25vw"
                      className="object-cover"
                    />
                  </div>
                </Link>
                <ColorKey
                  src={featured.posterUrl}
                  className="mt-4 hidden sm:flex"
                />
              </div>

              <div className="pb-2">
                <h1 className="text-balance font-display text-4xl font-semibold leading-[1.02] tracking-tight text-ink sm:text-5xl xl:text-6xl">
                  {featured.title}
                </h1>
                {featured.originalTitle && (
                  <p className="mt-2 text-sm text-ink-2">
                    {featured.originalTitle}
                  </p>
                )}
                <p className="mt-3 font-mono text-xs text-muted">
                  {featured.ageRating} · {featured.durationMins} phút ·{" "}
                  {featured.formats.join(" / ")}
                </p>
                <p className="mt-5 hidden max-w-md text-sm leading-relaxed text-ink-2 sm:block sm:line-clamp-4">
                  {featured.description}
                </p>
                <Link
                  href={`/movies/${featured.slug}`}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink"
                >
                  Thông tin phim
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 xl:col-span-5">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-medium text-ink">
              <span
                aria-hidden="true"
                className="frame-blink inline-block h-2 w-2 rounded-full bg-key"
              />
              Chọn giờ chiếu
            </h2>
            <ShowtimePicker showtimes={featuredShowtimes} compact />
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="flex items-baseline justify-between gap-4 border-b border-rule-strong pb-3">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
              Cũng đang chiếu
            </h2>
            <Link
              href="/movies?status=NOW_SHOWING"
              className="text-sm text-ink-2 hover:text-ink hover:underline"
            >
              Tất cả phim
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
            {others.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </div>
        </section>
      )}

      {comingSoon.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
          <div className="flex items-baseline justify-between gap-4 border-b border-rule-strong pb-3">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
              Sắp chiếu
            </h2>
            <Link
              href="/movies?status=COMING_SOON"
              className="text-sm text-ink-2 hover:text-ink hover:underline"
            >
              Lịch khởi chiếu
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-rule">
            {comingSoon.map((movie) => (
              <li key={movie.id}>
                <Link
                  href={`/movies/${movie.slug}`}
                  className="group grid grid-cols-[64px_minmax(0,1fr)] items-center gap-4 py-4 sm:grid-cols-[120px_64px_minmax(0,1fr)_auto]"
                >
                  <span className="hidden font-mono text-sm text-pencil-ink sm:block">
                    {formatFullDateVN(movie.releaseDate)}
                  </span>
                  <span className="relative aspect-[2/3] w-16 overflow-hidden rounded-sm bg-paper-lo">
                    <Image
                      src={movie.posterUrl}
                      alt=""
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-mono text-xs text-pencil-ink sm:hidden">
                      {formatFullDateVN(movie.releaseDate)}
                    </span>
                    <span className="block font-display text-lg font-medium text-ink group-hover:underline">
                      {movie.title}
                    </span>
                    <span className="mt-0.5 line-clamp-1 block text-sm text-ink-2">
                      {movie.description}
                    </span>
                  </span>
                  <span className="hidden font-mono text-xs text-muted sm:block">
                    {movie.genre} · {movie.durationMins} phút
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
