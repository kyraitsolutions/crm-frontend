import {
  CalendarClock,
  ChevronDown,
  Sun,
  Sunrise,
  CalendarDays,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { KyraDateTimePicker } from "@/components/kyra/date-time/kyra-date-time-picker";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { KyraButton } from "@/components/kyra";
import { cn } from "@/lib/utils";

// "Schedule send" from the arrow next to Send (Gmail-style presets + pick a date and time).

const at = (base: Date, addDays: number, hour: number) =>
  new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + addDays,
    hour,
    0,
    0,
    0,
  );

export function schedulePresets(now = new Date()) {
  const daysToMonday = (8 - now.getDay()) % 7 || 7;
  const list: { id: string; label: string; when: Date; icon: ReactNode }[] = [
    {
      id: "tomorrow-am",
      label: "Tomorrow morning",
      when: at(now, 1, 8),
      icon: <Sunrise aria-hidden />,
    },
    {
      id: "tomorrow-pm",
      label: "Tomorrow afternoon",
      when: at(now, 1, 13),
      icon: <Sun aria-hidden />,
    },
  ];
  // Monday morning, unless tomorrow already is Monday.
  if (daysToMonday > 1)
    list.push({
      id: "monday-am",
      label: "Monday morning",
      when: at(now, daysToMonday, 8),
      icon: <CalendarDays aria-hidden />,
    });
  return list;
}

export const formatWhen = (d: Date) =>
  d.toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

const ITEM =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-[var(--ky-text)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:bg-[var(--ky-bg-surface-sunken)] [&_svg]:size-4 [&_svg]:text-[var(--ky-text-secondary)]";

export function ScheduleMenu({
  onSchedule,
  disabled,
}: {
  onSchedule: (when: Date) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [custom, setCustom] = useState<Date | null>(null);
  const now = new Date();
  const min = new Date(now.getTime() + 5 * 60_000);
  const max = new Date(now.getTime() + 30 * 86_400_000);
  const customOk = !!custom && custom >= min && custom <= max;

  const choose = (when: Date) => {
    setOpen(false);
    setPicking(false);
    onSchedule(when);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setPicking(false);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label="Schedule send"
          title="Schedule send"
          className="grid h-10 w-9 place-items-center rounded-r-xl border-l border-white/25 bg-[var(--ky-brand-solid)] text-[var(--ky-brand-on-solid)] outline-none transition-colors hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-50"
        >
          <ChevronDown className="size-4" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="top"
        sideOffset={8}
        className={cn(
          "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-2 text-[var(--ky-text)]",
          picking ? "w-[340px]" : "w-72",
        )}
      >
        {!picking ? (
          <div role="menu" aria-label="Schedule send">
            <p className="px-3 pb-1 pt-1.5 text-xs font-medium text-[var(--ky-text-secondary)]">
              Schedule send
            </p>
            {schedulePresets(now).map((p) => (
              <button
                key={p.id}
                type="button"
                role="menuitem"
                onClick={() => choose(p.when)}
                className={ITEM}
              >
                {p.icon}
                <span className="flex-1">{p.label}</span>
                <span className="text-xs text-[var(--ky-text-secondary)]">
                  {formatWhen(p.when)}
                </span>
              </button>
            ))}
            <div className="my-1 border-t border-[var(--ky-border)]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => setPicking(true)}
              className={ITEM}
            >
              <CalendarClock aria-hidden />
              <span className="flex-1">Pick date &amp; time</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-3 p-1">
            <p className="text-sm font-medium">Pick date &amp; time</p>
            <KyraDateTimePicker
              value={custom}
              onChange={setCustom}
              min={min}
              minuteStep={15}
            />
            {custom && !customOk && (
              <p className="text-xs text-[var(--ky-danger)]">
                Pick a time between 5 minutes and 30 days from now.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <KyraButton
                variant="ghost"
                size="sm"
                onClick={() => setPicking(false)}
              >
                Back
              </KyraButton>
              <KyraButton
                size="sm"
                disabled={!customOk}
                onClick={() => custom && choose(custom)}
              >
                Schedule send
              </KyraButton>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
