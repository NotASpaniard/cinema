"use client";

import React from "react";
import Link from "next/link";
import { fxSwish, fxTick } from "./SakugaVfx";

type FxKind = "none" | "tick" | "swish";

function triggerFx(el: Element, fx: FxKind) {
  if (fx === "tick") fxTick(el);
  else if (fx === "swish") fxSwish(el);
}

interface IconExpandLinkProps {
  href: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  alwaysExpanded?: boolean;
  fx?: FxKind;
  className?: string;
  indicator?: boolean;
}

export function IconExpandLink({
  href,
  label,
  icon,
  active = false,
  alwaysExpanded = false,
  fx = "tick",
  className = "",
  indicator = false,
}: IconExpandLinkProps) {
  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      data-expanded={active || alwaysExpanded ? "true" : "false"}
      onClick={(e) => triggerFx(e.currentTarget, fx)}
      className={`icon-expand group relative inline-flex h-9 items-center rounded-md px-2.5 text-sm transition-colors ${
        active
          ? "bg-paper-lo text-ink font-medium"
          : "text-ink-2 hover:bg-paper-lo/70 hover:text-ink"
      } ${className}`}
    >
      <span className="relative flex shrink-0 items-center justify-center">
        {icon}
        {indicator && (
          <span
            aria-hidden="true"
            className="frame-blink absolute -right-1 -top-1 h-1.5 w-1.5 rounded-full bg-key"
          />
        )}
      </span>
      <span className="icon-expand-label">
        <span>{label}</span>
      </span>
    </Link>
  );
}

interface IconExpandButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  alwaysExpanded?: boolean;
  fx?: FxKind;
  indicator?: boolean;
}

export function IconExpandButton({
  label,
  icon,
  active = false,
  alwaysExpanded = false,
  fx = "tick",
  indicator = false,
  onClick,
  className = "",
  ...props
}: IconExpandButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      data-expanded={active || alwaysExpanded ? "true" : "false"}
      onClick={(e) => {
        triggerFx(e.currentTarget, fx);
        onClick?.(e);
      }}
      className={`icon-expand group relative inline-flex h-9 cursor-pointer items-center rounded-md px-2.5 text-sm transition-colors ${
        active
          ? "bg-paper-lo text-ink font-medium"
          : "text-ink-2 hover:bg-paper-lo/70 hover:text-ink"
      } ${className}`}
      {...props}
    >
      <span className="relative flex shrink-0 items-center justify-center">
        {icon}
        {indicator && (
          <span
            aria-hidden="true"
            className="frame-blink absolute -right-1 -top-1 h-1.5 w-1.5 rounded-full bg-ok"
          />
        )}
      </span>
      <span className="icon-expand-label">
        <span>{label}</span>
      </span>
    </button>
  );
}
