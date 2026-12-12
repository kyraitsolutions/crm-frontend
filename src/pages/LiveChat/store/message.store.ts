import { create } from "zustand";

import { inboxApi, type TInboxNote } from "../services/inbox.service";
import type { TMessage } from "../types/message.type";

/**
 * The open chat's timeline: messages a page at a time (newest page first, older pages
 * on scroll up) plus internal notes and events. Sends add an optimistic message that is
 * swapped for the real id, or marked failed with a retry.
 */

type TMessageState = {
  conversationId: string | null;
  messages: TMessage[];
  notes: TInboxNote[];
  loadingMessages: boolean;
  loadingOlder: boolean;
  hasMore: boolean;
  nextBefore: string | null;
  error: string | null;
  /** Retry a failed send, by client message id. */
  retries: Record<string, () => Promise<void>>;

  fetchMessages: (accountId: string, conversationId: string) => Promise<void>;
  loadOlder: (accountId: string) => Promise<void>;
  appendMessage: (conversationId: string, message: TMessage) => void;
  updateMessage: (conversationId: string, message: TMessage) => void;
  replaceMessageId: (clientMessageId: string, messageId: string) => void;
  markFailed: (clientMessageId: string, error: string, retry?: () => Promise<void>) => void;
  appendNote: (note: TInboxNote) => void;
  clear: () => void;
};

const idOf = (m: Partial<TMessage> & { clientMessageId?: string }) => String(m.messageId || m.clientMessageId || "");

export const useMessageStore = create<TMessageState>((set, get) => ({
  conversationId: null,
  messages: [],
  notes: [],
  loadingMessages: false,
  loadingOlder: false,
  hasMore: false,
  nextBefore: null,
  error: null,
  retries: {},

  fetchMessages: async (accountId, conversationId) => {
    set({ conversationId, messages: [], notes: [], loadingMessages: true, hasMore: false, nextBefore: null, error: null });
    try {
      const page = await inboxApi.messages(accountId, conversationId);
      if (get().conversationId !== conversationId) return; // switched chats meanwhile
      set({ messages: page.docs, notes: page.notes, hasMore: page.hasMore, nextBefore: page.nextBefore });
    } catch (error) {
      if (get().conversationId === conversationId) set({ error: (error as { message?: string })?.message || "Couldn't load messages." });
    } finally {
      if (get().conversationId === conversationId) set({ loadingMessages: false });
    }
  },

  loadOlder: async (accountId) => {
    const { conversationId, hasMore, loadingOlder, nextBefore } = get();
    if (!conversationId || !hasMore || loadingOlder || !nextBefore) return;
    set({ loadingOlder: true });
    try {
      const page = await inboxApi.messages(accountId, conversationId, nextBefore);
      if (get().conversationId !== conversationId) return;
      const seen = new Set(get().messages.map(idOf));
      const seenNotes = new Set(get().notes.map((n) => n.id));
      set((state) => ({
        messages: [...page.docs.filter((m) => !seen.has(idOf(m))), ...state.messages],
        notes: [...page.notes.filter((n) => !seenNotes.has(n.id)), ...state.notes],
        hasMore: page.hasMore,
        nextBefore: page.nextBefore,
      }));
    } catch {
      // Scrolling up again retries.
    } finally {
      set({ loadingOlder: false });
    }
  },

  appendMessage: (conversationId, message) => {
    if (!message || String(message.conversationId) !== String(conversationId) || get().conversationId !== String(conversationId)) return;
    const id = idOf(message);
    set((state) => (state.messages.some((m) => idOf(m) === id) ? {} : { messages: [...state.messages, message] }));
  },

  updateMessage: (conversationId, message) => {
    if (!message || String(message.conversationId) !== String(conversationId)) return;
    set((state) => ({ messages: state.messages.map((m) => (m.messageId === message.messageId ? { ...m, ...message } : m)) }));
  },

  replaceMessageId: (clientMessageId, messageId) => {
    set((state) => {
      // The socket may have delivered the real message first: then drop the optimistic copy.
      const real = state.messages.some((m) => m.messageId === messageId && (m as { clientMessageId?: string }).clientMessageId !== clientMessageId);
      const messages = real
        ? state.messages.filter((m) => (m as { clientMessageId?: string }).clientMessageId !== clientMessageId || m.messageId === messageId)
        : state.messages.map((m) =>
            (m as { clientMessageId?: string }).clientMessageId === clientMessageId ? ({ ...m, messageId, status: m.status === "pending" ? "sent" : m.status } as TMessage) : m,
          );
      const retries = { ...state.retries };
      delete retries[clientMessageId];
      return { messages, retries };
    });
  },

  markFailed: (clientMessageId, error, retry) => {
    set((state) => ({
      messages: state.messages.map((m) =>
        (m as { clientMessageId?: string }).clientMessageId === clientMessageId ? ({ ...m, status: "failed", error: { message: error } } as TMessage) : m,
      ),
      retries: retry ? { ...state.retries, [clientMessageId]: retry } : state.retries,
    }));
  },

  appendNote: (note) => {
    if (!note || String(note.conversationId) !== get().conversationId) return;
    set((state) => (state.notes.some((n) => n.id === note.id) ? {} : { notes: [...state.notes, note] }));
  },

  clear: () => set({ conversationId: null, messages: [], notes: [], hasMore: false, nextBefore: null, error: null }),
}));
