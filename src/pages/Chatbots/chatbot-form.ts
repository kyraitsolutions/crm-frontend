/** The chatbot settings form: defaults, API mapping, choices and checks (mirrors the server rules). */

export type TChatbotTheme = {
  brandColor: string;
  contrastColor: string;
  backgroundColor: string;
  messageColor: string;
  userMessageColor: string;
  typeface: string;
  fontSize: number;
  fontWeight: string;
  avatarStyle: string;
  avatarUrl: string;
  showAvatar: boolean;
  roundedCorners: boolean;
  borderWidth: number;
  borderColor: string;
  widgetPosition: "bottom-right" | "bottom-left" | "top-right" | "top-left";
  showLauncher: boolean;
  launcherLabel: string;
  launcherSize: number;
  messageAlignment: string;
  showTimestamps: boolean;
  animationStyle: "slide" | "fade" | "none";
  shadowIntensity: number;
  opacity: number;
  customCSS: string;
};

export type TChatbotConfig = {
  enableWidgetMessage: boolean;
  language: "english" | "hindi";
  enableRantingAndFeedback: boolean;
  ratingAndFeedback: { rating: number; feedback: string };
  chat_transcript: boolean;
  enableVoiceNote: boolean;
  responseInterval: 0 | 1 | 2;
  initiateChatbot: "immediate" | "action";
  showBranding: boolean;
  autoOpenAfterSeconds: number | null;
  brandLabelText: string;
  enableBrandLabel: boolean;
  showTypingIndicator: boolean;
  /** Send chat events to the website's Google Tag Manager / GA4. */
  trackEvents: boolean;
  gtmId: string;
  ga4MeasurementId: string;
};

export type TChatbotConversation = {
  showWelcomeMessage: boolean;
  welcomeMessage: string;
  fallbackMessage: string;
  thankyouMessage: string;
  waitingMessage: string;
};

export type TChatbotForm = {
  name: string;
  description: string;
  status: boolean;
  flowId: string;
  theme: TChatbotTheme;
  config: TChatbotConfig;
  conversation: TChatbotConversation;
};

export type TChatbotListItem = {
  id: string;
  name: string;
  description?: string;
  status: boolean;
  flowId?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export const DEFAULT_COLOR = "#E11D48";

export const CHATBOT_DEFAULTS: TChatbotForm = {
  name: "",
  description: "",
  status: true,
  flowId: "",
  theme: {
    brandColor: DEFAULT_COLOR,
    contrastColor: "#FFFFFF",
    backgroundColor: DEFAULT_COLOR,
    messageColor: "#1F2937",
    userMessageColor: "#FFFFFF",
    typeface: "Inter",
    fontSize: 14,
    fontWeight: "normal",
    avatarStyle: "round",
    avatarUrl: "",
    showAvatar: true,
    roundedCorners: true,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    widgetPosition: "bottom-right",
    showLauncher: true,
    launcherLabel: "Need help? Chat with us",
    launcherSize: 56,
    messageAlignment: "left",
    showTimestamps: true,
    animationStyle: "slide",
    shadowIntensity: 20,
    opacity: 100,
    customCSS: "",
  },
  config: {
    enableWidgetMessage: true,
    language: "english",
    enableRantingAndFeedback: true,
    ratingAndFeedback: { rating: 5, feedback: "" },
    chat_transcript: true,
    enableVoiceNote: false,
    responseInterval: 0,
    initiateChatbot: "immediate",
    showBranding: true,
    autoOpenAfterSeconds: null,
    brandLabelText: "",
    enableBrandLabel: false,
    showTypingIndicator: true,
    trackEvents: false,
    gtmId: "",
    ga4MeasurementId: "",
  },
  conversation: {
    showWelcomeMessage: true,
    welcomeMessage: "Hi there! How can we help you today?",
    fallbackMessage: "Sorry, I didn't get that. Could you say it another way?",
    thankyouMessage: "Thanks for chatting with us. Please rate this chat before you go.",
    waitingMessage: "Please wait while we connect you to someone from our team.",
  },
};

type TApiChatbot = Partial<Omit<TChatbotForm, "theme" | "config" | "conversation" | "flowId">> & {
  id?: string;
  flowId?: string | null;
  theme?: Partial<TChatbotTheme>;
  config?: Partial<TChatbotConfig>;
  conversation?: Partial<TChatbotConversation>;
};

const keep = <T extends object>(defaults: T, value?: Partial<T> | null): T => {
  const out = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof T)[]) {
    const v = value?.[key];
    if (v !== undefined && v !== null) out[key] = v as T[keyof T];
  }
  return out;
};

/** API → form, with defaults for anything missing (older chatbots lack some settings). */
export function fromApi(doc: TApiChatbot | null | undefined): TChatbotForm {
  const theme = keep(CHATBOT_DEFAULTS.theme, doc?.theme);
  const config = keep(CHATBOT_DEFAULTS.config, doc?.config);
  // autoOpenAfterSeconds: null means "never", keep it.
  if (doc?.config && "autoOpenAfterSeconds" in doc.config) config.autoOpenAfterSeconds = doc.config.autoOpenAfterSeconds ?? null;
  // Older chatbots: "own text" on with no text means the default line.
  if (config.enableBrandLabel && !config.brandLabelText.trim()) config.enableBrandLabel = false;
  if (!config.ratingAndFeedback?.rating) config.ratingAndFeedback = { rating: 5, feedback: config.ratingAndFeedback?.feedback ?? "" };
  return {
    name: doc?.name ?? "",
    description: doc?.description ?? "",
    status: doc?.status ?? true,
    flowId: doc?.flowId ? String(doc.flowId) : "",
    theme,
    config,
    conversation: keep(CHATBOT_DEFAULTS.conversation, doc?.conversation),
  };
}

