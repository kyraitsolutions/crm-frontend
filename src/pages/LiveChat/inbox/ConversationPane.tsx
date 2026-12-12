import { ArrowLeft, Ban, Bot, CalendarClock, Check, ChevronDown, EllipsisVertical, PanelRight, Phone, StickyNote, Trash2, UserMinus, UserRound } from "lucide-react";
import { useEffect, useState } from "react";

import { dueLabel, FollowUpPicker, useFollowUps } from "@/components/follow-ups/FollowUps";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { whatsappLiveChatService } from "@/pages/Channels/whatsapp/services/whatsapp-live-chat.service";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";

import ChatMessagebox from "../components/ChatMessagebox";
import DeleteChatDialog from "../components/DeleteChatDialog";
import { conversationService } from "../services/conversation.service";
import { inboxApi } from "../services/inbox.service";
import { useConversationStore } from "../store/conversation.store";
import { useMessageStore } from "../store/message.store";
import type { TConversation } from "../types/conversation.type";
import {
  canComposeLiveChat,
  canHandBackLiveChat,
  getAutoResolveMode,
  getLiveChatAssignee,
  getPendingInterventionRequest,
  getResolverLabel,
  isAutoResolvePaused,
  needsInterventionRequest,
} from "../utils/live-chat.utils";
import { channelMeta, contactName, liveWindow, statusLabel } from "./inbox.utils";
import { Timeline } from "./Timeline";
import { closedStatusKey, type TAgentOption, type TStatusOption } from "./use-inbox-lookups";

/** The open chat (Figma "N6", middle pane): header, timeline, reply or internal note. */

const toast = new ToastMessageService();

