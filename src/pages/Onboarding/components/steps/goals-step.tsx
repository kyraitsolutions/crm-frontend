import { Target } from "lucide-react";
import { KyraCheckboxBox } from "@/components/kyra";
import { cn } from "@/lib/utils";
import { GOALS, type TGoal } from "../../utils/onboarding-options";
import { StepHeading } from "../onboarding-layout";
import { CARD_GRID } from "./step-types";

// Figma 03 · Workspace goals. Multi-select cards: a hidden native checkbox per card,
// shown with the same box as sign-in / sign-up (KyraCheckboxBox).
export const GoalsStep = ({ value, onChange, disabled }: { value: TGoal[]; onChange: (goals: TGoal[]) => void; disabled?: boolean }) => {
  const toggle = (goal: TGoal) => onChange(value.includes(goal) ? value.filter((g) => g !== goal) : [...value, goal]);

  return (
    <div className="flex flex-col gap-[22px]">
      <StepHeading section="Your goals" overline="Step 3 of 4" title="What will you use Kyra for?" description="Select all that apply." icon={Target} />
      <fieldset className={CARD_GRID} disabled={disabled}>
        <legend className="sr-only">Workspace goals</legend>
        {GOALS.map(({ value: goal, title, description, icon: Icon }) => {
          const checked = value.includes(goal);
          return (
            <label
              key={goal}
              className={cn(
                "group flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 transition-colors",
                "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ky-ring",
                checked ? "border-ky-primary-subtle-border bg-ky-primary-subtle" : "border-ky-border bg-ky-bg-surface hover:border-ky-border-strong",
              )}
            >
              <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggle(goal)} />
              <span
                aria-hidden
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-ky-md text-ky-primary-hover",
                  checked ? "bg-ky-bg-surface" : "bg-ky-bg-surface-sunken",
                )}
              >
                <Icon className="size-[18px]" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-sm font-medium leading-5 text-ky-text">{title}</span>
                <span className="text-xs leading-4 text-ky-text-secondary">{description}</span>
              </span>
              <KyraCheckboxBox checked={checked} className="mx-2" />
            </label>
          );
        })}
      </fieldset>
    </div>
  );
};
