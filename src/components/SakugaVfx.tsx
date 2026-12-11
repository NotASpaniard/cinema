"use client";

/**
 * Thin React layer over the Sakuga VFX core (public/sakuga/core.js, loaded in layout.tsx).
 * The core draws every effect on one canvas over the page and drops them all under
 * prefers-reduced-motion; state changes never wait on an effect.
 *
 * Reactions are reserved for moments of change:
 *  - choosing a showtime  -> swish (シュッ)
 *  - picking a seat       -> click (カチッ)
 *  - releasing a seat     -> pop (a small puff)
 *  - confirming a booking -> impact (ドン), the one big hit in the flow
 */

import React, { useEffect, useRef } from "react";

type Word = "don" | "kachi" | "pon" | "shu" | "zuza" | "gogo";

interface SpringLike {
  x: number;
  v: number;
  to: number;
  step(dt: number): number;
}

interface SakugaCore {
  P: Record<string, unknown>;
  Spring: new (x?: number, k?: number, d?: number) => SpringLike;
  burst(x: number, y: number, o?: Record<string, unknown>): void;
  puff(x: number, y: number, o?: Record<string, unknown>): void;
  shards(x: number, y: number, o?: Record<string, unknown>): void;
  lines(x: number, y: number, o?: Record<string, unknown>): void;
  ticks(x: number, y: number, o?: Record<string, unknown>): void;
  donut(x: number, y: number, o?: Record<string, unknown>): void;
  kira(x: number, y: number, o?: Record<string, unknown>): void;
  sfx(name: Word, x: number, y: number, o?: Record<string, unknown>): void;
  later(ms: number, fn: () => void): void;
}

declare global {
  interface Window {
    SakugaFX?: SakugaCore;
  }
}

// The F.o.X palettes for the effects: light tone, shadow tone, line, key-red accent. Two tones and a line, per theme.
const PALETTES = {
  light: {
    fill: "#F7F8F4",
    shade: "#B9CCF2",
    line: "#232428",
    accent: "#C8302F",
    ink: "#232428",
    sfx: ["#232428", "#F7F8F4"],
  },
  dark: {
    fill: "#2A2E33",
    shade: "#3B5FA8",
    line: "#E8EAE4",
    accent: "#E0524F",
    ink: "#E8EAE4",
    sfx: ["#E8EAE4", "#17191C"],
  },
};

export const SAKUGA_KEY = "fox-sakuga-fx";
export const SAKUGA_EVENT = "fox-sakuga-change";

export function isSakugaEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(SAKUGA_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSakugaEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SAKUGA_KEY, enabled ? "on" : "off");
  } catch {
    // Ignore storage restriction
  }
  window.dispatchEvent(new CustomEvent(SAKUGA_EVENT, { detail: enabled }));
}

let themed: "light" | "dark" | null = null;
function core(): SakugaCore | null {
  if (typeof window === "undefined" || !window.SakugaFX) return null;
  if (!isSakugaEnabled()) return null;
  const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  if (themed !== theme) {
    Object.assign(window.SakugaFX.P, PALETTES[theme]);
    themed = theme;
  }
  return window.SakugaFX;
}

/** Page coordinates (the core draws in page space so effects scroll with their control). */
function pagePoint(el: Element, fx = 0.5, fy = 0.5) {
  const r = el.getBoundingClientRect();
  return { x: r.left + scrollX + r.width * fx, y: r.top + scrollY + r.height * fy, w: r.width, h: r.height };
}

export function fxClick(el: Element) {
  const fx = core();
  if (!fx) return;
  const p = pagePoint(el);
  fx.ticks(p.x + p.w * 0.45, p.y - p.h * 0.45, { n: 3, r: 10, len: 7 });
  fx.sfx("kachi", p.x + 18, p.y - 30, { size: 40, rot: -0.18, life: 0.6 });
}

export function fxPop(el: Element) {
  const fx = core();
  if (!fx) return;
  const p = pagePoint(el);
  fx.puff(p.x, p.y, { n: 4, size: 8, vy: -14, life: 0.55 });
}

