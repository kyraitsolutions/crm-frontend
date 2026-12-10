import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

/** Six 52px boxes (Figma "Six-digit code"). Paste, arrows and backspace supported. */
export const OtpCodeInput = ({
  value,
  onChange,
  length = 6,
  invalid,
  disabled,
  autoFocus,
  mask,
  compact,
  label = "Sign-in code",
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Hide the digits (PINs). */
  mask?: boolean;
  /** Fixed 44–48px boxes instead of stretching to the row (WhatsApp PIN). */
  compact?: boolean;
  label?: string;
  /** Put on the first box, so a <label htmlFor> focuses it. */
  id?: string;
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
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      {digits.map((digit, index) => (
        <input
          key={index}
          id={index === 0 ? id : undefined}
          type={mask ? "password" : "text"}
          ref={(el) => {
            refs.current[index] = el;
          }}
          value={digit}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          inputMode="numeric"
          autoComplete={mask ? "off" : index === 0 ? "one-time-code" : "off"}
          autoFocus={autoFocus && index === 0}
          disabled={disabled}
          maxLength={length}
          placeholder={mask ? "•" : "–"}
          aria-label={`Digit ${index + 1}`}
          aria-invalid={invalid || undefined}
          className={cn(
            compact ? "size-11 shrink-0 sm:size-12" : "h-[52px] w-full min-w-0 flex-1",
            "rounded-[10px] border bg-ky-bg-surface text-center font-ky-heading text-xl font-semibold leading-7 outline-none transition-colors",
            "placeholder:text-ky-text-secondary focus:border-ky-primary disabled:cursor-not-allowed disabled:opacity-60",
            invalid ? "border-ky-danger text-ky-danger" : "border-ky-border-strong text-ky-text",
          )}
        />
      ))}
    </div>
  );
};
