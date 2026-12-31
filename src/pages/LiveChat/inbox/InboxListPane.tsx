import { CheckCheck, EllipsisVertical, Hourglass, Inbox, ListChecks, Loader2, RefreshCcw, Search, Trash2, UserRound, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { whatsappService } from "@/pages/Channels/whatsapp/services/whatsapp.service";
import type { TWhatsAppAccount } from "@/pages/Channels/whatsapp/types/whatsapp.type";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useIntegrationStore } from "@/stores/integration.store";

import DeleteChatDialog from "../components/DeleteChatDialog";
import { conversationService } from "../services/conversation.service";
import { EXPIRING_WITHIN, INBOX_VIEWS, INBOX_WINDOWS, WINDOW_PLATFORMS, type TInboxPlatform, type TInboxView, type TInboxWindow } from "../services/inbox.service";
import { useConversationStore } from "../store/conversation.store";
import type { TConversation } from "../types/conversation.type";
import { assigneeOf, avatarTone, CHANNEL_ORDER, channelMeta, contactName, hasPersonName, initials, lastFromTeam, liveWindow, previewOf, shortTime, windowLabel, UNNAMED_TONE, windowUrgency } from "./inbox.utils";

/** Inbox list (Figma "N6 Inbox", left pane): search, channel tabs, views, chats. */

const VIEW_LABEL: Record<TInboxView, string> = { unassigned: "Unassigned", mine: "Mine", all: "All", unread: "Unread" };
const WINDOW_LABEL: Record<TInboxWindow, string> = { all: "All", active: "Active", expiring: "Expiring", expired: "Expired" };
export type TWindowFilter = { window: TInboxWindow; within: number; waiting: boolean };
const toast = new ToastMessageService();

// WhatsApp Business app numbers can pull their contacts in once, within a day of connecting.
function canSyncContacts(account?: TWhatsAppAccount | null) {
  if (!account?.phoneNumberInfo?.isOnBizApp) return false;
  if ((account.contactSync?.status || "NOT_REQUESTED") !== "NOT_REQUESTED") return false;
  const started = account.contactSyncWindowStartedAt ? new Date(account.contactSyncWindowStartedAt).getTime() : NaN;
  return !Number.isNaN(started) && Date.now() - started <= 24 * 3600_000;
}

