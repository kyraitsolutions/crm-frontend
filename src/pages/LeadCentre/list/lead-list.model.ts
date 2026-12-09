import type { LeadListPayload } from "../services/lead.service";

// Leads Centre list (Figma "Tables" 2:134): the query, how it lives in the URL (so Back from a
// lead returns to the same filtered page), labels and formatting for the table and cards.

export type TLeadRow = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  message?: string;
  stage: string;
  status: string;
  source?: { name?: string; formId?: string };
  assignedTo?: string | null;
  owner?: { id: string; name: string; avatar?: string } | null;
  score?: number;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
  /** Earliest open follow-up (on the lead or its chat) and how many are open. */
  nextFollowUp?: { id: string; title: string; dueAt: string; fromChat: boolean; open: number } | null;
};

export const FOLLOW_UP_FILTERS = [
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
] as const;
export type TFollowUpFilter = (typeof FOLLOW_UP_FILTERS)[number]["value"];
export const followUpLabel = (value: string) => FOLLOW_UP_FILTERS.find((item) => item.value === value)?.label ?? value;

export type TSortKey = "newest" | "oldest" | "name" | "score" | "activity";

export type TLeadListQuery = {
  search: string;
  status: string[];
  stage: string[];
  source: string[];
  owner: string[];
  from: string; // yyyy-mm-dd, local
  to: string;
  /** Leads with an open follow-up overdue / due today / due this week ("" = any). */
  followUp: TFollowUpFilter | "";
  /** Leads from one lead form (its id). */
  form: string;
  sort: TSortKey;
  page: number;
  size: number;
};

export const PAGE_SIZES = [10, 25, 50, 100] as const;
export const DEFAULT_SIZE = 25;
export const UNASSIGNED = "unassigned";

export const EMPTY_QUERY: TLeadListQuery = {
  search: "",
  status: [],
  stage: [],
  source: [],
  owner: [],
  from: "",
  to: "",
  followUp: "",
  form: "",
  sort: "newest",
  page: 1,
  size: DEFAULT_SIZE,
};

export const SORTS: { key: TSortKey; label: string; field: string; order: "asc" | "desc" }[] = [
  { key: "newest", label: "Newest first", field: "createdAt", order: "desc" },
  { key: "oldest", label: "Oldest first", field: "createdAt", order: "asc" },
  { key: "activity", label: "Recent activity", field: "updatedAt", order: "desc" },
  { key: "name", label: "Name: A–Z", field: "name", order: "asc" },
  { key: "score", label: "Highest score", field: "score", order: "desc" },
];

// Stored values → words people use (design: Open / Pending / Closed).
export const STATUSES = [
  { value: "active", label: "Open" },
  { value: "pending", label: "Pending" },
  { value: "inactive", label: "Closed" },
] as const;

export const SOURCES: { value: string; label: string; dot: string }[] = [
  { value: "whatsapp", label: "WhatsApp", dot: "#16a34a" },
  { value: "webform", label: "Web form", dot: "#7c3aed" },
  { value: "chatbot", label: "Chatbot", dot: "#0891b2" },
  { value: "website", label: "Website", dot: "#2563eb" },
  { value: "facebook", label: "Meta", dot: "#1d4ed8" },
  { value: "instagram", label: "Instagram", dot: "#db2777" },
  { value: "google_ads", label: "Google Ads", dot: "#ea580c" },
  { value: "manual", label: "Manual", dot: "#64748b" },
  { value: "import", label: "Import", dot: "#0d9488" },
  { value: "webhook", label: "Webhook", dot: "#9333ea" },
];

export const statusLabel = (value?: string) => STATUSES.find((item) => item.value === value)?.label ?? (value ? value[0].toUpperCase() + value.slice(1) : "—");
export const sourceMeta = (value?: string) =>
  SOURCES.find((item) => item.value === value) ?? { value: value || "", label: value ? value.replace(/_/g, " ") : "Unknown", dot: "#94a3b8" };

// ---------- URL ----------

const list = (params: URLSearchParams, key: string) =>
  (params.get(key) || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

const isDay = (value: string | null) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "");

export const queryFromParams = (params: URLSearchParams): TLeadListQuery => {
  const size = Number(params.get("size"));
  const page = Number(params.get("page"));
  const sort = params.get("sort") as TSortKey | null;
  return {
    search: (params.get("q") || "").slice(0, 100),
    status: list(params, "status"),
    stage: list(params, "stage"),
    source: list(params, "source"),
    owner: list(params, "owner"),
    from: isDay(params.get("from")),
    to: isDay(params.get("to")),
    followUp: FOLLOW_UP_FILTERS.find((item) => item.value === params.get("due"))?.value ?? "",
    form: /^[a-f\d]{24}$/i.test(params.get("form") || "") ? (params.get("form") as string) : "",
    sort: sort && SORTS.some((item) => item.key === sort) ? sort : "newest",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    size: (PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_SIZE,
  };
};

export const paramsFromQuery = (query: TLeadListQuery) => {
  const params = new URLSearchParams();
  if (query.search.trim()) params.set("q", query.search.trim());
  for (const key of ["status", "stage", "source", "owner"] as const) if (query[key].length) params.set(key, query[key].join(","));
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.followUp) params.set("due", query.followUp);
  if (query.form) params.set("form", query.form);
  if (query.sort !== "newest") params.set("sort", query.sort);
  if (query.page > 1) params.set("page", String(query.page));
  if (query.size !== DEFAULT_SIZE) params.set("size", String(query.size));
  return params;
};

