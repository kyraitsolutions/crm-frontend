import {
  AlertTriangle,
  BadgeCheck,
  Bot,
  Building2,
  CheckCircle2,
  CircleDashed,
  ClipboardCheck,
  Clock,
  Copy,
  Gauge,
  Hash,
  Link2,
  Loader2,
  Megaphone,
  MessageCircle,
  Phone,
  RadioTower,
  ShieldCheck,
  Star,
  Tag,
  Webhook,
  XCircle,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { FeatureGate } from "@/components/subscription/FeatureGate";
import { ROUTES } from "@/constants";
import { FEATURE } from "@/constants/subscription.constant";
import { useSubscription } from "@/hooks/useSubscription";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/utils/date.utils";

import { WA_BUTTON, WA_CARD, WA_PRIMARY } from "./WhatsAppPageHeader";
import { WHATSAPP_SETTINGS_BASE } from "./whatsapp-settings-nav";
import type { TWhatsAppOverview } from "./whatsapp-overview.api";

// The account details the old WhatsApp screen listed (connection status, phone number, business
// and WhatsApp Business Account, plan), with readable values instead of Meta's raw codes.

const MUTED = "text-[var(--ky-text-secondary)]";

const human = (value: string | null | undefined) =>
  value
    ? value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, " ")
    : null;

export const ACCOUNT_MODE: Record<string, string> = {
  LIVE: "Live",
  SANDBOX: "Test (sandbox)",
};
export const NAME_STATUS: Record<string, string> = {
  APPROVED: "Approved",
  AVAILABLE_WITHOUT_REVIEW: "Approved (no review needed)",
  PENDING_REVIEW: "In review",
  DECLINED: "Declined",
  EXPIRED: "Expired",
  NONE: "Not submitted",
};
export const PLATFORM: Record<string, string> = {
  CLOUD_API: "Registered (Cloud API)",
  ON_PREMISE: "On-premises API",
  NOT_APPLICABLE: "Not registered",
};
export const THROUGHPUT: Record<string, string> = {
  STANDARD: "Standard · 80 msg/s",
  HIGH: "High · 1,000 msg/s",
  NOT_APPLICABLE: "Not available",
};
export const NUMBER_STATUS: Record<string, string> = {
  CONNECTED: "Connected",
  PENDING: "Pending",
  FLAGGED: "Flagged",
  RESTRICTED: "Restricted",
  DISCONNECTED: "Disconnected",
  BANNED: "Banned",
  DELETED: "Deleted",
  MIGRATED: "Migrated",
  RATE_LIMITED: "Rate limited",
  UNKNOWN: "Unknown",
};
export const QUALITY_LABEL: Record<string, string> = {
  GREEN: "High",
  YELLOW: "Medium",
  RED: "Low",
  UNKNOWN: "Not rated yet",
  NA: "Not rated yet",
};

export const tierLabel = (value: string | null) => {
  if (!value) return null;
  const raw = value.replace(/^TIER_/, "");
  if (/unlimited/i.test(raw)) return "Unlimited";
  const n = Number(raw.replace(/k$/i, "000"));
  return Number.isFinite(n)
    ? `${n.toLocaleString()} customers / day`
    : human(raw);
};

/**
 * Whether customer messages reach Kyra. Meta's subscribed-apps answer decides; when Meta couldn't
 * be asked and the saved copy says "no", it's unknown rather than a false alarm.
 */
export function receivingState(
  account: TWhatsAppOverview["account"],
): "receiving" | "not_subscribed" | "unknown" {
  if (account.webhookSubscribed) return "receiving";
  return account.live?.ok === false ? "unknown" : "not_subscribed";
}

type Tone = "good" | "warn" | "bad" | "neutral";
const TONE: Record<Tone, { pill: string; icon: LucideIcon }> = {
  good: {
    pill: "bg-[color-mix(in_oklab,var(--ky-success)_14%,var(--ky-bg-surface))] text-[var(--ky-success)]",
    icon: CheckCircle2,
  },
  warn: {
    pill: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]",
    icon: AlertTriangle,
  },
  bad: {
    pill: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]",
    icon: XCircle,
  },
  neutral: {
    pill: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
    icon: CircleDashed,
  },
};

function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const Icon = TONE[tone].icon;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
        TONE[tone].pill,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {children}
    </span>
  );
}

