import { Building2, FileText, Globe, ReceiptText, ShieldCheck } from "lucide-react";

import { KyraSelectField } from "@/components/kyra";
import { KyraAddressFields } from "@/components/kyra/kyra-address-fields";
import { findCountry } from "@/utils/address.utils";
import { AuthField } from "@/pages/Auth/components";
import type { TCompanyDraft } from "../../utils/onboarding-draft";
import { COMPANY_SIZES, CURRENCIES, INDUSTRIES } from "../../utils/onboarding-options";
import { StepHeading } from "../onboarding-layout";
import { FIELD_GRID_WIDE, type TStepFormProps } from "./step-types";

// Figma 02 · Company information. Address: Country → State → City → lines → PIN (KyraAddressFields).
export const CompanyStep = ({ value, errors, onChange, disabled }: TStepFormProps<TCompanyDraft>) => {
  const isIndia = findCountry(value.country)?.isoCode === "IN";

  const field = (key: keyof TCompanyDraft) => ({
    id: key,
    value: String(value[key] ?? ""),
    error: errors[key],
    disabled,
    onChange: (e: { target: { value: string } }) => onChange({ [key]: e.target.value }),
  });
  const select = (key: keyof TCompanyDraft) => ({
    id: key,
    value: String(value[key] ?? ""),
    error: errors[key],
    disabled,
    onValueChange: (next: string) => onChange({ [key]: next }),
  });

  return (
    <div className="flex flex-col gap-[22px]">
      <StepHeading section="Your company" overline="Step 2 of 4" title="Company information" description="Add your company and workspace details." icon={Building2} />
      <p className="-mt-2.5 text-xs leading-4 text-ky-text-secondary">
        Fields marked <span className="text-ky-danger">*</span> are required.
      </p>

      <div className={FIELD_GRID_WIDE}>
        <AuthField icon={<Building2 />} label="Company name" requirement="required" autoComplete="organization" maxLength={120} {...field("name")} />
        <KyraSelectField label="Industry" requirement="required" placeholder="Select industry" options={INDUSTRIES} {...select("industry")} />
        <KyraSelectField label="Company size" requirement="required" placeholder="Select company size" options={COMPANY_SIZES} {...select("companySize")} />
        <AuthField icon={<Globe />} label="Website" requirement="optional" type="url" inputMode="url" autoComplete="url" placeholder="https://aarohi.in" maxLength={300} {...field("website")} />
        <AuthField
          icon={<ReceiptText />}
          label={isIndia ? "GSTIN" : "Tax ID"}
          requirement="optional"
          placeholder={isIndia ? "e.g. 29ABCDE1234F1Z5" : undefined}
          maxLength={30}
          className="uppercase placeholder:normal-case"
          {...field("taxId")}
        />
        <KyraSelectField label="Currency" options={CURRENCIES} {...select("currency")} />
      </div>

      <hr className="border-ky-border" />
      <h2 className="font-ky-heading text-base font-semibold leading-6 text-ky-text">Business address</h2>
      <KyraAddressFields
        className={FIELD_GRID_WIDE}
        value={value}
        errors={errors}
        disabled={disabled}
        onChange={(patch) => onChange(patch.country ? { ...patch, countryChosen: true } : patch)}
        onCountryChange={(country) => {
          // Currency follows the country when we offer it.
          if (country && CURRENCIES.some((c) => c.value === country.currency)) onChange({ currency: country.currency });
        }}
      />

      <hr className="border-ky-border" />
      <h2 className="font-ky-heading text-base font-semibold leading-6 text-ky-text">Company policies</h2>
      <div className={FIELD_GRID_WIDE}>
        <AuthField icon={<ShieldCheck />} label="Privacy policy URL" requirement="optional" type="url" inputMode="url" placeholder="https://" maxLength={300} {...field("privacyPolicy")} />
        <AuthField icon={<FileText />} label="Terms URL" requirement="optional" type="url" inputMode="url" placeholder="https://" maxLength={300} {...field("terms")} />
      </div>
    </div>
  );
};
