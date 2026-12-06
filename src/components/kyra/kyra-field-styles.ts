import { cn } from "@/lib/utils";

// Figma field: 44px tall, radius 10, strong border, pink focus ring.
export const kyraInputClass = cn(
  "h-11 w-full rounded-[10px] border border-ky-border-strong bg-ky-bg-surface px-2.5 text-sm leading-5 text-ky-text",
  "placeholder:text-ky-text-secondary outline-none transition-[border-color,box-shadow]",
  "focus-visible:border-ky-primary focus-visible:ring-[3px] focus-visible:ring-ky-ring",
  "aria-invalid:border-ky-danger disabled:cursor-not-allowed disabled:opacity-60",
);
