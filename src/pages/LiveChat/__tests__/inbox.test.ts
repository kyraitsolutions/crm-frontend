import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { server } from "@/test/msw/server";

import { buildTimeline } from "../inbox/Timeline";
import { assigneeOf, contactName, dayLabel, hasPersonName, liveWindow, previewOf, shortTime, statusLabel, windowLabel } from "../inbox/inbox.utils";
import { initialConversationQuery, useConversationStore } from "../store/conversation.store";
import { useMessageStore } from "../store/message.store";
import type { TConversation } from "../types/conversation.type";
import type { TMessage } from "../types/message.type";

const ok = (result: unknown) => HttpResponse.json({ success: true, responseStatusCode: 200, responseMessage: "ok", result });
const now = new Date("2026-04-28T12:00:00Z");
const convo = (id: string, extra: Partial<TConversation> = {}) => ({ id, platform: "whatsapp", contact: { name: `Person ${id}` }, unreadCount: 0, ...extra }) as unknown as TConversation;
const msg = (id: string, at: string, extra: Partial<TMessage> = {}) => ({ messageId: id, conversationId: "c1", createdAt: at, from: "user", type: "text", ...extra }) as unknown as TMessage;
const listResult = (docs: TConversation[], hasNextPage = false) => ({ docs, counts: { all: docs.length, channels: {}, unread: 0, unassigned: 0, mine: 0 }, meta: { page: 1, limit: 30, totalDocs: docs.length, hasNextPage } });

describe("inbox helpers", () => {
  it("names a website visitor by their visitor id until the chatbot gets their name", () => {
    const visitor = { visitorId: "665f1a2b3c4d5e6f7a8b9c0d", contact: {} } as unknown as TConversation;
    expect(contactName(visitor)).toBe("Visitor B9C0D");
    expect(hasPersonName(visitor)).toBe(false);
    const named = { ...visitor, contact: { name: "Sumit Kumar" } } as unknown as TConversation;
    expect(contactName(named)).toBe("Sumit Kumar");
    expect(hasPersonName(named)).toBe(true);
  });

  it("works out the WhatsApp reply window", () => {
    expect(liveWindow(convo("a", { platform: "chatbot" }), now).state).toBe("none");
    expect(liveWindow(convo("a", { customerWindowExpiresAt: "2026-04-28T11:00:00Z" } as never), now)).toEqual({ state: "expired", msLeft: 0 });
    expect(liveWindow(convo("a", { customerWindowExpiresAt: "2026-04-28T13:30:00Z" } as never), now).state).toBe("expiring");
    expect(liveWindow(convo("a", { customerWindowExpiresAt: "2026-04-29T09:00:00Z" } as never), now).state).toBe("open");
    expect(liveWindow(convo("a"), now).state).toBe("expired");
  });

  it("labels the window", () => {
    expect(windowLabel({ state: "none", msLeft: null })).toBeNull();
    expect(windowLabel({ state: "expired", msLeft: 0 })).toBe("Reply window expired");
    expect(windowLabel({ state: "open", msLeft: 21 * 3600_000 + 5 })).toBe("21h left");
    expect(windowLabel({ state: "expiring", msLeft: 45 * 60_000 })).toBe("45m left");
  });

  it("previews the last message, by kind when there's no text", () => {
    expect(previewOf(convo("a", { lastMessage: { text: " Hi " } } as never))).toBe("Hi");
    expect(previewOf(convo("a", { lastMessage: { type: "audio" } } as never))).toBe("Voice message");
    expect(previewOf(convo("a"))).toBe("No messages yet");
  });

  it("reads status and assignee", () => {
    expect(statusLabel("in_progress")).toBe("In progress");
    expect(statusLabel("delivered")).toBe("Open");
    expect(assigneeOf(convo("a"))).toBeNull();
    expect(assigneeOf(convo("a", { metadata: { liveChat: { assigneeId: "u1", assigneeName: "Asha" } } } as never))).toEqual({ id: "u1", name: "Asha" });
  });

  it("formats times and day separators", () => {
    expect(shortTime(new Date(now.getTime() - 30_000), now)).toBe("now");
    expect(shortTime(new Date(now.getTime() - 5 * 60_000), now)).toBe("5m");
    const local = new Date(2026, 3, 28, 15);
    expect(dayLabel(new Date(2026, 3, 28, 9), local)).toBe("TODAY · APR 28");
    expect(dayLabel(new Date(2026, 3, 27, 9), local)).toBe("YESTERDAY · APR 27");
    expect(dayLabel(new Date(2025, 3, 2), local)).toBe("APR 2, 2025");
  });

  it("merges messages and notes in time order, keeping ties stable", () => {
    const items = buildTimeline(
      [msg("m1", "2026-04-28T10:00:00Z"), msg("m2", "2026-04-28T10:05:00Z")],
      [{ id: "n1", conversationId: "c1", kind: "note", text: "call back", createdAt: "2026-04-28T10:02:00Z" } as never, { id: "n2", conversationId: "c1", kind: "event", text: "assigned", createdAt: "2026-04-28T10:05:00Z" } as never],
    );
    expect(items.map((i) => i.key)).toEqual(["m-m1", "n-n1", "m-m2", "n-n2"]);
  });
});

