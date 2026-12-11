import Link from "next/link";
import Image from "next/image";

export interface MovieCardData {
  id: string;
  slug: string;
  title: string;
  originalTitle: string | null;
  genre: string;
  durationMins: number;
  ageRating: string;
  formats: string[];
  posterUrl: string;
  ratingScore: number;
  status: string;
}

/** A film as a key frame: the poster inside field-guide registration ticks, facts written underneath. */
export function MovieCard({ movie }: { movie: MovieCardData }) {
  return (
    <Link href={`/movies/${movie.slug}`} className="group block rounded-md focus-visible:outline-none">
      <div className="regmarks regmarks-interactive transition-colors group-hover:bg-paper-lo/60 group-focus-visible:bg-paper-lo/60 group-focus-visible:ring-2 group-focus-visible:ring-pencil">
        <div className="relative aspect-[2/3] w-full overflow-hidden rounded-sm bg-paper-lo">
          <Image
            src={movie.posterUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover"
          />
          <span className="absolute left-2 top-2 rounded bg-paper-hi px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink">
            {movie.ageRating}
          </span>
        </div>
      </div>

      <div className="mt-2 px-2.5">
        <h3 className="line-clamp-2 font-display text-lg font-medium leading-snug text-ink group-hover:underline">
          {movie.title}
        </h3>
        <p className="mt-1 font-mono text-xs text-muted">
          {movie.durationMins} phút · {movie.formats.join(" / ")}
        </p>
        <p className="mt-0.5 line-clamp-1 text-xs text-ink-2">{movie.genre}</p>
      </div>
    </Link>
  );
}
