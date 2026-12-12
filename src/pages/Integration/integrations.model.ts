import { Code2, FileText, MessagesSquare, PhoneCall, type LucideIcon } from "lucide-react";
import type { IconType } from "react-icons";
import { SiAmazonsimpleemailservice, SiFacebook, SiGoogleads, SiGooglesheets, SiInstagram, SiWhatsapp } from "react-icons/si";

import exotelLogo from "@/assets/logos/exotel.svg";
import { ApiService } from "@/services/api.service";

// Settings › Integrations. What Kyra connects to today (status from the API) and what is
// planned for a CRM like this one. Only CRM-relevant tools: no generic app directory.

export type TIntegrationKey =
  | "whatsapp"
  | "facebook"
  | "instagram"
  | "website_chat"
  | "lead_forms"
  | "webhooks"
  | "email"
  | "exotel"
  | "email_domain"
  | "google_ads"
  | "google_sheets";

export type TIntegrationState = "connected" | "not_connected" | "built_in" | "needs_attention" | "coming_soon";

export const CATEGORIES = ["Messaging", "Lead capture", "Email", "Calling", "Developer", "Productivity"] as const;
export type TCategory = (typeof CATEGORIES)[number];

export type TCatalogItem = {
  key: TIntegrationKey;
  name: string;
  category: TCategory;
  /** One line on the card. */
  summary: string;
  /** What it does, on the Manage page. */
  about: string[];
  icon: IconType | LucideIcon;
  /** The provider's own logo (an image URL). Shown instead of `icon` when set. */
  logo?: string;
  /** Brand colour for the icon tile. */
  color: string;
  /** Where Connect / Set up goes (account id filled in). */
  setup?: (accountId: string) => string;
  /** Which API disconnects it. */
  disconnect?: "whatsapp" | "meta";
  /** Planned: shown with "Coming soon" and what it will do. */
  planned?: boolean;
  docs?: string;
};

const account = (accountId: string) => `/dashboard/account/${accountId}`;

