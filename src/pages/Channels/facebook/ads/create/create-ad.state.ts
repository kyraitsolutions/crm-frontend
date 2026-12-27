import { ApiService } from "@/services";

// Channels › Facebook › Ads › Create ad: the wizard's answers, what each step needs before Next,
// and the API (backend meta-ads-create.service). Saved paused; Publish turns it on.

export type TAdType = "lead" | "traffic" | "messages" | "boost";
export type TPlace = { key: string; type: "country" | "region" | "city"; name: string; detail?: string | null; radiusKm?: number };
export type TInterest = { id: string; name: string; audience?: number | null; path?: string | null };
export type TSpecialCategory = "NONE" | "HOUSING" | "EMPLOYMENT" | "FINANCIAL_PRODUCTS_SERVICES" | "ISSUES_ELECTIONS_POLITICS";

export type TDraft = {
  type: TAdType | null;
  name: string;
  pageId: string;
  specialCategory: TSpecialCategory;
  places: TPlace[];
  ageMin: number;
  ageMax: number;
  gender: "all" | "1" | "2";
  interests: TInterest[];
  advantage: boolean;
  placements: "automatic" | "manual";
  platforms: ("facebook" | "instagram")[];
  budgetKind: "daily" | "lifetime";
  amount: string;
  start: Date | null;
  end: Date | null;
  primaryText: string;
  headline: string;
  description: string;
  image: { hash: string; url: string | null; preview: string } | null;
  link: string;
  callToAction: string;
  leadFormId: string;
  channel: "whatsapp" | "messenger";
  postId: string;
};

export const EMPTY_DRAFT: TDraft = {
  type: null,
  name: "",
  pageId: "",
  specialCategory: "NONE",
  places: [],
  ageMin: 18,
  ageMax: 65,
  gender: "all",
  interests: [],
  advantage: true,
  placements: "automatic",
  platforms: ["facebook", "instagram"],
  budgetKind: "daily",
  amount: "",
  start: null,
  end: null,
  primaryText: "",
  headline: "",
  description: "",
  image: null,
  link: "",
  callToAction: "",
  leadFormId: "",
  channel: "whatsapp",
  postId: "",
};

export const STEPS = [
  { id: "goal", label: "Goal" },
  { id: "audience", label: "Audience" },
  { id: "budget", label: "Budget & schedule" },
  { id: "ad", label: "Ad" },
  { id: "review", label: "Review" },
] as const;
export type TStepId = (typeof STEPS)[number]["id"];

export const TYPE_LABEL: Record<TAdType, string> = { lead: "Get leads with a form", traffic: "Get website visits", messages: "Get chats", boost: "Boost a post" };

const validUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

/** What is still missing on a step, in words (empty = ready for Next). */
export function stepProblems(step: TStepId, draft: TDraft, minDailyBudget: number | null): string[] {
  const out: string[] = [];
  if (step === "goal") {
    if (!draft.type) out.push("Choose what the ad should do.");
    if (!draft.name.trim()) out.push("Give the campaign a name.");
    if (!draft.pageId) out.push("Choose the Facebook Page.");
  }
  if (step === "audience") {
    if (!draft.places.length) out.push("Add at least one place.");
    if (draft.ageMin > draft.ageMax) out.push("The youngest age must be below the oldest.");
    if (draft.placements === "manual" && !draft.platforms.length) out.push("Choose Facebook, Instagram or both.");
  }
  if (step === "budget") {
    const amount = Number(draft.amount);
    if (!Number.isFinite(amount) || amount <= 0) out.push("Enter a budget.");
    else if (draft.budgetKind === "daily" && minDailyBudget && amount < minDailyBudget) out.push(`Meta's smallest daily budget for this account is ${minDailyBudget}.`);
    if (draft.budgetKind === "lifetime" && !draft.end) out.push("A total budget needs an end date.");
    if (draft.end && draft.end.getTime() <= (draft.start ?? new Date()).getTime() + 3600_000) out.push("End at least an hour after the start.");
  }
  if (step === "ad") {
    if (draft.type === "boost") {
      if (!draft.postId) out.push("Choose the post to boost.");
    } else {
      if (!draft.image) out.push("Add a picture.");
      if (!draft.primaryText.trim()) out.push("Write the ad text.");
      if (draft.type === "lead" && !draft.leadFormId) out.push("Choose the lead form.");
      if (draft.type === "traffic" && !validUrl(draft.link.trim())) out.push("Enter the full website address, starting with https://");
    }
  }
  return out;
}

