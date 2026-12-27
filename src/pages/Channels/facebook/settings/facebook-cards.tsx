import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";
import { WA_CARD } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";

import { MUTED } from "./facebook-ui";

// Cards shared by Facebook › Overview and the Ads pages: stat tiles, change against the previous
// period, card titles with a "see all" link, and the 7 / 30 / 90 days switch.

export function Change({ value, inverse = false }: { value: number | null; /** Lower is better (cost per lead). */ inverse?: boolean }) {
  if (value === null) return <span className={cn("text-xs", MUTED)}>Nothing to compare yet</span>;
  const flat = Math.abs(value) < 0.05;
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  const good = inverse ? value < 0 : value > 0;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
          flat
            ? "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]"
            : good
              ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]"
              : "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]",
        )}
      >
        <Icon className="size-3" aria-hidden />
        {Math.abs(value).toLocaleString(undefined, { maximumFractionDigits: 1 })}%
      </span>
      <span className={MUTED}>vs previous period</span>
    </span>
  );
}

export function Tile({ icon: Icon, label, value, foot, tone }: { icon: LucideIcon; label: string; value: string; foot?: ReactNode; tone?: "warning" | "danger" }) {
  return (
    <div
      className={cn(
        WA_CARD,
        "flex min-w-0 flex-col gap-2 p-4 sm:p-5",
        tone === "warning" && "border-[var(--ky-warning)]/40",
        tone === "danger" && "border-[var(--ky-danger)]/40",
      )}
    >
      <p className={cn("flex items-center gap-2 text-[13px] font-medium", MUTED)}>
        <Icon className="size-4" aria-hidden /> {label}
      </p>
      <p className="truncate text-2xl font-semibold tabular-nums leading-8 text-[var(--ky-text)]">{value}</p>
      {foot}
    </div>
  );
}

export function CardTitle({ id, icon: Icon, title, action }: { id: string; icon: LucideIcon; title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--ky-border)] px-5 py-4">
      <h2 id={id} className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
        <Icon className={cn("size-4", MUTED)} aria-hidden /> {title}
      </h2>
      {action}
    </div>
  );
}

export function SeeAll({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-0.5 rounded-md text-[13px] font-medium text-[var(--ky-primary-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
      {label} <ChevronRight className="size-3.5" aria-hidden />
    </Link>
  );
}

export const PERIODS = [7, 30, 90] as const;
export type TPeriod = (typeof PERIODS)[number];

export function PeriodPicker({ value, onChange }: { value: TPeriod; onChange: (period: TPeriod) => void }) {
  return (
    <div role="radiogroup" aria-label="Period" className="inline-flex rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0.5">
      {PERIODS.map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={value === p}
          onClick={() => onChange(p)}
          className={cn(
            "h-8 rounded-[10px] px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
            value === p ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
          )}
        >
          {p} days
        </button>
      ))}
    </div>
  );
}
