import { Building2, Check, Copy, ExternalLink, FileText, Globe, ImageUp, Info, MapPin, ReceiptText, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";

import { KyraButton, KyraPhoneField, KyraSelectField, toE164, validatePhone } from "@/components/kyra";
import { KyraAddressFields } from "@/components/kyra/kyra-address-fields";
import { cn } from "@/lib/utils";
import { AuthField } from "@/pages/Auth/components/form/auth-field";
import type { TCompanyDraft } from "@/pages/Onboarding/utils/onboarding-draft";
import { COMPANY_SIZES, CURRENCIES, INDUSTRIES } from "@/pages/Onboarding/utils/onboarding-options";
import { validateCompany } from "@/pages/Onboarding/utils/onboarding-validation";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { mediaService } from "@/services/media.service";
import { OrganizationService } from "@/services/organization.service";
import { AuthStoreManager, useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError, IUser } from "@/types";
import { findCountry } from "@/utils/address.utils";
import { uploadFileToS3WithPresignedUrl } from "@/utils/s3-upload.utils";

// Settings › Company details (N11 settings frame, same look as Profile and Workspaces).
// One form, always editable for people with organization.edit; read-only for the rest.
// Same fields and rules as onboarding step 2 (company information), plus the logo.
// Saving sends only the company fields (the server refuses changes to owner, email or slug).

const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];

export type TCompanyForm = Omit<TCompanyDraft, "countryChosen"> & {
  phone: string;
  logoUrl: string;
};

type TOrganization = Partial<Omit<TCompanyForm, "line1" | "line2" | "city" | "state" | "pincode" | "country">> & {
  id?: string;
  _id?: string;
  createdAt?: string;
  address?: Partial<Record<"line1" | "line2" | "city" | "state" | "pincode" | "country", string>>;
};

export const EMPTY_COMPANY: TCompanyForm = {
  name: "",
  industry: "",
  companySize: "",
  website: "",
  taxId: "",
  currency: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  pincode: "",
  country: "",
  privacyPolicy: "",
  terms: "",
  phone: "",
  logoUrl: "",
};

/** The organisation from the API → the form (missing values become ""). */
export const companyFormFrom = (org?: TOrganization | null): TCompanyForm => {
  if (!org) return EMPTY_COMPANY;
  const a = org.address ?? {};
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return {
    name: text(org.name),
    industry: text(org.industry),
    companySize: text(org.companySize),
    website: text(org.website),
    taxId: text(org.taxId),
    currency: text(org.currency),
    line1: text(a.line1),
    line2: text(a.line2),
    city: text(a.city),
    state: text(a.state),
    pincode: text(a.pincode),
    country: text(a.country),
    privacyPolicy: text(org.privacyPolicy),
    terms: text(org.terms),
    // Older numbers ("9876543210") are shown as E.164; one that can't be read is kept as it is.
    phone: toE164(text(org.phone)) || text(org.phone),
    logoUrl: text(org.logoUrl),
  };
};

/** Onboarding's company rules; industry and size stay optional here (older companies have neither). */
export const validateCompanyForm = (form: TCompanyForm) => {
  const next: Partial<Record<keyof TCompanyForm, string>> = {
    ...validateCompany({ ...form }),
  };
  delete next.industry;
  delete next.companySize;
  if (form.name.trim().length > 120) next.name = "Keep the company name under 120 characters.";
  const phone = form.phone.trim();
  if (phone && /^\+\d*$/.test(phone)) {
    const problem = validatePhone(phone, { label: "company phone number" });
    if (problem) next.phone = problem;
  }
  return Object.fromEntries(Object.entries(next).filter(([, v]) => v)) as Partial<Record<keyof TCompanyForm, string>>;
};

/** The request body: company fields only, empty ones sent as "" so they are cleared. */
export const companyPayload = (form: TCompanyForm) => ({
  name: form.name.trim(),
  industry: form.industry,
  companySize: form.companySize,
  website: form.website.trim(),
  phone: form.phone.trim(),
  taxId: form.taxId.trim().toUpperCase(),
  currency: form.currency,
  privacyPolicy: form.privacyPolicy.trim(),
  terms: form.terms.trim(),
  logoUrl: form.logoUrl,
  address: {
    line1: form.line1.trim(),
    line2: form.line2.trim(),
    city: form.city.trim(),
    state: form.state,
    country: form.country,
    pincode: form.pincode.trim(),
  },
});

const service = new OrganizationService();

