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
      className={cn(
        "relative flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-[background-color,border-color,box-shadow] duration-150",
        "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring",
        checked
          ? "border-ky-primary bg-ky-primary text-ky-primary-foreground"
          : cn("bg-ky-bg-surface hover:border-ky-primary", invalid ? "border-ky-danger" : "border-ky-border-strong"),
      )}
    >
      <Check
        aria-hidden
        strokeWidth={3}
        className={cn("size-3 transition-[opacity,transform] duration-150", checked ? "scale-100 opacity-100" : "scale-50 opacity-0")}
      />
    </button>
    <span id={`${id}-label`} className="cursor-pointer select-none text-sm leading-5 text-ky-text" onClick={() => onCheckedChange(!checked)}>
      {label}
    </span>
  </div>
);
