import { API_ENDPOINT_PATH } from "@/constants/api's-path";
import { ApiService } from "@/services";

import type { TConversation } from "../types/conversation.type";
import type { TMessage } from "../types/message.type";

/** Inbox API (backend `/account/:accountId/inbox/...`): signed in, workspace-checked, paged. */

export const INBOX_VIEWS = ["unassigned", "mine", "all", "unread"] as const;
export type TInboxView = (typeof INBOX_VIEWS)[number];
export type TInboxPlatform = "all" | "whatsapp" | "chatbot" | "instagram" | "messenger" | "telegram" | "email";

/** Meta's 24-hour reply window tabs (WhatsApp, Instagram). */
export const INBOX_WINDOWS = ["all", "active", "expiring", "expired"] as const;
export type TInboxWindow = (typeof INBOX_WINDOWS)[number];
export const EXPIRING_WITHIN = [1, 3, 12] as const;
export const WINDOW_PLATFORMS = ["whatsapp", "instagram"];

export type TReplyWindow = { state: "none" | "open" | "expiring" | "expired"; msLeft: number | null };

export type TInboxCounts = {
  all: number;
  channels: Partial<Record<Exclude<TInboxPlatform, "all">, number>>;
  unread: number;
  unassigned: number;
  mine: number;
  window?: { active: number; expiring: number; expired: number; within: number };
};

export type TInboxNote = {
  id: string;
  conversationId: string;
  kind: "note" | "event";
  text: string;
  authorId?: string | null;
  authorName?: string;
  createdAt: string;
};

export type TInboxListQuery = {
  platform: TInboxPlatform;
  view: TInboxView;
  search: string;
  page: number;
  limit: number;
  window?: TInboxWindow;
  /** Expiring soon: hours ahead (1, 3, 12). */
  within?: number;
  /** Expiring soon: only chats waiting on the team (default). */
  waiting?: boolean;
};

export type TInboxLead = {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  stage?: string;
  source?: { name?: string };
  score?: number;
  convertedAt?: string | null;
  conversionSource?: string;
  createdAt?: string;
};

export type TInboxList = {
  docs: TConversation[];
  counts: TInboxCounts;
  meta: { page: number; limit: number; totalDocs: number; hasNextPage: boolean };
};

export type TInboxMessages = { docs: TMessage[]; notes: TInboxNote[]; hasMore: boolean; nextBefore: string | null };

export type TInboxUpdate = { status?: string; assigneeId?: string | null; isBlocked?: boolean };

class InboxApi extends ApiService {
  async list(accountId: string, q: TInboxListQuery): Promise<TInboxList> {
    const params = new URLSearchParams({ view: q.view, page: String(q.page), limit: String(q.limit) });
    if (q.platform !== "all") params.set("platform", q.platform);
    if (q.search.trim()) params.set("search", q.search.trim());
    if (q.window && q.window !== "all") {
      params.set("window", q.window);
      if (q.window === "expiring") {
        params.set("within", String(q.within ?? 3));
        if (q.waiting === false) params.set("waiting", "false");
      }
    }
    const res = await this.get<TInboxList>(`${API_ENDPOINT_PATH.INBOX.conversations(accountId)}?${params}`);
    const data = res.data as unknown as TInboxList;
    return { docs: data?.docs ?? [], counts: data?.counts ?? { all: 0, channels: {}, unread: 0, unassigned: 0, mine: 0 }, meta: data?.meta ?? { page: 1, limit: q.limit, totalDocs: 0, hasNextPage: false } };
  }

  async getOne(accountId: string, conversationId: string): Promise<TConversation> {
    const res = await this.get<TConversation>(API_ENDPOINT_PATH.INBOX.conversation(accountId, conversationId));
    return res.data?.doc as TConversation;
  }

  async messages(accountId: string, conversationId: string, before?: string | null, limit = 40): Promise<TInboxMessages> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (before) params.set("before", before);
    const res = await this.get<TInboxMessages>(`${API_ENDPOINT_PATH.INBOX.messages(accountId, conversationId)}?${params}`);
    const data = res.data as unknown as TInboxMessages;
    return { docs: data?.docs ?? [], notes: data?.notes ?? [], hasMore: Boolean(data?.hasMore), nextBefore: data?.nextBefore ?? null };
  }

  /** The lead with this chat's phone / email, or null. */
  async lead(accountId: string, conversationId: string): Promise<TInboxLead | null> {
    const res = await this.get(`${API_ENDPOINT_PATH.INBOX.conversation(accountId, conversationId)}/lead`);
    return ((res.data as { doc?: TInboxLead | null })?.doc ?? null) as TInboxLead | null;
  }

  async markRead(accountId: string, conversationId: string) {
    await this.post(API_ENDPOINT_PATH.INBOX.read(accountId, conversationId), {});
  }

  async addNote(accountId: string, conversationId: string, text: string): Promise<TInboxNote> {
    const res = await this.post<TInboxNote>(API_ENDPOINT_PATH.INBOX.notes(accountId, conversationId), { text });
    return res.data?.doc as TInboxNote;
  }

  async update(accountId: string, conversationId: string, body: TInboxUpdate): Promise<TConversation> {
    const res = await this.patch<TConversation>(API_ENDPOINT_PATH.INBOX.conversation(accountId, conversationId), body);
    return res.data?.doc as TConversation;
  }
}

export const inboxApi = new InboxApi();