export function InboxListPane({
  activeId,
  onOpen,
  platform,
  view,
  onPlatform,
  onView,
  windowFilter,
  onWindow,
}: {
  activeId: string | null;
  onOpen: (conversation: TConversation) => void;
  platform: TInboxPlatform;
  view: TInboxView;
  onPlatform: (platform: TInboxPlatform) => void;
  onView: (view: TInboxView) => void;
  windowFilter: TWindowFilter;
  onWindow: (next: Partial<TWindowFilter>) => void;
}) {
  const accountId = String(useAuthStore((s) => s.accountId) || "");
  const conversations = useConversationStore((s) => s.conversations);
  const counts = useConversationStore((s) => s.counts);
  const isRefetching = useConversationStore((s) => s.isRefetching);
  const isLoadingMore = useConversationStore((s) => s.isLoadingMore);
  const hasMore = useConversationStore((s) => s.hasMore);
  const error = useConversationStore((s) => s.error);
  const query = useConversationStore((s) => s.conversationQuery);
  const updateQuery = useConversationStore((s) => s.updateConversationQuery);
  const loadMore = useConversationStore((s) => s.loadMoreConversations);
  const removeConversations = useConversationStore((s) => s.removeConversations);
  const fetchConversations = useConversationStore((s) => s.fetchConversations);

  const [search, setSearch] = useState(query.search);
  const debounced = useDebounce(search, 350);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  // Window badges count down: redraw the rows every minute.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setTick((n) => n + 1), 60_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (debounced !== query.search) void updateQuery({ search: debounced });
  }, [debounced, query.search, updateQuery]);

  // Next page when the end of the list scrolls into view.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && void loadMore(), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loadMore, conversations.length]);

  const { integration, getIntegration } = useIntegrationStore((s) => s);
  useEffect(() => {
    if (accountId && platform === "whatsapp") void getIntegration("whatsapp", accountId);
  }, [accountId, platform, getIntegration]);
  const waAccount = useMemo(() => (integration?.provider === "whatsapp" && integration?.connected ? (integration.data as TWhatsAppAccount) : null), [integration]);
  const showSync = platform === "whatsapp" && canSyncContacts(waAccount);

  // Meta's 24-hour reply window applies to WhatsApp (and Instagram once connected).
  const hasWindow = platform === "all" || WINDOW_PLATFORMS.includes(platform);
  const wc = counts.window;
  const channels = CHANNEL_ORDER.filter((c) => (counts.channels[c] ?? 0) > 0 || c === platform);

  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const remove = async (deleteContact: boolean) => {
    if (!selected.length) return;
    setDeleting(true);
    try {
      await conversationService.deleteConversations(accountId, { conversationIds: selected, deleteContact });
      removeConversations(selected);
      toast.success(selected.length === 1 ? "Chat moved to the Recycle bin" : `${selected.length} chats moved to the Recycle bin`);
      setDeleteOpen(false);
      setSelecting(false);
      setSelected([]);
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't delete those chats");
    } finally {
      setDeleting(false);
    }
  };

  const syncContacts = async () => {
    setSyncing(true);
    try {
      const res = await whatsappService.syncContacts(accountId);
      toast.success(res?.message || "Contacts are syncing");
      await getIntegration("whatsapp", accountId);
    } catch (err) {
      toast.apiError((err as { message?: string })?.message || "Couldn't sync contacts");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section aria-label="Conversations" className="flex min-h-0 flex-col bg-[var(--ky-bg-surface)]">
      <div className="space-y-3 px-4 pb-2 pt-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[var(--ky-text)]">Inbox</h2>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="More list actions" className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)]">
                <EllipsisVertical className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setSelecting(true)}>
                <ListChecks /> Select chats
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => accountId && void fetchConversations(accountId)}>
                <RefreshCcw /> Refresh
              </DropdownMenuItem>
              {showSync && (
                <DropdownMenuItem disabled={syncing} onClick={() => void syncContacts()}>
                  <RefreshCcw className={cn(syncing && "animate-spin")} /> Sync WhatsApp contacts
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <label className="flex h-10 items-center gap-2 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 focus-within:border-[var(--ky-brand-solid)] focus-within:ring-2 focus-within:ring-[color-mix(in_oklab,var(--ky-brand-solid)_18%,transparent)]">
          <Search className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations"
            aria-label="Search conversations"
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)]"
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} aria-label="Clear search" className="text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]">
              <X className="size-4" />
            </button>
          )}
        </label>

        {/* Channels */}
        <div role="tablist" aria-label="Channel" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
          {(["all", ...channels] as TInboxPlatform[]).map((c) => {
            const active = platform === c;
            const count = c === "all" ? counts.all : counts.channels[c as keyof typeof counts.channels] ?? 0;
            return (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onPlatform(c)}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors",
                  active ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                )}
              >
                {c === "all" ? "All" : channelMeta(c).label}
                <span className="tabular-nums opacity-80">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Views */}
        <div role="tablist" aria-label="Show" className="flex gap-3 overflow-x-auto border-b border-[var(--ky-border)] [scrollbar-width:none] @5xl/inbox:gap-4">
          {INBOX_VIEWS.map((v) => {
            const active = view === v;
            const badge = v === "unread" ? counts.unread : v === "unassigned" ? counts.unassigned : v === "mine" ? counts.mine : 0;
            return (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onView(v)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 whitespace-nowrap border-b-2 pb-2 text-[13px] font-semibold transition-colors @5xl/inbox:text-sm",
                  active ? "border-[var(--ky-brand-solid)] text-[var(--ky-text)]" : "border-transparent text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                )}
              >
                {VIEW_LABEL[v]}
                {badge > 0 && v !== "all" && <span className="rounded-full bg-[var(--ky-bg-surface-sunken)] px-1.5 text-[10px] tabular-nums text-[var(--ky-text-secondary)]">{badge > 99 ? "99+" : badge}</span>}
              </button>
            );
          })}
        </div>

        {/* Reply window (Meta 24-hour rule) */}
        {hasWindow && (
          <div className="space-y-2">
            <div role="tablist" aria-label="Reply window" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
              {INBOX_WINDOWS.map((w) => {
                const active = windowFilter.window === w;
                const n = w === "active" ? wc?.active : w === "expiring" ? wc?.expiring : w === "expired" ? wc?.expired : undefined;
                return (
                  <button
                    key={w}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    title={w === "expiring" ? "Reply window closes soon" : w === "active" ? "Within 24 hours of the customer's last message" : w === "expired" ? "Over 24 hours: templates only" : "All chats"}
                    onClick={() => onWindow({ window: w })}
                    className={cn(
                      "inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium transition-colors",
                      active
                        ? w === "expiring"
                          ? "border-transparent bg-[color-mix(in_oklab,#f59e0b_20%,var(--ky-bg-surface))] text-[color-mix(in_oklab,#b45309_90%,var(--ky-text))]"
                          : "border-transparent bg-[var(--ky-text)] text-[var(--ky-bg-surface)]"
                        : "border-[var(--ky-border)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                    )}
                  >
                    {w === "expiring" && <Hourglass className="size-3" aria-hidden />}
                    {WINDOW_LABEL[w]}
                    {n != null && (
                      <span className={cn("tabular-nums", w === "expiring" && n > 0 && !active ? "font-bold text-[color-mix(in_oklab,#d97706_90%,var(--ky-text))]" : "opacity-70")}>{n > 999 ? "999+" : n}</span>
                    )}
                  </button>
                );
              })}
            </div>
            {windowFilter.window === "expiring" && (
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3 py-2">
                <div role="radiogroup" aria-label="Closing within" className="flex items-center gap-1 text-xs">
                  <span className="mr-1 text-[var(--ky-text-secondary)]">Closing in</span>
                  {EXPIRING_WITHIN.map((h) => (
                    <button
                      key={h}
                      type="button"
                      role="radio"
                      aria-checked={windowFilter.within === h}
                      onClick={() => onWindow({ within: h })}
                      className={cn(
                        "h-6 rounded-md px-2 font-semibold tabular-nums",
                        windowFilter.within === h ? "bg-[var(--ky-bg-surface)] text-[var(--ky-text)] shadow-sm" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                      )}
                    >
                      {h}h
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-[var(--ky-text-secondary)]">
                  <Switch checked={!windowFilter.waiting} onCheckedChange={(v) => onWindow({ waiting: !v })} aria-label="Include chats we already replied to" />
                  Show replied
                </label>
              </div>
            )}
          </div>
        )}
      </div>

      {selecting && (
        <div className="flex items-center justify-between gap-2 border-y border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-4 py-2 text-sm">
          <span className="text-[var(--ky-text-secondary)]">{selected.length} selected</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => (setSelecting(false), setSelected([]))} className="rounded-lg px-2.5 py-1 font-medium text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface)]">
              Cancel
            </button>
            <button type="button" disabled={!selected.length} onClick={() => setDeleteOpen(true)} className="inline-flex items-center gap-1 rounded-lg bg-[var(--ky-danger,#dc2626)] px-2.5 py-1 font-medium text-white disabled:opacity-50">
              <Trash2 className="size-3.5" /> Delete
            </button>
          </div>
        </div>
      )}

      <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", isRefetching && "opacity-60 transition-opacity")} aria-busy={isRefetching}>
        {error && !conversations.length ? (
          <EmptyState title="Couldn't load conversations" body={error} action={<button type="button" onClick={() => void fetchConversations(accountId)} className="mt-3 text-sm font-semibold text-[var(--ky-primary-text)]">Try again</button>} />
        ) : !conversations.length ? (
          <EmptyState
            title={
              query.search
                ? `Nothing matches “${query.search}”`
                : windowFilter.window === "expiring"
                  ? `Nothing closing in the next ${windowFilter.within} hour${windowFilter.within > 1 ? "s" : ""}`
                  : windowFilter.window === "expired"
                    ? "No expired chats"
                    : windowFilter.window === "active"
                      ? "No open reply windows"
                      : view === "unread"
                        ? "All caught up"
                        : view === "mine"
                          ? "Nothing assigned to you"
                          : "No conversations yet"
            }
            body={
              query.search
                ? "Try a name, number or words from the chat."
                : windowFilter.window === "expiring"
                  ? windowFilter.waiting
                    ? "Chats waiting on your reply show here before their 24-hour window closes."
                    : "Chats show here before their 24-hour window closes."
                  : windowFilter.window === "expired"
                    ? "After 24 hours without a customer message, only approved templates can be sent."
                    : windowFilter.window === "active"
                      ? "A chat is active for 24 hours after the customer's last message."
                      : "New chats from your channels show up here."
            }
            action={
              showSync ? (
                <button type="button" disabled={syncing} onClick={() => void syncContacts()} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ky-primary-text)]">
                  <RefreshCcw className={cn("size-4", syncing && "animate-spin")} /> Sync WhatsApp contacts
                </button>
              ) : null
            }
          />
        ) : (
          <ul role="list">
            {conversations.map((c) => (
              <li key={c.id}>
                <ConversationRow
                  conversation={c}
                  active={c.id === activeId}
                  search={query.search}
                  selecting={selecting}
                  checked={selected.includes(c.id)}
                  onClick={() => (selecting ? toggle(c.id) : onOpen(c))}
                />
              </li>
            ))}
          </ul>
        )}
        <div ref={sentinel} />
        {isLoadingMore && (
          <div className="flex justify-center py-3 text-[var(--ky-text-secondary)]">
            <Loader2 className="size-5 animate-spin" aria-label="Loading more" />
          </div>
        )}
      </div>

      <DeleteChatDialog open={deleteOpen} count={selected.length} saving={deleting} onClose={() => setDeleteOpen(false)} onConfirm={remove} />
    </section>
  );
}

