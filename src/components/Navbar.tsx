"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarClock,
  Film,
  LogIn,
  LogOut,
  SlidersHorizontal,
  Ticket,
  User,
  UserPlus,
  Zap,
  ZapOff,
} from "lucide-react";
import type { SessionPayload } from "@/lib/auth";
import { FoxMark } from "./FoxMark";
import { ThemeToggle } from "./ThemeToggle";
import { IconExpandButton, IconExpandLink } from "./IconExpand";
import {
  SAKUGA_EVENT,
  fxFocusPing,
  isSakugaEnabled,
  setSakugaEnabled,
} from "./SakugaVfx";

interface NavbarProps {
  session: SessionPayload | null;
}

function subscribeSakuga(onStoreChange: () => void) {
  window.addEventListener(SAKUGA_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(SAKUGA_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function Navbar({ session }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const fxOn = useSyncExternalStore(subscribeSakuga, isSakugaEnabled, () => true);

  const toggleFx = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = !fxOn;
    setSakugaEnabled(next);
    if (next) fxFocusPing(e.currentTarget);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const navLinks = [
    {
      href: "/",
      label: "Lịch chiếu hôm nay",
      icon: <CalendarClock className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />,
      indicator: true,
    },
    {
      href: "/movies",
      label: "Phim",
      icon: <Film className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />,
      indicator: false,
    },
    {
      href: "/account/tickets",
      label: "Vé của tôi",
      icon: <Ticket className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />,
      indicator: false,
    },
    ...(session?.role === "ADMIN"
      ? [
          {
            href: "/admin",
            label: "Quản trị",
            icon: <SlidersHorizontal className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />,
            indicator: false,
          },
        ]
      : []),
  ];

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper-hi/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-2.5 text-ink" aria-label="F.o.X, trang chủ">
          <FoxMark className="h-8 w-auto transition-transform duration-200 group-hover:-rotate-3" strokeWidth={34} />
          <span className="font-display text-xl font-semibold tracking-tight">F.o.X</span>
        </Link>

        <span className="pegs hidden lg:inline-flex" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>

        <nav aria-label="Chính" className="hidden items-center gap-1 md:flex">
          {navLinks.map((item) => (
            <IconExpandLink
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={isActive(item.href)}
              indicator={item.indicator && isActive(item.href)}
            />
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <IconExpandButton
            label={fxOn ? "Sakuga FX: Bật" : "Sakuga FX: Tắt"}
            icon={
              fxOn ? (
                <Zap className="h-4 w-4 text-pencil-ink" strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <ZapOff className="h-4 w-4 text-muted" strokeWidth={1.6} aria-hidden="true" />
              )
            }
            fx="none"
            indicator={fxOn}
            onClick={toggleFx}
            aria-pressed={fxOn}
          />
          <ThemeToggle />
          {session ? (
            <>
              <IconExpandLink
                href="/account/tickets"
                label={session.fullName}
                icon={<User className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />}
                active={pathname.startsWith("/account")}
              />
              <IconExpandButton
                label="Đăng xuất"
                icon={<LogOut className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />}
                onClick={handleLogout}
              />
            </>
          ) : (
            <>
              <IconExpandLink
                href="/login"
                label="Đăng nhập"
                icon={<LogIn className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />}
                active={pathname === "/login"}
              />
              <Link
                href="/register"
                className="icon-expand hidden h-9 items-center rounded-md bg-ink px-3 text-sm font-medium text-paper-hi transition-colors hover:bg-ink-2 sm:inline-flex"
                data-expanded="true"
              >
                <UserPlus className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span className="icon-expand-label">
                  <span>Tạo tài khoản</span>
                </span>
              </Link>
            </>
          )}
        </div>
      </div>

      <nav
        aria-label="Chính"
        className="flex gap-1 overflow-x-auto border-t border-rule px-4 py-1.5 md:hidden"
      >
        {navLinks.map((item) => (
          <IconExpandLink
            key={item.href}
            href={item.href}
            label={item.label}
            icon={item.icon}
            active={isActive(item.href)}
            alwaysExpanded
            indicator={item.indicator && isActive(item.href)}
          />
        ))}
      </nav>
    </header>
  );
}
