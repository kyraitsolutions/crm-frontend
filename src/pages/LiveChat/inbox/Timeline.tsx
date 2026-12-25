import { ArrowDown, Check, Loader2, StickyNote } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { formatTime } from "@/utils/date-utils";

import Message from "../components/Messages/Message";
import { MediaViewer } from "../components/Messages/media/MediaViewer";
import { useMediaViewer } from "../store/media-viewer.store";
import type { TInboxNote, TReplyWindow } from "../services/inbox.service";
import { useMessageStore } from "../store/message.store";
import type { TMessage } from "../types/message.type";
import { dayLabel, windowLabel } from "./inbox.utils";

/** The open chat (Figma "N6", middle): messages, internal notes and events, by time. */

type Item = { kind: "message"; at: number; key: string; message: TMessage } | { kind: "note"; at: number; key: string; note: TInboxNote };

const keyOf = (m: TMessage) => String(m.messageId || (m as { clientMessageId?: string }).clientMessageId || (m as { id?: string }).id || "");
const timeOf = (value: unknown) => {
  const t = new Date(value as string).getTime();
  return Number.isNaN(t) ? 0 : t;
};

export function buildTimeline(messages: TMessage[], notes: TInboxNote[]): Item[] {
  const items: Item[] = [
    ...messages.map((message) => ({ kind: "message" as const, at: timeOf(message.createdAt), key: `m-${keyOf(message)}`, message })),
    ...notes.map((note) => ({ kind: "note" as const, at: timeOf(note.createdAt), key: `n-${note.id}`, note })),
  ];
  // Stable: equal times keep arrival order.
  return items.map((item, index) => ({ item, index })).sort((a, b) => a.item.at - b.item.at || a.index - b.index).map(({ item }) => item);
}

