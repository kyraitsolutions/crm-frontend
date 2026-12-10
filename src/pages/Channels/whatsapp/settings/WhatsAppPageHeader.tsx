import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Every Settings › WhatsApp page opens the same way: section label, title, one line, actions. */
export function WhatsAppPageHeader({ icon: Icon, title, description, actions }: { icon: LucideIcon; title: string; description: string; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--ky-success)_16%,var(--ky-bg-surface))] text-[var(--ky-success)]" aria-hidden>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-primary-text)]">WhatsApp</p>
          <h1 className="mt-0.5 text-xl font-semibold leading-7 text-[var(--ky-text)]">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--ky-text-secondary)]">{description}</p>
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export const WA_CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
export const WA_BUTTON =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3.5 text-sm font-medium text-[var(--ky-text)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-50";
export const WA_PRIMARY =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] outline-none transition-colors hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-50";
