import { create } from "zustand";

import { inboxApi, type TInboxCounts, type TInboxPlatform, type TInboxView, type TInboxWindow } from "../services/inbox.service";
import type { TConversation } from "../types/conversation.type";
import type { TMessage } from "../types/message.type";

/**
 * Inbox list state: one page at a time from `/account/:id/inbox/conversations`, with the
 * channel and view counts. Live updates (socket) move a chat to the top. No client cache:
 * the API is quick and a cache went stale as messages arrived.
 */

export type TConversationQuery = {
  limit: number;
  search: string;
  platform: TInboxPlatform;
  view: TInboxView;
  window: TInboxWindow;
  within: number;
  waiting: boolean;
};

type TAssignee = {
  assigneeId?: string | null;
  assigneeName?: string | null;
  assigneeEmail?: string | null;
  pendingRequest?: { userId?: string | null; name?: string | null; email?: string | null } | null;
};

type TConversationStore = {
  conversations: TConversation[];
  counts: TInboxCounts;
  selectedConversationId: string | null;
  selectedMessageId: string | null;
  conversationQuery: TConversationQuery;
  currentAccountId: string | null;
  page: number;
  hasMore: boolean;
  /** First load of the screen. */
  isInitialLoading: boolean;
  /** A filter / search changed: the list is reloading. */
  isRefetching: boolean;
  hasFetchedOnce: boolean;
  isLoadingMore: boolean;
  error: string | null;

  fetchConversations: (accountId: string) => Promise<void>;
  loadMoreConversations: () => Promise<void>;
  updateConversationQuery: (query: Partial<TConversationQuery>) => Promise<void>;
  resetConversationQuery: () => Promise<void>;
  setSelectConversationId: (conversationId: string | null, messageId?: string | null) => void;
  getSelectedConversation: () => TConversation | undefined;
  /** A chat opened by link that is not in the loaded page: fetch it and put it on top. */
  ensureConversation: (accountId: string, conversationId: string) => Promise<TConversation | null>;
  updateConversationRealtime: (data: { message?: TMessage; conversation: TConversation }) => void;
  removeConversations: (conversationIds: string[]) => void;
  markLiveChatIntervention: (conversationId: string, assignee?: TAssignee) => void;
  clearLiveChatIntervention: (conversationId: string) => void;
  patchConversation: (conversationId: string, payload: Partial<TConversation>) => void;
};

export const initialConversationQuery: TConversationQuery = { limit: 30, search: "", platform: "all", view: "all", window: "all", within: 3, waiting: true };
const EMPTY_COUNTS: TInboxCounts = { all: 0, channels: {}, unread: 0, unassigned: 0, mine: 0 };

let requestSeq = 0;

const liveChatOf = (c?: Partial<TConversation>) => ((c?.metadata as { liveChat?: Record<string, unknown> } | undefined)?.liveChat ?? {}) as Record<string, unknown>;