describe("conversation store", () => {
  beforeEach(() => {
    useConversationStore.setState({ conversations: [], conversationQuery: initialConversationQuery, selectedConversationId: null, hasFetchedOnce: false, currentAccountId: null, page: 1, hasMore: false });
  });

  it("drops a slow answer when a newer filter has already won", async () => {
    let release: () => void = () => {};
    const slow = new Promise<void>((r) => (release = r));
    server.use(
      http.get("*/account/a1/inbox/conversations", async ({ request }) => {
        const platform = new URL(request.url).searchParams.get("platform");
        if (!platform) {
          await slow;
          return ok(listResult([convo("old")]));
        }
        return ok(listResult([convo("wa")]));
      }),
    );
    const first = useConversationStore.getState().fetchConversations("a1");
    await new Promise((r) => setTimeout(r, 5));
    await useConversationStore.getState().updateConversationQuery({ platform: "whatsapp" });
    release();
    await first;
    expect(useConversationStore.getState().conversations.map((c) => c.id)).toEqual(["wa"]);
  });

  it("pages and doesn't repeat rows", async () => {
    server.use(
      http.get("*/account/a1/inbox/conversations", ({ request }) => {
        const page = new URL(request.url).searchParams.get("page");
        return ok(page === "1" ? listResult([convo("1"), convo("2")], true) : listResult([convo("2"), convo("3")]));
      }),
    );
    await useConversationStore.getState().fetchConversations("a1");
    await useConversationStore.getState().loadMoreConversations();
    const s = useConversationStore.getState();
    expect(s.conversations.map((c) => c.id)).toEqual(["1", "2", "3"]);
    expect(s.hasMore).toBe(false);
  });

  it("moves a chat with a new message to the top and keeps the open one read", () => {
    useConversationStore.setState({ conversations: [convo("1"), convo("2")], selectedConversationId: "2" });
    useConversationStore.getState().updateConversationRealtime({ conversation: convo("2", { unreadCount: 3 }) });
    useConversationStore.getState().updateConversationRealtime({ conversation: convo("1", { unreadCount: 1 }) });
    const [top, next] = useConversationStore.getState().conversations;
    expect([top.id, top.unreadCount, next.id, next.unreadCount]).toEqual(["1", 1, "2", 0]);
  });

  it("fetches a deep-linked chat that isn't on the first page", async () => {
    server.use(http.get("*/account/a1/inbox/conversations/c9", () => ok({ doc: convo("c9") })));
    const doc = await useConversationStore.getState().ensureConversation("a1", "c9");
    expect(doc?.id).toBe("c9");
    expect(useConversationStore.getState().conversations[0].id).toBe("c9");
  });
});

