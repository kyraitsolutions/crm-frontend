import { Country } from "country-state-city";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { useEffect, useMemo, useState, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { geoService, type TPostalLookup } from "@/services/geo.service";
import {
  capitalize,
  findCountry,
  findState,
  postalCodeIsNumeric,
  postalCodeLabel,
  statesOf,
  usesPostalCodes,
  validatePostalCode,
} from "@/utils/address.utils";
import { KyraFieldLabel, type TRequirement } from "./kyra-field-label";
import { kyraInputClass } from "./kyra-field-styles";
import { CountryFlag } from "./kyra-phone-field";
import { KyraSelectField, type TSelectOption } from "./kyra-select";

// Address block for any form: Country → State → City → Address lines → PIN/ZIP.
// Each list follows the one before it; the postal code is checked for the country's format
// and, when it can be looked up, that it belongs to the chosen state.
// Import from this file (not the kyra index): it brings the country/state data with it.

export type TAddress = { country: string; state: string; city: string; line1: string; line2: string; pincode: string };
type TErrors = Partial<Record<keyof TAddress, string>>;

const COUNTRY_OPTIONS: TSelectOption[] = Country.getAllCountries().map((c) => ({
  value: c.name,
  label: c.name,
  leading: <CountryFlag country={c.isoCode} />,
  keywords: [c.isoCode],
}));

type TPostalState = { key: string; status: "checking" } | ({ key: string } & TPostalLookup);

const postalKey = (address: TAddress) => {
  const country = findCountry(address.country)?.isoCode ?? "";
  return `${country}:${address.pincode.trim().toUpperCase()}:${findState(country, address.state)?.isoCode ?? ""}`;
};

/** Message when the looked-up code is definitely in another state; otherwise undefined. */
const mismatch = (result: TPostalLookup, address: TAddress) => {
  if (result.stateMatches !== false) return undefined;
  const iso = findCountry(address.country)?.isoCode;
  const where = [...new Set(result.places.map((p) => p.state).filter(Boolean))].join(" / ");
  return `This ${postalCodeLabel(iso)} is in ${where}, not ${address.state}. Check the state or the ${postalCodeLabel(iso)}.`;
};

const lookup = (address: TAddress) => {
  const country = findCountry(address.country)?.isoCode;
  const code = address.pincode.trim();
  if (!country || !code || !usesPostalCodes(country) || validatePostalCode(code, country)) return undefined;
  return geoService.lookupPostalCode(country, code, findState(country, address.state)?.isoCode);
};

/**
 * For the form's submit: the postal code is in another state → message; anything else
 * (not found, lookup down) never blocks. Cached, so instant after the field's own check.
 */
export const verifyPostalCode = async (address: TAddress): Promise<string | undefined> => {
  const request = lookup(address);
  return request ? mismatch(await request, address) : undefined;
};

/** Format + state rules (sync). The postal lookup is `verifyPostalCode`. */
export const validateAddress = (address: TAddress): TErrors => {
  const errors: TErrors = {};
  const country = findCountry(address.country);
  if (address.state.trim() && statesOf(country?.isoCode).length && !findState(country?.isoCode, address.state)) {
    errors.state = `Choose a state in ${country?.name}.`;
  }
  const pincode = validatePostalCode(address.pincode, country?.isoCode);
  if (pincode) errors.pincode = pincode;
  return errors;
};

type TTextProps = InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; error?: string; hint?: ReactNode; requirement?: TRequirement };

const TextField = ({ id, label, error, hint, requirement, className, ...props }: TTextProps) => (
  <div className="flex min-w-0 flex-col gap-1.5">
    <KyraFieldLabel htmlFor={id} label={label} requirement={requirement} />
    <input
      id={id}
      aria-invalid={!!error || undefined}
      aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
      className={cn(kyraInputClass, className)}
      {...props}
    />
    {error ? (
      <p id={`${id}-error`} className="text-xs leading-4 text-ky-danger">
        {error}
      </p>
    ) : (
      hint
    )}
  </div>
);

const Hint = ({ id, tone = "muted", icon, children }: { id: string; tone?: "muted" | "success" | "warning"; icon?: ReactNode; children: ReactNode }) => (
  <p
    id={`${id}-hint`}
    aria-live="polite"
    className={cn(
      "flex items-center gap-1.5 text-xs leading-4",
      tone === "success" ? "text-ky-success" : tone === "warning" ? "text-ky-warning" : "text-ky-text-secondary",
    )}
  >
    {icon}
    {children}
  </p>
);

type TProps = {
  value: TAddress;
  errors?: TErrors;
  onChange: (patch: Partial<TAddress>) => void;
  /** Called with the new country row too (e.g. to switch currency). */
  onCountryChange?: (country: ReturnType<typeof findCountry>) => void;
  disabled?: boolean;
  /** Grid for the six fields (they flow in order). */
  className?: string;
  /** Requirement tags per field; default: country required, the rest optional. */
  requirement?: Partial<Record<keyof TAddress, TRequirement>>;
};

