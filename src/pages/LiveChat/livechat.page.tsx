import { MessagesSquare } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { LIVE_CHAT_SOCKET_EVENTS } from "@/constants/socketEvent.constatn";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores";
import { useSocketEvent } from "@/websocket/socket.hook";

import { FullChatSkeleton } from "./components/skeletons/FullChatSkeleton";
import { ConversationPane } from "./inbox/ConversationPane";
import { InboxListPane, type TWindowFilter } from "./inbox/InboxListPane";
import { ProfilePane } from "./inbox/ProfilePane";
import { useInboxLookups } from "./inbox/use-inbox-lookups";
import { EXPIRING_WITHIN, INBOX_VIEWS, INBOX_WINDOWS, type TInboxNote, type TInboxPlatform, type TInboxView, type TInboxWindow } from "./services/inbox.service";
import { useConversationStore } from "./store/conversation.store";
import { useMessageStore } from "./store/message.store";
import type { TConversation } from "./types/conversation.type";
import type { TMessage } from "./types/message.type";

/**
 * Inbox (Figma "N6"). One container drives the layout so it follows the space the page really
 * has (the sidebar may be open or closed):
 *  - phone  (< @3xl): one column - list, then chat, then profile;
 *  - tablet (@3xl):   list + chat, profile in a drawer;
 *  - desktop (@6xl):  list + chat + profile.
 * The URL holds ?conversation=&channel=&view= so links (dashboard, notifications) open a chat.
 */

const PLATFORMS: TInboxPlatform[] = ["all", "whatsapp", "chatbot", "instagram"];