describe("message store", () => {
  beforeEach(() => useMessageStore.getState().clear());

  it("loads the latest page, then older pages in front", async () => {
    server.use(
      http.get("*/account/a1/inbox/conversations/c1/messages", ({ request }) => {
        const before = new URL(request.url).searchParams.get("before");
        return before
          ? ok({ docs: [msg("m0", "2026-04-27T09:00:00Z")], notes: [], hasMore: false, nextBefore: null })
          : ok({ docs: [msg("m1", "2026-04-28T09:00:00Z")], notes: [], hasMore: true, nextBefore: "2026-04-28T09:00:00Z" });
      }),
    );
    await useMessageStore.getState().fetchMessages("a1", "c1");
    await useMessageStore.getState().loadOlder("a1");
    const s = useMessageStore.getState();
    expect(s.messages.map((m) => m.messageId)).toEqual(["m0", "m1"]);
    expect(s.hasMore).toBe(false);
  });

  it("ignores live messages for other chats and duplicates", () => {
    useMessageStore.setState({ conversationId: "c1", messages: [msg("m1", "2026-04-28T09:00:00Z")] });
    useMessageStore.getState().appendMessage("c2", msg("x", "2026-04-28T09:01:00Z", { conversationId: "c2" } as never));
    useMessageStore.getState().appendMessage("c1", msg("m1", "2026-04-28T09:00:00Z"));
    useMessageStore.getState().appendMessage("c1", msg("m2", "2026-04-28T09:02:00Z"));
    expect(useMessageStore.getState().messages.map((m) => m.messageId)).toEqual(["m1", "m2"]);
  });

  it("marks a failed send, keeps its retry, and settles once it goes through", () => {
    const pending = msg("tmp-1", "2026-04-28T09:00:00Z", { status: "pending", clientMessageId: "tmp-1" } as never);
    useMessageStore.setState({ conversationId: "c1", messages: [pending] });
    let retried = 0;
    useMessageStore.getState().markFailed("tmp-1", "Network error", () => void retried++);
    expect(useMessageStore.getState().messages[0].status).toBe("failed");
    useMessageStore.getState().retries["tmp-1"]();
    expect(retried).toBe(1);
    useMessageStore.setState((s) => ({ messages: s.messages.map((m) => ({ ...m, status: "pending" }) as TMessage) }));
    useMessageStore.getState().replaceMessageId("tmp-1", "wamid.1");
    const s = useMessageStore.getState();
    expect([s.messages[0].messageId, s.messages[0].status, s.retries["tmp-1"]]).toEqual(["wamid.1", "sent", undefined]);
  });

  it("drops the optimistic copy when the socket delivered the real message first", () => {
    useMessageStore.setState({
      conversationId: "c1",
      messages: [msg("tmp-1", "2026-04-28T09:00:00Z", { status: "pending", clientMessageId: "tmp-1" } as never), msg("wamid.1", "2026-04-28T09:00:01Z", { status: "sent" } as never)],
    });
    useMessageStore.getState().replaceMessageId("tmp-1", "wamid.1");
    expect(useMessageStore.getState().messages.map((m) => m.messageId)).toEqual(["wamid.1"]);
  });

  it("adds notes only to the open chat", () => {
    useMessageStore.setState({ conversationId: "c1" });
    useMessageStore.getState().appendNote({ id: "n1", conversationId: "c2", kind: "note", text: "x", createdAt: "" } as never);
    useMessageStore.getState().appendNote({ id: "n2", conversationId: "c1", kind: "note", text: "y", createdAt: "" } as never);
    useMessageStore.getState().appendNote({ id: "n2", conversationId: "c1", kind: "note", text: "y", createdAt: "" } as never);
    expect(useMessageStore.getState().notes.map((n) => n.id)).toEqual(["n2"]);
  });
});
