import { useEffect } from "react";
import { create } from "zustand";

import { ApiService } from "@/services/api.service";

// Careers: job openings shown on the company website, and the people who apply.
// Kyra's admin switches it on per workspace (Clients › Careers & hiring); elsewhere every call is 404.

export const JOB_TYPES = ["Full Time", "Part Time", "Internship", "Contract", "Freelance"] as const;
export type TJobType = (typeof JOB_TYPES)[number];
export type TJobStatus = "draft" | "open" | "closed";

export const STAGES = ["new", "reviewing", "shortlisted", "interview", "offer", "hired", "rejected"] as const;
export type TStage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<TStage, string> = {
  new: "New",
  reviewing: "Reviewing",
  shortlisted: "Shortlisted",
  interview: "Interview",
  offer: "Offer made",
  hired: "Hired",
  rejected: "Not selected",
};

export const LIST_FIELDS = [
  { key: "responsibilities", label: "What they'll do", placeholder: "Build reusable UI components" },
  { key: "requirements", label: "What we're looking for", placeholder: "2+ years of React experience" },
  { key: "skills", label: "Skills", placeholder: "TypeScript" },
  { key: "goodToHave", label: "Good to have", placeholder: "Next.js" },
  { key: "benefits", label: "Benefits", placeholder: "Flexible working hours" },
  { key: "hiringProcess", label: "Hiring steps", placeholder: "Technical interview" },
] as const;
export type TListKey = (typeof LIST_FIELDS)[number]["key"];

export type TLinkedinAuthor = { urn: string; name: string; kind: "person" | "organization" };

/** The workspace's LinkedIn connection (never the tokens). */
export type TLinkedinStatus = {
  /** Kyra has set up its LinkedIn app (backend env). */
  configured: boolean;
  /** Kyra's admin allows LinkedIn posting for this workspace. */
  allowed: boolean;
  /** Company Pages can be posted as (Kyra's app has Community Management access). */
  orgPosting: boolean;
  connected: boolean;
  /** Signed in too long ago: reconnect before posting. */
  expired: boolean;
  member: { name: string; email: string; picture: string } | null;
  expiresAt: string | null;
  connectedAt: string | null;
  authors: TLinkedinAuthor[];
  /** The profile or Page posts go out as. */
  author: string;
};

export type TPublicApi = { jobs: string; job: string; apply: string };

/** Careers › Settings. notifyEmails empty = applications go to defaultEmail (the workspace's). */
export type TCareersSettings = {
  notifyEmails: string[];
  defaultEmail: string;
  /** Open jobs are served to the workspace's website (the public API answers). */
  websiteEnabled: boolean;
  /** Where the website lists jobs; a job's page is this + "/" + slug, or {slug} is replaced. */
  careersPageUrl: string;
  linkedinAllowed: boolean;
  publicApi: TPublicApi;
  /** null when Kyra's admin hasn't allowed LinkedIn posting. */
  linkedin: TLinkedinStatus | null;
};
export type TSettingsInput = Partial<Pick<TCareersSettings, "notifyEmails" | "websiteEnabled" | "careersPageUrl">>;

export type TLinkedinPost = { url: string; authorName: string; postedAt: string };
export type TLinkedinPreview = { text: string; link: string; status: TLinkedinStatus; lastPost: (TLinkedinPost & { urn?: string }) | null };

export type TJobInput = {
  title: string;
  slug?: string;
  department: string;
  type: TJobType;
  location: string;
  experience: string;
  salary: string;
  overview: string;
  status: TJobStatus;
  closesAt: string | null;
  sortOrder: number;
} & Record<TListKey, string[]>;

export type TJob = TJobInput & {
  id: string;
  slug: string;
  /** Open and not past its closing date: on the website now. */
  live: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  applications: number;
  newApplications: number;
  /** The last time it was shared on LinkedIn from here. */
  linkedinPost?: TLinkedinPost | null;
};

export const EMPTY_JOB: TJobInput = {
  title: "",
  department: "",
  type: "Full Time",
  location: "Remote",
  experience: "",
  salary: "",
  overview: "",
  status: "draft",
  closesAt: null,
  sortOrder: 0,
  responsibilities: [],
  requirements: [],
  skills: [],
  goodToHave: [],
  benefits: [],
  hiringProcess: [],
};

export type TApplication = {
  id: string;
  jobId: string | null;
  jobTitle: string;
  name: string;
  email: string;
  phone: string;
  currentLocation: string;
  experience: string;
  stage: TStage;
  rating: number;
  resume: { fileName: string; size: number; emailedTo: string[]; emailedAt: string | null };
  notesCount: number;
  createdAt: string;
  updatedAt: string;
};

