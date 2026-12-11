import { ColorKey } from "@/components/ColorKey";
import Image from "next/image";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatFullDateVN } from "@/lib/format";
import { ShowtimePicker } from "@/components/ShowtimePicker";

export const dynamic = "force-dynamic";

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const movie = await prisma.movie.findUnique({
    where: { slug },
    include: {
      showtimes: {
        where: { startTime: { gte: new Date() } },
        orderBy: { startTime: "asc" },
        include: {
          room: {
            include: { cinema: true },
          },
        },
      },
    },
  });

  if (!movie) {
    notFound();
  }

  const serializedShowtimes = movie.showtimes.map((st) => ({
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
  }));

  const facts = [
    { label: "Thời lượng", value: `${movie.durationMins} phút`, mono: true },
    {
      label: "Khởi chiếu",
      value: formatFullDateVN(movie.releaseDate),
      mono: true,
    },
    { label: "Ngôn ngữ", value: movie.language },
    { label: "Đạo diễn", value: movie.director },
  ];

  return (
    <div className="enter">
      <section className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 pb-12 pt-8 sm:px-6 md:grid-cols-12 lg:gap-12 lg:px-8 lg:pt-12">
        <div className="md:col-span-4 lg:col-span-3">
          <div className="regmarks mx-auto max-w-[300px] rounded-md">
            <div className="relative aspect-[2/3] overflow-hidden rounded-sm bg-paper-lo">
              <Image
                src={movie.posterUrl}
                alt={`Poster phim ${movie.title}`}
                fill
                priority
                sizes="300px"
                className="object-cover"
              />
            </div>
          </div>
          <ColorKey
            src={movie.posterUrl}
            className="mx-auto mt-4 max-w-[300px]"
          />
        </div>

        <div className="md:col-span-8 lg:col-span-9">
          <h1 className="text-balance font-display text-4xl font-semibold leading-[1.04] tracking-tight text-ink sm:text-5xl">
            {movie.title}
          </h1>
          {movie.originalTitle && (
            <p className="mt-2 text-sm text-ink-2">{movie.originalTitle}</p>
          )}
          <p className="mt-3 font-mono text-xs text-muted">
            {movie.ageRating} · {movie.formats.join(" / ")} · {movie.genre}
          </p>

          <p className="mt-6 max-w-[65ch] text-base leading-relaxed text-ink-2">
            {movie.description}
          </p>

          <dl className="mt-8 grid max-w-2xl grid-cols-2 border-t border-rule-strong sm:grid-cols-4">
            {facts.map((f) => (
              <div key={f.label} className="border-b border-rule py-3 pr-4">
                <dt className="text-xs text-muted">{f.label}</dt>
                <dd
                  className={`mt-1 text-sm text-ink ${f.mono ? "font-mono" : ""}`}
                >
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 max-w-[65ch] text-sm text-ink-2">
            <span className="text-muted">Diễn viên: </span>
            {movie.cast}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="mb-4 font-display text-2xl font-semibold tracking-tight text-ink">
          Chọn suất chiếu
        </h2>
        <ShowtimePicker showtimes={serializedShowtimes} />
      </section>
    </div>
  );
}
