import { validateAddress } from "@/components/kyra/kyra-address-fields";
import { validatePhone } from "@/utils/phone.utils";
import type { TCompanyDraft, TPersonalDraft } from "./onboarding-draft";

// User-facing messages. Same rules the backend applies (dtos/onboarding.dto.ts).

type TErrors<T> = Partial<Record<keyof T, string>>;

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const validatePersonal = (p: TPersonalDraft): TErrors<TPersonalDraft> => {
  const errors: TErrors<TPersonalDraft> = {};
  if (!p.firstName.trim()) errors.firstName = "Enter your first name.";
  // Optional; E.164 from the phone field, checked for its country (shared rules).
  const phone = validatePhone(p.phone);
  if (phone) errors.phone = phone;
  return errors;
};

const isWebsite = (value: string) => {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.includes(".");
  } catch {
    return false;
  }
};

export const validateCompany = (c: TCompanyDraft): TErrors<TCompanyDraft> => {
  const errors: TErrors<TCompanyDraft> = {};
  if (!c.name.trim()) errors.name = "Enter your company name.";
  if (!c.industry) errors.industry = "Choose an industry.";
  if (!c.companySize) errors.companySize = "Choose a company size.";
  if (c.website.trim() && !isWebsite(c.website.trim())) errors.website = "Enter a valid website, like aarohi.in.";
  const gstin = c.taxId.trim().toUpperCase();
  if (gstin && c.country === "India" && !GSTIN.test(gstin)) errors.taxId = "Enter a valid 15-character GSTIN.";
  for (const field of ["privacyPolicy", "terms"] as const) {
    if (c[field].trim() && !isWebsite(c[field].trim())) errors[field] = "Enter a valid link, like https://aarohi.in/privacy.";
  }
  // State must be one of the country's; PIN / ZIP in the country's format.
  return { ...errors, ...validateAddress(c) };
};

export const hasErrors = (errors: object) => Object.values(errors).some(Boolean);
