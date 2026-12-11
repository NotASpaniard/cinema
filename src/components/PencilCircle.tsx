/**
 * The red pencil loop an animator draws around the chosen frame.
 * Sits over its parent (which must be `relative`); it overshoots its own start like a hand-drawn circle.
 */
export function PencilCircle({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 60"
      preserveAspectRatio="none"
      className={`pencil-circle pointer-events-none absolute -left-1.5 -top-1.5 h-[calc(100%+12px)] w-[calc(100%+12px)] text-key ${className}`}
    >
      <path
        pathLength={1}
        d="M86 12C70 2 26 2 10 16C-2 28 4 48 26 55C48 61 84 58 94 42C100 31 96 18 78 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
