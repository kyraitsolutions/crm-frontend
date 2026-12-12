import {
  CalendarClock,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleOff,
  CirclePause,
  CircleX,
  Clock,
  Loader2,
  RefreshCw,
  Send,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { KyraButton } from "@/components/kyra";
import { cn } from "@/lib/utils";

/** Building blocks for the Email marketing screens (Figma N8), on the --ky-* tokens. */

export const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
export const MUTED = "text-[var(--ky-text-secondary)]";
export const CARD_TITLE = "text-[15px] font-semibold text-[var(--ky-text)]";
export const INPUT =
  "h-10 w-full rounded-[10px] border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-3 text-sm text-[var(--ky-text)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--ky-text-secondary)] focus-visible:border-[var(--ky-brand-solid)] focus-visible:ring-[3px] focus-visible:ring-[var(--ky-ring)] aria-invalid:border-[var(--ky-danger)] disabled:opacity-60";
export const DIALOG =
  "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] [&_[data-slot=dialog-description]]:text-[var(--ky-text-secondary)]";

const nf = new Intl.NumberFormat("en-IN");
export const num = (n: number | null | undefined) => (n == null ? "—" : nf.format(n));
export const pct = (n: number | null | undefined) => (n == null ? "—" : `${Number(n.toFixed(1))}%`);
export const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
export const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");

export function EmailPage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("min-h-full bg-[var(--ky-bg-canvas)] px-4 py-6 sm:px-6 lg:px-8", className)}>{children}</div>;
}

