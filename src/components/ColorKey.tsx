"use client";

import { useEffect, useState } from "react";

type Rgb = [number, number, number];

const CHIPS = 4;

/**
 * Colour key: the film's four main paint colours, like the colour-designation chips pinned to an
 * anime cel sheet. The poster is fetched small through the same-origin image optimizer so the canvas
 * can read it, then quantised into coarse buckets; the biggest buckets that differ enough become the
 * chips, ordered dark to light. Grey placeholders hold the space until then, so nothing shifts.
 */
export function ColorKey({ src, className = "" }: { src: string; className?: string }) {
  const [colors, setColors] = useState<string[] | null>(null);

  useEffect(() => {
    let alive = true;
    const img = new window.Image();
    img.decoding = "async";
    img.onload = () => {
      if (!alive) return;
      try {
        setColors(extract(img));
      } catch {
        // A canvas read can fail (tainted or blocked); the placeholders simply stay.
      }
    };
    img.src = `/_next/image?url=${encodeURIComponent(src)}&w=64&q=75`;
    return () => {
      alive = false;
    };
  }, [src]);

  return (
    <div className={`flex items-center gap-1.5 ${className}`} aria-hidden="true">
      {Array.from({ length: CHIPS }, (_, i) => {
        const c = colors?.[i];
        return (
          <span key={i} className="flex flex-col items-start gap-1">
            <span
              className="block h-5 w-8 rounded-[3px] border border-rule-strong bg-paper-lo transition-colors duration-500"
              style={c ? { backgroundColor: c } : undefined}
            />
            <span className="font-mono text-[11px] leading-none text-muted">{c ? c.slice(1) : "······"}</span>
          </span>
        );
      })}
    </div>
  );
}

function extract(img: HTMLImageElement): string[] {
  const w = 48;
  const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  // 3 bits per channel: 512 buckets, each keeping a running sum for its average colour.
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += r; e.g += g; e.b += b;
    buckets.set(key, e);
  }

  const ranked = [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .map((e): Rgb => [e.r / e.n, e.g / e.n, e.b / e.n]);

  const picked: Rgb[] = [];
  for (const minDist of [90, 60, 35, 0]) {
    for (const c of ranked) {
      if (picked.length === CHIPS) break;
      if (picked.every((p) => dist(p, c) > minDist)) picked.push(c);
    }
    if (picked.length === CHIPS) break;
  }

  return picked.sort((a, b) => luma(a) - luma(b)).map(hex);
}

const dist = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const luma = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const hex = (c: Rgb) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