export const KyraAddressFields = ({ value, errors = {}, onChange, onCountryChange, disabled, className, requirement = {} }: TProps) => {
  const country = findCountry(value.country);
  const iso = country?.isoCode;
  const states = useMemo<TSelectOption[]>(() => statesOf(iso).map((s) => ({ value: s.name, label: s.name, keywords: [s.isoCode] })), [iso]);
  const hasStates = states.length > 0;
  const stateIso = findState(iso, value.state)?.isoCode;
  const tag = (key: keyof TAddress) => requirement[key] ?? (key === "country" ? undefined : "optional");

  // Cities follow the state (or the country when it has no states).
  const cityScope = iso && (!hasStates || stateIso) ? `${iso}:${hasStates ? stateIso : ""}` : "";
  const [cities, setCities] = useState<{ scope: string; status: "loading" | "ready" | "failed"; options: TSelectOption[] }>();
  useEffect(() => {
    if (!cityScope || !iso) return;
    let live = true;
    setCities({ scope: cityScope, status: "loading", options: [] });
    geoService
      .getCities(iso, hasStates ? stateIso : undefined)
      .then((names) => live && setCities({ scope: cityScope, status: "ready", options: names.map((name) => ({ value: name, label: name })) }))
      .catch(() => live && setCities({ scope: cityScope, status: "failed", options: [] }));
    return () => {
      live = false;
    };
  }, [cityScope, iso, hasStates, stateIso]);
  const cityList = cities?.scope === cityScope ? cities : undefined;

  // Postal code: looked up after leaving the field, and again when the state changes.
  const [postal, setPostal] = useState<TPostalState>();
  const key = postalKey(value);
  const check = (address: TAddress) => {
    const request = lookup(address);
    if (!request) return setPostal(undefined);
    const k = postalKey(address);
    setPostal({ key: k, status: "checking" });
    void request.then((result) => setPostal((current) => (current?.key === k ? { key: k, ...result } : current)));
  };
  const shownPostal = postal?.key === key ? postal : undefined;

  const usesPostal = usesPostalCodes(iso);
  const postalLabel = postalCodeLabel(iso);
  const postalError = errors.pincode ?? (shownPostal && shownPostal.status !== "checking" ? mismatch(shownPostal, value) : undefined);
  const postalHint = (() => {
    if (!shownPostal) return undefined;
    if (shownPostal.status === "checking")
      return (
        <Hint id="pincode" icon={<LoaderCircle aria-hidden className="size-3.5 animate-spin" />}>
          Checking {postalLabel}…
        </Hint>
      );
    if (shownPostal.status === "found") {
      const place = shownPostal.places.find((p) => !stateIso || p.stateCode === stateIso) ?? shownPostal.places[0];
      return (
        <Hint id="pincode" tone="success" icon={<CircleCheck aria-hidden className="size-3.5" />}>
          {[place?.city, place?.state].filter(Boolean).join(", ")}
        </Hint>
      );
    }
    if (shownPostal.status === "not_found")
      return (
        <Hint id="pincode" tone="warning" icon={<CircleAlert aria-hidden className="size-3.5" />}>
          We couldn't find this {postalLabel}. Check it before you continue.
        </Hint>
      );
    return undefined;
  })();

  const text = (k: "line1" | "line2") => ({
    id: k,
    value: value[k],
    error: errors[k],
    disabled,
    onChange: (e: { target: { value: string } }) => onChange({ [k]: e.target.value }),
  });

  return (
    <div className={className}>
      <KyraSelectField
        id="country"
        label="Country"
        requirement={tag("country")}
        placeholder="Select country"
        options={COUNTRY_OPTIONS}
        value={country?.name ?? ""}
        error={errors.country}
        disabled={disabled}
        onValueChange={(name) => {
          if (name === country?.name) return;
          setPostal(undefined);
          onChange({ country: name, state: "", city: "", pincode: "" });
          onCountryChange?.(findCountry(name));
        }}
      />

      {hasStates && (
        <KyraSelectField
          id="state"
          label="State"
          requirement={tag("state")}
          placeholder="Select state"
          options={states}
          value={stateIso ? findState(iso, value.state)!.name : ""}
          error={errors.state}
          disabled={disabled}
          onValueChange={(name) => {
            if (name === value.state) return;
            const next = { ...value, state: name, city: "" };
            onChange({ state: name, city: "" });
            if (next.pincode.trim()) check(next);
          }}
        />
      )}

      {cityList?.status === "failed" || (cityList?.status === "ready" && !cityList.options.length) ? (
        <TextField
          id="city"
          label="City"
          requirement={tag("city")}
          autoComplete="address-level2"
          maxLength={100}
          value={value.city}
          error={errors.city}
          disabled={disabled}
          onChange={(e) => onChange({ city: e.target.value })}
        />
      ) : (
        <KyraSelectField
          id="city"
          label="City"
          requirement={tag("city")}
          placeholder={!iso ? "Select a country first" : hasStates && !stateIso ? "Select a state first" : cityList?.status === "loading" ? "Loading cities…" : "Select city"}
          options={cityList?.options ?? []}
          value={value.city}
          error={errors.city}
          disabled={disabled || !cityList || cityList.status === "loading"}
          allowCustom
          emptyText="No matches. Type the full name to use it."
          onValueChange={(city) => onChange({ city })}
        />
      )}

      <TextField label="Address line 1" requirement={tag("line1")} placeholder="Building, street" autoComplete="address-line1" maxLength={200} {...text("line1")} />
      <TextField label="Address line 2" requirement={tag("line2")} placeholder="Area, landmark, floor" autoComplete="address-line2" maxLength={200} {...text("line2")} />

      {usesPostal && (
        <TextField
          id="pincode"
          label={capitalize(postalLabel)}
          requirement={tag("pincode")}
          inputMode={postalCodeIsNumeric(iso) ? "numeric" : "text"}
          autoComplete="postal-code"
          placeholder={iso === "IN" ? "e.g. 560001" : undefined}
          maxLength={10}
          className={iso === "IN" || postalCodeIsNumeric(iso) ? undefined : "uppercase placeholder:normal-case"}
          value={value.pincode}
          error={postalError}
          hint={postalHint}
          disabled={disabled}
          onChange={(e) => {
            onChange({ pincode: e.target.value });
            setPostal(undefined);
          }}
          onBlur={() => check(value)}
        />
      )}
    </div>
  );
};
