import { BriefcaseBusiness, GripVertical, Plus, Star, X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useParams } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { STAGE_LABELS, useCareersEnabled, type TStage } from "./careers.api";

// Pieces shared by the careers screens.

export const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
export const INPUT =
  "h-10 w-full rounded-lg border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:border-[var(--ky-brand-500)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] aria-invalid:border-[var(--ky-danger)]";
export const LABEL = "text-sm font-medium text-[var(--ky-text)]";
export const HINT = "mt-1 text-xs text-[var(--ky-text-secondary)]";

export function PageHeader({ crumb, title, description, actions }: { crumb: string; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ky-primary-text)]">{crumb}</p>
        <h1 className="mt-1 text-xl font-semibold leading-7 text-[var(--ky-text)]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-[var(--ky-text-secondary)]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

const TONES = {
  success: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]",
  warning: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]",
  danger: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]",
  brand: "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]",
  info: "bg-[var(--ky-info-bg,var(--ky-primary-subtle))] text-[var(--ky-info,var(--ky-primary-text))]",
  neutral: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text)]",
  muted: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
} as const;
export type TTone = keyof typeof TONES;

export function Pill({ tone, children, className }: { tone: TTone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold", TONES[tone], className)}>{children}</span>;
}

export const STAGE_TONES: Record<TStage, TTone> = {
  new: "brand",
  reviewing: "info",
  shortlisted: "info",
  interview: "warning",
  offer: "warning",
  hired: "success",
  rejected: "muted",
};

export const StagePill = ({ stage }: { stage: TStage }) => <Pill tone={STAGE_TONES[stage]}>{STAGE_LABELS[stage]}</Pill>;

/** 1–5 stars. Read-only without onChange; clicking the current rating clears it. */
export function Stars({ value, onChange, size = "sm", label = "Rating" }: { value: number; onChange?: (value: number) => void; size?: "sm" | "md"; label?: string }) {
  const icon = size === "md" ? "size-5" : "size-3.5";
  if (!onChange) {
    if (!value) return <span className="text-xs text-[var(--ky-text-secondary)]">Not rated</span>;
    return (
      <span className="inline-flex items-center gap-0.5" aria-label={`${label}: ${value} of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} aria-hidden className={cn(icon, n <= value ? "fill-[var(--ky-warning)] text-[var(--ky-warning)]" : "text-[var(--ky-border-strong)]")} />
        ))}
      </span>
    );
  }
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(value === n ? 0 : n)}
          className="rounded p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
        >
          <Star aria-hidden className={cn(icon, n <= value ? "fill-[var(--ky-warning)] text-[var(--ky-warning)]" : "text-[var(--ky-border-strong)] hover:text-[var(--ky-warning)]")} />
        </button>
      ))}
    </div>
  );
}

/** A list of short lines (requirements, benefits…): one input per line, Enter adds the next. */
export function ListEditor({ id, label, hint, placeholder, value, onChange }: { id: string; label: string; hint?: string; placeholder: string; value: string[]; onChange: (value: string[]) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (index: number) => requestAnimationFrame(() => refs.current[index]?.focus());
  const rows = value.length ? value : [""];
  const set = (index: number, text: string) => onChange(rows.map((row, i) => (i === index ? text : row)));
  const add = (after: number) => {
    onChange([...rows.slice(0, after + 1), "", ...rows.slice(after + 1)]);
    focus(after + 1);
  };
  const remove = (index: number) => {
    const next = rows.filter((_, i) => i !== index);
    onChange(next);
    focus(Math.max(0, index - 1));
  };
  return (
    <fieldset className="min-w-0">
      <legend className={LABEL}>{label}</legend>
      {hint && <p className={HINT}>{hint}</p>}
      <ul className="mt-2 space-y-2">
        {rows.map((row, index) => (
          <li key={index} className="flex items-center gap-2">
            <GripVertical aria-hidden className="size-4 shrink-0 text-[var(--ky-text-disabled,var(--ky-text-secondary))]" />
            <input
              ref={(el) => {
                refs.current[index] = el;
              }}
              id={index === 0 ? id : undefined}
              aria-label={`${label}, line ${index + 1}`}
              className={INPUT}
              value={row}
              maxLength={300}
              placeholder={index === 0 ? placeholder : ""}
              onChange={(e) => set(index, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add(index);
                } else if (e.key === "Backspace" && !row && rows.length > 1) {
                  e.preventDefault();
                  remove(index);
                }
              }}
            />
            <button
              type="button"
              aria-label={`Remove line ${index + 1}`}
              disabled={rows.length === 1 && !row}
              onClick={() => (rows.length === 1 ? onChange([]) : remove(index))}
              className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-danger)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-40"
            >
              <X className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => add(rows.length - 1)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ky-primary-text)] outline-none hover:underline focus-visible:underline">
        <Plus className="size-4" /> Add a line
      </button>
    </fieldset>
  );
}

/** Shows the page only in the workspace that has careers switched on. */
export function CareersGate({ children }: { children: ReactNode }) {
  const { accountId = "" } = useParams();
  const enabled = useCareersEnabled(accountId);
  if (enabled === undefined) {
    return (
      <div className="px-4 py-5 sm:px-6" aria-busy>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
      </div>
    );
  }
  if (!enabled) {
    return (
      <div className="px-4 py-5 sm:px-6">
        <div className={cn(CARD, "flex flex-col items-center px-6 py-16 text-center")}>
          <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <BriefcaseBusiness className="size-6" />
          </span>
          <p className="mt-3 text-base font-semibold text-[var(--ky-text)]">Careers isn't available in this workspace</p>
          <p className="mt-1 max-w-sm text-sm text-[var(--ky-text-secondary)]">Careers lets you post jobs on your website and manage applicants here. Contact Kyra support to have it switched on for this workspace.</p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
