import {
  Building2,
  Eye,
  Globe,
  MapPin,
  Phone,
  Plug,
  ReceiptText,
  Target,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import type { TOnboardingDraft } from "../utils/onboarding-draft";
import { COMPANY_SIZES, CURRENCIES, GOALS } from "../utils/onboarding-options";

// Live preview beside the form (wide screens): everything typed so far, as it will
// appear in the workspace. The section for the current step is highlighted.

type TProps = {
  draft: TOnboardingDraft;
  /** 0 personal, 1 company, 2 goals, 3 channels, 4 team. */
  step: number;
  email?: string;
  invites?: number;
};

const REQUIRED: ((draft: TOnboardingDraft) => string)[] = [
  (d) => d.personal.firstName,
  (d) => d.company.name,
  (d) => d.company.industry,
  (d) => d.company.companySize,
];
const OPTIONAL: ((draft: TOnboardingDraft) => string)[] = [
  (d) => d.personal.lastName,
  (d) => d.personal.phone,
  (d) => d.personal.jobTitle,
  (d) => d.personal.profilePicture,
  (d) => d.company.website,
  (d) => d.company.line1,
  (d) => d.company.city,
  (d) => (d.goals.length ? "yes" : ""),
];

/** Share of the form filled in, 0–100 (required fields count double). */
export const completion = (draft: TOnboardingDraft) => {
  const filled = (list: typeof REQUIRED) =>
    list.filter((get) => get(draft).trim()).length;
  const total = REQUIRED.length * 2 + OPTIONAL.length;
  return Math.round(((filled(REQUIRED) * 2 + filled(OPTIONAL)) / total) * 100);
};

const initials = (text: string) =>
  text
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

export function OnboardingPreview({ draft, step, email, invites = 0 }: TProps) {
  const { personal, company, goals } = draft;
  const fullName = [personal.firstName, personal.lastName]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
  const percent = completion(draft);
  const address = [
    company.line1,
    company.line2,
    company.city,
    company.state,
    company.pincode,
    company.country,
  ]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
  const size = COMPANY_SIZES.find(
    (option) => option.value === company.companySize,
  )?.label;
  const currency = CURRENCIES.find(
    (option) => option.value === company.currency,
  )?.label;

  return (
    <div className="overflow-hidden rounded-[18px] border border-ky-border bg-ky-bg-surface/90 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.18)] backdrop-blur">
      <div className="relative overflow-hidden bg-ky-primary px-5 pb-12 pt-4 text-white">
        <svg
          aria-hidden
          className="absolute -right-6 -top-10 h-40 w-48 opacity-25"
          viewBox="0 0 200 160"
          fill="none"
        >
          <circle
            cx="140"
            cy="60"
            r="58"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle
            cx="140"
            cy="60"
            r="38"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle
            cx="140"
            cy="60"
            r="18"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
        <p className="relative flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-white/85">
          <Eye className="size-3.5" aria-hidden /> Live preview
        </p>
        <div className="relative mt-3 flex items-center justify-between gap-3 text-xs text-white/90">
          <span>Setup {percent}% complete</span>
        </div>
        <div
          className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/25"
          role="progressbar"
          aria-label="Setup complete"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div
            className="h-full rounded-full bg-white transition-[width] duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="relative -mt-8 px-4 pb-4">
        {/* Profile card */}
        <Section active={step === 0}>
          <div className="flex items-center gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ky-bg-surface bg-ky-primary-subtle text-sm font-semibold text-ky-primary-hover shadow-sm">
              {personal.profilePicture ? (
                <img
                  src={personal.profilePicture}
                  alt=""
                  className="size-full object-cover"
                />
              ) : fullName ? (
                initials(fullName)
              ) : (
                <UserRound className="size-5" aria-hidden />
              )}
            </span>
            <span className="min-w-0">
              <span
                className={cn(
                  "block truncate text-sm font-semibold",
                  !fullName && "text-ky-text-secondary",
                )}
              >
                {fullName || "Your name"}
              </span>
              <span className="block truncate text-xs text-ky-text-secondary">
                {personal.jobTitle || "Your role"}
              </span>
              {email && (
                <span className="block truncate text-xs text-ky-text-secondary">
                  {email}
                </span>
              )}
            </span>
          </div>
        </Section>
        {personal.phone.trim() && (
          <p className="mt-2 flex items-center gap-2 px-1 text-xs text-ky-text-secondary">
            <Phone className="size-3.5 shrink-0" aria-hidden /> {personal.phone}
          </p>
        )}

        <Section
          active={step === 1}
          icon={Building2}
          title="Company"
          className="mt-3"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-ky-md bg-ky-bg-surface-sunken text-xs font-semibold text-ky-text">
              {company.name.trim() ? (
                initials(company.name)
              ) : (
                <Building2
                  className="size-4 text-ky-text-secondary"
                  aria-hidden
                />
              )}
            </span>
            <span className="min-w-0">
              <span
                className={cn(
                  "block truncate text-sm font-semibold",
                  !company.name.trim() && "text-ky-text-secondary",
                )}
              >
                {company.name.trim() || "Company name"}
              </span>
              <span className="block truncate text-xs text-ky-text-secondary">
                {[company.industry, size].filter(Boolean).join(" · ") ||
                  "Industry · size"}
              </span>
            </span>
          </div>
          <dl className="mt-3 space-y-1.5 text-xs">
            <Row icon={Globe} label="Website" value={company.website.trim()} />
            <Row
              icon={ReceiptText}
              label="Tax ID"
              value={company.taxId.trim().toUpperCase()}
            />
            <Row icon={MapPin} label="Address" value={address} />
            {currency && <Row label="Currency" value={currency} />}
          </dl>
        </Section>

        <Section
          active={step === 2}
          icon={Target}
          title="Goals"
          className="mt-3"
        >
          {goals.length ? (
            <ul className="flex flex-wrap gap-1.5">
              {GOALS.filter((goal) => goals.includes(goal.value)).map(
                (goal) => {
                  const Icon = goal.icon;
                  return (
                    <li
                      key={goal.value}
                      className="inline-flex items-center gap-1.5 rounded-full bg-ky-primary-subtle px-2 py-0.5 text-xs font-medium text-ky-primary-hover"
                    >
                      <Icon className="size-3.5" aria-hidden /> {goal.title}
                    </li>
                  );
                },
              )}
            </ul>
          ) : (
            <p className="text-xs text-ky-text-secondary">
              Pick what you'll use Kyra for.
            </p>
          )}
        </Section>

        <Section
          active={step >= 3}
          icon={step === 4 ? UsersRound : Plug}
          title={step === 4 ? "Team" : "Channels & team"}
          className="mt-3"
        >
          <p className="text-xs text-ky-text-secondary">
            {step < 3
              ? "Connect WhatsApp, Instagram and more after your workspace is created."
              : step === 3
                ? "Connect a channel now or skip it for later."
                : invites
                  ? `${invites} ${invites === 1 ? "invite" : "invites"} ready to send.`
                  : "Invite teammates, or skip for now."}
          </p>
        </Section>
      </div>
    </div>
  );
}

function Section({
  active,
  icon: Icon,
  title,
  className,
  children,
}: {
  active: boolean;
  icon?: LucideIcon;
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-current={active ? "step" : undefined}
      className={cn(
        "rounded-[14px] border bg-ky-bg-surface p-3 transition-[border-color,box-shadow] duration-300",
        className,
        active
          ? "border-ky-primary-subtle-border shadow-[0_0_0_3px_var(--ky-primary-subtle)]"
          : "border-ky-border",
      )}
    >
      {title && (
        <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-ky-text-secondary">
          {Icon && <Icon className="size-3.5" aria-hidden />} {title}
        </p>
      )}
      {children}
    </section>
  );
}

function Row({
  icon: Icon,
  label,
  value,
}: {
  icon?: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <dt className="flex w-20 shrink-0 items-center gap-1.5 text-ky-text-secondary">
        {Icon && <Icon className="size-3.5" aria-hidden />} {label}
      </dt>
      <dd
        className={cn(
          "min-w-0 break-words",
          value ? "text-ky-text" : "text-ky-text-secondary/70",
        )}
      >
        {value || "Not added"}
      </dd>
    </div>
  );
}
