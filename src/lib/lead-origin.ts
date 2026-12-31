// Words for where a lead came from: channels, sources, devices, places and pages.
// The keys come from the API (crm-backend utils/lead-tracking.util.ts); the lead page's
// "Where they came from" card and the dashboard's lead origin cards both use these.

const titleCase = (text: string) => text.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const CHANNEL_LABELS: Record<string, string> = {
  google_ads: "Google Ads",
  meta_ads: "Meta Ads",
  microsoft_ads: "Microsoft Ads",
  paid_search: "Paid search",
  paid_social: "Paid social",
  display: "Display ads",
  email: "Email",
  messaging: "SMS / WhatsApp",
  organic_search: "Search (organic)",
  organic_social: "Social (organic)",
  ai_assistant: "AI assistants",
  referral: "Other websites",
  campaign: "Other campaigns",
  direct: "Direct",
  manual: "Added by hand",
  import: "Imported",
  untracked: "Not tracked",
};

/** One line on what a channel means, for tooltips. */
export const CHANNEL_HINTS: Record<string, string> = {
  google_ads: "Clicked a Google ad",
  meta_ads: "A Facebook or Instagram ad, including instant-form lead ads",
  microsoft_ads: "Clicked a Bing / Microsoft ad",
  paid_search: "A paid search ad (campaign tags say cpc / ppc)",
  paid_social: "A paid social ad (TikTok, LinkedIn or tagged paid social)",
  display: "A banner or display ad",
  email: "A link in an email or newsletter",
  messaging: "A link in an SMS, WhatsApp or push message",
  organic_search: "Found you on Google, Bing or another search engine",
  organic_social: "A post, profile link or bio on Instagram, Facebook, LinkedIn…",
  ai_assistant: "Came from ChatGPT, Gemini, Perplexity or another AI assistant",
  referral: "A link on another website",
  campaign: "A tagged link (utm_source) that isn't an ad, email or social",
  direct: "Typed your address, used a bookmark, or an app that hides where they came from",
  manual: "Added by a teammate",
  import: "Imported from a file",
  untracked: "Arrived before tracking, or no details were sent",
};

export const channelLabel = (key?: string | null) => (key ? CHANNEL_LABELS[key] ?? titleCase(key) : "");

const SOURCE_NAMES: Record<string, string> = {
  google: "Google",
  bing: "Bing",
  yahoo: "Yahoo",
  duckduckgo: "DuckDuckGo",
  yandex: "Yandex",
  baidu: "Baidu",
  ecosia: "Ecosia",
  brave: "Brave Search",
  naver: "Naver",
  instagram: "Instagram",
  facebook: "Facebook",
  fb: "Facebook",
  ig: "Instagram",
  meta: "Meta",
  messenger: "Messenger",
  x: "X (Twitter)",
  twitter: "X (Twitter)",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  pinterest: "Pinterest",
  reddit: "Reddit",
  quora: "Quora",
  threads: "Threads",
  tiktok: "TikTok",
  snapchat: "Snapchat",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  newsletter: "Newsletter",
  "chatgpt.com": "ChatGPT",
  "chat.openai.com": "ChatGPT",
  chatgpt: "ChatGPT",
  "perplexity.ai": "Perplexity",
  "gemini.google.com": "Gemini",
  "copilot.microsoft.com": "Copilot",
  "claude.ai": "Claude",
  "meta.ai": "Meta AI",
};

/** "instagram" → "Instagram", "chatgpt.com" → "ChatGPT", "tripadvisor.in" stays as it is. */
export const sourceName = (source?: string | null) => {
  const key = String(source || "").trim().toLowerCase();
  if (!key) return "";
  return SOURCE_NAMES[key] ?? (key.includes(".") ? key : titleCase(key));
};

/** How the lead reached Kyra (its source.name). */
export const ENTRY_LABELS: Record<string, string> = {
  webform: "Lead form",
  chatbot: "Chatbot",
  webhook: "Webhook / API",
  website: "Website",
  facebook: "Meta lead ad",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  google_ads: "Google Ads",
  manual: "Added by hand",
  import: "Imported",
};
export const entryLabel = (key?: string | null) => ENTRY_LABELS[String(key || "manual")] ?? titleCase(String(key));

/** Sources whose leads come from outside (a visitor), so visitor details can exist. */
export const OUTSIDE_SOURCES = new Set(["webform", "chatbot", "webhook", "website", "facebook", "instagram", "google_ads"]);

export const DEVICE_LABELS: Record<string, string> = {
  mobile: "Mobile",
  tablet: "Tablet",
  desktop: "Desktop",
  bot: "Bot",
  server: "Sent by a server",
};

type Device = { type?: string; browser?: string; browserVersion?: string; os?: string; osVersion?: string; brand?: string; model?: string; inApp?: string };

/** "vivo V2503" / "Android 17 · Instagram's browser". Empty title when nothing is known. */
export function deviceSummary(device?: Device | null) {
  if (!device) return { title: "", detail: "" };
  const phone = [device.brand && device.brand.charAt(0).toUpperCase() + device.brand.slice(1), device.model]
    .filter(Boolean)
    .join(" ")
    .replace(/^Apple (iPhone|iPad)$/, "$1");
  const system = [device.os, device.osVersion].filter(Boolean).join(" ");
  const browser = device.inApp ? `${device.inApp}'s browser` : [device.browser, device.browserVersion].filter(Boolean).join(" ");
  if (device.type === "server") return { title: DEVICE_LABELS.server, detail: device.browser || "" };
  const title = phone || system || DEVICE_LABELS[device.type || ""] || browser;
  const detail = [phone ? system : "", browser !== title ? browser : ""].filter(Boolean).join(" · ");
  return { title, detail };
}

type Place = { city?: string; region?: string; country?: string };

/** "Kolkata, West Bengal, India" without repeats ("Delhi, Delhi, India" → "Delhi, India"). */
export function placeOf(location?: Place | null) {
  if (!location) return "";
  const parts: string[] = [];
  for (const part of [location.city, location.region, location.country]) {
    const value = String(part || "").trim();
    if (value && !parts.some((p) => p.toLowerCase() === value.toLowerCase())) parts.push(value);
  }
  return parts.join(", ");
}

/** "arohapalms.com/contact" from a full address: no https://, no query string. */
export function shortUrl(url?: string | null) {
  if (!url) return "";
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/+$/, "");
    return `${u.hostname.replace(/^www\./, "")}${path}`;
  } catch {
    return url;
  }
}

export const safeHref = (url?: string | null) => (url && /^https?:\/\//i.test(url) ? url : undefined);