export function ConversationPane({
  conversation,
  statuses,
  agents,
  focusMessageId,
  onBack,
  onToggleProfile,
  profileOpen,
}: {
  conversation: TConversation;
  statuses: TStatusOption[];
  agents: TAgentOption[];
  focusMessageId?: string | null;
  onBack: () => void;
  onToggleProfile: () => void;
  profileOpen: boolean;
}) {
  const accountId = String(useAuthStore((s) => s.accountId) || "");
  const user = useAuthStore((s) => s.user);
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const canEdit = hasPermission(permissions, PERMISSIONS.LIVE_CHAT.UPDATE);
  const fetchMessages = useMessageStore((s) => s.fetchMessages);
  const appendNote = useMessageStore((s) => s.appendNote);
  const updateRealtime = useConversationStore((s) => s.updateConversationRealtime);
  const removeConversations = useConversationStore((s) => s.removeConversations);
  const clearIntervention = useConversationStore((s) => s.clearLiveChatIntervention);
  const markIntervention = useConversationStore((s) => s.markLiveChatIntervention);

  const [mode, setMode] = useState<"reply" | "note">("reply");
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    void fetchMessages(accountId, conversation.id);
    setMode("reply");
    setNote("");
  }, [accountId, conversation.id, fetchMessages]);

  // The window pill counts down.
  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  void tick;

  const name = contactName(conversation);
  const channel = channelMeta(conversation.platform);
  const window_ = liveWindow(conversation);
  const status = String(conversation.status || "open").toLowerCase();
  const phone = conversation.contact?.phoneNumber;

  const userId = user?.id != null ? String(user.id) : "";
  const assignee = getLiveChatAssignee(conversation);
  const pending = getPendingInterventionRequest(conversation);
  const resolver = getResolverLabel(getAutoResolveMode(conversation));
  const paused = isAutoResolvePaused(conversation);
  const canCompose = canComposeLiveChat(conversation, userId || null);
  const canHandBack = canHandBackLiveChat(conversation, userId || null);
  const mustRequest = needsInterventionRequest(conversation, userId || null);
  const isPendingRequester = Boolean(pending && pending.id === userId);
  const showAccept = Boolean(assignee && assignee.id === userId && pending && pending.id !== userId);
  const me = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || user?.userProfile?.firstName || user?.email || "You";

  const update = async (label: string, body: Parameters<typeof inboxApi.update>[2], success?: string) => {
    setBusy(label);
    try {
      const doc = await inboxApi.update(accountId, conversation.id, body);
      if (doc?.id) updateRealtime({ conversation: doc });
      if (success) toast.success(success);
      return true;
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't update the chat");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const sendAndClose = async () => {
    const key = closedStatusKey(statuses);
    if (status !== key) await update("status", { status: key }, "Sent and closed");
  };

  const addNote = async () => {
    const text = note.trim();
    if (!text) return;
    setSavingNote(true);
    try {
      const doc = await inboxApi.addNote(accountId, conversation.id, text);
      if (doc?.id) appendNote(doc);
      setNote("");
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't save the note");
    } finally {
      setSavingNote(false);
    }
  };

  const run = async (label: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(label);
    try {
      await fn();
      toast.success(done);
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Something went wrong");
    } finally {
      setBusy(null);
    }
  };

  const handBack = () =>
    run("handback", async () => {
      await whatsappLiveChatService.resumeConversation(accountId, conversation.id);
      clearIntervention(conversation.id);
    }, `${resolver} will reply to this chat again`);

  const requestTakeOver = () =>
    run("request", async () => {
      const res = await whatsappLiveChatService.claimIntervention(accountId, conversation.id);
      const doc = res?.data?.doc as { status?: string; assigneeId?: string; assigneeName?: string; assigneeEmail?: string } | undefined;
      if (doc?.status === "request_sent") {
        markIntervention(conversation.id, { assigneeId: doc.assigneeId || assignee?.id, assigneeName: doc.assigneeName || assignee?.name, pendingRequest: { userId, name: me, email: user?.email || "" } });
      } else {
        markIntervention(conversation.id, { assigneeId: doc?.assigneeId || userId, assigneeName: doc?.assigneeName || me, assigneeEmail: doc?.assigneeEmail || user?.email || "", pendingRequest: null });
      }
    }, "Request sent");

  const acceptRequest = () =>
    run("accept", async () => {
      const res = await whatsappLiveChatService.acceptIntervention(accountId, conversation.id);
      const doc = res?.data?.doc as { assigneeId?: string; assigneeName?: string; assigneeEmail?: string } | undefined;
      markIntervention(conversation.id, { assigneeId: doc?.assigneeId || pending?.id, assigneeName: doc?.assigneeName || pending?.name, assigneeEmail: doc?.assigneeEmail || pending?.email, pendingRequest: null });
    }, "Chat handed over");

  const remove = async (deleteContact: boolean) => {
    setBusy("delete");
    try {
      await conversationService.deleteConversations(accountId, { conversationIds: [conversation.id], deleteContact });
      removeConversations([conversation.id]);
      toast.success("Chat moved to the Recycle bin");
      setDeleteOpen(false);
      onBack();
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't delete the chat");
    } finally {
      setBusy(null);
    }
  };

  const statusOptions = statuses.some((s) => s.key === status) ? statuses : [...statuses, { key: status, label: statusLabel(status) }];
  const followUps = useFollowUps(accountId, { type: "conversation", id: conversation.id });
  const nextDue = followUps.next ? dueLabel(followUps.next.dueAt) : null;
  const headerBtn = "inline-flex h-8 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)] disabled:opacity-60";

  return (
    <section aria-label={`Chat with ${name}`} className="@container/chat flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--ky-bg-surface)]">
      {/* Header */}
      <header className="flex items-center gap-2 border-b border-[var(--ky-border)] px-3 py-2.5 sm:px-4">
        <button type="button" onClick={onBack} aria-label="Back to conversations" className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)] @2xl/inbox:hidden">
          <ArrowLeft className="size-5" />
        </button>
        <button type="button" onClick={onToggleProfile} className="min-w-24 flex-1 text-left">
          <h2 className="truncate text-base font-semibold text-[var(--ky-text)]">{name}</h2>
          <p className="truncate text-xs text-[var(--ky-text-secondary)]">
            {channel.label} · {statusLabel(status)}
            {conversation.isBlocked && <span className="font-medium text-[var(--ky-danger,#dc2626)]"> · Blocked</span>}
          </p>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild disabled={!canEdit || busy === "status"}>
              <button type="button" className={headerBtn} aria-label={`Status: ${statusLabel(status)}`}>
                <span className="hidden text-[var(--ky-text-secondary)] @3xl/chat:inline">Status:</span> {statusLabel(status)}
                <ChevronDown className="size-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {statusOptions.map((s) => (
                <DropdownMenuItem key={s.key} onClick={() => s.key !== status && void update("status", { status: s.key })}>
                  <span className="size-2 rounded-full" style={{ background: s.color || "var(--ky-text-secondary)" }} aria-hidden />
                  {s.label}
                  {s.key === status && <Check className="ml-auto size-4" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild disabled={!canEdit || busy === "assign"}>
              <button type="button" className={headerBtn} aria-label={assignee ? `Assigned to ${assignee.name}` : "Assign agent"}>
                <UserRound className="size-4 @2xl/chat:hidden" />
                <span className="hidden max-w-32 truncate @2xl/chat:inline">{assignee ? assignee.name : "Assign agent"}</span>
                <ChevronDown className="hidden size-3.5 @2xl/chat:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-80 w-60 overflow-y-auto">
              <DropdownMenuLabel className="text-xs text-[var(--ky-text-secondary)]">Assign to</DropdownMenuLabel>
              {userId && assignee?.id !== userId && (
                <DropdownMenuItem onClick={() => void update("assign", { assigneeId: userId }, "Assigned to you")}>
                  <UserRound /> Me
                </DropdownMenuItem>
              )}
              {agents
                .filter((a) => a.id !== userId)
                .map((a) => (
                  <DropdownMenuItem key={a.id} onClick={() => a.id !== assignee?.id && void update("assign", { assigneeId: a.id }, `Assigned to ${a.name}`)}>
                    <span className="truncate">{a.name}</span>
                    {a.id === assignee?.id && <Check className="ml-auto size-4" />}
                  </DropdownMenuItem>
                ))}
              {assignee && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => void update("assign", { assigneeId: null }, "Unassigned")}>
                    <UserMinus /> Unassign
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <FollowUpPicker accountId={accountId} target={{ type: "conversation", id: conversation.id }} disabled={!canEdit}>
            <button
              type="button"
              disabled={!canEdit}
              className={cn(headerBtn, nextDue?.tone === "danger" ? "text-[var(--ky-danger,#dc2626)]" : nextDue?.tone === "warning" && "text-[color-mix(in_oklab,#d97706_85%,var(--ky-text))]")}
              aria-label={nextDue ? `Follow-up ${nextDue.text}. Set another` : "Set a follow-up"}
              title={nextDue ? `Next follow-up: ${nextDue.text}` : "Set a follow-up"}
            >
              <span className="relative">
                <CalendarClock className="size-4" />
                {nextDue && (
                  <span
                    className={cn(
                      "absolute -right-1 -top-1 size-2 rounded-full ring-2 ring-[var(--ky-bg-surface)] @3xl/chat:hidden",
                      nextDue.tone === "danger" ? "bg-red-500" : nextDue.tone === "warning" ? "bg-amber-500" : "bg-[var(--ky-brand-solid)]",
                    )}
                    aria-hidden
                  />
                )}
              </span>
              <span className="hidden max-w-32 truncate @3xl/chat:inline">{nextDue ? nextDue.text : "Follow-up"}</span>
            </button>
          </FollowUpPicker>

          {phone && (
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={cn(headerBtn, "hidden text-[var(--ky-primary-text)] @md/chat:inline-flex")} aria-label={`Call ${phone}`}>
              <Phone className="size-4" /> <span className="hidden @2xl/chat:inline">Call</span>
            </a>
          )}

          <button type="button" onClick={onToggleProfile} aria-label={profileOpen ? "Hide profile" : "Show profile"} aria-pressed={profileOpen} className={cn("grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)]", profileOpen && "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text)]")}>
            <PanelRight className="size-4" />
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="More chat actions" className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)]">
                <EllipsisVertical className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canHandBack && conversation.platform === "whatsapp" && (
                <DropdownMenuItem disabled={busy === "handback"} onClick={() => void handBack()}>
                  <Bot /> Hand back to {resolver}
                </DropdownMenuItem>
              )}
              {canEdit && (
                <DropdownMenuItem onClick={() => void update("block", { isBlocked: !conversation.isBlocked }, conversation.isBlocked ? "Contact unblocked" : "Contact blocked")}>
                  <Ban /> {conversation.isBlocked ? "Unblock contact" : "Block contact"}
                </DropdownMenuItem>
              )}
              {canEdit && (
                <DropdownMenuItem className="text-[var(--ky-danger,#dc2626)]" onClick={() => setDeleteOpen(true)}>
                  <Trash2 /> Delete chat
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {paused && (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--ky-border)] bg-[color-mix(in_oklab,#f59e0b_14%,var(--ky-bg-surface))] px-4 py-2 text-xs text-[var(--ky-text)]">
          <p>{assignee ? (assignee.id === userId ? `${resolver} is paused because you took over this chat.` : `${resolver} is paused. ${assignee.name} is handling this chat.`) : `${resolver} is paused because a teammate took over.`}</p>
          {canHandBack && (
            <button type="button" disabled={busy === "handback"} onClick={() => void handBack()} className="shrink-0 font-semibold underline-offset-2 hover:underline disabled:opacity-60">
              Hand back to {resolver}
            </button>
          )}
        </div>
      )}
      {showAccept && pending && (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--ky-border)] bg-[color-mix(in_oklab,#0ea5e9_14%,var(--ky-bg-surface))] px-4 py-2 text-xs text-[var(--ky-text)]">
          <p>{pending.name} asked to take over this chat.</p>
          <button type="button" disabled={busy === "accept"} onClick={() => void acceptRequest()} className="shrink-0 font-semibold underline-offset-2 hover:underline disabled:opacity-60">
            Hand it over
          </button>
        </div>
      )}

      <Timeline accountId={accountId} conversationId={conversation.id} window={window_} focusMessageId={focusMessageId} />

      {/* Reply / Internal note */}
      <div className="border-t border-[var(--ky-border)] bg-[var(--ky-bg-surface)]">
        <div role="tablist" aria-label="Write" className="flex gap-4 px-4 pt-2.5">
          {(["reply", "note"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn("-mb-px border-b-2 pb-1.5 text-sm font-semibold transition-colors", mode === m ? "border-[var(--ky-brand-solid)] text-[var(--ky-text)]" : "border-transparent text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]")}
            >
              {m === "reply" ? "Reply" : "Internal note"}
            </button>
          ))}
        </div>

        {mode === "note" ? (
          <div className="space-y-2 p-3 sm:p-4">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  void addNote();
                }
              }}
              rows={2}
              maxLength={2000}
              aria-label="Internal note"
              placeholder="Write a note for your team. The customer won't see it."
              className="min-h-[68px] w-full resize-none rounded-xl border border-[color-mix(in_oklab,#f59e0b_45%,var(--ky-border))] bg-[var(--ky-chat-note)] px-3.5 py-2.5 text-sm text-[var(--ky-chat-note-text)] outline-none [field-sizing:content] placeholder:text-[color-mix(in_oklab,var(--ky-chat-note-text)_60%,transparent)] focus:ring-2 focus:ring-[color-mix(in_oklab,#f59e0b_30%,transparent)]"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[var(--ky-text-secondary)]">Ctrl ↵ to save</span>
              <button type="button" disabled={!note.trim() || savingNote} onClick={() => void addNote()} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] disabled:opacity-50">
                <StickyNote className="size-4" /> Add note
              </button>
            </div>
          </div>
        ) : mustRequest ? (
          <div className="flex flex-col items-center gap-3 px-4 py-5 text-center">
            <p className="text-sm text-[var(--ky-text-secondary)]">{isPendingRequester ? `Request sent to ${assignee?.name || "the teammate"}. You can reply once they hand it over.` : `${assignee?.name || "A teammate"} is handling this chat.`}</p>
            {!isPendingRequester && (
              <button type="button" disabled={busy === "request"} onClick={() => void requestTakeOver()} className="h-9 rounded-xl bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] disabled:opacity-60">
                Ask to take over
              </button>
            )}
          </div>
        ) : !canCompose || !canEdit ? (
          <p className="px-4 py-5 text-center text-sm text-[var(--ky-text-secondary)]">You can't reply to this chat. Use an internal note instead.</p>
        ) : conversation.platform === "whatsapp" ? (
          <ChatMessagebox platform={conversation.platform} onSendAndClose={sendAndClose} />
        ) : (
          <p className="px-4 py-5 text-center text-sm text-[var(--ky-text-secondary)]">Replying to {channel.label} chats from the inbox isn't available yet. Internal notes work.</p>
        )}
      </div>

      <DeleteChatDialog open={deleteOpen} count={1} saving={busy === "delete"} onClose={() => setDeleteOpen(false)} onConfirm={remove} />
    </section>
  );
}