function CopyValue({ value, label }: { value: string | null; label: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className={MUTED}>—</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <span className="font-mono text-[13px] tabular-nums">{value}</span>
      <button
        type="button"
        aria-label={copied ? `${label} copied` : `Copy ${label}`}
        title={copied ? "Copied" : "Copy"}
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
        className="grid size-7 shrink-0 place-items-center rounded-md text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
      >
        {copied ? (
          <CheckCircle2
            className="size-3.5 text-[var(--ky-success)]"
            aria-hidden
          />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
      </button>
    </span>
  );
}

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    // Wraps: when the value doesn't fit beside the label (phones), it moves under it, right-aligned.
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
      <span className="flex shrink-0 items-center gap-3">
        <Icon className={cn("size-4 shrink-0", MUTED)} aria-hidden />
        <dt className={cn("text-sm", MUTED)}>{label}</dt>
      </span>
      <dd className="ml-auto flex min-w-0 max-w-full justify-end text-right text-sm text-[var(--ky-text)]">
        {children}
      </dd>
    </div>
  );
}

function Card({
  id,
  title,
  children,
  className,
}: {
  id: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn(WA_CARD, "p-5", className)}>
      <h2 id={id} className="text-[15px] font-semibold text-[var(--ky-text)]">
        {title}
      </h2>
      {children}
    </section>
  );
}

function StatusRow({
  icon: Icon,
  label,
  detail,
  state,
  action,
}: {
  icon: LucideIcon;
  label: string;
  detail: ReactNode;
  state: ReactNode;
  action?: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[var(--ky-text)]">{label}</p>
        <p className={cn("text-xs", MUTED)}>{detail}</p>
        {action}
      </div>
      {state}
    </li>
  );
}

