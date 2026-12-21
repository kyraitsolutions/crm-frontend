import { useEffect } from "react";
import { create } from "zustand";

import { ApiService } from "@/services/api.service";

// Careers: job openings shown on the company website, and the people who apply.
// The backend switches it on for one workspace only (Kyra's own); elsewhere every call is 404.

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

/** Careers › Settings. notifyEmails empty = applications go to defaultEmail (the workspace's). */
export type TCareersSettings = { notifyEmails: string[]; defaultEmail: string };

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

/** The response body's `result`, typed. */
const body = <T,>(request: Promise<{ data?: unknown }>) => request.then((res) => res.data as T);

class CareersApi extends ApiService {
  enabled = (accountId: string) => body<{ doc: { enabled: boolean } }>(this.get(`/careers/${accountId}/enabled`));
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
  settings = (accountId: string) => body<{ doc: TCareersSettings }>(this.get(`/careers/${accountId}/settings`));
  updateSettings = (accountId: string, settings: { notifyEmails: string[] }) => body<{ doc: TCareersSettings }>(this.put(`/careers/${accountId}/settings`, settings));
  exportApplications = (accountId: string, query: TApplicationQuery) => body<Blob>(this.get(`/careers/${accountId}/applications/export`, query, { responseType: "blob" }));
}export const careersApi = new CareersApi();

/** The public website, where open jobs appear (for "View on website" links). */
export const WEBSITE_URL = (import.meta.env.VITE_WEBSITE_URL || "https://www.kyraitsolutions.com").replace(/\/+$/, "");
export const jobWebsiteLink = (slug: string) => `${WEBSITE_URL}/careers/${slug}`;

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