/** Width of the inbox itself (not the window): the sidebar may be open or collapsed. */
const useBoxWidth = () => {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(() => (typeof window !== "undefined" ? window.innerWidth : 1280));
  useEffect(() => {
    if (!node || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(node);
    return () => ro.disconnect();
  }, [node]);
  return [setNode, width] as const;
};

// Must match the @2xl/inbox (42rem) breakpoint used in the panes.
const TWO_COLUMNS = 672;
const THREE_COLUMNS = 1100;

const LiveChat = () => {
  const accountId = String(useAuthStore((s) => s.accountId) || "");
  const [params, setParams] = useSearchParams();
  const { statuses, agents } = useInboxLookups();

  const conversations = useConversationStore((s) => s.conversations);
  const selectedId = useConversationStore((s) => s.selectedConversationId);
  const focusMessageId = useConversationStore((s) => s.selectedMessageId);
  const isInitialLoading = useConversationStore((s) => s.isInitialLoading);
  const hasFetchedOnce = useConversationStore((s) => s.hasFetchedOnce);
  const fetchConversations = useConversationStore((s) => s.fetchConversations);
  const updateQuery = useConversationStore((s) => s.updateConversationQuery);
  const ensureConversation = useConversationStore((s) => s.ensureConversation);
  const select = useConversationStore((s) => s.setSelectConversationId);
  const updateRealtime = useConversationStore((s) => s.updateConversationRealtime);
  const appendMessage = useMessageStore((s) => s.appendMessage);
  const updateMessage = useMessageStore((s) => s.updateMessage);
  const appendNote = useMessageStore((s) => s.appendNote);
  const clearMessages = useMessageStore((s) => s.clear);

  const platformParam = params.get("channel") as TInboxPlatform | null;
  const viewParam = params.get("view") as TInboxView | null;
  const platform: TInboxPlatform = platformParam && PLATFORMS.includes(platformParam) ? platformParam : "all";
  const view: TInboxView = viewParam && (INBOX_VIEWS as readonly string[]).includes(viewParam) ? viewParam : "all";
  const windowParam = params.get("window") as TInboxWindow | null;
  const windowKey: TInboxWindow = windowParam && (INBOX_WINDOWS as readonly string[]).includes(windowParam) ? windowParam : "all";
  const withinParam = Number(params.get("within"));
  const within = (EXPIRING_WITHIN as readonly number[]).includes(withinParam) ? withinParam : 3;
  const waiting = params.get("replied") !== "1";
  const conversationParam = params.get("conversation");
  const messageParam = params.get("message");
  const pageParam = params.get("pane"); // "profile" on phones

  // Profile beside the chat when there's room; a drawer below that; a page on phones.
  const [boxRef, boxWidth] = useBoxWidth();
  const roomForProfile = boxWidth >= THREE_COLUMNS;
  const [profileOpen, setProfileOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const setParam = useCallback(
    (patch: Record<string, string | null>, replace = false) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v) next.set(k, v);
            else next.delete(k);
          }
          return next;
        },
        { replace },
      );
    },
    [setParams],
  );

  // Filters follow the URL.
  useEffect(() => {
    if (!accountId) return;
    const st = useConversationStore.getState();
    const q = st.conversationQuery;
    const next = { platform, view, window: windowKey, within, waiting };
    if (st.currentAccountId !== accountId || !st.hasFetchedOnce) {
      useConversationStore.setState((s) => ({ conversationQuery: { ...s.conversationQuery, ...next } }));
      void fetchConversations(accountId);
    } else if (q.platform !== platform || q.view !== view || q.window !== windowKey || q.within !== within || q.waiting !== waiting) {
      void updateQuery(next);
    }
  }, [accountId, platform, view, windowKey, within, waiting, fetchConversations, updateQuery]);

  // The open chat follows the URL; a deep link to a chat outside the first page is fetched.
  useEffect(() => {
    if (!accountId) return;
    setNotFound(false);
    if (!conversationParam) {
      if (useConversationStore.getState().selectedConversationId) select(null);
      clearMessages();
      return;
    }
    let alive = true;
    void ensureConversation(accountId, conversationParam).then((doc) => {
      if (!alive) return;
      if (!doc) {
        setNotFound(true);
        select(null);
        return;
      }
      select(doc.id, messageParam);
    });
    return () => {
      alive = false;
    };
  }, [accountId, conversationParam, messageParam, ensureConversation, select, clearMessages]);

  const selected = conversations.find((c) => c.id === selectedId);

  const open = useCallback(
    (c: TConversation & { matchedMessageId?: string | null }) => {
      setParam({ conversation: c.id, message: c.matchedMessageId || null, pane: null });
      setDrawerOpen(false);
    },
    [setParam],
  );

  // Live updates. The message store ignores messages and notes for chats that aren't open.
  useSocketEvent(
    LIVE_CHAT_SOCKET_EVENTS.MESSAGES.NEW_MESSAGE,
    useCallback(
      (data: { conversation?: TConversation; message?: TMessage }) => {
        if (data?.conversation) updateRealtime({ conversation: data.conversation, message: data.message });
        if (data?.message) appendMessage(String(data.message.conversationId), data.message);
      },
      [updateRealtime, appendMessage],
    ),
  );
  useSocketEvent(
    LIVE_CHAT_SOCKET_EVENTS.MESSAGES.UPDATE_MESSAGE,
    useCallback((data: { message?: TMessage }) => data?.message && updateMessage(String(data.message.conversationId), data.message), [updateMessage]),
  );
  useSocketEvent(
    LIVE_CHAT_SOCKET_EVENTS.CONVERSATION.UPDATED,
    useCallback((data: { conversation?: TConversation }) => data?.conversation && updateRealtime({ conversation: data.conversation }), [updateRealtime]),
  );
  useSocketEvent(
    LIVE_CHAT_SOCKET_EVENTS.INBOX.NOTE,
    useCallback((data: { note?: TInboxNote }) => data?.note && appendNote(data.note), [appendNote]),
  );

  if (isInitialLoading && !hasFetchedOnce) return <FullChatSkeleton />;

  const showProfilePage = !!selected && pageParam === "profile";
  const toggleProfile = () => {
    if (roomForProfile) setProfileOpen((v) => !v);
    else if (boxWidth >= TWO_COLUMNS) setDrawerOpen((v) => !v);
    else setParam({ pane: pageParam === "profile" ? null : "profile" });
  };
  const sideProfile = !!selected && roomForProfile && profileOpen;

  return (
    <div ref={boxRef} className="@container/inbox h-full overflow-hidden bg-[var(--ky-bg-surface)]">
      <div className={cn(
          "grid h-full min-h-0",
          sideProfile ? "grid-cols-[320px_minmax(0,1fr)_320px] @7xl/inbox:grid-cols-[360px_minmax(0,1fr)_340px]" : "grid-cols-1 @2xl/inbox:grid-cols-[300px_minmax(0,1fr)] @5xl/inbox:grid-cols-[340px_minmax(0,1fr)]",
        )}>
        <div className={cn("min-h-0 border-r border-[var(--ky-border)]", selected || notFound ? "hidden @2xl/inbox:flex" : "flex", "flex-col")}>
          <InboxListPane
            activeId={selectedId}
            onOpen={open}
            platform={platform}
            view={view}
            onPlatform={(p) => setParam({ channel: p === "all" ? null : p })}
            onView={(v) => setParam({ view: v === "all" ? null : v })}
            windowFilter={{ window: windowKey, within, waiting } satisfies TWindowFilter}
            onWindow={(w) =>
              setParam({
                ...(w.window !== undefined && { window: w.window === "all" ? null : w.window }),
                ...(w.within !== undefined && { within: w.within === 3 ? null : String(w.within) }),
                ...(w.waiting !== undefined && { replied: w.waiting ? null : "1" }),
              })
            }
          />
        </div>

        <main className={cn("min-h-0 min-w-0 flex-col bg-[var(--ky-chat-bg)]", selected || notFound ? "flex" : "hidden @2xl/inbox:flex", showProfilePage && "hidden @2xl/inbox:flex")}>
          {selected ? (
            <ConversationPane
              key={selected.id}
              conversation={selected}
              statuses={statuses}
              agents={agents}
              focusMessageId={focusMessageId}
              onBack={() => setParam({ conversation: null, message: null, pane: null })}
              onToggleProfile={toggleProfile}
              profileOpen={sideProfile || drawerOpen || showProfilePage}
            />
          ) : (
            <EmptyChat notFound={notFound} onBack={() => setParam({ conversation: null, message: null })} />
          )}
        </main>

        {sideProfile && selected && <ProfilePane variant="pane" conversation={selected} onClose={() => setProfileOpen(false)} onOpenConversation={open} />}

        {showProfilePage && selected && (
          <div className="flex min-h-0 flex-col @2xl/inbox:hidden">
            <ProfilePane variant="page" conversation={selected} onClose={() => setParam({ pane: null })} onOpenConversation={open} />
          </div>
        )}
      </div>

      {selected && !roomForProfile && (
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetContent side="right" className="w-[360px] max-w-[90vw] gap-0 bg-[var(--ky-bg-surface)] p-0 [&>button]:hidden">
            <SheetTitle className="sr-only">Contact profile</SheetTitle>
            <SheetDescription className="sr-only">Details, notes and history for {selected.contact?.name || "this contact"}</SheetDescription>
            <ProfilePane variant="drawer" conversation={selected} onClose={() => setDrawerOpen(false)} onOpenConversation={open} />
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
};

function EmptyChat({ notFound, onBack }: { notFound: boolean; onBack: () => void }) {
  return (
    <div className="grid flex-1 place-items-center p-8 text-center">
      <div className="max-w-xs">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[var(--ky-bg-surface)] text-[var(--ky-text-secondary)]">
          <MessagesSquare className="size-6" aria-hidden />
        </span>
        <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">{notFound ? "Chat not found" : "Pick a chat"}</p>
        <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">
          {notFound ? "It may have been deleted, or it belongs to another workspace." : "Choose a conversation on the left to read and reply."}
        </p>
        {notFound && (
          <button type="button" onClick={onBack} className="mt-4 text-sm font-semibold text-[var(--ky-primary-text)]">
            Back to inbox
          </button>
        )}
      </div>
    </div>
  );
}

export default LiveChat;
