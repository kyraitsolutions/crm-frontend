import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { PASSWORD_RULES, passwordScore } from "@/utils/password.utils";

const STRENGTH = [
  { label: "Too weak", bar: "bg-ky-danger", text: "text-ky-danger" },
  { label: "Weak", bar: "bg-ky-danger", text: "text-ky-danger" },
  { label: "Fair", bar: "bg-ky-warning", text: "text-ky-warning" },
  { label: "Good", bar: "bg-ky-success", text: "text-ky-success" },
  { label: "Strong", bar: "bg-ky-success", text: "text-ky-success" },
] as const;

/** Four-bar strength meter + live rule checklist (Figma "Create account"). */
export const PasswordStrength = ({ password }: { password: string }) => {
  const score = passwordScore(password);
  const strength = STRENGTH[score];

  return (
    <div className="flex flex-col gap-2.5" aria-live="polite">
      <div className="flex items-center justify-between text-xs leading-4">
        <span className="text-ky-text-secondary">Password strength</span>
        {password && <span className={cn("font-medium", strength.text)}>{strength.label}</span>}
      </div>

      <div className="grid grid-cols-4 gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((bar) => (
          <span key={bar} className="h-1 overflow-hidden rounded-full bg-ky-bg-surface-sunken">
            <span
              className={cn(
                "block h-full origin-left rounded-full transition-transform duration-300 ease-out",
                strength.bar,
                score >= bar ? "scale-x-100" : "scale-x-0",
              )}
            />
          </span>
        ))}
      </div>

      <ul className="flex flex-col gap-1.5">
        {PASSWORD_RULES.map((rule) => {
          const met = rule.test(password);
          return (
            <li
              key={rule.id}
              className={cn("flex items-center gap-2 text-xs leading-4 transition-colors", met ? "text-ky-text" : "text-ky-text-secondary")}
            >
              <Check
                aria-hidden
                strokeWidth={2.5}
                className={cn("size-3.5 transition-colors", met ? "text-ky-success" : "text-ky-border-strong")}
              />
              <span>
                {rule.label}
                <span className="sr-only">{met ? " (done)" : " (not yet)"}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