/** Form → API. The main colour and its text colour are written to both theme keys the widget reads. */
export function toPayload(form: TChatbotForm) {
  return {
    name: form.name.trim(),
    description: form.description.trim(),
    status: form.status,
    flowId: form.flowId || null,
    theme: {
      ...form.theme,
      brandColor: form.theme.backgroundColor,
      contrastColor: form.theme.userMessageColor,
      avatarUrl: form.theme.avatarUrl.trim(),
      launcherLabel: form.theme.launcherLabel.trim(),
    },
    config: {
      ...form.config,
      brandLabelText: form.config.brandLabelText.trim(),
      gtmId: form.config.gtmId.trim().toUpperCase(),
      ga4MeasurementId: form.config.ga4MeasurementId.trim().toUpperCase(),
    },
    conversation: form.conversation,
  };
}

export const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export type TChatbotErrors = Partial<Record<"name" | "avatarUrl" | "backgroundColor" | "userMessageColor" | "messageColor" | "brandLabelText" | "gtmId" | "ga4MeasurementId", string>>;

export const GTM_ID = /^GTM-[A-Z0-9]{4,12}$/i;
export const GA4_ID = /^G-[A-Z0-9]{4,15}$/i;

export function validate(form: TChatbotForm): TChatbotErrors {
  const errors: TChatbotErrors = {};
  if (!form.name.trim()) errors.name = "Give the chatbot a name.";
  else if (form.name.trim().length > 80) errors.name = "Keep the name under 80 characters.";
  const url = form.theme.avatarUrl.trim();
  if (url && !/^https?:\/\/\S+\.\S+/i.test(url)) errors.avatarUrl = "Use a link that starts with https://";
  for (const key of ["backgroundColor", "userMessageColor", "messageColor"] as const) {
    if (!HEX.test(form.theme[key])) errors[key] = "Use a colour like #E11D48.";
  }
  if (form.config.showBranding && form.config.enableBrandLabel && !form.config.brandLabelText.trim()) errors.brandLabelText = "Type the line to show, or turn off your own text.";
  const gtm = form.config.gtmId.trim();
  const ga4 = form.config.ga4MeasurementId.trim();
  if (gtm && !GTM_ID.test(gtm)) errors.gtmId = "Use your container id, like GTM-ABC1234.";
  if (ga4 && !GA4_ID.test(ga4)) errors.ga4MeasurementId = "Use your measurement id, like G-ABC123DEF4.";
  return errors;
}

export const COLOR_SWATCHES = ["#E11D48", "#DB2777", "#9333EA", "#4F46E5", "#2563EB", "#0284C7", "#0D9488", "#16A34A", "#CA8A04", "#EA580C", "#3B5D50", "#111827"];

export const FONT_OPTIONS = ["Inter", "Roboto", "Open Sans", "Lato", "Arial", "Helvetica"].map((f) => ({ value: f, label: f }));
export const SIZE_OPTIONS = [12, 13, 14, 15, 16, 18].map((n) => ({ value: String(n), label: `${n} px${n === 14 ? " (default)" : ""}` }));
export const POSITION_OPTIONS = [
  { value: "bottom-right", label: "Bottom right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "top-right", label: "Top right" },
  { value: "top-left", label: "Top left" },
];
export const LAUNCHER_SIZES = [
  { value: "48", label: "Small" },
  { value: "56", label: "Medium" },
  { value: "64", label: "Large" },
];
export const ANIMATION_OPTIONS = [
  { value: "slide", label: "Slide up" },
  { value: "fade", label: "Fade in" },
  { value: "none", label: "No animation" },
];
export const AUTO_OPEN_OPTIONS = [
  { value: "never", label: "Never: visitors open it" },
  ...[3, 5, 10, 20, 30, 60].map((n) => ({ value: String(n), label: `After ${n} seconds` })),
];
export const LANGUAGE_OPTIONS = [
  { value: "english", label: "English" },
  { value: "hindi", label: "Hindi" },
];
export const START_OPTIONS = [
  { value: "immediate", label: "As soon as the chat opens" },
  { value: "action", label: "After the visitor writes first" },
];
export const DELAY_OPTIONS = [
  { value: "0", label: "Instant" },
  { value: "1", label: "1 second (feels more natural)" },
  { value: "2", label: "2 seconds" },
];

/** Readable text colour on a background: black or white. */
export function readableOn(hex: string) {
  const full = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const n = parseInt(full.slice(1, 7), 16);
  if (Number.isNaN(n)) return "#FFFFFF";
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#111827" : "#FFFFFF";
}

export const WIDGET_SRC = "https://chatbot.kyraitsolutions.com/widget/chatbot-script.js";

export function installCode(accountId: string, chatbotId: string, kind: "html" | "next") {
  const config = `window.eazbotConfig = { accountId: "${accountId}", chatbotId: "${chatbotId}" };`;
  if (kind === "next")
    return [
      `import Script from "next/script";`,
      ``,
      `<Script id="kyra-chatbot-config" strategy="afterInteractive">`,
      `  {\`${config}\`}`,
      `</Script>`,
      `<Script src="${WIDGET_SRC}" strategy="afterInteractive" />`,
    ].join("\n");
  return [`<script>`, `  ${config}`, `</script>`, `<script src="${WIDGET_SRC}" async></script>`].join("\n");
}