export function Timeline({ accountId, conversationId, window, focusMessageId }: { accountId: string; conversationId: string; window: TReplyWindow; focusMessageId?: string | null }) {
  const messages = useMessageStore((s) => s.messages);
  const notes = useMessageStore((s) => s.notes);
  const loading = useMessageStore((s) => s.loadingMessages);
  const loadingOlder = useMessageStore((s) => s.loadingOlder);
  const hasMore = useMessageStore((s) => s.hasMore);
  const error = useMessageStore((s) => s.error);
  const retries = useMessageStore((s) => s.retries);
  const loadOlder = useMessageStore((s) => s.loadOlder);
  const fetchMessages = useMessageStore((s) => s.fetchMessages);

  const items = useMemo(() => buildTimeline(messages, notes), [messages, notes]);
  const box = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const prevHeight = useRef(0);
  const lastKey = useRef<string | null>(null);
  const [unseen, setUnseen] = useState(0);

  // New chat: start at the bottom (or at the message a search found).
  // Switching chats closes the photo viewer.
  const closeViewer = useMediaViewer((s) => s.close);
  useEffect(() => closeViewer(), [conversationId, closeViewer]);

  useEffect(() => {
    atBottom.current = true;
    lastKey.current = null;
    setUnseen(0);
  }, [conversationId]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || loading) return;
    const newest = items[items.length - 1]?.key ?? null;
    if (prevHeight.current && el.scrollHeight > prevHeight.current && lastKey.current === newest) {
      // Older page added above: keep what the user was reading in place.
      el.scrollTop += el.scrollHeight - prevHeight.current;
    } else if (focusMessageId && lastKey.current === null) {
      document.getElementById(`message-${focusMessageId}`)?.scrollIntoView?.({ block: "center" });
    } else if (atBottom.current || lastKey.current === null) {
      el.scrollTop = el.scrollHeight;
    } else if (newest !== lastKey.current) {
      setUnseen((n) => n + 1);
    }
    prevHeight.current = el.scrollHeight;
    lastKey.current = newest;
  }, [items, loading, focusMessageId]);

  // Scrolled to the top: the page before.
  useEffect(() => {
    const el = top.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && void loadOlder(accountId), { root: box.current, rootMargin: "300px 0px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loadOlder, accountId, items.length]);

  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (atBottom.current && unseen) setUnseen(0);
  };

  const label = windowLabel(window);

  return (
    <div className="relative min-h-0 flex-1 bg-[var(--ky-chat-bg)]">
      <MediaViewer />
      <div ref={box} onScroll={onScroll} className="h-full overflow-x-hidden overflow-y-auto overscroll-contain px-3 pb-4 sm:px-5" aria-live="polite" aria-busy={loading}>
        {label && (
          <div className="sticky top-2 z-10 flex justify-center pt-2">
            <span
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-semibold shadow-sm",
                window.state === "open" && "bg-[var(--ky-success-bg)] text-[var(--ky-success)]",
                window.state !== "open" && "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]",
              )}
              title="WhatsApp lets you reply freely for 24 hours after the customer's last message"
            >
              {label}
            </span>
          </div>
        )}

        <div ref={top} />
        {loadingOlder && (
          <div className="flex justify-center py-2 text-[var(--ky-text-secondary)]">
            <Loader2 className="size-4 animate-spin" aria-label="Loading older messages" />
          </div>
        )}

        {loading ? (
          <div className="space-y-3 pt-6" aria-label="Loading messages">
            {[60, 40, 70, 35].map((w, i) => (
              <div key={i} className={cn("flex", i % 2 ? "justify-end" : "justify-start")}>
                <div className="h-12 animate-pulse rounded-2xl bg-[var(--ky-chat-in)] opacity-70" style={{ width: `${w}%` }} />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="py-16 text-center text-sm text-[var(--ky-text-secondary)]">
            {error}
            <button type="button" onClick={() => void fetchMessages(accountId, conversationId)} className="ml-2 font-semibold text-[var(--ky-primary-text)]">
              Try again
            </button>
          </div>
        ) : !items.length ? (
          <p className="py-16 text-center text-sm text-[var(--ky-text-secondary)]">No messages yet.</p>
        ) : (
          <ol className="flex min-w-0 flex-col gap-1.5 pt-3">
            {items.map((item, i) => {
              const prev = items[i - 1];
              const newDay = !prev || new Date(prev.at).toDateString() !== new Date(item.at).toDateString();
              return (
                <Fragment key={item.key}>
                  {newDay && item.at > 0 && (
                    <li className="flex justify-center py-2" aria-hidden={false}>
                      <span className="rounded-lg bg-[var(--ky-chat-pill)] px-3 py-1 text-[11px] font-semibold tracking-wide text-[var(--ky-chat-meta)] shadow-[var(--ky-chat-shadow)]">
                        {dayLabel(new Date(item.at))}
                      </span>
                    </li>
                  )}
                  <li id={item.kind === "message" ? `message-${item.message.messageId}` : undefined} className={cn(item.kind === "message" && focusMessageId && item.message.messageId === focusMessageId && "rounded-2xl ring-2 ring-[var(--ky-brand-solid)] ring-offset-2 ring-offset-[var(--ky-chat-bg)]")}>
                    {item.kind === "message" ? (
                      <Message message={item.message} onRetry={retries[String((item.message as { clientMessageId?: string }).clientMessageId || "")]} />
                    ) : item.note.kind === "event" ? (
                      <div className="flex justify-center">
                        <span className="inline-flex max-w-[85%] items-center gap-1.5 rounded-xl bg-[var(--ky-chat-in)] px-3 py-1.5 text-xs text-[var(--ky-text)] shadow-[0_1px_1px_rgb(0_0_0/0.06)]">
                          <Check className="size-3.5 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
                          {item.note.text}
                          <span className="text-[var(--ky-text-secondary)]">· {formatTime(item.note.createdAt)}</span>
                        </span>
                      </div>
                    ) : (
                      <div className="flex justify-start">
                        <div className="max-w-[min(85%,520px)] rounded-2xl bg-[var(--ky-chat-note)] px-3 pb-1.5 pt-2 text-sm text-[var(--ky-chat-note-text)]">
                          <p className="mb-0.5 inline-flex items-center gap-1 text-[11px] font-semibold opacity-90">
                            <StickyNote className="size-3" aria-hidden /> Internal note{item.note.authorName ? ` · ${item.note.authorName}` : ""}
                          </p>
                          <p className="whitespace-pre-wrap break-words">{item.note.text}</p>
                          <p className="mt-0.5 text-right text-[11px] opacity-75">Only your team sees this · {formatTime(item.note.createdAt)}</p>
                        </div>
                      </div>
                    )}
                  </li>
                </Fragment>
              );
            })}
          </ol>
        )}
      </div>

      {unseen > 0 && (
        <button
          type="button"
          onClick={() => {
            const el = box.current;
            if (el) el.scrollTo?.({ top: el.scrollHeight, behavior: "smooth" });
            setUnseen(0);
          }}
          className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[var(--ky-brand-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--ky-brand-on-solid)] shadow-lg"
        >
          <ArrowDown className="size-3.5" /> New messages
        </button>
      )}
    </div>
  );
}
