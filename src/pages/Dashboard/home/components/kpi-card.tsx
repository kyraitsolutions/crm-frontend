import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";

import { CARD, MUTED, changeTone, formatChange, type ChangeTone } from "../dashboard-home.utils";

const TONE: Record<ChangeTone, string> = {
  good: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]",
  bad: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]",
  flat: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
  none: "",
};

export type KpiCardProps = {
  label: string;
  value: string;
  /** Exact number when `value` is shortened ("1,24,800" for "1.2L"). */
  exact?: string;
  icon: LucideIcon;
  /** Icon tint, e.g. "text-emerald-500". */
  tone: string;
  change: number | null;
  unit?: "%" | "pts";
  lowerIsBetter?: boolean;
  /** Shown instead of a change ("Right now", "No earlier data"). */
  caption?: string;
  compareLabel: string;
  to?: string | null;
  loading?: boolean;
};

/** Figma "Stat card": label, big number, change pill "vs previous period". */
export function KpiCard({ label, value, exact, icon: Icon, tone, change, unit = "%", lowerIsBetter, caption, compareLabel, to, loading }: KpiCardProps) {
  const toneKey = changeTone(change, lowerIsBetter);
  const Arrow = toneKey === "flat" ? Minus : (change ?? 0) > 0 ? ArrowUpRight : ArrowDownRight;
  const direction = change == null ? "" : change > 0 ? "up" : change < 0 ? "down" : "no change";

  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className={cn("min-w-0 text-[13px] font-medium leading-tight", MUTED)}>{label}</p>
        <span className="grid size-7 shrink-0 place-items-center rounded-lg sm:size-8 bg-[var(--ky-bg-surface-sunken)]">
          <Icon className={cn("size-4", tone)} aria-hidden />
        </span>
      </div>
      {loading ? (
        <div className="mt-3 h-8 w-24 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" />
      ) : (
        <p
          className="mt-2 truncate text-[26px] font-semibold leading-8 tracking-tight text-[var(--ky-text)] tabular-nums"
          title={exact && exact !== value ? `${label}: ${exact}` : undefined}
        >
          {exact && exact !== value ? (
            <>
              <span aria-hidden>{value}</span>
              <span className="sr-only">{exact}</span>
            </>
          ) : (
            value
          )}
        </p>
      )}
      <div className="mt-3 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {loading ? (
          <span className="h-5 w-32 animate-pulse rounded-md bg-[var(--ky-bg-surface-sunken)]" />
        ) : change != null ? (
          <>
            <span className={cn("inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium tabular-nums", TONE[toneKey])}>
              <Arrow className="size-3.5" aria-hidden />
              {formatChange(change, unit)}
              <span className="sr-only"> {direction}</span>
            </span>
            <span className={MUTED}>{compareLabel}</span>
          </>
        ) : (
          <span className={MUTED}>{caption ?? "No earlier data to compare"}</span>
        )}
      </div>
    </>
  );

  const className = cn(CARD, "block min-w-0 p-4 sm:p-5");
  if (to) {
    return (
      <Link
        to={to}
        className={cn(
          className,
          "outline-none transition-colors hover:border-[var(--ky-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
        )}
      >
        {body}
      </Link>
    );
  }
  return <div className={className}>{body}</div>;
}
