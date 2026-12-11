"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { MovieCard, type MovieCardData } from "./MovieCard";
import { PencilCircle } from "./PencilCircle";

interface Props {
  initialMovies: MovieCardData[];
  initialStatus?: string;
}

const statusTabs = [
  { value: "ALL", label: "Tất cả" },
  { value: "NOW_SHOWING", label: "Đang chiếu" },
  { value: "COMING_SOON", label: "Sắp chiếu" },
];

const formats = [
  { value: "ALL", label: "Mọi định dạng" },
  { value: "2D", label: "2D" },
  { value: "3D", label: "3D" },
  { value: "IMAX", label: "IMAX" },
];

export function MovieCatalogClient({ initialMovies, initialStatus = "ALL" }: Props) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [format, setFormat] = useState("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialMovies.filter((m) => {
      if (status !== "ALL" && m.status !== status) return false;
      if (format !== "ALL" && !m.formats.includes(format)) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.originalTitle?.toLowerCase().includes(q) ?? false) ||
        m.genre.toLowerCase().includes(q)
      );
    });
  }, [initialMovies, query, status, format]);

  const pill = (active: boolean) =>
    `relative cursor-pointer rounded-md px-3 py-1.5 text-sm transition-colors ${
      active ? "text-ink" : "text-ink-2 hover:bg-paper-lo hover:text-ink"
    }`;

  return (
    <div className="enter mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-ink">Phim</h1>

      <div className="mt-6 flex flex-col gap-4 border-y border-rule-strong py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div role="group" aria-label="Trạng thái" className="flex gap-1">
            {statusTabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={status === tab.value}
                onClick={() => setStatus(tab.value)}
                className={pill(status === tab.value)}
              >
                {status === tab.value && <PencilCircle />}
                {tab.label}
              </button>
            ))}
          </div>
          <span className="hidden h-5 w-px bg-rule-strong sm:block" aria-hidden="true" />
          <div role="group" aria-label="Định dạng" className="flex gap-1">
            {formats.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={format === f.value}
                onClick={() => setFormat(f.value)}
                className={pill(format === f.value)}
              >
                {format === f.value && <PencilCircle />}
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <label className="relative block">
          <span className="sr-only">Tìm phim</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.5} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tên phim hoặc thể loại"
            className="w-full rounded-md border border-rule-strong bg-paper-hi py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-pencil focus:outline-none lg:w-64"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="sheet ruled mt-10 px-6 py-12 text-center">
          <p className="text-ink">Không có phim khớp với bộ lọc</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatus("ALL");
              setFormat("ALL");
            }}
            className="mt-3 cursor-pointer text-sm text-pencil-ink underline underline-offset-4"
          >
            Xóa bộ lọc
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
          {filtered.map((movie) => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </div>
      )}
    </div>
  );
}
