import { prisma } from "@/lib/prisma";
import { MovieCatalogClient } from "@/components/MovieCatalogClient";

export const dynamic = "force-dynamic";

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const movies = await prisma.movie.findMany({
    orderBy: [{ status: "asc" }, { ratingScore: "desc" }],
  });

  return (
    <MovieCatalogClient
      initialMovies={movies}
      initialStatus={params.status || "ALL"}
    />
  );
}
