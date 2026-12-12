import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export const fieldLabel = "text-xs font-medium text-[var(--ky-text-secondary)]";
export const fieldHint = "text-xs leading-5 text-[var(--ky-text-secondary)]";
export const studioRow =
  "rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] transition-colors hover:border-primary/25";

const StudioSection = ({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}) => (
  <section
    className={cn(
      "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-5 shadow-[var(--ky-shadow-xs)]",
      className,
    )}
  >
    <div className={cn("flex items-start justify-between gap-4", children ? "mb-5" : "")}>
      <div className="min-w-0 space-y-1">
        <h2 className="text-[15px] font-semibold tracking-tight text-[var(--ky-text)]">{title}</h2>
        {description ? (
          <p className="max-w-2xl text-xs leading-5 text-[var(--ky-text-secondary)]">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
    {children}
  </section>
);

export default StudioSection;
