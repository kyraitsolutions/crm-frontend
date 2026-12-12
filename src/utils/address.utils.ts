import { Country, State } from "country-state-city";
import { postcodeValidator, postcodeValidatorExistsForCountry } from "postcode-validator";

// Address rules for every address form. The backend applies the same ones
// (crm-backend/src/utils/address.util.ts) and answers 400 INVALID_POSTAL_CODE.
// Countries and states are bundled (small); cities come from GET /geo/cities.

/** "India" or "IN" → the country row. */
export const findCountry = (nameOrIso: string | undefined) => {
  const raw = String(nameOrIso ?? "").trim();
  if (!raw) return undefined;
  return Country.getCountryByCode(raw.toUpperCase()) ?? Country.getAllCountries().find((c) => c.name.toLowerCase() === raw.toLowerCase());
};

export const statesOf = (countryIso: string | undefined) => (countryIso ? State.getStatesOfCountry(countryIso) : []);

/** A state name → its row in this country (undefined when it isn't one of its states). */
export const findState = (countryIso: string | undefined, name: string | undefined) => {
  const raw = String(name ?? "").trim().toLowerCase();
  return raw ? statesOf(countryIso).find((s) => s.name.toLowerCase() === raw || s.isoCode.toLowerCase() === raw) : undefined;
};

/** Countries without postal codes (UAE, Hong Kong, Qatar…): the form hides the field. */
export const usesPostalCodes = (countryIso: string | undefined) => !!countryIso && postcodeValidatorExistsForCountry(countryIso);

/** "PIN code" (India), "ZIP code" (US), "postcode" (UK, AU, NZ, IE), else "postal code". */
export const postalCodeLabel = (countryIso: string | undefined) =>
  countryIso === "IN" ? "PIN code" : countryIso === "US" ? "ZIP code" : ["GB", "AU", "NZ", "IE"].includes(countryIso ?? "") ? "postcode" : "postal code";

/** Digits-only codes get a numeric keyboard on phones. */
export const postalCodeIsNumeric = (countryIso: string | undefined) => ["IN", "US", "DE", "FR", "IT", "ES", "AU", "SG", "MY", "TH", "ID", "PH", "VN", "MX", "BR", "CN", "RU", "ZA", "SA", "TR"].includes(countryIso ?? "");

/** `undefined` when fine, empty or not checkable; otherwise "Enter a valid PIN code for India." */
export const validatePostalCode = (value: string | undefined, countryIso: string | undefined): string | undefined => {
  const code = String(value ?? "").trim();
  if (!code || !usesPostalCodes(countryIso)) return undefined;
  // The library accepts India "060001"; PINs start with 1–9.
  const ok = countryIso === "IN" ? /^[1-9]\d{5}$/.test(code.replace(/\s/g, "")) : postcodeValidator(code, countryIso!);
  return ok ? undefined : `Enter a valid ${postalCodeLabel(countryIso)} for ${findCountry(countryIso)?.name ?? countryIso}.`;
};

/** "Postcode" → sentence case for labels. */
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