function ConversationRow({ conversation: c, active, search, selecting, checked, onClick }: { conversation: TConversation; active: boolean; search: string; selecting: boolean; checked: boolean; onClick: () => void }) {
  const name = contactName(c);
  const channel = channelMeta(c.platform);
  const window = liveWindow(c);
  const urgency = windowUrgency(window);
  const assignee = assigneeOf(c);
  const unread = c.unreadCount > 0;
  const preview = c.searchPreview || previewOf(c);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex w-full gap-3 border-b border-[var(--ky-border)] px-4 py-3 text-left outline-none transition-colors focus-visible:bg-[var(--ky-bg-surface-sunken)]",
        active ? "bg-[var(--ky-primary-subtle)]" : "hover:bg-[var(--ky-bg-surface-sunken)]",
      )}
    >
      {selecting && <Checkbox checked={checked} aria-label={`Select ${name}`} className="mt-2.5" tabIndex={-1} />}
      {c.contact?.profilePicture ? (
        <img src={c.contact.profilePicture} alt="" className="size-10 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-xs font-bold", hasPersonName(c) ? avatarTone(name) : UNNAMED_TONE)} aria-hidden>
          {hasPersonName(c) ? initials(name) : <UserRound className="size-5" />}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={cn("truncate text-sm text-[var(--ky-text)]", unread || active ? "font-semibold" : "font-medium")}>{name}</span>
          <span className={cn("shrink-0 text-xs tabular-nums", unread ? "font-semibold text-[var(--ky-primary-text)]" : "text-[var(--ky-text-secondary)]")}>
            {shortTime(c.lastMessage?.createdAt ?? (c.updatedAt as unknown as string))}
          </span>
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-[13px] text-[var(--ky-text-secondary)]">
          {lastFromTeam(c) && !c.searchPreview && <CheckCheck className="size-3.5 shrink-0" aria-label="You replied" />}
          <span className={cn("truncate", unread && "text-[var(--ky-text)]")}>{search && c.searchPreview ? <Highlight text={preview} term={search} /> : preview}</span>
        </span>
        <span className="mt-1 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ky-text-secondary)]">
            <span className={cn("size-1.5 rounded-full", channel.dot)} aria-hidden />
            {channel.label}
          </span>
          {c.isBlocked && <span className="text-[11px] font-medium text-[var(--ky-danger,#dc2626)]">Blocked</span>}
          <span className="ml-auto flex items-center gap-1">
            {urgency && (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                  urgency === "critical"
                    ? "bg-[color-mix(in_oklab,#ef4444_18%,var(--ky-bg-surface))] text-[color-mix(in_oklab,#dc2626_90%,var(--ky-text))]"
                    : "bg-[color-mix(in_oklab,#f59e0b_22%,var(--ky-bg-surface))] text-[color-mix(in_oklab,#b45309_90%,var(--ky-text))]",
                )}
              >
                <Hourglass className="size-2.5" aria-hidden />
                {windowLabel(window)}
              </span>
            )}
            {window.state === "expired" && <span className="rounded-md bg-[var(--ky-bg-surface-sunken)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ky-text-secondary)]">Expired</span>}
            {unread && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--ky-brand-solid)] px-1 text-[10px] font-bold text-[var(--ky-brand-on-solid)]" aria-label={`${c.unreadCount} unread`}>
                {c.unreadCount > 99 ? "99+" : c.unreadCount}
              </span>
            )}
            {assignee && (
              <span title={`Assigned to ${assignee.name}`} className="grid h-5 min-w-5 place-items-center rounded-md bg-[var(--ky-bg-surface-sunken)] px-1 text-[10px] font-semibold text-[var(--ky-text-secondary)]">
                {initials(assignee.name)}
              </span>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}

function Highlight({ text, term }: { text: string; term: string }) {
  const at = text.toLowerCase().indexOf(term.toLowerCase());
  if (!term || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded bg-[color-mix(in_oklab,#facc15_45%,transparent)] px-0.5 text-inherit">{text.slice(at, at + term.length)}</mark>
      {text.slice(at + term.length)}
    </>
  );
}

function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
        <Inbox className="size-5" aria-hidden />
      </span>
      <p className="mt-4 text-sm font-semibold text-[var(--ky-text)]">{title}</p>
      <p className="mt-1 max-w-64 text-xs leading-relaxed text-[var(--ky-text-secondary)]">{body}</p>
      {action}
    </div>
  );
}