export function fxSwish(el: Element) {
  const fx = core();
  if (!fx) return;
  const p = pagePoint(el, 0, 0.5);
  fx.lines(p.x - 4, p.y, { n: 5, dir: Math.PI, len: 34, spread: p.h * 0.7, life: 0.28 });
  fx.sfx("shu", p.x + p.w * 0.6, p.y - p.h * 0.9, { size: 46, life: 0.55 });
}

export function fxImpact(el: Element) {
  const fx = core();
  if (!fx) return;
  const p = pagePoint(el);
  // Kept to the button's own height so the hit never covers the total above it.
  fx.burst(p.x, p.y, { r: Math.min(72, p.h * 1.4), spikes: 13 });
  fx.shards(p.x, p.y + p.h * 0.2, { n: 9, speed: 200, dir: Math.PI / 2 });
  fx.puff(p.x - p.w * 0.45, p.y + p.h * 0.3, { n: 3, vx: -24 });
  fx.puff(p.x + p.w * 0.45, p.y + p.h * 0.3, { n: 3, vx: 24 });
  fx.sfx("don", p.x - p.w * 0.28, p.y + p.h * 1.6, { size: 80, rot: 0.1 });
  fx.later(200, () => {
    fx.donut(p.x + p.w * 0.35, p.y - p.h * 0.6, { r: 16 });
    fx.donut(p.x + p.w * 0.5, p.y - p.h * 0.9, { r: 11, vy: -60 });
  });
}

export function fxDone(el: Element) {
  const fx = core();
  if (!fx) return;
  const p = pagePoint(el);
  fx.kira(p.x + p.w * 0.42, p.y - p.h * 0.2, { r: 12 });
  fx.ticks(p.x + p.w * 0.5, p.y - p.h * 0.5, { n: 2, r: 12 });
}

export function fxTick(el: Element) {
  const fx = core();
  if (!fx) return;
  const p = pagePoint(el);
  fx.ticks(p.x + p.w * 0.42, p.y - p.h * 0.35, { n: 3, r: 8, len: 6 });
}

export function fxFocusPing(el: Element) {
  const fx = core();
  if (!fx) return;
  const p = pagePoint(el);
  fx.kira(p.x, p.y, { r: 10 });
}

/**
 * A press that squashes on springs: down squashes, release overshoots and settles.
 * Volume is kept, so it gets wider as it gets shorter.
 */
function useSquash(ref: React.RefObject<HTMLButtonElement | null>, depth: number) {
  useEffect(() => {
    const el = ref.current;
    const fx = core();
    if (!el || !fx || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const s = new fx.Spring(1, 520, 15);
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      const y = s.step(dt);
      const still = Math.abs(y - 1) < 0.001 && Math.abs(s.v) < 0.01;
      el.style.transform = still ? "" : `scale(${1 + (1 - y) * 0.55}, ${y})`;
      if (still) {
        raf = 0;
        last = 0;
      } else raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const down = () => {
      if (el.disabled) return;
      s.to = depth;
      kick();
    };
    const up = () => {
      s.to = 1;
      kick();
    };
    el.addEventListener("pointerdown", down);
    for (const e of ["pointerup", "pointerleave", "pointercancel", "blur"]) el.addEventListener(e, up);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", down);
      for (const e of ["pointerup", "pointerleave", "pointercancel", "blur"]) el.removeEventListener(e, up);
    };
  }, [ref, depth]);
}

interface SakugaButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** "key" plays the full impact on click (booking confirmation only). "quiet" only squashes. */
  reaction?: "key" | "quiet";
}

export const SakugaButton = React.forwardRef<HTMLButtonElement, SakugaButtonProps>(function SakugaButton(
  { reaction = "quiet", onClick, className = "", children, ...props },
  forwarded
) {
  const ref = useRef<HTMLButtonElement | null>(null);
  useSquash(ref, reaction === "key" ? 0.6 : 0.86);

  return (
    <button
      {...props}
      ref={(node) => {
        ref.current = node;
        if (typeof forwarded === "function") forwarded(node);
        else if (forwarded) forwarded.current = node;
      }}
      onClick={(e) => {
        if (reaction === "key") fxImpact(e.currentTarget);
        onClick?.(e);
      }}
      className={className}
    >
      {children}
    </button>
  );
});
