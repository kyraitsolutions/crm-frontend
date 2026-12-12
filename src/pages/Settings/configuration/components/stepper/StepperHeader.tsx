import { Check } from "lucide-react";
import React from "react";

import { cn } from "@/lib/utils";
import { STEPS } from "../../constants/automation.constants";

interface StepperHeaderProps {
  currentStep: number;
  onStepClick?: (step: number) => void;
}

/** Trigger → Conditions → Actions → Review. Finished steps can be reopened. */
const StepperHeader: React.FC<StepperHeaderProps> = ({ currentStep, onStepClick }) => (
  <ol className="mb-6 flex items-start" aria-label="Steps">
    {STEPS.map((step, index) => {
      const done = currentStep > step.id;
      const active = currentStep === step.id;
      return (
        <li key={step.id} className={cn("flex min-w-0 items-start", index < STEPS.length - 1 && "flex-1")}>
          <button
            type="button"
            onClick={() => done && onStepClick?.(step.id)}
            disabled={!done}
            aria-current={active ? "step" : undefined}
            className="group flex min-w-0 flex-col items-center gap-1.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-default"
          >
            <span
              className={cn(
                "grid size-8 place-items-center rounded-full text-sm font-semibold transition-colors",
                done && "bg-[var(--ky-primary)] text-[var(--ky-primary-foreground)] group-hover:bg-[var(--ky-primary-hover)]",
                active && "bg-[var(--ky-primary)] text-[var(--ky-primary-foreground)] ring-4 ring-[var(--ky-primary-subtle)]",
                !done && !active && "border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] text-[var(--ky-text-secondary)]",
              )}
            >
              {done ? <Check className="size-4" aria-hidden /> : step.id}
            </span>
            <span className={cn("hidden whitespace-nowrap text-xs font-medium sm:block", active || done ? "text-[var(--ky-text)]" : "text-[var(--ky-text-secondary)]")}>{step.label}</span>
          </button>
          {index < STEPS.length - 1 && <span aria-hidden className={cn("mx-2 mt-4 h-0.5 flex-1 rounded-full", done ? "bg-[var(--ky-primary)]" : "bg-[var(--ky-border)]")} />}
        </li>
      );
    })}
  </ol>
);

export default StepperHeader;
