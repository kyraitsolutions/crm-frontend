import { forwardRef, type ReactNode } from "react";

import { KyraCombobox, type TComboboxOption } from "./kyra-combobox";
import { KyraFieldLabel, type TRequirement } from "./kyra-field-label";

export type TSelectOption = TComboboxOption;

type TProps = {
  id: string;
  label: string;
  options: readonly TSelectOption[];
  value: string;
  onValueChange: (value: string) => void;
  /** Trigger text when nothing is chosen ("Select your role"). */
  placeholder?: string;
  searchPlaceholder?: string;
  error?: string;
  /** Shows "*" or "(optional)" next to the label. */
  requirement?: TRequirement;
  disabled?: boolean;
  searchable?: boolean;
  emptyText?: string;
  /** Keep a typed value that isn't listed (see KyraCombobox). */
  allowCustom?: boolean;
  /** Helper line under the field when there's no error ("Choose a country first"). */
  hint?: ReactNode;
  className?: string;
};

/** Label + Kyra dropdown (search when > 3 options) + error, same look as text fields (44px, radius 10). */
export const KyraSelectField = forwardRef<HTMLButtonElement, TProps>(({ id, label, error, requirement, hint, ...props }, ref) => (
  <div className="flex min-w-0 flex-col gap-1.5">
    <KyraFieldLabel htmlFor={id} label={label} requirement={requirement} />
    <KyraCombobox
      ref={ref}
      id={id}
      invalid={!!error}
      aria-required={requirement === "required" || undefined}
      aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
      searchPlaceholder={`Search ${label.toLowerCase()}…`}
      {...props}
    />
    {error ? (
      <p id={`${id}-error`} className="text-xs leading-4 text-ky-danger">
        {error}
      </p>
    ) : (
      hint && (
        <p id={`${id}-hint`} className="text-xs leading-4 text-ky-text-secondary">
          {hint}
        </p>
      )
    )}
  </div>
));
KyraSelectField.displayName = "KyraSelectField";
