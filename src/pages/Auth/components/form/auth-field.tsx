import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";

import eyeIcon from "@/assets/auth/eye.svg";
import { cn } from "@/lib/utils";

// Figma sizes: input 44px, radius 10px.
export const authInputClass = cn(
  "h-11 w-full rounded-[10px] border border-ky-border-strong bg-ky-bg-surface px-2.5 text-sm leading-5 text-ky-text",
  "placeholder:text-ky-text-secondary outline-none transition-[border-color,box-shadow]",
  "focus-visible:border-ky-primary focus-visible:ring-[3px] focus-visible:ring-ky-ring",
  "aria-invalid:border-ky-danger disabled:cursor-not-allowed disabled:opacity-60",
);

type TAuthFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  /** Rendered to the right of the input, e.g. <PasswordToggle />. */
  trailing?: ReactNode;
};

/** Label + input + optional trailing control + error text (wired with aria-describedby). */
export const AuthField = forwardRef<HTMLInputElement, TAuthFieldProps>(({ label, error, trailing, id, className, ...props }, ref) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className="w-fit text-sm font-medium leading-5 text-ky-text">
      {label}
    </label>
    <div className="flex items-center gap-2">
      <input
        ref={ref}
        id={id}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(authInputClass, className)}
        {...props}
      />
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