export type TApplicationFull = TApplication & {
  currentCompany: string;
  noticePeriod: string;
  linkedinUrl: string;
  portfolioUrl: string;
  coverNote: string;
  consentAt: string | null;
  source: { page?: string; referrer?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string };
  notes: { id: string; text: string; authorName: string; createdAt: string }[];
  history: { stage: TStage; byName: string; at: string }[];
};

export type TApplicationQuery = { jobId?: string; stage?: TStage; q?: string; page?: number; limit?: number };
export type TApplicationList = { docs: TApplication[]; total: number; page: number; limit: number; stages: Record<TStage, number> };

/** Settings with every field present (an older backend sends only the emails). */
export function normalizeSettings(doc: Partial<TCareersSettings> | null | undefined): TCareersSettings {
  return {
    notifyEmails: doc?.notifyEmails ?? [],
    defaultEmail: doc?.defaultEmail ?? "",
    websiteEnabled: doc?.websiteEnabled !== false,
    careersPageUrl: doc?.careersPageUrl ?? "",
    linkedinAllowed: doc?.linkedinAllowed === true,
    publicApi: doc?.publicApi ?? { jobs: "", job: "", apply: "" },
    linkedin: doc?.linkedin ?? null,
  };
}

/** The response body's `result`, typed. */
const body = <T,>(request: Promise<{ data?: unknown }>) => request.then((res) => res.data as T);
const settingsBody = (request: Promise<{ data?: unknown }>) => body<{ doc: Partial<TCareersSettings> }>(request).then((res) => ({ ...res, doc: normalizeSettings(res?.doc) }));

class CareersApi extends ApiService {
  enabled = (accountId: string) => body<{ doc: { enabled: boolean; websiteEnabled?: boolean; linkedinAllowed?: boolean } }>(this.get(`/careers/${accountId}/enabled`));
  jobs = (accountId: string) => body<{ docs: TJob[]; general: { applications: number; newApplications: number } }>(this.get(`/careers/${accountId}/jobs`));
  job = (accountId: string, jobId: string) => body<{ doc: TJob }>(this.get(`/careers/${accountId}/jobs/${jobId}`));
  createJob = (accountId: string, job: TJobInput) => body<{ doc: TJob }>(this.post(`/careers/${accountId}/jobs`, job));
  updateJob = (accountId: string, jobId: string, patch: Partial<TJobInput>) => body<{ doc: TJob }>(this.patch(`/careers/${accountId}/jobs/${jobId}`, patch));
  deleteJob = (accountId: string, jobId: string) => body<{ doc: { id: string } }>(this.delete(`/careers/${accountId}/jobs/${jobId}`));
  applications = (accountId: string, query: TApplicationQuery) => body<TApplicationList>(this.get(`/careers/${accountId}/applications`, query));
  application = (accountId: string, id: string) => body<{ doc: TApplicationFull }>(this.get(`/careers/${accountId}/applications/${id}`));
  updateApplication = (accountId: string, id: string, patch: { stage?: TStage; rating?: number }) =>
    body<{ doc: TApplicationFull }>(this.patch(`/careers/${accountId}/applications/${id}`, patch));
  addNote = (accountId: string, id: string, text: string) => body<{ doc: TApplicationFull }>(this.post(`/careers/${accountId}/applications/${id}/notes`, { text }));
  deleteApplication = (accountId: string, id: string) => body<{ doc: { id: string } }>(this.delete(`/careers/${accountId}/applications/${id}`));
  /** The CSV file for the same filters. */
  settings = (accountId: string) => settingsBody(this.get(`/careers/${accountId}/settings`));
  updateSettings = (accountId: string, settings: TSettingsInput) => settingsBody(this.put(`/careers/${accountId}/settings`, settings));
  exportApplications = (accountId: string, query: TApplicationQuery) => body<Blob>(this.get(`/careers/${accountId}/applications/export`, query, { responseType: "blob" }));
  // LinkedIn
  linkedin = (accountId: string) => body<{ doc: TLinkedinStatus }>(this.get(`/careers/${accountId}/linkedin`));
  linkedinConnect = (accountId: string) => body<{ doc: { url: string } }>(this.post(`/careers/${accountId}/linkedin/connect`, {}));
  linkedinAuthor = (accountId: string, author: string) => body<{ doc: TLinkedinStatus }>(this.put(`/careers/${accountId}/linkedin/author`, { author }));
  linkedinDisconnect = (accountId: string) => body<{ doc: TLinkedinStatus }>(this.delete(`/careers/${accountId}/linkedin`));
  linkedinPreview = (accountId: string, jobId: string) => body<{ doc: TLinkedinPreview }>(this.get(`/careers/${accountId}/jobs/${jobId}/linkedin`));
  linkedinShare = (accountId: string, jobId: string, post: { text: string; author?: string }) =>
    body<{ doc: TLinkedinPost & { urn: string; author: string } }>(this.post(`/careers/${accountId}/jobs/${jobId}/linkedin`, post));
}

