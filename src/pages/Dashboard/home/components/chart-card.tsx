import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { CARD, CARD_TITLE, MUTED } from "../dashboard-home.utils";

/** Card frame shared by the four charts: title row, optional headline number, body. */
export function ChartCard({
  title,
  icon: Icon,
  headline,
  hint,
  action,
  children,
  className,
  dimmed,
}: {
  title: string;
  icon: LucideIcon;
  headline?: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  dimmed?: boolean;
}) {
  return (
    <section
      aria-label={title}
      className={cn(CARD, "flex min-w-0 flex-col p-4 transition-opacity sm:p-5", dimmed && "opacity-60", className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <h2 className={cn(CARD_TITLE, "flex items-center gap-2")}>
          <Icon className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
          {title}
        </h2>
        {action}
      </div>
      {headline && <div className="mt-2">{headline}</div>}
      {hint && <p className={cn("mt-1 text-xs", MUTED)}>{hint}</p>}
      <div className="mt-4 flex flex-1 flex-col">{children}</div>
    </section>
  );
}

export function ChartEmpty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="grid h-full min-h-40 place-items-center rounded-xl border border-dashed border-[var(--ky-border)] px-4 py-8 text-center">
      <div>
        <Icon className="mx-auto size-5 text-[var(--ky-text-secondary)]" aria-hidden />
        <p className={cn("mt-2 text-sm", MUTED)}>{text}</p>
      </div>
    </div>
  );
}
