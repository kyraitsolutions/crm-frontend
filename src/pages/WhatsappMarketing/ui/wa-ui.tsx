import { ExternalLink, FileText, ImageIcon, Phone, Reply, Video } from "lucide-react";

import { cn } from "@/lib/utils";

import type { TCampaignVariable, TMarketingTemplate, TRetargetSegment, TTemplateSlot, TVariableSource } from "../types";

/** WhatsApp marketing (Figma N7) helpers. Cards, pills and meters come from the email kit. */
export {
  CARD,
  CARD_TITLE,
  Card,
  CampaignStatus,
  DIALOG,
  EmailPage as MarketingPage,
  EmptyState,
  ErrorBanner,
  INPUT,
  MUTED,
  MeterRow,
  PageHeader,
  Pill,
  Skeleton,
  Spinner,
  day,
  num,
  pct,
  when,
} from "@/pages/EmailMarketing/ui/email-ui";

export const SOURCE_OPTIONS: { value: TVariableSource; label: string }[] = [
  { value: "first_name", label: "First name" },
  { value: "name", label: "Full name" },
  { value: "last_name", label: "Last name" },
  { value: "phone", label: "Phone number" },
  { value: "email", label: "Email" },
  { value: "attribute", label: "Other contact field" },
  { value: "static", label: "Same text for everyone" },
];

export const SEGMENT_TEXT: Record<TRetargetSegment, { label: string; hint: string }> = {
  unread: { label: "Didn't read", hint: "Delivered or sent, but not opened yet." },
  failed: { label: "Failed (can retry)", hint: "Failures a retry can fix. Numbers not on WhatsApp are left out." },
  no_reply: { label: "Read, no reply", hint: "Opened the message but never answered." },
};

export const CONTACT_SOURCE_LABEL: Record<string, string> = {
  chatbot: "Chatbot",
  website: "Website",
  webform: "Web form",
  google_ads: "Google Ads",
  manual: "Added by hand",
  import: "Import",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  facebook: "Facebook",
  webhook: "Webhook",
};
export const sourceLabel = (value: string) => CONTACT_SOURCE_LABEL[value] ?? value.replace(/_/g, " ");

const isNameSlot = (slot: TTemplateSlot) => /name/i.test(slot.name) || (slot.component !== "button" && slot.name === "1");

/** The URL before the variable in a dynamic link button ("https://shop.in/track/"). */
export function urlPrefix(template: TMarketingTemplate | null | undefined, slot: TTemplateSlot) {
  const buttons = template?.components.find((c) => c.type === "BUTTONS")?.buttons ?? [];
  const url = String(buttons[slot.buttonIndex ?? -1]?.url ?? "");
  return url.split("{{")[0];
}

/** A sensible starting mapping: names → first name, everything else → the template's sample. */
export function defaultVariables(template: TMarketingTemplate): TCampaignVariable[] {
  return template.slots.map((slot) => {
    if (slot.kind === "text" && isNameSlot(slot)) return { key: slot.key, source: "first_name", fallback: "there" };
    if (slot.kind === "url") {
      const prefix = urlPrefix(template, slot);
      const example = slot.example ?? "";
      return { key: slot.key, source: "static", value: prefix && example.startsWith(prefix) ? example.slice(prefix.length) : "" };
    }
    if (slot.kind === "media") return { key: slot.key, source: "static", value: "" };
    return { key: slot.key, source: "static", value: slot.example ?? "" };
  });
}

const isHttpsUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".");
  } catch {
    return false;
  }
};

/** Same rules as the server (campaign-template.util): what's still needed, per slot key. */
export function slotProblems(slots: TTemplateSlot[], variables: TCampaignVariable[]): Record<string, string> {
  const byKey = new Map(variables.map((v) => [v.key, v]));
  const problems: Record<string, string> = {};
  for (const slot of slots) {
    const v = byKey.get(slot.key);
    if (!v) problems[slot.key] = "Choose a value";
    else if (slot.kind === "media") {
      if (!isHttpsUrl(String(v.value || "").trim())) problems[slot.key] = "Paste a public https:// link";
    } else if (v.source === "static") {
      if (!String(v.value || "").trim()) problems[slot.key] = slot.kind === "coupon" ? "Enter the code" : "Enter the text";
    } else if (v.source === "attribute" && !String(v.value || "").trim()) problems[slot.key] = "Enter the contact field name";
    else if (!["name", "first_name", "last_name"].includes(v.source) && !String(v.fallback || "").trim()) {
      problems[slot.key] = "Add a fallback for contacts without it";
    }
  }
  return problems;
}

const SAMPLE: Record<string, string> = { name: "Asha Rao", first_name: "Asha", last_name: "Rao", phone: "+91 98765 43210", email: "asha@example.com" };

