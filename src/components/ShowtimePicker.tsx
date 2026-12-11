"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { dayKeyVN, formatTimeVN, formatVND, VN_TZ } from "@/lib/format";
import { PencilCircle } from "./PencilCircle";
import { fxSwish, fxTick } from "./SakugaVfx";

export interface ShowtimeItem {
  id: string;
  startTime: string;
  basePrice: number;
  format: string;
  room: {
    name: string;
    cinema: {
      id: string;
      name: string;
      address: string;
      city: string;
    };
  };
}

const dayKey = (iso: string) => dayKeyVN(iso);

function dayLabel(iso: string) {
  const d = new Date(iso);
  const k = dayKeyVN(d);
  const date = d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", timeZone: VN_TZ });
  if (k === dayKeyVN(new Date())) return { name: "Hôm nay", date };
  if (k === dayKeyVN(new Date(Date.now() + 86_400_000))) return { name: "Ngày mai", date };
  const name = d.toLocaleDateString("vi-VN", { weekday: "long", timeZone: VN_TZ });
  return { name: name.charAt(0).toUpperCase() + name.slice(1), date };
}

/** "Phòng chiếu 01 - IMAX" -> "Phòng 01" */
const shortRoom = (name: string) => name.replace(/^Phòng chiếu/i, "Phòng").replace(/\s*-\s*.*$/, "");

/**
 * Showtimes as an animator's timing sheet: one ruled column per branch, times running down it.
 * Every time is a working link straight into seat selection.
 */
export function ShowtimePicker({
  showtimes,
  compact = false,
}: {
  showtimes: ShowtimeItem[];
  compact?: boolean;
}) {
  const days = useMemo(() => {
    const map = new Map<string, string>();
    for (const st of showtimes) {
      const k = dayKey(st.startTime);
      if (!map.has(k)) map.set(k, st.startTime);
    }
    return Array.from(map.entries()).map(([key, iso]) => ({ key, ...dayLabel(iso) }));
  }, [showtimes]);

  const [day, setDay] = useState(days[0]?.key ?? "");

  const columns = useMemo(() => {
    const map = new Map<string, { cinema: ShowtimeItem["room"]["cinema"]; items: ShowtimeItem[] }>();
    for (const st of showtimes) {
      if (dayKey(st.startTime) !== day) continue;
      const id = st.room.cinema.id;
      if (!map.has(id)) map.set(id, { cinema: st.room.cinema, items: [] });
      map.get(id)!.items.push(st);
    }
    return Array.from(map.values());
  }, [showtimes, day]);

  if (showtimes.length === 0) {
    return (
      <div className="sheet ruled px-6 py-10 text-center">
        <p className="text-ink">Chưa mở bán suất chiếu cho phim này</p>
        <p className="mt-1 text-sm text-ink-2">Lịch chiếu mới thường được mở trước 3 ngày.</p>
      </div>
    );
  }

  return (
    <div>
      {days.length > 1 && (
        <div role="tablist" aria-label="Chọn ngày" className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {days.map((d) => {
            const active = d.key === day;
            return (
              <button
                key={d.key}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={(e) => {
                  setDay(d.key);
                  fxTick(e.currentTarget);
                }}
                className={`relative flex shrink-0 cursor-pointer flex-col items-start rounded-md px-3.5 py-2 text-left transition-colors ${
                  active ? "text-ink" : "text-ink-2 hover:bg-paper-lo"
                }`}
              >
                {active && <PencilCircle />}
                <span className="text-sm font-medium">{d.name}</span>
                <span className="font-mono text-xs text-muted">{d.date}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="sheet overflow-hidden">
        <div
          className="grid divide-y divide-rule md:divide-x md:divide-y-0"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, columns.length)}, minmax(0, 1fr))` }}
        >
          {columns.map(({ cinema, items }) => (
            <section key={cinema.id} className="col-span-full min-w-0 md:col-span-1" aria-label={cinema.name}>
              <header className="border-b border-rule-strong px-4 py-3">
                <h3 className="truncate text-sm font-medium text-ink">{cinema.name}</h3>
                {!compact && (
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {cinema.address}, {cinema.city}
                  </p>
                )}
              </header>
              <ul className="grid grid-cols-2 gap-x-2 px-2 sm:grid-cols-3 md:grid-cols-1 md:gap-x-0">
                {items.map((st) => (
                  <li key={st.id} className="border-b border-rule last:border-b-0">
                    <Link
                      href={`/booking/${st.id}`}
                      onClick={(e) => fxSwish(e.currentTarget)}
                      className="group relative my-1 flex h-[72px] items-center justify-between gap-3 rounded-md px-2.5 transition-colors hover:bg-paper-lo/70"
                    >
                      <span className="hidden group-hover:block group-focus-visible:block">
                        <PencilCircle />
                      </span>
                      <span>
                        <span className="block font-mono text-xl font-medium text-ink">
                          {formatTimeVN(st.startTime)}
                        </span>
                        <span className="block text-xs text-muted">
                          {shortRoom(st.room.name)} · {formatVND(st.basePrice)}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="rounded border border-rule-strong px-1.5 py-0.5 font-mono text-[11px] text-pencil-ink">
                          {st.format}
                        </span>
                        <span className="hidden items-center text-ink-2 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink group-focus-visible:translate-x-0.5 sm:inline-flex">
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
