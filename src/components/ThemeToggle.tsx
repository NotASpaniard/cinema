"use client";

import { Moon, Sun } from "lucide-react";
import { THEME_KEY } from "@/lib/theme";
import { fxFocusPing } from "./SakugaVfx";

/**
 * Light/dark switch. The theme lives on <html data-theme>, set before paint by
 * themeInitScript (src/lib/theme.ts) in layout.tsx (stored choice, else the system setting). Both icons are
 * rendered and CSS shows the right one, so server and client markup always match.
 */
export function ThemeToggle() {
  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage can be blocked (private mode); the switch still works for this page.
    }
    fxFocusPing(e.currentTarget);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Đổi giao diện sáng hoặc tối"
      className="icon-expand inline-flex h-9 cursor-pointer items-center justify-center rounded-md px-2.5 text-sm text-ink-2 transition-colors hover:bg-paper-lo hover:text-ink"
    >
      <span className="flex shrink-0 items-center justify-center">
        <Moon className="theme-icon-dark h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
        <Sun className="theme-icon-light h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
      </span>
      <span className="icon-expand-label">
        <span className="theme-icon-dark">Bàn vẽ tối</span>
        <span className="theme-icon-light">Bàn vẽ sáng</span>
      </span>
    </button>
  );
}
