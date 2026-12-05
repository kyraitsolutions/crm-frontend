import { Loader2 } from "lucide-react";
import {
  forwardRef,
  useRef,
  type ButtonHTMLAttributes,
  type ClipboardEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import alertIcon from "@/assets/auth/alert.svg";
import mailIcon from "@/assets/auth/mail.svg";
import { cn } from "@/lib/utils";

// Building blocks for the auth screens, matched to Figma "N1 · Authentication".
// Sizes: inputs 44px / buttons 40px / OTP boxes 52px, radius 10px, 16px vertical rhythm.

export const AuthHeading = ({ title, description }: { title: string; description: ReactNode }) => (
  <div className="flex flex-col gap-2">
    <p className="text-[11px] font-medium uppercase leading-4 tracking-[0.06em] text-ky-primary-hover">Kyra account</p>
    <h1 className="font-ky-heading text-[32px] font-semibold leading-10 text-ky-text">{title}</h1>
    <p className="text-sm leading-5 text-ky-text-secondary">{description}</p>
  </div>
);

type TAlertTone = "danger" | "warning";

export const AuthAlert = ({
  tone,
  title,
  children,
  action,
}: {
  tone: TAlertTone;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) => (
  <div
    role="alert"
    className={cn("flex items-start gap-2.5 rounded-[10px] p-3", tone === "danger" ? "bg-ky-danger-bg" : "bg-ky-warning-bg")}
  >
    <img src={tone === "danger" ? alertIcon : mailIcon} alt="" width={18} height={18} className="mt-px size-[18px] shrink-0" />
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <p className={cn("text-sm font-medium leading-5", tone === "danger" ? "text-ky-danger" : "text-ky-warning")}>{title}</p>
      {children && <p className="text-xs leading-4 text-ky-text">{children}</p>}
      {action}
    </div>
  </div>
);

export const authInputClass = cn(
  "h-11 w-full rounded-[10px] border border-ky-border-strong bg-ky-bg-surface px-2.5 text-sm leading-5 text-ky-text",
  "placeholder:text-ky-text-secondary outline-none transition-[border-color,box-shadow]",
  "focus-visible:border-ky-primary focus-visible:ring-[3px] focus-visible:ring-ky-ring",
  "aria-invalid:border-ky-danger disabled:cursor-not-allowed disabled:opacity-60",
);

type AuthFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  trailing?: ReactNode;
};

export const AuthField = forwardRef<HTMLInputElement, AuthFieldProps>(
  ({ label, error, trailing, id, className, ...props }, ref) => (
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
  ),
);
AuthField.displayName = "AuthField";

/** Primary 40px button. `blocked` = Figma disabled look (sunken fill, grey text). */
export const AuthPrimaryButton = ({
  loading,
  loadingText,
  blocked,
  children,
  className,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; loadingText?: string; blocked?: boolean }) => (
  <button
    {...props}
    disabled={disabled || loading || blocked}
    aria-busy={loading || undefined}
    className={cn(
      "flex h-10 w-full items-center justify-center gap-2 rounded-[10px] px-2.5 text-sm font-medium leading-5 transition-colors",
      "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring",
      blocked
        ? "cursor-not-allowed bg-ky-bg-surface-sunken text-ky-text-disabled"
        : "bg-ky-primary text-ky-primary-foreground hover:bg-ky-primary-hover active:bg-ky-primary-pressed disabled:cursor-not-allowed",
      className,
    )}
  >
    {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
    {loading ? loadingText ?? children : children}
  </button>
);

/** Centered pink text action ("Sign in with OTP instead", "Resend code", …). */
export const AuthLinkButton = ({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    type="button"
    {...props}
    className={cn(
      "w-full rounded-ky-sm text-center text-sm font-medium leading-5 text-ky-primary-hover hover:underline",
      "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring disabled:cursor-not-allowed disabled:opacity-60",
      className,
    )}
  />
);

/** Figma checkbox: 30×36 tile, sunken "□" off / pink-subtle "✓" on. */
export const KyraCheckbox = ({
  checked,
  onCheckedChange,
  label,
  id,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  id: string;
}) => (
  <div className="flex items-center gap-1.5">
    <button
      id={id}
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "flex h-9 w-[30px] items-center justify-center rounded-[6px] text-sm font-medium leading-5 transition-colors",
        "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring",
        checked ? "bg-ky-primary-subtle text-ky-primary" : "bg-ky-bg-surface-sunken text-ky-text-secondary",
      )}
    >
      <span aria-hidden>{checked ? "✓" : "□"}</span>
    </button>
    <span id={`${id}-label`} className="cursor-pointer text-sm leading-5 text-ky-text" onClick={() => onCheckedChange(!checked)}>
      {label}
    </span>
  </div>
);

/** Figma radio: 32×36 tile, "○" off / pink "●" on. */
export const KyraRadioGroup = <T extends string>({
  value,
  onValueChange,
  options,
  label,
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) => (
  <div role="radiogroup" aria-label={label} className="flex items-center gap-3">
    {options.map((option) => {
      const selected = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={selected}
          onClick={() => onValueChange(option.value)}
          className="group flex items-center gap-1 rounded-[6px] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
        >
          <span
            aria-hidden
            className={cn(
              "flex h-9 w-8 items-center justify-center rounded-[6px] text-sm font-medium leading-5 transition-colors",
              selected ? "bg-ky-primary-subtle text-ky-primary" : "bg-ky-bg-surface-sunken text-ky-text-secondary",
            )}
          >
            {selected ? "●" : "○"}
          </span>
          <span className="text-sm font-medium leading-5 text-ky-text">{option.label}</span>
        </button>
      );
    })}
  </div>
);

/** Six 52px boxes (Figma "Six-digit code"). Paste, arrows and backspace supported. */
export const OtpCodeInput = ({
  value,
  onChange,
  length = 6,
  invalid,
  disabled,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}) => {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  const focusAt = (index: number) => refs.current[Math.max(0, Math.min(length - 1, index))]?.focus();

  const setDigit = (index: number, digit: string) => {
    const next = digits.slice();
    next[index] = digit;
    onChange(next.join("").slice(0, length));
  };

  const handleChange = (index: number, raw: string) => {
    const onlyDigits = raw.replace(/\D/g, "");
    if (!onlyDigits) return setDigit(index, "");
    if (onlyDigits.length > 1) {
      // Typed fast or autofilled: spread from this box.
      const next = (digits.slice(0, index).join("") + onlyDigits).slice(0, length);
      onChange(next);
      focusAt(next.length);
      return;
    }
    setDigit(index, onlyDigits);
    focusAt(index + 1);
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index]) {
      e.preventDefault();
      setDigit(index - 1, "");
      focusAt(index - 1);
    } else if (e.key === "ArrowLeft") focusAt(index - 1);
    else if (e.key === "ArrowRight") focusAt(index + 1);
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focusAt(pasted.length);
  };

  return (
    <div className="flex items-center gap-2" role="group" aria-label="Sign-in code">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          value={digit}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          autoFocus={autoFocus && index === 0}
          disabled={disabled}
          maxLength={length}
          placeholder="–"
          aria-label={`Digit ${index + 1}`}
          aria-invalid={invalid || undefined}
          className={cn(
            "h-[52px] w-full min-w-0 flex-1 rounded-[10px] border bg-ky-bg-surface text-center font-ky-heading text-xl font-semibold leading-7 outline-none transition-colors",
            "placeholder:text-ky-text-secondary focus:border-ky-primary disabled:cursor-not-allowed disabled:opacity-60",
            invalid ? "border-ky-danger text-ky-danger" : "border-ky-border-strong text-ky-text",
          )}
        />
      ))}
    </div>
  );
};