/** Local day boundaries as ISO times, so "4 Dec" means 4 Dec where the user is. */
const dayStart = (day: string) => new Date(`${day}T00:00:00`).toISOString();
const dayEnd = (day: string) => new Date(`${day}T23:59:59.999`).toISOString();

export const payloadFromQuery = (query: TLeadListQuery): LeadListPayload => {
  const sort = SORTS.find((item) => item.key === query.sort) ?? SORTS[0];
  return {
    page: query.page,
    limit: query.size,
    search: query.search.trim() || undefined,
    filters: {
      status: query.status.length ? query.status : undefined,
      stage: query.stage.length ? query.stage : undefined,
      source: query.source.length ? query.source : undefined,
    },
    assignedTo: query.owner.length ? query.owner : undefined,
    dateRange: query.from || query.to ? { startDate: query.from ? dayStart(query.from) : null, endDate: query.to ? dayEnd(query.to) : null } : null,
    followUp: query.followUp || undefined,
    form: query.form || undefined,
    // "Today" and "This week" are counted in the viewer's time zone.
    tzOffset: new Date().getTimezoneOffset(),
    sort: { field: sort.field, order: sort.order },
  };
};

export const activeFilterCount = (query: TLeadListQuery) =>
  [query.status, query.stage, query.source, query.owner].filter((values) => values.length).length + (query.from || query.to ? 1 : 0) + (query.followUp ? 1 : 0) + (query.form ? 1 : 0);

// ---------- dates ----------

const toDay = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const DATE_PRESETS: { id: string; label: string; range: () => { from: string; to: string } }[] = [
  { id: "today", label: "Today", range: () => ({ from: toDay(new Date()), to: toDay(new Date()) }) },
  {
    id: "7d",
    label: "Last 7 days",
    range: () => {
      const start = new Date();
      start.setDate(start.getDate() - 6);
      return { from: toDay(start), to: toDay(new Date()) };
    },
  },
  {
    id: "30d",
    label: "Last 30 days",
    range: () => {
      const start = new Date();
      start.setDate(start.getDate() - 29);
      return { from: toDay(start), to: toDay(new Date()) };
    },
  },
  {
    id: "month",
    label: "This month",
    range: () => {
      const now = new Date();
      return { from: toDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: toDay(now) };
    },
  },
  {
    id: "90d",
    label: "Last 90 days",
    range: () => {
      const start = new Date();
      start.setDate(start.getDate() - 89);
      return { from: toDay(start), to: toDay(new Date()) };
    },
  },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "04 Dec 2026" */
export const formatDay = (value?: string) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${String(date.getDate()).padStart(2, "0")} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

/** "04 Dec" this year, "04 Dec 2025" before. */
export const formatShortDay = (value?: string, now = new Date()) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const day = `${String(date.getDate()).padStart(2, "0")} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear() ? day : `${day} ${date.getFullYear()}`;
};

/** "01–04 Dec 2026", "28 Nov – 04 Dec 2026", "From 01 Dec 2026" */
export const formatRange = (from: string, to: string) => {
  if (!from && !to) return "Any date";
  if (from && !to) return `From ${formatDay(`${from}T00:00:00`)}`;
  if (!from && to) return `Until ${formatDay(`${to}T00:00:00`)}`;
  const a = new Date(`${from}T00:00:00`);
  const b = new Date(`${to}T00:00:00`);
  if (from === to) return formatDay(`${from}T00:00:00`);
  const dd = (date: Date) => String(date.getDate()).padStart(2, "0");
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) return `${dd(a)}–${dd(b)} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
  if (a.getFullYear() === b.getFullYear()) return `${dd(a)} ${MONTHS[a.getMonth()]} – ${dd(b)} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
  return `${formatDay(`${from}T00:00:00`)} – ${formatDay(`${to}T00:00:00`)}`;
};

/** "2h ago", "Yesterday", "3d ago", then the date. */
export const timeAgo = (value?: string, now = Date.now()) => {
  if (!value) return "—";
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return "—";
  const minutes = Math.max(0, Math.round((now - then) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return formatDay(value);
};

export const initials = (text?: string) =>
  (text || "?")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("") || "?";

/** Same person, same avatar colour. */
const AVATAR_TONES = [
  "bg-rose-50 text-rose-600",
  "bg-blue-50 text-blue-600",
  "bg-amber-50 text-amber-700",
  "bg-emerald-50 text-emerald-600",
  "bg-violet-50 text-violet-600",
  "bg-cyan-50 text-cyan-700",
];
export const avatarTone = (seed: string) => {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
};

/** "+91 98765 43210" for Indian numbers; others as stored. */
export const formatPhone = (value?: string) => {
  if (!value) return "—";
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  return value;
};

// ---------- columns ----------

export type TColumnId = "phone" | "source" | "stage" | "status" | "owner" | "followUp" | "score" | "activity" | "created";

export const COLUMNS: { id: TColumnId; label: string }[] = [
  { id: "phone", label: "Phone" },
  { id: "source", label: "Source" },
  { id: "stage", label: "Stage" },
  { id: "status", label: "Status" },
  { id: "owner", label: "Owner" },
  { id: "followUp", label: "Next follow-up" },
  { id: "score", label: "Score" },
  { id: "activity", label: "Last activity" },
  { id: "created", label: "Created" },
];

export const COLUMNS_KEY = "kyra.leads.columns";

export const readHiddenColumns = (): TColumnId[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(COLUMNS_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((id): id is TColumnId => COLUMNS.some((column) => column.id === id)) : [];
  } catch {
    return [];
  }
};
