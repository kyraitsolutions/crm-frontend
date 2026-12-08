import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ConfigurationItem } from "@/pages/Settings/configuration/store/configuration.store";

import { isLostStage, stageIndexOf } from "./lead-detail.utils";

interface LeadStageBarProps {
  stages: ConfigurationItem[];
  stage?: string;
  canEdit: boolean;
  saving: boolean;
  onChange: (key: string) => void;
}

function segmentClass(index: number, current: number, lost: boolean) {
  const active = index === current;
  if (active) return lost ? "bg-[var(--ky-danger)]" : "bg-[var(--ky-brand-solid)]";
  if (current >= 0 && index < current && !lost) return "bg-[var(--ky-primary-subtle-border)]";
  return "bg-[var(--ky-bg-surface-sunken)] ring-1 ring-inset ring-[var(--ky-border)]";
}

/**
 * Figma "Stage and actions": one segment per configured stage. Stages before the
 * current one are filled, the current one is highlighted; clicking a segment moves
 * the lead there (when the user may edit leads).
 *
 * Phones get a thin progress bar with "3 of 6" and a stage picker instead: six labelled
 * segments don't fit in 360px and would be too small to tap.
 */
const LeadStageBar = ({ stages, stage, canEdit, saving, onChange }: LeadStageBarProps) => {
  const current = stageIndexOf(stages, stage);
  const lost = isLostStage(stages[current]);

  if (!stages.length) return null;

  return (
    <>
      {/* Phones */}
      <div className="sm:hidden">
        <div aria-hidden className="flex gap-1">
          {stages.map((item, index) => (
            <span key={item._id || item.key} className={cn("h-1.5 flex-1 rounded-full", segmentClass(index, current, lost))} />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs text-[var(--ky-text-secondary)]">
            {current >= 0 ? `Step ${current + 1} of ${stages.length}` : `${stages.length} stages`}
          </p>
          {canEdit ? (
            <Select value={current >= 0 ? stages[current].key : undefined} disabled={saving} onValueChange={onChange}>
              <SelectTrigger aria-label="Change stage" className="h-9 w-44 text-sm">
                <SelectValue placeholder="Choose a stage" />
              </SelectTrigger>
              <SelectContent>
                {stages.map((item) => (
                  <SelectItem key={item._id || item.key} value={item.key}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className={cn("text-sm font-semibold", lost ? "text-[var(--ky-danger)]" : "text-[var(--ky-primary-text)]")}>
              {current >= 0 ? stages[current].label : "No stage"}
            </p>
          )}
        </div>
      </div>

      {/* Tablet and desktop */}
      <ol aria-label="Lead stage" className="hidden gap-2 sm:grid" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}>
        {stages.map((item, index) => {
          const done = current >= 0 && index < current && !lost;
          const active = index === current;
          return (
            <li key={item._id || item.key} className="min-w-0">
              <button
                type="button"
                disabled={!canEdit || saving || active}
                onClick={() => onChange(item.key)}
                aria-current={active ? "step" : undefined}
                title={canEdit && !active ? `Move to ${item.label}` : item.label}
                className={cn(
                  "flex w-full min-w-0 flex-col gap-2 rounded-lg px-1 py-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-default",
                  canEdit && !active && "hover:bg-[var(--ky-bg-surface-sunken)]",
                )}
              >
                <span className={cn("block h-1.5 w-full rounded-full transition-colors", segmentClass(index, current, lost))} />
                <span
                  className={cn(
                    "flex min-w-0 items-center gap-1 text-xs",
                    active
                      ? lost
                        ? "font-semibold text-[var(--ky-danger)]"
                        : "font-semibold text-[var(--ky-primary-text)]"
                      : "text-[var(--ky-text-secondary)]",
                  )}
                >
                  {done && <Check className="size-3 shrink-0" aria-hidden />}
                  <span className="truncate">{item.label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
};

export default LeadStageBar;
