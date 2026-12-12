import { cn } from "@/lib/utils";

/** "K" tile + wordmark. `tone="dark"` = white text for navy backgrounds. */
export const KyraLogo = ({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) => (
  <div className={cn("flex items-center gap-2.5", className)}>
    <span className="flex size-9 items-center justify-center rounded-[10px] bg-ky-primary font-ky-heading text-xl font-semibold leading-7 text-ky-primary-foreground">
      K
    </span>
    <span className={cn("font-ky-heading text-xl font-semibold leading-7", tone === "dark" ? "text-white" : "text-ky-text")}>
      Kyra
    </span>
  </div>
);
