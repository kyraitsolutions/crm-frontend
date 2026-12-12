import { ArrowRight, Contact, MessagesSquare, UserRound } from "lucide-react";
import React, { useMemo } from "react";

import { KyraButton } from "@/components/kyra";
import { cn } from "@/lib/utils";
import { TRIGGER_OPTIONS, type TriggerOption } from "../../constants/automation.constants";
import type { TriggerType } from "../../store/automation.store";

interface SelectTriggerStepProps {
  selectedTrigger: TriggerType | null;
  onSelect: (trigger: TriggerType) => void;
  onNext: () => void;
}

const GROUP_ICONS = { Lead: UserRound, Conversation: MessagesSquare, Contact } as const;

export const StepTitle = ({ title, description }: { title: string; description: string }) => (
  <div className="mb-4">
    <h3 className="text-[15px] font-semibold text-[var(--ky-text)]">{title}</h3>
    <p className="mt-0.5 text-sm text-[var(--ky-text-secondary)]">{description}</p>
  </div>
);

/** Shared footer: Back on the left, the next step on the right. */
export const StepFooter = ({ onBack, children }: { onBack?: () => void; children: React.ReactNode }) => (
  <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--ky-border)] pt-4">
    {onBack ? (
      <KyraButton variant="secondary" onClick={onBack}>
        Back
      </KyraButton>
    ) : (
      <span />
    )}
    <div className="flex items-center gap-2">{children}</div>
  </div>
);

const SelectTriggerStep: React.FC<SelectTriggerStepProps> = ({ selectedTrigger, onSelect, onNext }) => {
  const grouped = useMemo(() => {
    const map = new Map<TriggerOption["group"], TriggerOption[]>();
    for (const option of TRIGGER_OPTIONS) map.set(option.group, [...(map.get(option.group) ?? []), option]);
    return [...map.entries()];
  }, []);

  return (
    <div>
      <StepTitle title="Choose a trigger" description="The event that starts this automation." />

      <div role="radiogroup" aria-label="Trigger" className="space-y-5">
        {grouped.map(([group, options]) => {
          const Icon = GROUP_ICONS[group];
          return (
            <div key={group}>
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-text-secondary)]">
                <Icon className="size-3.5" aria-hidden /> {group}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {options.map((option) => {
                  const selected = selectedTrigger === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onSelect(option.value)}
                      onDoubleClick={() => {
                        onSelect(option.value);
                        onNext();
                      }}
                      className={cn(
                        "flex items-start gap-3 rounded-xl border px-4 py-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                        selected
                          ? "border-[var(--ky-primary)] bg-[var(--ky-primary-subtle)]"
                          : "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] hover:border-[var(--ky-primary-subtle-border)] hover:bg-[var(--ky-bg-surface-sunken)]",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2", selected ? "border-[var(--ky-primary)]" : "border-[var(--ky-border-strong)]")}
                      >
                        {selected && <span className="size-2 rounded-full bg-[var(--ky-primary)]" />}
                      </span>
                      <span className="min-w-0">
                        <span className={cn("block text-sm font-medium", selected ? "text-[var(--ky-primary-text)]" : "text-[var(--ky-text)]")}>{option.label}</span>
                        <span className="mt-0.5 block text-xs text-[var(--ky-text-secondary)]">{option.description}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <StepFooter>
        <KyraButton onClick={onNext} disabled={!selectedTrigger}>
          Next <ArrowRight className="size-4" aria-hidden />
        </KyraButton>
      </StepFooter>
    </div>
  );
};

export default SelectTriggerStep;
