import { cn } from "@/lib/utils";

// Branded loader: the "K" tile with a pink arc orbiting it.
// CSS-only (one rotating SVG, transform-only), so it stays smooth on slow devices.

const SIZES = {
  sm: { box: 40, tile: 24, text: "text-sm" },
  md: { box: 64, tile: 36, text: "text-xl" },
  lg: { box: 84, tile: 46, text: "text-2xl" },
} as const;

export const KyraLoader = ({
  size = "md",
  label = "Loading",
  className,
}: {
  size?: keyof typeof SIZES;
  label?: string;
  className?: string;
}) => {
  const { box, tile, text } = SIZES[size];
  return (
    <div
      role="status"
      aria-label={label}
      className={cn("relative flex items-center justify-center", className)}
      style={{ width: box, height: box }}
    >
      <svg
        viewBox="0 0 50 50"
        className="absolute inset-0 size-full animate-spin [animation-duration:1.1s] motion-reduce:[animation-duration:2.4s]"
        aria-hidden
      >
        <circle cx="25" cy="25" r="22" fill="none" stroke="var(--ky-primary-subtle)" strokeWidth="3" />
        <circle
          cx="25"
          cy="25"
          r="22"
          fill="none"
          stroke="var(--ky-primary)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="34 104"
        />
      </svg>
      <span
        aria-hidden
        className={cn(
          "flex items-center justify-center rounded-[10px] bg-ky-primary font-ky-heading font-semibold text-ky-primary-foreground",
          text,
        )}
        style={{ width: tile, height: tile }}
      >
        K
      </span>
    </div>
  );
};