export const useConversationStore = create<TConversationStore>((set, get) => ({
  conversations: [],
  counts: EMPTY_COUNTS,
  selectedConversationId: null,
  selectedMessageId: null,
  conversationQuery: initialConversationQuery,
  currentAccountId: null,
  page: 1,
  hasMore: false,
  isInitialLoading: true,
  isRefetching: false,
  hasFetchedOnce: false,
  isLoadingMore: false,
  error: null,

  fetchConversations: async (accountId) => {
    const seq = ++requestSeq;
    const first = !get().hasFetchedOnce || get().currentAccountId !== accountId;
    set({ currentAccountId: accountId, isInitialLoading: first, isRefetching: !first, error: null });
    try {
      const query = get().conversationQuery;
      const result = await inboxApi.list(accountId, { ...query, page: 1 });
      if (seq !== requestSeq) return; // a newer filter won
      const selected = get().conversations.find((c) => c.id === get().selectedConversationId);
      const docs = result.docs;
      // Keep the open chat in the list even when the new filter hides it.
      const keep = selected && !docs.some((c) => c.id === selected.id) ? [selected] : [];
      set({ conversations: [...keep, ...docs], counts: result.counts, page: 1, hasMore: result.meta.hasNextPage, hasFetchedOnce: true });
    } catch (error) {
      if (seq !== requestSeq) return;
      set({ error: (error as { message?: string })?.message || "Couldn't load conversations.", hasFetchedOnce: true });
    } finally {
      if (seq === requestSeq) set({ isInitialLoading: false, isRefetching: false });
    }
  },

  loadMoreConversations: async () => {
    const { currentAccountId, hasMore, isLoadingMore, page, conversationQuery } = get();
    if (!currentAccountId || !hasMore || isLoadingMore) return;
    const seq = requestSeq;
    set({ isLoadingMore: true });
    try {
      const result = await inboxApi.list(currentAccountId, { ...conversationQuery, page: page + 1 });
      if (seq !== requestSeq) return;
      const seen = new Set(get().conversations.map((c) => c.id));
      set({ conversations: [...get().conversations, ...result.docs.filter((c) => !seen.has(c.id))], page: page + 1, hasMore: result.meta.hasNextPage, counts: result.counts });
    } catch {
      // Scrolling again retries.
    } finally {
      set({ isLoadingMore: false });
    }
  },

  updateConversationQuery: async (query) => {
    set((state) => ({ conversationQuery: { ...state.conversationQuery, ...query } }));
    const accountId = get().currentAccountId;
    if (accountId) await get().fetchConversations(accountId);
  },

  resetConversationQuery: async () => {
    set({ conversationQuery: initialConversationQuery });
    const accountId = get().currentAccountId;
    if (accountId) await get().fetchConversations(accountId);
  },

  setSelectConversationId: (conversationId, messageId) => {
    set((state) => ({
      selectedConversationId: conversationId,
      selectedMessageId: messageId || null,
      conversations: state.conversations.map((c) => (c.id === conversationId && c.unreadCount ? { ...c, unreadCount: 0 } : c)),
    }));
  },

  getSelectedConversation: () => get().conversations.find((c) => c.id === get().selectedConversationId),

  ensureConversation: async (accountId, conversationId) => {
    const existing = get().conversations.find((c) => c.id === conversationId);
    if (existing) return existing;
    try {
      const doc = await inboxApi.getOne(accountId, conversationId);
      if (!doc?.id) return null;
      set((state) => ({ conversations: [doc, ...state.conversations.filter((c) => c.id !== doc.id)] }));
      return doc;
    } catch {
      return null;
    }
  },

  updateConversationRealtime: ({ conversation }) => {
    if (!conversation?.id) return;
    set((state) => {
      const existing = state.conversations.find((c) => c.id === conversation.id);
      const isOpen = conversation.id === state.selectedConversationId;
      const merged = {
        ...(existing || {}),
        ...conversation,
        unreadCount: isOpen ? 0 : conversation.unreadCount ?? existing?.unreadCount ?? 0,
        metadata: { ...(existing?.metadata || {}), ...(conversation.metadata || {}), liveChat: { ...liveChatOf(existing), ...liveChatOf(conversation) } },
      } as TConversation;
      // A chat from another channel than the one shown only updates in place if it is open.
      const { platform, window } = state.conversationQuery;
      // Reply-window tabs depend on times the list can't judge: update rows, don't add new ones.
      const fits = (platform === "all" || conversation.platform === platform) && window === "all";
      if (!existing && !fits) return {};
      const counts = !existing && fits ? { ...state.counts, all: state.counts.all + 1 } : state.counts;
      return { conversations: [merged, ...state.conversations.filter((c) => c.id !== conversation.id)], counts };
    });
  },

  removeConversations: (conversationIds) => {
    const ids = new Set(conversationIds);
    set((state) => ({
      conversations: state.conversations.filter((c) => !ids.has(c.id)),
      selectedConversationId: ids.has(state.selectedConversationId || "") ? null : state.selectedConversationId,
    }));
  },

  markLiveChatIntervention: (conversationId, assignee) => {
    set((state) => ({
      conversations: state.conversations.map((item) => {
        if (item.id !== conversationId) return item;
        const liveChat: Record<string, unknown> = {
          ...liveChatOf(item),
          humanIntervened: true,
          autoResolveActive: false,
          escalationReason: undefined,
          ...(assignee?.assigneeId ? { assigneeId: assignee.assigneeId, assigneeName: assignee.assigneeName || "", assigneeEmail: assignee.assigneeEmail || "" } : {}),
        };
        if (assignee && "pendingRequest" in assignee) {
          if (assignee.pendingRequest) liveChat.pendingRequest = assignee.pendingRequest;
          else delete liveChat.pendingRequest;
        }
        return { ...item, metadata: { ...(item.metadata || {}), liveChat } };
      }),
    }));
  },

  clearLiveChatIntervention: (conversationId) => {
    set((state) => ({
      conversations: state.conversations.map((item) => {
        if (item.id !== conversationId) return item;
        const liveChat: Record<string, unknown> = { ...liveChatOf(item), humanIntervened: false, escalationReason: undefined, autoResolveActive: true };
        for (const key of ["assigneeId", "assigneeName", "assigneeEmail", "pendingRequest"]) delete liveChat[key];
        return { ...item, metadata: { ...(item.metadata || {}), liveChat } };
      }),
    }));
  },

  patchConversation: (conversationId, payload) => {
    set((state) => ({ conversations: state.conversations.map((c) => (c.id === conversationId ? { ...c, ...payload } : c)) }));
  },
}));