export const CATALOG: TCatalogItem[] = [
  {
    key: "whatsapp",
    name: "WhatsApp Business",
    category: "Messaging",
    summary: "Chat with customers, send approved templates and campaigns from your business number.",
    about: [
      "Messages to your number land in the Inbox; replies go out from it.",
      "Free replies within 24 hours of the customer's last message; after that, approved templates only (Meta's rule).",
      "Templates, broadcasts and the AI agent use this connection.",
    ],
    icon: SiWhatsapp,
    color: "#25D366",
    setup: () => "/dashboard/settings/whatsapp/overview",
    disconnect: "whatsapp",
    docs: "https://developers.facebook.com/docs/whatsapp/cloud-api",
  },
  {
    key: "facebook",
    name: "Facebook Pages & Lead Ads",
    category: "Lead capture",
    summary: "Leads from your Facebook lead ads arrive in Leads Centre within seconds.",
    about: ["Each lead form submission on your Page becomes a lead (source: Meta).", "See posts, lead forms and Page insights.", "Messenger chats come into the Inbox."],
    icon: SiFacebook,
    color: "#1877F2",
    setup: () => "/dashboard/settings/facebook/overview",
    disconnect: "meta",
  },
  {
    key: "instagram",
    name: "Instagram",
    category: "Messaging",
    summary: "Reply to Instagram DMs from the Inbox. Connects through your Facebook Page.",
    about: ["Uses the Instagram professional account linked to your Facebook Page.", "Same 24-hour reply window as WhatsApp.", "Disconnecting Facebook also disconnects Instagram."],
    icon: SiInstagram,
    color: "#E4405F",
    setup: () => "/dashboard/settings/instagram",
    disconnect: "meta",
  },
  {
    key: "website_chat",
    name: "Website chat & chatbots",
    category: "Messaging",
    summary: "A chat widget for your website with bots that qualify visitors and capture leads.",
    about: ["Add the widget to your site with one script.", "Bots ask your questions and save the answers as a lead.", "Hand over to a person from the Inbox."],
    icon: MessagesSquare,
    color: "#0891B2",
    setup: (id) => `${account(id)}/chatbot`,
  },
  {
    key: "lead_forms",
    name: "Lead forms",
    category: "Lead capture",
    summary: "Forms for your website or a shared link. Every response becomes a lead.",
    about: ["Build a form, copy its link or embed code.", "Responses are checked and land in Leads Centre with the form's name.", "Assign new leads to a team member automatically."],
    icon: FileText,
    color: "#7C3AED",
    setup: (id) => `${account(id)}/lead-forms`,
  },
  {
    key: "webhooks",
    name: "Webhooks & API",
    category: "Developer",
    summary: "Send leads to Kyra from any system with a secure token.",
    about: ["Create a token and POST leads to your workspace's lead endpoint.", "Use it from your website backend, Zapier, Make or your own scripts.", "Turn a token off any time."],
    icon: Code2,
    color: "#475569",
    setup: () => "/dashboard/settings/webhook",
  },
  {
    key: "email",
    name: "Email (Amazon SES)",
    category: "Email",
    summary: "Campaigns and alerts go out from Kyra's verified sender on Amazon SES.",
    about: ["Email campaigns, notifications and sign-in codes are sent through Amazon SES.", "Opens and clicks are tracked on campaigns.", "Sending from your own domain is coming next (see below)."],
    icon: SiAmazonsimpleemailservice,
    color: "#DD344C",
    setup: (id) => `${account(id)}/email-marketing`,
  },
  // ── Planned ──
  {
    key: "email_domain",
    name: "Send from your own domain",
    category: "Email",
    summary: "Send campaigns from you@yourcompany.com, verified on Amazon SES.",
    about: [
      "Add your domain and we give you the DNS records to add (DKIM, SPF, DMARC).",
      "Kyra checks them and shows when the domain is verified.",
      "See sending records for your domain: delivered, bounced, complaints.",
    ],
    icon: SiAmazonsimpleemailservice,
    color: "#DD344C",
    planned: true,
  },
  {
    key: "exotel",
    name: "Exotel calling",
    category: "Calling",
    summary: "Call leads from Kyra, record calls and see your Exotel balance.",
    about: ["Click to call a lead; the call is logged on the lead with its recording.", "See your Exotel balance and recharge from here.", "Missed calls become follow-ups."],
    icon: PhoneCall,
    logo: exotelLogo,
    color: "#16A34A",
    planned: true,
  },
  {
    key: "google_ads",
    name: "Google Ads lead forms",
    category: "Lead capture",
    summary: "Leads from Google lead form assets go straight to Leads Centre.",
    about: ["Paste a webhook URL and key into Google Ads once.", "Each lead arrives with its campaign and ad group."],
    icon: SiGoogleads,
    color: "#4285F4",
    planned: true,
  },
  {
    key: "google_sheets",
    name: "Google Sheets",
    category: "Productivity",
    summary: "Keep a live copy of your leads in a Google Sheet.",
    about: ["New and updated leads are written to a sheet you choose.", "Pick which columns to send."],
    icon: SiGooglesheets,
    color: "#0F9D58",
    planned: true,
  },
];

export const catalogItem = (key: string) => CATALOG.find((item) => item.key === key);

// ── API ──

export type TOverviewItem = {
  status: Exclude<TIntegrationState, "coming_soon">;
  integrationId?: string | null;
  connectedAt?: string | null;
  details?: Record<string, any> | null;
  stats?: Record<string, number | undefined>;
};
export type TOverview = { checkedAt: string; items: Partial<Record<TIntegrationKey, TOverviewItem>> };

class IntegrationsApi extends ApiService {
  overview = (accountId: string) => this.get(`/integration/${accountId}`);
  disconnect = (kind: "whatsapp" | "meta", accountId: string, integrationId: string) =>
    this.post(kind === "whatsapp" ? "/integration/whatsapp/disconnect" : "/integration/meta/auth/disconnect", { accountId, integrationId });
}
export const integrationsApi = new IntegrationsApi();

/** Card / page state: planned items are always "coming soon"; others follow the API. */
export const stateOf = (item: TCatalogItem, overview: TOverview | null): TIntegrationState =>
  item.planned ? "coming_soon" : (overview?.items[item.key]?.status ?? "not_connected");

export const STATE_LABEL: Record<TIntegrationState, string> = {
  connected: "Connected",
  not_connected: "Not connected",
  built_in: "Built in",
  needs_attention: "Needs attention",
  coming_soon: "Coming soon",
};
