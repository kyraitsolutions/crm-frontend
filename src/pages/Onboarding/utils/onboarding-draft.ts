import type { TOnboardingRequest } from "@/types";

import type { TGoal } from "./onboarding-options";

export type TPersonalDraft = {
  firstName: string;
  lastName: string;
  phone: string;
  jobTitle: string;
  profilePicture: string;
};

export type TCompanyDraft = {
  name: string;
  industry: string;
  companySize: string;
  website: string;
  taxId: string;
  currency: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  privacyPolicy: string;
  terms: string;
  /** The user picked the country (so auto-detection must not change it). Not sent to the API. */
  countryChosen?: boolean;
};

/** `step`: 0–2, the screen to reopen after a refresh (the workspace doesn't exist yet). */
export type TOnboardingDraft = { step: number; personal: TPersonalDraft; company: TCompanyDraft; goals: TGoal[] };

export const emptyDraft = (): TOnboardingDraft => ({
  step: 0,
  personal: { firstName: "", lastName: "", phone: "", jobTitle: "", profilePicture: "" },
  company: {
    name: "",
    industry: "",
    companySize: "",
    website: "",
    taxId: "",
    currency: "INR",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
    country: "India",
    privacyPolicy: "",
    terms: "",
  },
  goals: [],
});

const clean = (value: string) => value.trim() || undefined;

/** Draft → POST /organization/onboarding body (contract: crm-backend dtos/onboarding.dto.ts). */
export const toOnboardingPayload = ({ personal, company, goals }: TOnboardingDraft): TOnboardingRequest => {
  const phone = clean(personal.phone)?.replace(/[^\d+]/g, "");
  const address = {
    line1: clean(company.line1),
    line2: clean(company.line2),
    city: clean(company.city),
    state: clean(company.state),
    pincode: clean(company.pincode),
    country: clean(company.country),
  };
  return {
    name: company.name.trim(),
    industry: clean(company.industry),
    companySize: clean(company.companySize),
    website: clean(company.website),
    taxId: clean(company.taxId)?.toUpperCase(),
    currency: clean(company.currency),
    address: Object.values(address).some(Boolean) ? address : undefined,
    privacyPolicy: clean(company.privacyPolicy),
    terms: clean(company.terms),
    firstName: clean(personal.firstName),
    lastName: clean(personal.lastName),
    jobTitle: clean(personal.jobTitle),
    profilePhone: phone,
    // Company phone falls back to the owner's phone (older reports read organization.phone).
    phone,
    profilePicture: clean(personal.profilePicture),
    goals,
  };
};
