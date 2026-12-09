import { API_ENDPOINT_PATH } from "@/constants/api's-path";
import { ApiService } from "@/services";

import type { TConversation } from "../types/conversation.type";
import type { TMessage } from "../types/message.type";

/** Inbox API (backend `/account/:accountId/inbox/...`): signed in, workspace-checked, paged. */

export const INBOX_VIEWS = ["unassigned", "mine", "all", "unread"] as const;
export type TInboxView = (typeof INBOX_VIEWS)[number];
export type TInboxPlatform = "all" | "whatsapp" | "chatbot" | "instagram" | "messenger" | "telegram" | "email";

export type TReplyWindow = { state: "none" | "open" | "expiring" | "expired"; msLeft: number | null };

export type TInboxCounts = {
  all: number;
  channels: Partial<Record<Exclude<TInboxPlatform, "all">, number>>;
  unread: number;
  unassigned: number;
  mine: number;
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

export type TInboxListQuery = { platform: TInboxPlatform; view: TInboxView; search: string; page: number; limit: number };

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