export function AccountDetails({
  data,
  onFix,
  fixing,
  canEdit,
}: {
  data: TWhatsAppOverview;
  onFix: () => void;
  fixing: boolean;
  canEdit: boolean;
}) {
  const { account } = data;
  const { phone } = account;
  const receiving = receivingState(account);
  const registered = phone.platformType
    ? phone.platformType === "CLOUD_API" || phone.platformType === "ON_PREMISE"
    : null;
  const nameTone: Tone = !phone.nameStatus
    ? "neutral"
    : ["APPROVED", "AVAILABLE_WITHOUT_REVIEW"].includes(phone.nameStatus)
      ? "good"
      : phone.nameStatus === "PENDING_REVIEW"
        ? "warn"
        : "bad";
  const qualityTone: Tone =
    phone.qualityRating === "GREEN"
      ? "good"
      : phone.qualityRating === "YELLOW"
        ? "warn"
        : phone.qualityRating === "RED"
          ? "bad"
          : "neutral";

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 [&>*]:min-w-0">
      <Card id="wa-status" title="Connection status">
        <ul className="mt-1 divide-y divide-[var(--ky-border)]">
          <StatusRow
            icon={Link2}
            label="Connected"
            detail={
              account.connectedAt
                ? `Since ${new Date(account.connectedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`
                : "WhatsApp Business Platform"
            }
            state={
              account.isConnected ? (
                <Pill tone="good">Yes</Pill>
              ) : (
                <Pill tone="bad">No</Pill>
              )
            }
          />
          <StatusRow
            icon={Webhook}
            label="Receiving messages"
            detail={
              account.lastInboundAt
                ? `Last customer message ${timeAgo(account.lastInboundAt)}`
                : "No customer message yet"
            }
            state={
              receiving === "receiving" ? (
                <Pill tone="good">Yes</Pill>
              ) : receiving === "unknown" ? (
                <Pill tone="neutral">Couldn't check</Pill>
              ) : (
                <Pill tone="warn">No</Pill>
              )
            }
            action={
              receiving === "not_subscribed" && canEdit ? (
                <button
                  type="button"
                  onClick={onFix}
                  disabled={fixing}
                  className={cn(WA_PRIMARY, "mt-2 h-8 px-3 text-[13px]")}
                >
                  {fixing ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  ) : (
                    <Zap className="size-3.5" aria-hidden />
                  )}
                  {fixing ? "Fixing…" : "Fix now"}
                </button>
              ) : receiving === "not_subscribed" ? (
                <p className="mt-1 text-xs text-[var(--ky-warning)]">
                  Ask an admin to fix this from WhatsApp › Overview.
                </p>
              ) : null
            }
          />
          <StatusRow
            icon={RadioTower}
            label="Number registered"
            detail={
              phone.platformType
                ? (PLATFORM[phone.platformType] ?? human(phone.platformType))
                : "Not known yet"
            }
            state={
              registered == null ? (
                <Pill tone="neutral">—</Pill>
              ) : registered ? (
                <Pill tone="good">Yes</Pill>
              ) : (
                <Pill tone="warn">No</Pill>
              )
            }
            action={
              registered === false ? (
                <Link
                  to={`${WHATSAPP_SETTINGS_BASE}/setting`}
                  className="mt-1 inline-block text-xs font-medium text-[var(--ky-primary-text)] hover:underline"
                >
                  Register with your PIN
                </Link>
              ) : null
            }
          />
          <StatusRow
            icon={ClipboardCheck}
            label="Onboarding completed"
            detail="Business set-up in Meta"
            state={
              account.onboardingCompleted ? (
                <Pill tone="good">Yes</Pill>
              ) : (
                <Pill tone="neutral">No</Pill>
              )
            }
          />
          <StatusRow
            icon={BadgeCheck}
            label="Official business account"
            detail="Green tick next to your name"
            state={
              phone.isOfficialBusinessAccount ? (
                <Pill tone="good">Yes</Pill>
              ) : (
                <Pill tone="neutral">No</Pill>
              )
            }
          />
        </ul>
      </Card>

      <Card id="wa-phone" title="Phone number">
        <dl className="mt-1 divide-y divide-[var(--ky-border)]">
          <Row icon={Hash} label="Phone number ID">
            <CopyValue value={phone.id} label="phone number ID" />
          </Row>
          <Row icon={Phone} label="Number">
            {phone.display || "—"}
          </Row>
          <Row icon={BadgeCheck} label="Display name">
            <span className="break-words">{phone.verifiedName || "—"}</span>
          </Row>
          <Row icon={Tag} label="Name status">
            <Pill tone={nameTone}>
              {(phone.nameStatus && NAME_STATUS[phone.nameStatus]) ||
                human(phone.nameStatus) ||
                "—"}
            </Pill>
          </Row>
          <Row icon={Star} label="Quality">
            <Pill tone={qualityTone}>
              {(phone.qualityRating && QUALITY_LABEL[phone.qualityRating]) ||
                "Not rated yet"}
            </Pill>
          </Row>
          <Row icon={Gauge} label="Messaging limit">
            {tierLabel(phone.messagingLimitTier) || "—"}
          </Row>
          <Row icon={ShieldCheck} label="Account mode">
            {phone.accountMode ? (
              <Pill tone={phone.accountMode === "LIVE" ? "good" : "warn"}>
                {ACCOUNT_MODE[phone.accountMode] ?? human(phone.accountMode)}
              </Pill>
            ) : (
              "—"
            )}
          </Row>
          <Row icon={RadioTower} label="Number status">
            {phone.status ? (
              <Pill
                tone={
                  phone.status === "CONNECTED"
                    ? "good"
                    : [
                          "FLAGGED",
                          "RESTRICTED",
                          "PENDING",
                          "RATE_LIMITED",
                        ].includes(phone.status)
                      ? "warn"
                      : "bad"
                }
              >
                {NUMBER_STATUS[phone.status] ?? human(phone.status)}
              </Pill>
            ) : (
              "—"
            )}
          </Row>
          <Row icon={Zap} label="Throughput">
            {(phone.throughputLevel && THROUGHPUT[phone.throughputLevel]) ||
              human(phone.throughputLevel) ||
              "—"}
          </Row>
        </dl>
      </Card>

      {/* Full width under the two cards above, its two halves side by side (no empty column). */}
      <Card id="wa-business" title="Business" className="xl:col-span-2">
        <div className="grid gap-x-10 md:grid-cols-2 [&>*]:min-w-0">
          <div>
            <h3
              className={cn(
                "mt-3 text-xs font-semibold uppercase tracking-wide",
                MUTED,
              )}
            >
              Meta business
            </h3>
            <dl className="mt-1 divide-y divide-[var(--ky-border)]">
              <Row icon={Hash} label="Business ID">
                <CopyValue value={account.business.id} label="business ID" />
              </Row>
              <Row icon={Building2} label="Business name">
                <span className="break-words">
                  {account.business.name || "—"}
                </span>
              </Row>
            </dl>
          </div>
          <div>
            <h3
              className={cn(
                "mt-5 text-xs font-semibold uppercase tracking-wide md:mt-3",
                MUTED,
              )}
            >
              WhatsApp Business Account
            </h3>
            <dl className="mt-1 divide-y divide-[var(--ky-border)]">
              <Row icon={Hash} label="WABA ID">
                <CopyValue
                  value={account.waba.id}
                  label="WhatsApp Business Account ID"
                />
              </Row>
              <Row icon={Building2} label="Account name">
                <span className="break-words">{account.waba.name || "—"}</span>
              </Row>
              <Row icon={Clock} label="Time zone (Meta ID)">
                {account.waba.timezone || "—"}
              </Row>
              <Row icon={Megaphone} label="Marketing messages">
                {account.waba.marketingMessagesStatus ? (
                  <Pill
                    tone={
                      /ONBOARDED|APPROVED|ELIGIBLE/i.test(
                        account.waba.marketingMessagesStatus,
                      )
                        ? "good"
                        : "neutral"
                    }
                  >
                    {human(account.waba.marketingMessagesStatus)}
                  </Pill>
                ) : (
                  <span className={MUTED}>Not set up</span>
                )}
              </Row>
            </dl>
          </div>
        </div>
      </Card>
    </div>
  );
}