export const careersApi = new CareersApi();

/**
 * A job's page on the workspace's own website, from Careers › Settings › "Careers page address"
 * (same rule as the backend's LinkedIn link card). Empty when the address isn't set.
 */
export function jobPageLink(careersPageUrl: string | null | undefined, slug: string) {
  const base = String(careersPageUrl || "").trim();
  if (!/^https?:\/\//i.test(base) || !slug) return "";
  if (base.includes("{slug}")) return base.replace("{slug}", encodeURIComponent(slug));
  return `${base.replace(/\/+$/, "")}/${encodeURIComponent(slug)}`;
}

// ── Careers settings, shared by the job screens (careers page address, LinkedIn). ──

type TSettingsState = { byAccount: Record<string, TCareersSettings | undefined>; put: (accountId: string, settings: TCareersSettings) => void };
export const useCareersSettingsStore = create<TSettingsState>((set) => ({
  byAccount: {},
  put: (accountId, settings) => set((state) => ({ byAccount: { ...state.byAccount, [accountId]: settings } })),
}));

const settingsAsked = new Set<string>();

/** The workspace's careers settings, loaded once per visit; undefined while loading or if it failed. */
export function useCareersSettings(accountId: string | null | undefined) {
  const settings = useCareersSettingsStore((state) => (accountId ? state.byAccount[accountId] : undefined));
  useEffect(() => {
    if (!accountId || settingsAsked.has(accountId)) return;
    settingsAsked.add(accountId);
    careersApi
      .settings(accountId)
      .then((res) => res?.doc && useCareersSettingsStore.getState().put(accountId, res.doc))
      .catch(() => settingsAsked.delete(accountId));
  }, [accountId]);
  return settings;
}

/** Can this workspace post to LinkedIn right now? */
export const linkedinReady = (settings: TCareersSettings | undefined) => !!settings?.linkedin?.configured && !!settings.linkedin.connected && !settings.linkedin.expired;

export const errorMessage = (error: unknown, fallback: string) => (error as { message?: string })?.message || fallback;

// ── Is careers switched on for this workspace? Asked once per workspace per visit. ──

type TEnabledState = { byAccount: Record<string, boolean | undefined>; set: (accountId: string, enabled: boolean) => void };
export const useCareersEnabledStore = create<TEnabledState>((set) => ({
  byAccount: {},
  set: (accountId, enabled) => set((state) => ({ byAccount: { ...state.byAccount, [accountId]: enabled } })),
}));

const asked = new Set<string>();

/** true / false, or undefined while asking. A failed check counts as "off" (hidden, not broken). */
export function useCareersEnabled(accountId: string | null | undefined) {
  const enabled = useCareersEnabledStore((state) => (accountId ? state.byAccount[accountId] : false));
  useEffect(() => {
    if (!accountId || asked.has(accountId) || useCareersEnabledStore.getState().byAccount[accountId] !== undefined) return;
    asked.add(accountId);
    careersApi
      .enabled(accountId)
      .then((res) => useCareersEnabledStore.getState().set(accountId, !!res?.doc?.enabled))
      .catch(() => useCareersEnabledStore.getState().set(accountId, false));
  }, [accountId]);
  return enabled;
}

/** Days until a date (negative when past); null without one. */
export const daysUntil = (value: string | null | undefined, now = Date.now()) => {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : Math.ceil((t - now) / 86_400_000);
};

/** What a job's status means to someone reading the list. */
export function jobState(job: Pick<TJob, "status" | "live" | "closesAt">): { label: string; tone: "success" | "neutral" | "warning" | "muted" } {
  if (job.status === "draft") return { label: "Draft", tone: "neutral" };
  if (job.status === "closed") return { label: "Closed", tone: "muted" };
  if (!job.live) return { label: "Expired", tone: "warning" };
  return { label: "Live", tone: "success" };
}

export const fileSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
