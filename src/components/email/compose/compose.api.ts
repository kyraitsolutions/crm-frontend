import { ApiService } from "@/services/api.service";

export type TComposeAttachment = { key: string; name: string; size: number; contentType: string };
export type TSendPayload = {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  html: string;
  attachments: TComposeAttachment[];
  scheduledAt?: string | null;
  leadId?: string | null;
  contactId?: string | null;
};
export type TAiAction = "write" | "rewrite" | "shorten" | "elaborate" | "formal" | "friendly" | "fix";
export type TEmailTemplate = { id: string; name: string; subject?: string; html?: string; category?: string };

/** Compose window API: send, attachments (presigned upload), AI, templates, cancel scheduled. */
/** connected: mail goes out as you. Otherwise from the shared address, replies to you. */
export type TSenderStatus = "connected" | "pending" | "not_connected" | "personal" | "unknown";
export type TSenderInfo = {
  status: TSenderStatus;
  fromName: string;
  fromEmail: string;
  replyTo: string | null;
  sharedEmail: string;
  ownEmail: string | null;
  domain: string | null;
};

export class EmailComposeApi extends ApiService {
  sender(accountId: string) {
    return this.get<TSenderInfo>(`/email/${accountId}/sender`);
  }
  send(accountId: string, payload: TSendPayload) {
    return this.post<{ id: string; status: string; scheduledAt: string | null }>(`/email/${accountId}/send-email`, payload);
  }
  uploadUrl(accountId: string, file: { fileName: string; size: number }) {
    return this.post<{ uploadUrl: string; key: string; contentType: string; name: string; size: number }>(`/email/${accountId}/attachments`, file);
  }
  ai(accountId: string, body: { action: TAiAction; prompt?: string; subject?: string; html?: string; leadId?: string | null }) {
    return this.post<{ subject: string; html: string }>(`/email/${accountId}/ai/compose`, body);
  }
  cancel(accountId: string, emailId: string) {
    return this.post(`/email/${accountId}/emails/${emailId}/cancel`, {});
  }
  templates(accountId: string) {
    return this.get<TEmailTemplate>(`/email-marketing/${accountId}/templates`);
  }
}

export const composeApi = new EmailComposeApi();

/** Same rules as the server (dtos/email-compose.dto.ts). */
export const ATTACHMENT_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.png,.jpg,.jpeg,.gif,.webp,.zip";
export const ATTACHMENT_TOTAL_BYTES = 7 * 1024 * 1024;
export const MAX_RECIPIENTS = 50;
export const EMAIL_RE = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]{2,}$/;

export const formatBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