/** What the plan includes: WhatsApp messaging, and the AI agent (premium). */
export function PlanCards() {
  const { canAccessFeature, isTrial, usage, limits, isExpired } =
    useSubscription();
  const allowed = canAccessFeature(FEATURE.WHATSAPP_AI_AGENT);
  const used = usage?.aiConversations ?? 0;
  const limit = limits?.aiConversationsPerMonth ?? 0;

  return (
    <div className="flex h-full flex-col gap-5">
      <section aria-labelledby="wa-plan" className={cn(WA_CARD, "p-5")}>
        <div className="flex items-start justify-between gap-3">
          <h2
            id="wa-plan"
            className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]"
          >
            <MessageCircle className={cn("size-4", MUTED)} aria-hidden />{" "}
            WhatsApp messaging
          </h2>
          <Pill tone="good">Included</Pill>
        </div>
        <p className={cn("mt-2 text-sm", MUTED)}>
          Send and receive messages, run campaigns and manage chats. Included in
          your plan, within its monthly message limits. WhatsApp charges for
          template messages separately.
        </p>
      </section>

      <section
        aria-labelledby="wa-ai"
        className={cn(WA_CARD, "flex flex-1 flex-col p-5")}
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="wa-ai"
            className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]"
          >
            <Bot className={cn("size-4", MUTED)} aria-hidden /> WhatsApp AI
            agent
          </h2>
          <span className="rounded-md bg-[var(--ky-warning-bg)] px-2 py-0.5 text-xs font-medium text-[var(--ky-warning)]">
            Premium
          </span>
        </div>
        <p className={cn("mt-2 text-sm", MUTED)}>
          Answers customers, qualifies leads and hands chats to your team when
          needed.
        </p>
        {isTrial && allowed && (
          <p className={cn("mt-2 text-xs", MUTED)}>
            Trial: {used.toLocaleString()} of {limit.toLocaleString()} AI
            conversations used
          </p>
        )}
        {allowed && limit > 0 && used >= limit && (
          <p className="mt-2 text-xs text-[var(--ky-danger)]">
            You've used all AI conversations in your plan. Upgrade to keep
            going.
          </p>
        )}
        {isExpired && (
          <p className={cn("mt-2 text-xs", MUTED)}>Your trial has ended.</p>
        )}
        <div className="mt-auto pt-4">
          <FeatureGate
            feature={FEATURE.WHATSAPP_AI_AGENT}
            loaderClassName="h-9"
            fallback={
              <Link
                to="/dashboard/settings/subscription"
                className={WA_PRIMARY}
              >
                Upgrade to enable
              </Link>
            }
          >
            <Link
              to={`${ROUTES.DASHBOARD}/settings/ai-agent`} // the one AI agent (Settings › AI Agent), shared by every channel
              className={WA_BUTTON}
            >
              <Bot className="size-4" aria-hidden />{" "}
              {isTrial ? "Continue with AI agent" : "Set up AI agent"}
            </Link>
          </FeatureGate>
        </div>
      </section>
    </div>
  );
}
