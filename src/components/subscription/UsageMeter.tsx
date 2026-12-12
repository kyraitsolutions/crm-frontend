interface UsageMeterProps {
  label: string;
  used?: number;
  limit?: number;
}

/** One usage row: label, "used / limit" and a progress bar. A negative limit means unlimited. */
export function UsageMeter({ label, used = 0, limit = 0 }: UsageMeterProps) {
  const unlimited = limit < 0;
  const max = unlimited ? used : limit;
  const percent = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  const tone =
    percent >= 100 ? "bg-[var(--ky-danger)]" : percent >= 85 ? "bg-[var(--ky-warning)]" : "bg-[var(--ky-brand-solid)]";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-[var(--ky-text)]">{label}</span>
        <span className="tabular-nums text-[var(--ky-text-secondary)]">
          {used.toLocaleString()} / {unlimited ? "Unlimited" : limit.toLocaleString()}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={unlimited ? 0 : percent}
        className="h-2 overflow-hidden rounded-full bg-[var(--ky-border)]"
      >
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${unlimited ? 0 : percent}%` }} />
      </div>
    </div>
  );
}
