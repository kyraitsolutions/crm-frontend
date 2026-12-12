import { ApiService } from "@/services";

/** N8 email endpoints: overview, report, groups, deliverability, automations, signatures, pictures. */

export type TKpi = { value: number | null; change: number | null };
export type TOverviewRange = "7d" | "30d" | "90d";
export type TEmailTotals = { sent: number; delivered: number; opened: number; clicked: number; bounced: number; unsubscribed: number; complained: number };

export type TEmailOverview = {
  range: TOverviewRange;
  from: string;
  to: string;
  totals: TEmailTotals;
  kpis: Record<"sent" | "deliveredRate" | "openRate" | "clickRate" | "bounceRate" | "unsubscribeRate" | "complaintRate", TKpi>;
  funnel: { key: string; label: string; value: number }[];
  deliverability: { score: number | null; previous: number | null; deliveredRate: number | null; bounceRate: number | null; complaintRate: number | null };
  series: { day: string; sent: number; opened: number; clicked: number }[];
  top: { id: string; name: string; status: string; audience: number; sent: number; opens: number; clicks: number; openRate: number | null; clickRate: number | null; sentAt: string }[];
  counts: { campaigns: number; drafts: number; scheduled: number };
};

export type TCampaignReport = {
  campaign: Record<string, unknown> & { id: string; name: string; subject: string; status: string; startedAt?: string; completedAt?: string; scheduledAt?: string; createdAt?: string; totalRecipients?: number; fromName?: string; fromEmail?: string; html?: string };
  totals: TEmailTotals;
  rates: { deliveredRate: number | null; openRate: number | null; clickRate: number | null; bounceRate: number | null; unsubscribeRate: number | null; complaintRate: number | null };
  timeline: { unit: "hour" | "day"; points: { at: string; opens: number; clicks: number }[] };
  links: { url: string; clicks: number; people: number }[];
  devices: { label: string; count: number; percent: number }[];
  clients: { label: string; count: number; percent: number }[];
  bounces: { hard: number; soft: number; reasons: { label: string; smtp: string | null; kind: "hard" | "soft"; count: number }[]; domains: { domain: string; count: number }[] };
};

export type TRecipientRow = {
  id: string;
  email: string;
  name?: string;
  status: string;
  sentAt?: string;
  deliveredAt?: string;
  openedAt?: string;
  clickedAt?: string;
  bouncedAt?: string;
  bounceKind?: "hard" | "soft";
  bounceLabel?: string;
  clickCount?: number;
  client?: string;
  device?: string;
};

export type TRecipientTimeline = {
  recipient: TRecipientRow;
  campaign: { id: string; name: string };
  events: { type: string; at: string; detail?: string }[];
};

export type TVerifyStatus = "valid" | "risky" | "invalid" | "unknown" | "unchecked";
export type TGroupCounts = Record<TVerifyStatus, number>;
export type TEmailGroup = {
  id: string;
  name: string;
  description?: string;
  color: string;
  memberCount: number;
  counts: TGroupCounts;
  columns: string[];
  sources: { type: "upload" | "google_sheet" | "contacts" | "paste"; label: string; added: number; at: string; url?: string }[];
  lastVerifiedAt?: string;
  createdAt: string;
  updatedAt: string;
};
export type TGroupMember = {
  id: string;
  /** Sending form (accented domains in Punycode, e.g. ana@xn--compaa-7va5a.es). */
  email: string;
  /** Readable form (ana@compañía.es). */
  displayEmail?: string;
  /** As typed in the sheet, when cleaning changed it. */
  originalEmail?: string;
  name?: string;
  fields: Record<string, string>;
  source: string;
  verification: { status: TVerifyStatus; reason?: string; suggestion?: string; checkedAt?: string };
  reasonLabel?: string;
  createdAt: string;
};
export type TSheetMapping = { email: number; name: number | null; firstName: number | null; lastName: number | null };
export type TImportPreview = { columns: string[]; sample: string[][]; totalRows: number; mapping: TSheetMapping };
export type TImportResult = { added: number; duplicates: number; skipped?: number; total: number };
export type TVerifyResult = { checked: number; counts: TGroupCounts; deepCheck: { addresses: number; usd: number; perAddressUsd: number; available: boolean } };

