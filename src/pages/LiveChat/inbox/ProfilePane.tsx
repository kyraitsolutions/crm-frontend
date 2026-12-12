import { Ban, Check, ExternalLink, FileText, Loader2, Plus, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import Tags from "@/components/Tag/Tags";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { LEADS_PATHS } from "@/constants/routes/leads.path";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ApiService, ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { conversationService } from "../services/conversation.service";
import { inboxApi } from "../services/inbox.service";
import { useConversationStore } from "../store/conversation.store";
import { useMessageStore } from "../store/message.store";
import type { TConversation, TConversationFollowUp, TConversationTag } from "../types/conversation.type";
import { extractSharedMedia } from "../utils/extract-shared-media.utils";
import { getWhatsappMediaUrl } from "../utils/getWhatsappMediaUrl";
import { assigneeOf, avatarTone, channelMeta, contactName, initials, liveWindow, shortTime, statusLabel, windowLabel } from "./inbox.utils";

/** Contact profile (Figma "N6", right pane / drawer / phone page). */

const toast = new ToastMessageService();

type TLeadHit = { _id: string; name?: string; email?: string; phone?: string; stage?: string };

class LeadLookup extends ApiService {
  /** Leads with this phone or email (account search, newest first). */
  async find(accountId: string, query: string): Promise<TLeadHit[]> {
    const res = await this.get(`/account/${accountId}/search?query=${encodeURIComponent(query)}`);
    const doc = (res.data?.doc ?? (res.data as { docs?: unknown })?.docs) as { leads?: TLeadHit[] } | undefined;
    return doc?.leads ?? [];
  }
}
const leadLookup = new LeadLookup();

const digits = (s?: string | null) => String(s || "").replace(/\D/g, "");
const fmtDate = (v?: unknown) => (v ? new Date(v as string).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");

export function ProfilePane({ conversation, onClose, onOpenConversation, variant }: { conversation: TConversation; onClose: () => void; onOpenConversation: (c: TConversation) => void; variant: "pane" | "drawer" | "page" }) {
  const navigate = useNavigate();
  const accountId = String(useAuthStore((s) => s.accountId) || "");
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const canEdit = hasPermission(permissions, PERMISSIONS.LIVE_CHAT.UPDATE);
  const canLeads = hasPermission(permissions, PERMISSIONS.LEADS.VIEW);
  const canCreateLead = hasPermission(permissions, PERMISSIONS.LEADS.CREATE);
  const messages = useMessageStore((s) => s.messages);
  const notes = useMessageStore((s) => s.notes);
  const patchConversation = useConversationStore((s) => s.patchConversation);
  const updateRealtime = useConversationStore((s) => s.updateConversationRealtime);

  const name = contactName(conversation);
  const phone = conversation.contact?.phoneNumber || "";
  const email = conversation.contact?.email || "";
  const channel = channelMeta(conversation.platform);
  const assignee = assigneeOf(conversation);
  const window_ = liveWindow(conversation);

  const [lead, setLead] = useState<TLeadHit | null | undefined>(undefined);
  const [previous, setPrevious] = useState<TConversation[] | null>(null);
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskNote, setTaskNote] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [saving, setSaving] = useState(false);

  // Is this person already a lead? Matched by phone (last 10 digits) or email.
  useEffect(() => {
    setLead(undefined);
    const key = phone ? digits(phone).slice(-10) : email;
    if (!accountId || !canLeads || !key || key.length < 4) {
      setLead(null);
      return;
    }
    let alive = true;
    leadLookup
      .find(accountId, key)
      .then((hits) => {
        if (!alive) return;
        const match = hits.find((h) => (phone && digits(h.phone).endsWith(digits(phone).slice(-10))) || (email && h.email?.toLowerCase() === email.toLowerCase()));
        setLead(match ?? null);
      })
      .catch(() => alive && setLead(null));
    return () => {
      alive = false;
    };
  }, [accountId, canLeads, phone, email, conversation.id]);

  // Other chats with the same person.
  useEffect(() => {
    setPrevious(null);
    const key = phone ? digits(phone).slice(-10) : email;
    if (!accountId || !key) {
      setPrevious([]);
      return;
    }
    let alive = true;
    inboxApi
      .list(accountId, { platform: "all", view: "all", search: key, page: 1, limit: 10 })
      .then((res) => alive && setPrevious(res.docs.filter((c) => c.id !== conversation.id)))
      .catch(() => alive && setPrevious([]));
    return () => {
      alive = false;
    };
  }, [accountId, phone, email, conversation.id]);

  const followUps = useMemo(
    () => ((conversation.followUps ?? []) as (TConversationFollowUp & { _id?: string })[]).map((f) => ({ ...f, id: String(f.id || f._id || "") })),
    [conversation.followUps],
  );
  const openFollowUps = followUps.filter((f) => !f.completedAt);
  const media = useMemo(() => extractSharedMedia(messages).filter((m) => m.type === "image" || m.type === "video" || m.type === "document"), [messages]);
  const teamNotes = useMemo(() => notes.filter((n) => n.kind === "note").slice().reverse(), [notes]);
  const tags = (conversation.tags ?? []) as TConversationTag[];

  const saveProfile = async (payload: { tags?: TConversationTag[]; followUps?: TConversationFollowUp[] }, done: string) => {
    setSaving(true);
    try {
      const res = await conversationService.updateConversation(accountId, conversation.id, payload as never);
      const doc = res.data?.doc as Partial<TConversation> | undefined;
      patchConversation(conversation.id, { ...(doc?.tags && { tags: doc.tags }), ...(doc?.followUps && { followUps: doc.followUps }) } as Partial<TConversation>);
      toast.success(done);
      return true;
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't save");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const addTask = async () => {
    if (!taskNote.trim() && !taskDue) return;
    const ok = await saveProfile({ followUps: [...followUps, { note: taskNote.trim(), dueAt: taskDue || null, createdAt: new Date().toISOString() }] }, "Task added");
    if (ok) {
      setTaskNote("");
      setTaskDue("");
      setTaskOpen(false);
    }
  };

  const toggleBlock = async () => {
    setSaving(true);
    try {
      const doc = await inboxApi.update(accountId, conversation.id, { isBlocked: !conversation.isBlocked });
      if (doc?.id) updateRealtime({ conversation: doc });
      toast.success(conversation.isBlocked ? "Contact unblocked" : "Contact blocked. No bot replies or alerts from this chat.");
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't update");
    } finally {
      setSaving(false);
    }
  };

  const createLead = () =>
    navigate(LEADS_PATHS.getCreate(accountId), {
      state: { prefill: { name: conversation.contact?.name || "", email, phone, mobile: conversation.platform === "whatsapp" ? phone : "", source: conversation.platform === "chatbot" ? "website" : conversation.platform, message: conversation.lastMessage?.text || "" } },
    });

  const action = "inline-flex h-14 flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[var(--ky-border)] px-1.5 text-xs font-semibold text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)] disabled:opacity-50";
  const row = "flex items-start justify-between gap-3 py-1.5 text-sm";

  return (
    <aside aria-label="Contact profile" className={cn("flex min-h-0 flex-col bg-[var(--ky-bg-surface)]", variant === "pane" && "border-l border-[var(--ky-border)]")}>
      <div className="flex items-center justify-between px-4 pb-2 pt-4">
        <h2 className="text-lg font-semibold text-[var(--ky-text)]">Profile</h2>
        <button type="button" onClick={onClose} aria-label="Close profile" className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)]">
          <X className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <div className="flex items-center gap-3">
          {conversation.contact?.profilePicture ? (
            <img src={conversation.contact.profilePicture} alt="" className="size-11 rounded-xl object-cover" />
          ) : (
            <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl text-sm font-bold", avatarTone(name))} aria-hidden>
              {initials(name)}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-[var(--ky-text)]">{name}</p>
            {email && <p className="truncate text-xs text-[var(--ky-text-secondary)]">{email}</p>}
          </div>
        </div>
        {phone && (
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="mt-3 block text-sm text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]">
            {phone}
          </a>
        )}

        <div className="mt-4 flex gap-2">
          {lead ? (
            <button type="button" className={action} onClick={() => navigate(LEADS_PATHS.getLeadDetail(accountId, String(lead._id)))}>
              <ExternalLink className="size-4" /> Open lead
            </button>
          ) : (
            <button type="button" className={action} disabled={!canCreateLead || lead === undefined} onClick={createLead}>
              <UserPlus className="size-4" /> Create lead
            </button>
          )}
          <button type="button" className={action} disabled={!canEdit} onClick={() => setTaskOpen((v) => !v)} aria-expanded={taskOpen}>
            <Plus className="size-4" /> Add task
          </button>
          <button type="button" className={cn(action, conversation.isBlocked && "text-[var(--ky-danger,#dc2626)]")} disabled={!canEdit || saving} onClick={() => void toggleBlock()}>
            <Ban className="size-4" /> {conversation.isBlocked ? "Unblock" : "Block"}
          </button>
        </div>

        {taskOpen && (
          <div className="mt-3 space-y-2 rounded-xl border border-[var(--ky-border)] p-3">
            <input value={taskNote} onChange={(e) => setTaskNote(e.target.value)} placeholder="What needs doing?" aria-label="Task" className="h-9 w-full rounded-lg border border-[var(--ky-border)] bg-transparent px-3 text-sm text-[var(--ky-text)] outline-none focus:border-[var(--ky-brand-solid)]" />
            <div className="flex gap-2">
              <input type="date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} aria-label="Due date" className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--ky-border)] bg-transparent px-3 text-sm text-[var(--ky-text)] outline-none [color-scheme:light] dark:[color-scheme:dark]" />
              <button type="button" disabled={saving || (!taskNote.trim() && !taskDue)} onClick={() => void addTask()} className="h-9 rounded-lg bg-[var(--ky-brand-solid)] px-3 text-sm font-semibold text-[var(--ky-brand-on-solid)] disabled:opacity-50">
                Add
              </button>
            </div>
          </div>
        )}

        <Accordion type="multiple" defaultValue={["conversation"]} className="mt-4 border-t border-[var(--ky-border)]">
          <Section value="conversation" title="Conversation">
            <dl className="divide-y divide-[var(--ky-border)]">
              <div className={row}>
                <dt className="text-[var(--ky-text-secondary)]">Status</dt>
                <dd className="font-medium">{statusLabel(conversation.status)}</dd>
              </div>
              <div className={row}>
                <dt className="text-[var(--ky-text-secondary)]">Assigned to</dt>
                <dd className="font-medium">{assignee?.name ?? "Nobody"}</dd>
              </div>
              <div className={row}>
                <dt className="text-[var(--ky-text-secondary)]">Channel</dt>
                <dd className="font-medium">{channel.label}</dd>
              </div>
              {windowLabel(window_) && (
                <div className={row}>
                  <dt className="text-[var(--ky-text-secondary)]">Reply window</dt>
                  <dd className="font-medium">{windowLabel(window_)}</dd>
                </div>
              )}
              <div className={row}>
                <dt className="text-[var(--ky-text-secondary)]">Started</dt>
                <dd className="font-medium">{fmtDate(conversation.createdAt)}</dd>
              </div>
              <div className={row}>
                <dt className="text-[var(--ky-text-secondary)]">Messages</dt>
                <dd className="text-right font-medium">
                  {conversation.totalMessages || (conversation.inboundCount ?? 0) + (conversation.outboundCount ?? 0)}
                  <span className="block text-xs font-normal text-[var(--ky-text-secondary)]">
                    {conversation.inboundCount ?? 0} in · {conversation.outboundCount ?? 0} out
                  </span>
                </dd>
              </div>
            </dl>
            <p className="mb-1.5 mt-3 text-xs font-semibold uppercase tracking-wide text-[var(--ky-text-secondary)]">Tags</p>
            <Tags
              tags={tags}
              onChange={(next) => patchConversation(conversation.id, { tags: typeof next === "function" ? next(tags) : next })}
              onSave={(next) => void saveProfile({ tags: next }, "Tags saved")}
            />
          </Section>

          <Section value="lead" title="Lead">
            {lead === undefined ? (
              <Loader2 className="size-4 animate-spin text-[var(--ky-text-secondary)]" aria-label="Looking for a lead" />
            ) : lead ? (
              <button type="button" onClick={() => navigate(LEADS_PATHS.getLeadDetail(accountId, String(lead._id)))} className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--ky-border)] p-3 text-left hover:bg-[var(--ky-bg-surface-sunken)]">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[var(--ky-text)]">{lead.name || lead.phone || lead.email}</span>
                  <span className="block text-xs text-[var(--ky-text-secondary)]">{statusLabel(lead.stage || "new")}</span>
                </span>
                <ExternalLink className="size-4 text-[var(--ky-text-secondary)]" />
              </button>
            ) : (
              <p className="text-sm text-[var(--ky-text-secondary)]">
                Not a lead yet.{" "}
                {canCreateLead && (
                  <button type="button" onClick={createLead} className="font-semibold text-[var(--ky-primary-text)]">
                    Create lead
                  </button>
                )}
              </p>
            )}
          </Section>

          <Section value="followups" title="Follow-ups" count={openFollowUps.length}>
            {!openFollowUps.length ? (
              <p className="text-sm text-[var(--ky-text-secondary)]">No open follow-ups. Use Add task above.</p>
            ) : (
              <ul className="space-y-2">
                {openFollowUps.map((f, i) => (
                  <li key={f.id || i} className="flex items-start justify-between gap-2 rounded-xl border border-[var(--ky-border)] p-3 text-sm">
                    <span className="min-w-0">
                      <span className="block font-medium text-[var(--ky-text)]">{f.note || "Follow up"}</span>
                      {f.dueAt && <span className={cn("block text-xs", new Date(f.dueAt as string) < new Date() ? "text-[var(--ky-danger,#dc2626)]" : "text-[var(--ky-text-secondary)]")}>Due {fmtDate(f.dueAt)}</span>}
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void saveProfile({ followUps: followUps.map((x) => (x === f ? { ...x, completedAt: new Date().toISOString() } : x)) }, "Marked done")}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--ky-primary-text)]"
                      >
                        <Check className="size-3.5" /> Done
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {followUps.length > openFollowUps.length && <p className="mt-2 text-xs text-[var(--ky-text-secondary)]">{followUps.length - openFollowUps.length} done</p>}
          </Section>

          <Section value="notes" title="Notes" count={teamNotes.length}>
            {!teamNotes.length ? (
              <p className="text-sm text-[var(--ky-text-secondary)]">No notes yet. Write one from the Internal note tab.</p>
            ) : (
              <ul className="space-y-2">
                {teamNotes.map((n) => (
                  <li key={n.id} className="rounded-xl bg-[var(--ky-chat-note)] p-3 text-sm text-[var(--ky-chat-note-text)]">
                    <p className="whitespace-pre-wrap break-words">{n.text}</p>
                    <p className="mt-1 text-[11px] opacity-80">
                      {n.authorName || "Teammate"} · {shortTime(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section value="media" title="Media" count={media.length}>
            {!media.length ? (
              <p className="text-sm text-[var(--ky-text-secondary)]">No photos, videos or files in the loaded messages.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {media.slice(0, 12).map((m) => (
                  <a key={m.messageId} href={m.url || (m.id ? getWhatsappMediaUrl(accountId, m.id) : undefined)} target="_blank" rel="noreferrer" className="grid aspect-square place-items-center overflow-hidden rounded-lg bg-[var(--ky-bg-surface-sunken)]">
                    {m.type === "image" ? (
                      <img src={m.url || getWhatsappMediaUrl(accountId, m.id)} alt="" className="size-full object-cover" loading="lazy" />
                    ) : m.type === "video" ? (
                      <video src={m.url} className="size-full object-cover" muted />
                    ) : (
                      <FileText className="size-5 text-[var(--ky-text-secondary)]" aria-label="Document" />
                    )}
                  </a>
                ))}
              </div>
            )}
          </Section>

          <Section value="previous" title="Previous chats" count={previous?.length}>
            {previous === null ? (
              <Loader2 className="size-4 animate-spin text-[var(--ky-text-secondary)]" aria-label="Loading" />
            ) : !previous.length ? (
              <p className="text-sm text-[var(--ky-text-secondary)]">No other chats with this person.</p>
            ) : (
              <ul className="space-y-1">
                {previous.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => onOpenConversation(c)} className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-[var(--ky-bg-surface-sunken)]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={cn("size-1.5 rounded-full", channelMeta(c.platform).dot)} aria-hidden />
                        {channelMeta(c.platform).label} · {statusLabel(c.status)}
                      </span>
                      <span className="text-xs text-[var(--ky-text-secondary)]">{shortTime(c.updatedAt as unknown as string)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </Accordion>
      </div>
    </aside>
  );
}

function Section({ value, title, count, children }: { value: string; title: string; count?: number; children: React.ReactNode }) {
  return (
    <AccordionItem value={value} className="border-b border-[var(--ky-border)]">
      <AccordionTrigger className="py-4 text-sm font-semibold text-[var(--ky-text)] hover:no-underline">
        <span className="flex items-center gap-2">
          {title}
          {!!count && <span className="rounded-full bg-[var(--ky-bg-surface-sunken)] px-1.5 text-[11px] font-semibold text-[var(--ky-text-secondary)]">{count}</span>}
        </span>
      </AccordionTrigger>
      <AccordionContent className="pb-4">{children}</AccordionContent>
    </AccordionItem>
  );
}