// Full width: each card is a size container, so fields go 1 → 2 → 3 across with the card's own
// width (the docked menus change how wide the page is, the screen size alone doesn't tell).
const CARD = "@container rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-4 sm:p-6";
const GRID = "grid gap-x-5 gap-y-5 @xl:grid-cols-2 @4xl:grid-cols-3";

function Section({ icon, title, description, children, id }: { icon: ReactNode; title: string; description: string; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)] [&_svg]:size-[18px]">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 id={id} className="text-[15px] font-semibold text-[var(--ky-text)]">
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-[var(--ky-text-secondary)]">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("") || "Co";

export default function CompanySettingsPage() {
  const user = useAuthStore((s) => s.user);
  const accountPermissions = useAccountAccessStore((s) => s.permissions);
  const orgId = user?.organization?.id as string | undefined;
  const canEdit = hasPermission([...(accountPermissions ?? []), ...(user?.permissions ?? [])], PERMISSIONS.ORGANIZATION.UPDATE);
  const toast = useMemo(() => new ToastMessageService(), []);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [org, setOrg] = useState<TOrganization | null>(null);
  const [saved, setSaved] = useState<TCompanyForm>(EMPTY_COMPANY);
  const [form, setForm] = useState<TCompanyForm>(EMPTY_COMPANY);
  const [errors, setErrors] = useState<Partial<Record<keyof TCompanyForm, string>>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!orgId) {
      setStatus("error");
      return;
    }
    setStatus("loading");
    try {
      const res = await service.getOrganizationDetailsByOrganizationId(orgId);
      const doc = (res.data as { doc?: TOrganization } | undefined)?.doc ?? null;
      const next = companyFormFrom(doc);
      setOrg(doc);
      setSaved(next);
      setForm(next);
      setErrors({});
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved]);

  const change = (patch: Partial<TCompanyForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key as keyof TCompanyForm];
      return next;
    });
  };

  const field = (key: keyof TCompanyForm) => ({
    id: `company-${key}`,
    value: form[key],
    error: errors[key],
    disabled: !canEdit || saving,
    onChange: (e: { target: { value: string } }) => change({ [key]: e.target.value }),
  });
  const select = (key: keyof TCompanyForm) => ({
    id: `company-${key}`,
    value: form[key],
    error: errors[key],
    disabled: !canEdit || saving,
    onValueChange: (next: string) => change({ [key]: next }),
  });

  const chooseLogo = async (file?: File) => {
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) return toast.error("Choose a PNG, JPG or WebP image.");
    if (file.size > MAX_LOGO_BYTES) return toast.error("Choose an image under 5 MB.");
    setUploading(true);
    try {
      const response = await mediaService.getMediaUploadPresignedUrl({
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
        type: "template",
      });
      const doc = response.data?.doc;
      if (!doc?.uploadUrl || !doc?.fileUrl) throw { message: "Couldn't start the upload." } as ApiError;
      await uploadFileToS3WithPresignedUrl(doc.uploadUrl, file, () => undefined);
      change({ logoUrl: doc.fileUrl });
    } catch (error) {
      toast.apiError((error as ApiError)?.message || "Couldn't upload the logo. Try again.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!orgId || !canEdit) return;
    const problems = validateCompanyForm(form);
    if (!problems.pincode && form.pincode.trim()) {
      const { verifyPostalCode } = await import("@/components/kyra/kyra-address-fields");
      const pincode = await verifyPostalCode(form);
      if (pincode) problems.pincode = pincode;
    }
    setErrors(problems);
    const first = Object.keys(problems)[0];
    if (first) {
      document
        .getElementById(first === "phone" ? "company-phone" : ["line1", "line2", "city", "state", "pincode", "country"].includes(first) ? first : `company-${first}`)
        ?.focus();
      return;
    }

    setSaving(true);
    try {
      const res = await service.updateOrganizationProfile(orgId, companyPayload(form));
      const doc = (res.data as { doc?: TOrganization } | undefined)?.doc;
      const next = doc ? companyFormFrom(doc) : form;
      if (doc) setOrg(doc);
      setSaved(next);
      setForm(next);
      // The top bar and workspace picker show the company name.
      if (user?.organization && next.name !== user.organization.name) {
        new AuthStoreManager().setUser({
          ...user,
          organization: { ...user.organization, name: next.name },
        } as IUser);
      }
      toast.success("Company details saved.");
    } catch (error) {
      // The form checks the same rules first, so the server's reason is shown as a toast
      // (the phone one goes under the phone field).
      const err = error as ApiError;
      const message = err?.message || "Couldn't save the company details. Try again.";
      if (err?.code === "INVALID_PHONE") setErrors({ phone: message });
      else toast.apiError(message);
    } finally {
      setSaving(false);
    }
  };

  const copyId = async () => {
    const id = org?.id || org?._id || orgId || "";
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Couldn't copy. Select the ID and copy it instead.");
    }
  };

  const isIndia = findCountry(form.country)?.isoCode === "IN";
  const created = org?.createdAt ? new Date(org.createdAt) : null;

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Settings</p>
          <h1 className="mt-1 text-xl font-semibold text-[var(--ky-text)]">Company details</h1>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Your company's name, logo, address and links, shared by every workspace.</p>
        </div>
        {status === "ready" && !canEdit && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ky-bg-surface-sunken)] px-3 py-1 text-xs font-medium text-[var(--ky-text-secondary)]">
            <Info className="size-3.5" aria-hidden /> View only: ask the owner to make changes
          </span>
        )}
      </div>

      {status === "loading" ? (
        <div className="mt-6 grid gap-4" aria-busy="true" aria-label="Loading company details">
          {[160, 280, 240].map((height) => (
            <div key={height} className={cn(CARD, "animate-pulse")} style={{ height }}>
              <span className="block h-4 w-40 rounded-md bg-[var(--ky-bg-surface-sunken)]" />
              <span className="mt-3 block h-3 w-64 rounded-md bg-[var(--ky-bg-surface-sunken)]" />
            </div>
          ))}
        </div>
      ) : status === "error" ? (
        <div role="alert" className={cn(CARD, "mt-6 flex flex-col items-center px-6 py-12 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]">
            <TriangleAlert className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">Couldn't load your company details</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Check your connection and try again.</p>
          <KyraButton variant="secondary" onClick={() => void load()} className="mt-5">
            Try again
          </KyraButton>
        </div>
      ) : (
        <form onSubmit={save} noValidate className="mt-6 grid gap-4" aria-label="Company details">
          <Section id="company-brand" icon={<Building2 />} title="Company" description="The name and logo your team sees across Kyra.">
            <div className={cn(GRID, "items-center")}>
              <div className="flex items-center gap-4">
                {form.logoUrl ? (
                  <img
                    src={form.logoUrl}
                    alt={`${form.name || "Company"} logo`}
                    className="size-16 rounded-2xl border border-[var(--ky-border)] bg-white object-contain p-1"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="grid size-16 place-items-center rounded-2xl bg-[var(--ky-primary-subtle)] text-lg font-semibold text-[var(--ky-primary-text)]"
                  >
                    {initialsOf(form.name)}
                  </span>
                )}
                {canEdit && (
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileRef}
                        type="file"
                        accept={LOGO_TYPES.join(",")}
                        className="sr-only"
                        id="company-logo"
                        tabIndex={-1}
                        onChange={(e) => void chooseLogo(e.target.files?.[0])}
                      />
                      <KyraButton variant="secondary" size="sm" onClick={() => fileRef.current?.click()} loading={uploading} loadingText="Uploading…" disabled={saving}>
                        <ImageUp className="size-4" aria-hidden /> {form.logoUrl ? "Change logo" : "Upload logo"}
                      </KyraButton>
                      {form.logoUrl && !uploading && (
                        <KyraButton variant="ghost" size="sm" onClick={() => change({ logoUrl: "" })} disabled={saving}>
                          <Trash2 className="size-4" aria-hidden /> Remove
                        </KyraButton>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--ky-text-secondary)]">PNG, JPG or WebP, up to 5 MB. A square image looks best.</p>
                  </div>
                )}
              </div>
              <AuthField icon={<Building2 />} label="Company name" requirement="required" autoComplete="organization" maxLength={120} {...field("name")} />
            </div>
          </Section>

          <Section id="company-business" icon={<ReceiptText />} title="Business details" description="Industry, size, contact and billing details.">
            <div className={GRID}>
              <KyraSelectField label="Industry" placeholder="Select industry" options={INDUSTRIES} {...select("industry")} />
              <KyraSelectField label="Company size" placeholder="Select company size" options={COMPANY_SIZES} {...select("companySize")} />
              <AuthField
                icon={<Globe />}
                label="Website"
                requirement="optional"
                type="url"
                inputMode="url"
                autoComplete="url"
                placeholder="https://company.com"
                maxLength={300}
                {...field("website")}
              />
              <KyraPhoneField
                id="company-phone"
                label="Phone"
                requirement="optional"
                value={form.phone}
                onChange={(phone) => change({ phone })}
                error={errors.phone}
                validationLabel="company phone number"
                disabled={!canEdit || saving}
              />
              <AuthField
                icon={<ReceiptText />}
                label={isIndia ? "GSTIN" : "Tax ID"}
                requirement="optional"
                placeholder={isIndia ? "e.g. 29ABCDE1234F1Z5" : undefined}
                maxLength={30}
                className="uppercase placeholder:normal-case"
                {...field("taxId")}
              />
              <KyraSelectField label="Currency" placeholder="Select currency" options={CURRENCIES} {...select("currency")} />
            </div>
          </Section>

          <Section id="company-address" icon={<MapPin />} title="Business address" description="Country first: the state list and PIN / ZIP format follow it.">
            <KyraAddressFields
              className={GRID}
              value={form}
              errors={errors}
              disabled={!canEdit || saving}
              onChange={(patch) => change(patch)}
              onCountryChange={(country) => {
                // Currency follows the country when none is set yet.
                if (country && !form.currency && CURRENCIES.some((c) => c.value === country.currency)) change({ currency: country.currency });
              }}
            />
          </Section>

          <Section id="company-policies" icon={<ShieldCheck />} title="Policies" description="Linked from your lead forms and chat widget.">
            <div className={GRID}>
              <PolicyField label="Privacy policy URL" icon={<ShieldCheck />} url={saved.privacyPolicy} {...field("privacyPolicy")} />
              <PolicyField label="Terms URL" icon={<FileText />} url={saved.terms} {...field("terms")} />
            </div>
          </Section>

          <section aria-labelledby="company-org" className={CARD}>
            <h2 id="company-org" className="text-[15px] font-semibold text-[var(--ky-text)]">
              Organization
            </h2>
            <dl className="mt-4 grid gap-4 text-sm @xl:grid-cols-2 @4xl:grid-cols-3">
              <div>
                <dt className="text-xs font-medium text-[var(--ky-text-secondary)]">Organization ID</dt>
                <dd className="mt-1 flex min-w-0 items-center gap-2">
                  <code className="truncate rounded-md bg-[var(--ky-bg-surface-sunken)] px-2 py-1 font-mono text-xs text-[var(--ky-text)]">
                    {org?.id || org?._id || orgId}
                  </code>
                  <KyraButton
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => void copyId()}
                    aria-label={copied ? "Copied" : "Copy organization ID"}
                    title={copied ? "Copied" : "Copy"}
                  >
                    {copied ? <Check className="size-4 text-ky-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                  </KyraButton>
                </dd>
              </div>
              {created && !Number.isNaN(created.getTime()) && (
                <div>
                  <dt className="text-xs font-medium text-[var(--ky-text-secondary)]">Created</dt>
                  <dd className="mt-1 text-[var(--ky-text)]">
                    {created.toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {canEdit && (
            // Stays at the bottom of the screen while there is something to save; otherwise it
            // sits after the last card (a floating, see-through bar covered the fields).
            <div
              className={cn(
                "flex flex-wrap items-center justify-end gap-3",
                dirty &&
                  "sticky bottom-0 z-10 -mx-1 rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-4 py-3 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]",
              )}
            >
              {dirty && <span className="mr-auto text-sm text-[var(--ky-text-secondary)]">You have unsaved changes.</span>}
              {dirty && (
                <KyraButton
                  variant="secondary"
                  onClick={() => {
                    setForm(saved);
                    setErrors({});
                  }}
                  disabled={saving}
                >
                  Discard
                </KyraButton>
              )}
              <KyraButton type="submit" disabled={!dirty || uploading} loading={saving} loadingText="Saving…">
                Save changes
              </KyraButton>
            </div>
          )}
        </form>
      )}
    </div>
  );
}

function PolicyField({ url, ...props }: Parameters<typeof AuthField>[0] & { url: string; icon: ReactNode }) {
  const open = /^https?:\/\//i.test(url) ? url : "";
  return (
    <AuthField
      requirement="optional"
      type="url"
      inputMode="url"
      placeholder="https://"
      maxLength={300}
      trailing={
        open ? (
          <a
            href={open}
            target="_blank"
            rel="noreferrer"
            className="grid size-10 shrink-0 place-items-center rounded-[10px] text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
            aria-label={`Open ${props.label}`}
            title="Open link"
          >
            <ExternalLink className="size-4" aria-hidden />
          </a>
        ) : undefined
      }
      {...props}
    />
  );
}
