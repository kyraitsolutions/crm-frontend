import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumber,
  type Country,
} from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import PhoneNumberInput from "react-phone-number-input/input";

import { useDetectedCountry } from "@/hooks/use-detected-country";
import { cn } from "@/lib/utils";
import { countryName, toE164, validatePhone } from "@/utils/phone.utils";
import { KyraCombobox, type TComboboxOption } from "./kyra-combobox";
import { KyraFieldLabel, type TRequirement } from "./kyra-field-label";
import { kyraInputClass } from "./kyra-field-styles";

// The one phone input for the app: searchable country picker (SVG flag + calling code)
// and as-you-type formatting for that country. Value is E.164 ("+919876543210") or "".
// The country starts from the user's time zone (utils/detect-country) unless the number
// or the caller says otherwise. SVG flags, not emoji: Windows shows emoji flags as letters.

// Shared phone rules live in utils/phone.utils.ts; re-exported for existing imports.
export { countryName, toE164 };

export const CountryFlag = ({ country, className }: { country: string; className?: string }) => {
  const Flag = flags[country as Country];
  return (
    <span aria-hidden className={cn("flex h-3.5 w-5 shrink-0 overflow-hidden rounded-[3px] bg-ky-bg-surface-sunken [&>svg]:size-full", className)}>
      {Flag && <Flag title="" />}
    </span>
  );
};

let countryOptions: TComboboxOption[] | undefined;
/** All dialable countries, A–Z, searchable by name, ISO code and "+91". Built once. */
export const getCountryOptions = () =>
  (countryOptions ??= getCountries()
    .map((code) => {
      const callingCode = `+${getCountryCallingCode(code)}`;
      return {
        value: code,
        label: countryName(code),
        leading: <CountryFlag country={code} />,
        hint: callingCode,
        keywords: [code, callingCode, callingCode.slice(1)],
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label)));

const countryOf = (value: string) => {
  try {
    return value ? parsePhoneNumber(value)?.country : undefined;
  } catch {
    return undefined;
  }
};

type TCountrySelectProps = {
  id?: string;
  value: string;
  onValueChange: (country: string) => void;
  /** Only the flag + "+91" in the trigger (next to a number input). */
  compact?: boolean;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
};

/** Country picker with flags, names and calling codes (search included). Value is ISO ("IN"). */
export const KyraCountrySelect = forwardRef<HTMLButtonElement, TCountrySelectProps>(
  ({ compact, placeholder = "Select a country", className, ...props }, ref) => {
    const options = useMemo(getCountryOptions, []);
    return (
      <KyraCombobox
        ref={ref}
        options={options}
        compact={compact}
        placeholder={compact ? "Code" : placeholder}
        searchPlaceholder="Search country or code…"
        contentClassName={compact ? "w-72" : undefined}
        className={cn(compact && "w-26 shrink-0", className)}
        {...props}
      />
    );
  },
);
KyraCountrySelect.displayName = "KyraCountrySelect";

/** What the field holds besides the E.164 value, for forms that store the parts. */
export type TPhoneParts = { country: string; callingCode: string; nationalNumber: string };

const partsOf = (value: string, country: Country): TPhoneParts => {
  const callingCode = `+${getCountryCallingCode(country)}`;
  return { country, callingCode, nationalNumber: value.startsWith(callingCode) ? value.slice(callingCode.length) : "" };
};

type TProps = {
  id: string;
  /** Visible label; leave out when the layout labels it (then pass `ariaLabel`). */
  label?: string;
  ariaLabel?: string;
  value: string;
  /** E.164 ("+919876543210", "" when empty) + the parts (country, "+91", national digits). */
  onChange: (value: string, parts: TPhoneParts) => void;
  /** Country used until the number says otherwise. Default: detected from the time zone. */
  defaultCountry?: string;
  /** The form's message (submit, server). Wins over the field's own check. */
  error?: string;
  requirement?: TRequirement;
  /** Names the field in its own messages: "This WhatsApp number is too short for India." */
  validationLabel?: string;
  /** Check the number (length, range for the country) once the user leaves the box. Default on. */
  validateOnBlur?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  /** Extra classes for the number box and the country button (match an older page's inputs). */
  inputClassName?: string;
  triggerClassName?: string;
  autoFocus?: boolean;
};

export const KyraPhoneField = ({
  id,
  label,
  ariaLabel,
  value,
  onChange,
  defaultCountry,
  error,
  requirement,
  validationLabel = "phone number",
  validateOnBlur = true,
  disabled,
  placeholder,
  className,
  inputClassName,
  triggerClassName,
  autoFocus,
}: TProps) => {
  const detected = useDetectedCountry().country;
  const preferred = defaultCountry ?? detected;
  const fallback = (isSupportedCountry(preferred) ? preferred : "IN") as Country;
  const [country, setCountry] = useState<Country>(() => countryOf(value) ?? fallback);
  const chosen = useRef(!!value); // a typed number or a picked country wins over detection
  const inputRef = useRef<HTMLInputElement>(null);
  // Checked after the first blur with a number in it, then live while they fix it.
  // Empty isn't flagged here (they may still be picking a country): forms check
  // "required" on submit with the same validatePhone.
  const [touched, setTouched] = useState(false);
  const ownError = validateOnBlur && touched && value ? validatePhone(value, { label: validationLabel, country }) : undefined;
  const shownError = error || ownError;

  // Detection finished after first render: follow it until the user decides.
  useEffect(() => {
    if (!chosen.current) setCountry(fallback);
  }, [fallback]);

  // A number loaded later (edit forms) brings its own country.
  useEffect(() => {
    const fromValue = countryOf(value);
    if (fromValue && fromValue !== country) {
      chosen.current = true;
      setCountry(fromValue);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the value changes
  }, [value]);

  const onCountry = (next: string) => {
    if (!isSupportedCountry(next)) return;
    chosen.current = true;
    setCountry(next);
    // Keep the digits already typed; only the country code changes.
    let national = "";
    try {
      national = value ? (parsePhoneNumber(value)?.nationalNumber ?? "") : "";
    } catch {
      national = "";
    }
    const nextValue = national ? `+${getCountryCallingCode(next)}${national}` : "";
    onChange(nextValue, partsOf(nextValue, next));
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const describedBy = shownError ? `${id}-error` : undefined;
  const name = ariaLabel ?? label ?? "Phone number";

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      {label && <KyraFieldLabel htmlFor={id} label={label} requirement={requirement} />}
      <div className="flex gap-2">
        <KyraCountrySelect
          id={`${id}-country`}
          aria-label={`Country code, ${countryName(country)}`}
          value={country}
          onValueChange={onCountry}
          compact
          disabled={disabled}
          invalid={!!shownError}
          className={triggerClassName}
        />
        <PhoneNumberInput
          ref={inputRef}
          id={id}
          country={country}
          // International format without the "+91" (the picker shows it). The national
          // format adds a trunk "0" in some countries (India: "088204 45101") on redraw.
          international
          value={value || undefined}
          onChange={(next) => {
            chosen.current = true;
            onChange(next ?? "", partsOf(next ?? "", country));
          }}
          onBlur={() => value && setTouched(true)}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          autoFocus={autoFocus}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={label ? undefined : name}
          aria-invalid={!!shownError || undefined}
          aria-required={requirement === "required" || undefined}
          aria-describedby={describedBy}
          className={cn(kyraInputClass, "min-w-0 flex-1", inputClassName)}
        />
      </div>
      {shownError && (
        <p id={describedBy} role="alert" className="text-xs leading-4 text-ky-danger">
          {shownError}
        </p>
      )}
    </div>
  );
};