/** "MARKETING" eyebrow, title with icon, one line under it, actions on the right. */
export function PageHeader({
  title,
  icon: Icon,
  description,
  actions,
  eyebrow = "Email marketing",
  back,
}: {
  title: ReactNode;
  icon?: LucideIcon;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: string;
  back?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back}
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">{eyebrow}</p>
        <h1 className="mt-1 flex min-w-0 items-center gap-2 text-xl font-semibold text-[var(--ky-text)]">
          {Icon && <Icon className="size-5 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />}
          <span className="truncate">{title}</span>
        </h1>
        {description && <p className={cn("mt-1 text-sm", MUTED)}>{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>}
    </div>
  );
}

export function Card({ title, icon: Icon, action, children, className, bodyClassName, id }: { title?: ReactNode; icon?: LucideIcon; action?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string; id?: string }) {
  return (
    <section id={id} aria-label={typeof title === "string" ? title : undefined} className={cn(CARD, "min-w-0", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
          <h2 className={cn(CARD_TITLE, "flex min-w-0 items-center gap-2")}>
            {Icon && <Icon className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />}
            <span className="truncate">{title}</span>
          </h2>
          {action}
        </div>
      )}
      <div className={cn("p-4 sm:p-5", title && "pt-3 sm:pt-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon: Icon, title, text, action, className }: { icon: LucideIcon; title: string; text?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("grid place-items-center rounded-2xl border border-dashed border-[var(--ky-border)] px-6 py-12 text-center", className)}>
      <div className="max-w-sm">
        <span className="mx-auto grid size-11 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
          <Icon className="size-5" aria-hidden />
        </span>
        <p className="mt-3 text-[15px] font-semibold text-[var(--ky-text)]">{title}</p>
        {text && <p className={cn("mt-1 text-sm", MUTED)}>{text}</p>}
        {action && <div className="mt-4 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}

export function ErrorBanner({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div role="alert" className={cn(CARD, "flex flex-wrap items-center gap-3 border-[var(--ky-danger)] p-4")}>
      <CircleAlert className="size-5 shrink-0 text-[var(--ky-danger)]" aria-hidden />
      <p className="flex-1 text-sm text-[var(--ky-text)]">{text}</p>
      {onRetry && (
        <KyraButton size="sm" variant="secondary" onClick={onRetry}>
          <RefreshCw aria-hidden /> Try again
        </KyraButton>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-[var(--ky-bg-surface-sunken)]", className)} />;
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <p className={cn("flex items-center gap-2 text-sm", MUTED)} role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden /> {label}…
    </p>
  );
}

/** 7D / 30D / 90D buttons. */
export function RangeToggle<T extends string>({ value, options, onChange, label }: { value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 rounded-md px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
            value === o.value ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "brand";
const TONE: Record<Tone, string> = {
  neutral: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
  info: "bg-[var(--ky-info-bg)] text-[var(--ky-info)]",
  success: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]",
  warning: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]",
  danger: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]",
  brand: "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]",
};

export function Pill({ tone = "neutral", icon: Icon, children, className }: { tone?: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONE[tone], className)}>
      {Icon && <Icon className="size-3.5" aria-hidden />}
      {children}
    </span>
  );
}

const CAMPAIGN_STATUS: Record<string, { label: string; tone: Tone; icon: LucideIcon }> = {
  DRAFT: { label: "Draft", tone: "neutral", icon: CircleDashed },
  SCHEDULED: { label: "Scheduled", tone: "info", icon: CalendarClock },
  QUEUED: { label: "Queued", tone: "info", icon: Clock },
  SENDING: { label: "Sending", tone: "brand", icon: Send },
  COMPLETED: { label: "Sent", tone: "success", icon: CircleCheck },
  PAUSED: { label: "Paused", tone: "warning", icon: CirclePause },
  CANCELED: { label: "Cancelled", tone: "neutral", icon: CircleOff },
  FAILED: { label: "Failed", tone: "danger", icon: CircleX },
};

export function CampaignStatus({ status }: { status: string }) {
  const s = CAMPAIGN_STATUS[status] ?? { label: status, tone: "neutral" as Tone, icon: CircleDashed };
  return (
    <Pill tone={s.tone} icon={s.icon}>
      {s.label}
    </Pill>
  );
}

export const campaignStatusLabel = (status: string) => CAMPAIGN_STATUS[status]?.label ?? status;

/** Small bar with a value and a label ("Opened 343 · 35%"). */
export function MeterRow({ label, value, percent, tone = "var(--ky-brand-solid)", hint }: { label: ReactNode; value: ReactNode; percent: number; tone?: string; hint?: ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-[var(--ky-text)]">{label}</span>
        <span className="shrink-0 tabular-nums text-[var(--ky-text)]">
          {value}
          {hint && <span className={cn("ml-1.5 text-xs", MUTED)}>{hint}</span>}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]" aria-hidden>
        <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: tone }} />
      </div>
    </div>
  );
}

/** Group colours are stored by name; these are the swatches (same in light and dark). */
export const GROUP_COLOR: Record<string, string> = { rose: "#f43f5e", violet: "#8b5cf6", sky: "#0ea5e9", emerald: "#10b981", amber: "#f59e0b", slate: "#64748b" };
export const GROUP_COLORS = Object.keys(GROUP_COLOR);
export const groupColor = (name?: string) => GROUP_COLOR[name ?? ""] ?? GROUP_COLOR.slate;

/** Verification status of one address, in words people understand. */
export const VERIFY_STATUS: Record<string, { label: string; tone: Tone; hint: string }> = {
  valid: { label: "Working", tone: "success", hint: "The domain accepts email and the address looks real." },
  risky: { label: "Risky", tone: "warning", hint: "Might work: shared inboxes (info@, sales@) or a domain that accepts anything." },
  invalid: { label: "Not working", tone: "danger", hint: "Bounced before, typo, disposable, or the domain can't receive email." },
  unknown: { label: "Unknown", tone: "neutral", hint: "The domain didn't answer. Try the check again later." },
  unchecked: { label: "Not checked", tone: "neutral", hint: "Run Check addresses to find out." },
};
export function VerifyPill({ status }: { status: string }) {
  const s = VERIFY_STATUS[status] ?? VERIFY_STATUS.unchecked;
  return (
    <Pill tone={s.tone} className="cursor-help">
      <span title={s.hint}>{s.label}</span>
    </Pill>
  );
}
