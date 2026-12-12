import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";

import eyeIcon from "@/assets/auth/eye.svg";
import { KyraFieldLabel, type TRequirement } from "@/components/kyra/kyra-field-label";
import { kyraInputClass } from "@/components/kyra/kyra-field-styles";
import { cn } from "@/lib/utils";

/** Kept for existing imports; same as `kyraInputClass`. */
export const authInputClass = kyraInputClass;

type TAuthFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  /** Rendered to the right of the input, e.g. <PasswordToggle />. */
  trailing?: ReactNode;
  /** Shows "*" or "(optional)" next to the label. Sign-in forms leave it unset. */
  requirement?: TRequirement;
  /** Small icon inside the input, on the left. */
  icon?: ReactNode;
};

/** Label + input + optional trailing control + error text (wired with aria-describedby). */
export const AuthField = forwardRef<HTMLInputElement, TAuthFieldProps>(({ label, error, trailing, requirement, icon, id, className, ...props }, ref) => (
  <div className="flex flex-col gap-1.5">
    <KyraFieldLabel htmlFor={id} label={label} requirement={requirement} />
    <div className="flex items-center gap-2">
      <div className="relative min-w-0 flex-1">
        {icon && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ky-text-secondary [&_svg]:size-4">
            {icon}
          </span>
        )}
        <input
          ref={ref}
          id={id}
          aria-invalid={!!error || undefined}
          aria-required={requirement === "required" || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(authInputClass, icon && "pl-9", className)}
          {...props}
        />
      </div>
      {trailing}
    </div>
    {error && (
      <p id={`${id}-error`} className="text-xs leading-4 text-ky-danger">
        {error}
      </p>
    )}
  </div>
));
AuthField.displayName = "AuthField";

/** Eye + "Show"/"Hide" next to a password field. */
export const PasswordToggle = ({ shown, onToggle }: { shown: boolean; onToggle: () => void }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={shown ? "Hide password" : "Show password"}
    aria-pressed={shown}
    className="flex shrink-0 items-center gap-[5px] rounded-ky-sm text-xs leading-4 text-ky-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
  >
    <img src={eyeIcon} alt="" width={18} height={18} className="size-[18px]" />
    {shown ? "Hide" : "Show"}
  </button>
);