export type TDnsRecord = { type: "TXT" | "CNAME"; purpose: string; name: string; value: string; status: "verified" | "pending" | "failed" | "missing"; found?: string; help: string };
export type TDeliverability = { domain: string; region: string; ses: { verification: string; dkim: string; error?: string; setUp: boolean }; ready: boolean; records: TDnsRecord[] };

export type TAutomationStep = {
  id: string;
  type: "wait" | "condition" | "send";
  amount?: number;
  unit?: "minutes" | "hours" | "days";
  condition?: "opened_previous" | "not_opened_previous" | "clicked_previous";
  subject?: string;
  html?: string;
  templateId?: string;
};
export type TAutomationTrigger = { type: "group_joined" | "lead_created" | "contact_created"; groupId?: string };
export type TAutomation = {
  id: string;
  name: string;
  status: "draft" | "active" | "paused";
  trigger: TAutomationTrigger;
  steps: TAutomationStep[];
  stats: { enrolled: number; completed: number; sent: number; stopped: number };
  publishedAt?: string;
  updatedAt: string;
  createdAt: string;
};

export type TSignature = { id: string; name: string; html: string; isDefault: boolean };

class EmailPlusApi extends ApiService {
  private base = (accountId: string) => `/email-marketing/${accountId}`;

  /** Downloads a CSV the server builds (group export, campaign recipients). */
  async download(path: string, fallbackName: string) {
    const res = (await this.get(path, undefined, { responseType: "blob", timeout: 120_000 })) as unknown as { data: Blob; headers?: Record<string, string> };
    const name = /filename="([^"]+)"/.exec(String(res.headers?.["content-disposition"] ?? ""))?.[1] ?? fallbackName;
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  overview(accountId: string, range: TOverviewRange) {
    return this.get<TEmailOverview>(`${this.base(accountId)}/overview`, { range });
  }
  report(accountId: string, id: string) {
    return this.get<TCampaignReport>(`${this.base(accountId)}/campaigns/${id}/report`);
  }
  recipientTimeline(accountId: string, id: string, recipientId: string) {
    return this.get<TRecipientTimeline>(`${this.base(accountId)}/campaigns/${id}/recipients/${recipientId}/timeline`);
  }
  recipientsExportPath(accountId: string, id: string) {
    return `${this.base(accountId)}/campaigns/${id}/recipients/export`;
  }

  deliverability(accountId: string, domain?: string) {
    return this.get<TDeliverability>(`${this.base(accountId)}/deliverability`, domain ? { domain } : undefined);
  }
  setUpDomain(accountId: string, domain: string) {
    return this.post<TDeliverability>(`${this.base(accountId)}/deliverability/setup`, { domain });
  }

  groups(accountId: string, search?: string) {
    return this.get<TEmailGroup>(`${this.base(accountId)}/groups`, search ? { search } : undefined);
  }
  group(accountId: string, id: string) {
    return this.get<TEmailGroup>(`${this.base(accountId)}/groups/${id}`);
  }
  createGroup(accountId: string, body: { name: string; description?: string; color?: string }) {
    return this.post<TEmailGroup>(`${this.base(accountId)}/groups`, body);
  }
  updateGroup(accountId: string, id: string, body: { name?: string; description?: string; color?: string }) {
    return this.patch<TEmailGroup>(`${this.base(accountId)}/groups/${id}`, body);
  }
  deleteGroup(accountId: string, id: string) {
    return this.delete<{ id: string }>(`${this.base(accountId)}/groups/${id}`);
  }
  members(accountId: string, id: string, params: { page?: number; limit?: number; search?: string; status?: string }) {
    return this.get<TGroupMember>(`${this.base(accountId)}/groups/${id}/members`, params);
  }
  removeMembers(accountId: string, id: string, body: { ids?: string[]; status?: string }) {
    return this.post<{ removed: number }>(`${this.base(accountId)}/groups/${id}/members/remove`, body);
  }
  previewFile(accountId: string, file: File) {
    const form = new FormData();
    form.append("file", file);
    return this.post<TImportPreview>(`${this.base(accountId)}/groups/preview`, form);
  }
  previewSheet(accountId: string, url: string) {
    return this.post<TImportPreview>(`${this.base(accountId)}/groups/preview`, { url });
  }
  importFile(accountId: string, id: string, file: File, mapping: TSheetMapping) {
    const form = new FormData();
    form.append("file", file);
    form.append("mapping", JSON.stringify(mapping));
    return this.post<TImportResult>(`${this.base(accountId)}/groups/${id}/import/file`, form);
  }
  importSheet(accountId: string, id: string, url: string, mapping: TSheetMapping) {
    return this.post<TImportResult>(`${this.base(accountId)}/groups/${id}/import/sheet`, { url, mapping });
  }
  importContacts(accountId: string, id: string, body: { contactIds?: string[]; filters?: Record<string, unknown> }) {
    return this.post<TImportResult>(`${this.base(accountId)}/groups/${id}/import/contacts`, body);
  }
  importPaste(accountId: string, id: string, text: string) {
    return this.post<TImportResult>(`${this.base(accountId)}/groups/${id}/import/paste`, { text });
  }
  verifyGroup(accountId: string, id: string) {
    return this.post<TVerifyResult>(`${this.base(accountId)}/groups/${id}/verify`, {});
  }
  groupExportPath(accountId: string, id: string, kind: "all" | "working" | "invalid") {
    return `${this.base(accountId)}/groups/${id}/export?kind=${kind}`;
  }

  automations(accountId: string) {
    return this.get<TAutomation>(`${this.base(accountId)}/automations`);
  }
  automation(accountId: string, id: string) {
    return this.get<TAutomation>(`${this.base(accountId)}/automations/${id}`);
  }
  createAutomation(accountId: string, body: Partial<TAutomation>) {
    return this.post<TAutomation>(`${this.base(accountId)}/automations`, body);
  }
  updateAutomation(accountId: string, id: string, body: Partial<TAutomation>) {
    return this.patch<TAutomation>(`${this.base(accountId)}/automations/${id}`, body);
  }
  deleteAutomation(accountId: string, id: string) {
    return this.delete<{ id: string }>(`${this.base(accountId)}/automations/${id}`);
  }
  publishAutomation(accountId: string, id: string) {
    return this.post<TAutomation>(`${this.base(accountId)}/automations/${id}/publish`, {});
  }
  pauseAutomation(accountId: string, id: string) {
    return this.post<TAutomation>(`${this.base(accountId)}/automations/${id}/pause`, {});
  }

  signatures(accountId: string) {
    return this.get<TSignature>(`${this.base(accountId)}/signatures`);
  }
  createSignature(accountId: string, body: Partial<TSignature>) {
    return this.post<TSignature>(`${this.base(accountId)}/signatures`, body);
  }
  updateSignature(accountId: string, id: string, body: Partial<TSignature>) {
    return this.patch<TSignature>(`${this.base(accountId)}/signatures/${id}`, body);
  }
  deleteSignature(accountId: string, id: string) {
    return this.delete<{ id: string }>(`${this.base(accountId)}/signatures/${id}`);
  }
  imageUploadUrl(accountId: string, file: { fileName: string; size: number }) {
    return this.post<{ uploadUrl: string; publicUrl: string; contentType: string; key: string }>(`${this.base(accountId)}/images`, file);
  }
}

export const emailPlusApi = new EmailPlusApi();
