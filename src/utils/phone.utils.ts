import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
  isValidPhoneNumber,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
  type CountryCode,
} from "libphonenumber-js/min";
import { formatPhoneNumberIntl } from "react-phone-number-input";
import { z } from "zod";

// One set of phone rules for every form. Values are E.164 ("+919876543210"), as
// KyraPhoneField produces them. The backend (utils/phone.util.ts) checks again with the
// same library: it refuses wrong lengths / country codes and stores E.164 (400 INVALID_PHONE).
// Forms here are stricter: the number must be in a range the country actually uses.

const regionNames = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "region" }) : undefined;

/** "IN" → "India". */
export const countryName = (code: string) => regionNames?.of(code) ?? code;

/** "+91…" → "IN" when only one country uses the code (+44 is shared: UK, Jersey…). */
const onlyCountryFor = (phone: string): string | undefined => {
  const digits = phone.replace(/\D/g, "");
  for (const length of [1, 2, 3]) {
    const code = digits.slice(0, length);
    const users = getCountries().filter((country) => getCountryCallingCode(country) === code);
    if (users.length) return users.length === 1 ? users[0] : undefined;
  }
  return undefined;
};

export type TPhoneRules = {
  /** Empty is an error ("Enter a mobile number."). */
  required?: boolean;
  /** How the message names the field: "phone number", "WhatsApp number"… */
  label?: string;
  /** Country picked in the field: names it in messages when the number alone can't. */
  country?: string;
};

/**
 * `undefined` when the number is fine (or empty and optional); otherwise a message for
 * the user, naming the country: "This phone number is too short for India."
 */
export const validatePhone = (value: string | null | undefined, rules: TPhoneRules = {}): string | undefined => {
  const { required = false, label = "phone number" } = rules;
  const phone = String(value ?? "").trim();
  // "+91" alone (picker set, nothing typed) counts as empty.
  if (!phone || /^\+\d{0,3}$/.test(phone)) return required ? `Enter a ${label}.` : undefined;

  const parsed = parsePhoneNumberFromString(phone);
  const country = parsed?.country ?? rules.country ?? onlyCountryFor(phone);
  const where = country ? ` for ${countryName(country)}` : "";

  const length = validatePhoneNumberLength(phone);
  if (length === "TOO_SHORT") return `This ${label} is too short${where}.`;
  if (length === "TOO_LONG") return `This ${label} is too long${where}.`;
  if (length === "INVALID_COUNTRY") return `Check the country code of this ${label}.`;
  if (!isValidPhoneNumber(phone)) return `Enter a valid ${label}${where}.`;
  return undefined;
};

/** `true` when the number passes `validatePhone` (empty counts only when optional). */
export const isPhoneValid = (value: string | null | undefined, rules: TPhoneRules = {}) => !validatePhone(value, rules);

/** Zod field with the same rules, for react-hook-form / zod schemas. */
export const phoneSchema = (rules: TPhoneRules = {}) =>
  z.string().superRefine((value, ctx) => {
    const message = validatePhone(value, rules);
    if (message) ctx.addIssue({ code: "custom", message });
  });

/**
 * A stored number in any older shape → E.164, or "" when it can't be read.
 * "+44 20 7946 0958" keeps its country; "919876543210" (code, no "+") and "9876543210"
 * (national) are read for `country` (India by default), like the backend.
 */
export const toE164 = (value: string | null | undefined, country = "IN"): string => {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  const region = (isSupportedCountry(country) ? country : "IN") as CountryCode;
  const code = getCountryCallingCode(region);
  const candidates = raw.startsWith("+")
    ? [`+${digits}`]
    : digits.startsWith("00")
      ? [`+${digits.slice(2)}`]
      : digits.startsWith(code) && digits.length > 10
        ? [`+${digits}`, `+${code}${digits}`]
        : [`+${code}${digits.replace(/^0+/, "")}`, `+${digits}`];
  for (const candidate of candidates) {
    const parsed = parsePhoneNumberFromString(candidate);
    if (parsed?.isPossible()) return parsed.number;
  }
  return "";
};

/** For display: "+91 98765 43210"; unreadable values are shown as stored. */
export const formatPhone = (value: string | null | undefined) => {
  const e164 = toE164(value);
  return (e164 && formatPhoneNumberIntl(e164)) || String(value ?? "");
};
