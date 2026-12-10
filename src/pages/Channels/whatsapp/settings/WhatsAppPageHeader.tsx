import { ChevronLeft, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/**
 * Every Settings › WhatsApp page opens the same way (Figma N7): brand-tinted icon, "WHATSAPP"
 * label, title, one line, actions on the right. Form pages pass `back` instead: a "‹ Saved replies"
 * link above the title, and no label or description.
 */
export function WhatsAppPageHeader({
  icon: Icon,
  title,
  description,
  actions,
  back,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  actions?: ReactNode;
  back?: { to: string; label: string };
}) {
  return (
    <header className="mb-6">
      {back && (
        <Link
          to={back.to}
          className="mb-3 inline-flex items-center gap-1 rounded-md text-[13px] text-[var(--ky-text-secondary)] outline-none hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
        >
          <ChevronLeft className="size-4" aria-hidden /> {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className={`flex min-w-0 gap-3 ${back ? "items-center" : "items-start"}`}>
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            {!back && <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-primary-text)]">WhatsApp</p>}
            <h1 className="text-xl font-semibold leading-7 text-[var(--ky-text)]">{title}</h1>
            {description && <p className="mt-0.5 max-w-2xl text-sm text-[var(--ky-text-secondary)]">{description}</p>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export const WA_CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
export const WA_BUTTON =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3.5 text-sm font-medium text-[var(--ky-text)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-50";
export const WA_PRIMARY =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] outline-none transition-colors hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-50";
/** Soft red button (Disconnect, Delete) used before the action is confirmed. */
export const WA_DANGER_SOFT =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-[var(--ky-danger-bg)] px-4 text-sm font-medium text-[var(--ky-danger)] outline-none transition-colors hover:bg-[color-mix(in_oklab,var(--ky-danger)_18%,var(--ky-bg-surface))] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-50";
export const WA_DANGER =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-[var(--ky-danger)] px-4 text-sm font-semibold text-white outline-none transition-colors hover:bg-[color-mix(in_oklab,var(--ky-danger)_88%,black)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-60";
/** Table head row: sunken band, small grey labels. */
export const WA_THEAD = "border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] text-left text-xs text-[var(--ky-text-secondary)]";
export const WA_ICON_BUTTON =
  "inline-grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]";

/** Centred message inside a card: icon tile, title, one line, optional action (empty, error, no access). */
export function WhatsAppStateCard({
  icon: Icon,
  title,
  description,
  action,
  tone = "neutral",
  dashed,
  bare,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  tone?: "neutral" | "brand" | "warning";
  dashed?: boolean;
  /** No card border (when it already sits inside a card, e.g. under a table head). */
  bare?: boolean;
}) {
  const tile =
    tone === "brand"
      ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
      : tone === "warning"
        ? "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]"
        : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]";
  return (
    <div
      className={
        bare
          ? "flex flex-col items-center px-6 py-16 text-center"
          : `flex flex-col items-center rounded-2xl border bg-[var(--ky-bg-surface)] px-6 py-9 text-center ${dashed ? "border-dashed border-[var(--ky-border-strong,var(--ky-border))]" : "border-[var(--ky-border)]"}`
      }
    >
      <span className={`grid size-11 place-items-center rounded-xl ${tile}`} aria-hidden>
        <Icon className="size-5" />
      </span>
      <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">{title}</p>
      {description && <p className="mt-2 max-w-md text-sm leading-6 text-[var(--ky-text-secondary)]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
