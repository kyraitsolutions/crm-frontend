import React from "react";
import { Check } from "lucide-react";

export type WizardStepKey = "setup" | "edit" | "review";

const STEPS: { key: WizardStepKey; label: string }[] = [
  { key: "setup", label: "Set up template" },
  { key: "edit", label: "Edit template" },
  { key: "review", label: "Submit for Review" },
];

interface TemplateStepIndicatorProps {
  currentStep: WizardStepKey;
}

export const TemplateStepIndicator: React.FC<TemplateStepIndicatorProps> = ({
  currentStep,
}) => {
  const currentIndex = STEPS.findIndex((s) => s.key === currentStep);

  return (
    <ol aria-label="Steps" className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {STEPS.map((step, i) => {
        const isActive = i === currentIndex;
        const isDone = i < currentIndex;

        return (
          <React.Fragment key={step.key}>
            <li className="flex items-center gap-2" aria-current={isActive ? "step" : undefined}>
              {/* Same tokens for every state: done = brand fill + tick, current = brand ring + dot. */}
              <span
                className={`grid size-5 shrink-0 place-items-center rounded-full border transition-colors ${
                  isDone
                    ? "border-[var(--ky-brand-solid)] bg-[var(--ky-brand-solid)] text-[var(--ky-brand-on-solid)]"
                    : isActive
                      ? "border-[var(--ky-brand-solid)] bg-[var(--ky-bg-surface)]"
                      : "border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)]"
                }`}
              >
                {isDone && <Check className="size-3" strokeWidth={3} aria-hidden />}
                {isActive && <span className="size-2 rounded-full bg-[var(--ky-brand-solid)]" />}
              </span>
              <span className={`text-sm ${isActive ? "font-semibold text-[var(--ky-text)]" : "text-[var(--ky-text-secondary)]"}`}>
                {step.label}
                {isDone && <span className="sr-only"> (done)</span>}
              </span>
            </li>

            {i < STEPS.length - 1 && <li aria-hidden className={`h-px w-8 ${isDone ? "bg-[var(--ky-brand-solid)]" : "bg-[var(--ky-border)]"}`} />}
          </React.Fragment>
        );
      })}
    </ol>
  );
};