/** What a slot shows in the preview: the sample contact's value, the fixed text, or the field name. */
export function previewValue(slot: TTemplateSlot, variable?: TCampaignVariable) {
  if (!variable) return `{{${slot.name}}}`;
  if (variable.source === "static") return String(variable.value || "").trim() || `{{${slot.name}}}`;
  if (variable.source === "attribute") return variable.value ? `[${variable.value}]` : `{{${slot.name}}}`;
  return SAMPLE[variable.source] ?? `{{${slot.name}}}`;
}

/** Text with {{vars}} swapped for preview values; filled ones are highlighted. */
function Filled({ text, component, slots, variables }: { text: string; component: "header" | "body"; slots: TTemplateSlot[]; variables: TCampaignVariable[] }) {
  const byKey = new Map(variables.map((v) => [v.key, v]));
  const parts = text.split(/({{\s*[^{}]+?\s*}})/g);
  return (
    <>
      {parts.map((part, i) => {
        const match = part.match(/^{{\s*([^{}]+?)\s*}}$/);
        if (!match) return <span key={i}>{part}</span>;
        const slot = slots.find((s) => s.component === component && s.name === match[1].trim());
        const value = slot ? previewValue(slot, byKey.get(slot.key)) : part;
        const empty = value.startsWith("{{");
        return (
          <mark key={i} className={cn("rounded px-0.5 text-inherit", empty ? "bg-[var(--ky-warning-bg)]" : "bg-[color-mix(in_srgb,var(--ky-chat-link)_14%,transparent)]")}>
            {value}
          </mark>
        );
      })}
    </>
  );
}

const MEDIA_ICON = { IMAGE: ImageIcon, VIDEO: Video, DOCUMENT: FileText } as const;

/** Phone preview of the template as one contact will see it (Figma N7 "Phone preview"). */
export function MessagePreview({ template, variables, businessName }: { template: TMarketingTemplate | null; variables: TCampaignVariable[]; businessName?: string }) {
  if (!template) {
    return (
      <div className="grid min-h-48 place-items-center rounded-xl bg-[var(--ky-chat-bg)] p-6 text-center text-sm text-[var(--ky-chat-meta)]">
        Pick a template to see the message here.
      </div>
    );
  }
  const header = template.components.find((c) => c.type === "HEADER");
  const body = template.components.find((c) => c.type === "BODY");
  const footer = template.components.find((c) => c.type === "FOOTER");
  const buttons = template.components.find((c) => c.type === "BUTTONS")?.buttons ?? [];
  const mediaSlot = template.slots.find((s) => s.kind === "media");
  const mediaUrl = mediaSlot ? String(variables.find((v) => v.key === mediaSlot.key)?.value || "") : "";
  const format = String(header?.format || "").toUpperCase() as keyof typeof MEDIA_ICON;
  const MediaIcon = MEDIA_ICON[format];

  return (
    <div className="rounded-xl bg-[var(--ky-chat-bg)] p-3 sm:p-4" aria-label="Message preview">
      {businessName && <p className="mb-2 text-center text-[11px] font-medium text-[var(--ky-chat-meta)]">{businessName}</p>}
      <div className="max-w-[20rem] overflow-hidden rounded-lg rounded-tl-none border border-[var(--ky-chat-border)] bg-[var(--ky-chat-in)] text-[var(--ky-chat-text)] shadow-[var(--ky-chat-shadow)]">
        {MediaIcon &&
          (format === "IMAGE" && /^https:\/\//.test(mediaUrl) ? (
            <img src={mediaUrl} alt="" className="aspect-[1.91/1] w-full object-cover" onError={(e) => ((e.currentTarget.style.display = "none"))} />
          ) : (
            <div className="grid aspect-[1.91/1] place-items-center bg-[var(--ky-chat-card)] text-[var(--ky-chat-meta)]">
              <MediaIcon className="size-8" aria-hidden />
            </div>
          ))}
        <div className="space-y-1.5 px-3 py-2 text-[13.5px] leading-5">
          {header?.text && !MediaIcon && (
            <p className="font-semibold">
              <Filled text={header.text} component="header" slots={template.slots} variables={variables} />
            </p>
          )}
          {body?.text && (
            <p className="whitespace-pre-wrap break-words">
              <Filled text={body.text} component="body" slots={template.slots} variables={variables} />
            </p>
          )}
          {footer?.text && <p className="text-xs text-[var(--ky-chat-meta)]">{footer.text}</p>}
          <p className="text-right text-[10px] text-[var(--ky-chat-meta)]">10:30</p>
        </div>
        {buttons.length > 0 && (
          <div className="divide-y divide-[var(--ky-chat-border)] border-t border-[var(--ky-chat-border)]">
            {buttons.map((button, i) => {
              const Icon = button.type === "URL" ? ExternalLink : button.type === "PHONE_NUMBER" ? Phone : Reply;
              return (
                <p key={i} className="flex items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-medium text-[var(--ky-chat-link)]">
                  <Icon className="size-3.5" aria-hidden />
                  {button.text || "Button"}
                </p>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export const money = (amount: number, currency = "INR") => {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
};