/** The body for POST /ads/create. */
export function toCreateBody(draft: TDraft) {
  return {
    type: draft.type,
    name: draft.name.trim(),
    pageId: draft.pageId,
    specialCategory: draft.specialCategory,
    budget: { kind: draft.budgetKind, amount: Number(draft.amount) },
    schedule: { start: draft.start?.toISOString() ?? null, end: draft.end?.toISOString() ?? null },
    audience: {
      places: draft.places.map(({ key, type, name, radiusKm }) => ({ key, type, name, ...(radiusKm ? { radiusKm } : {}) })),
      ageMin: draft.ageMin,
      ageMax: draft.ageMax,
      genders: draft.gender === "all" ? [] : [Number(draft.gender)],
      interests: draft.interests.map(({ id, name }) => ({ id, name })),
      advantage: draft.advantage,
    },
    placements: draft.placements === "automatic" ? "automatic" : draft.platforms,
    creative: {
      primaryText: draft.primaryText.trim(),
      headline: draft.headline.trim(),
      description: draft.description.trim(),
      imageHash: draft.image?.hash ?? null,
      link: draft.type === "traffic" ? draft.link.trim() : null,
      callToAction: draft.type === "messages" ? (draft.channel === "messenger" ? "MESSAGE_PAGE" : "WHATSAPP_MESSAGE") : draft.callToAction || null,
      leadFormId: draft.type === "lead" ? draft.leadFormId : null,
      channel: draft.type === "messages" ? draft.channel : null,
      postId: draft.type === "boost" ? draft.postId : null,
    },
  };
}

export type TCreateOptions = {
  adAccount: { id: string; name: string | null; currency: string | null; timezoneName: string | null };
  minDailyBudget: number | null;
  canManage: boolean;
  pages: { id: string; name: string; picture: string | null; instagram: { id: string; username: string } | null }[];
  activePageId: string | null;
  callToActions: Record<TAdType, string[]>;
};
export type TLeadFormOption = { id: string; name: string; status: string | null; leads: number };
export type TPostOption = { id: string; message: string; picture: string | null; createdTime: string | null; permalink: string | null };

class CreateAdApi extends ApiService {
  private base = (accountId: string) => `/integration/meta/${accountId}/ads`;
  private async doc<T>(promise: Promise<{ data: unknown }>): Promise<T> {
    const doc = ((await promise).data as { doc?: T })?.doc;
    if (!doc) throw new Error("Meta didn't answer as expected. Try again in a moment.");
    return doc;
  }
  options(accountId: string) {
    return this.doc<TCreateOptions>(this.request("GET", `${this.base(accountId)}/create/options`));
  }
  leadForms(accountId: string, pageId: string) {
    return this.doc<{ forms: TLeadFormOption[]; warning: string | null }>(this.request("GET", `${this.base(accountId)}/create/lead-forms`, { pageId }));
  }
  posts(accountId: string, pageId: string) {
    return this.doc<{ posts: TPostOption[]; warning: string | null }>(this.request("GET", `${this.base(accountId)}/create/posts`, { pageId }));
  }
  searchPlaces(accountId: string, q: string) {
    return this.doc<{ results: TPlace[] }>(this.request("GET", `${this.base(accountId)}/create/search`, { kind: "geo", q }));
  }
  searchInterests(accountId: string, q: string) {
    return this.doc<{ results: TInterest[] }>(this.request("GET", `${this.base(accountId)}/create/search`, { kind: "interest", q }));
  }
  uploadImage(accountId: string, dataUrl: string, name: string) {
    return this.doc<{ hash: string; url: string | null }>(this.request("POST", `${this.base(accountId)}/create/image`, { dataUrl, name }));
  }
  estimate(accountId: string, body: ReturnType<typeof toCreateBody>) {
    return this.doc<{ reach: { lower: number | null; upper: number | null } | null }>(this.request("POST", `${this.base(accountId)}/create/estimate`, body));
  }
  create(accountId: string, body: ReturnType<typeof toCreateBody>) {
    return this.doc<{ campaignId: string; adSetId: string; adId: string }>(this.request("POST", `${this.base(accountId)}/create`, body));
  }
  publish(accountId: string, campaignId: string) {
    return this.doc<{ campaignId: string; status: string }>(this.request("POST", `${this.base(accountId)}/campaigns/${campaignId}/publish`, {}));
  }
}

export const createAdApi = new CreateAdApi();
