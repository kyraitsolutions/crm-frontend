import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type TKyraCheckboxProps = {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  invalid?: boolean;
};

/**
 * The box alone (18px, pink fill + white tick when on), for rows that are clickable as a
 * whole (e.g. onboarding goal cards with a hidden native checkbox). Hover: the box, or a
 * parent with `group`.
 */
export const KyraCheckboxBox = ({ checked, invalid, className }: { checked: boolean; invalid?: boolean; className?: string }) => (
  <span
    aria-hidden
    className={cn(
      "relative flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-[background-color,border-color] duration-150",
      checked
        ? "border-ky-primary bg-ky-primary text-ky-primary-foreground"
        : cn("bg-ky-bg-surface hover:border-ky-primary group-hover:border-ky-primary", invalid ? "border-ky-danger" : "border-ky-border-strong"),
      className,
    )}
  >
    <Check
      strokeWidth={3}
      className={cn("size-3 transition-[opacity,transform] duration-150", checked ? "scale-100 opacity-100" : "scale-50 opacity-0")}
    />
  </span>
);

/** 18px box, pink fill + white tick when on. Label is clickable. Light and dark via ky tokens. */
export const KyraCheckbox = ({ id, checked, onCheckedChange, label, invalid }: TKyraCheckboxProps) => (
  <div className="flex items-center gap-2.5">
    <button
      id={id}
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-invalid={invalid || undefined}
      aria-labelledby={`${id}-label`}
      onClick={() => onCheckedChange(!checked)}
      className="shrink-0 rounded-[5px] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
    >
      <KyraCheckboxBox checked={checked} invalid={invalid} />
    </button>
    <span id={`${id}-label`} className="cursor-pointer select-none text-sm leading-5 text-ky-text" onClick={() => onCheckedChange(!checked)}>
      {label}
    </span>
  </div>
);
