import { Ban, BadgeCheck, ExternalLink, FileText, Hourglass, Loader2, Mail, Phone, UserPlus, UserRound, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { AddFollowUpButton, FollowUpList } from "@/components/follow-ups/FollowUps";
import Tags, { tagColor, type TTag } from "@/components/Tag/Tags";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { LEADS_PATHS } from "@/constants/routes/leads.path";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { conversationService } from "../services/conversation.service";
import { inboxApi, type TInboxLead } from "../services/inbox.service";
import { useConversationStore } from "../store/conversation.store";
import { useMessageStore } from "../store/message.store";
import type { TConversation, TConversationTag } from "../types/conversation.type";
import { extractSharedMedia } from "../utils/extract-shared-media.utils";
import { getWhatsappMediaUrl } from "../utils/getWhatsappMediaUrl";
import { assigneeOf, avatarTone, channelMeta, contactName, hasPersonName, initials, liveWindow, shortTime, statusLabel, UNNAMED_TONE, windowCountdown } from "./inbox.utils";

/**
 * Contact profile (Figma "N6": right pane, tablet drawer, phone page). Read top to bottom:
 * who it is → how long you can still reply → their lead → follow-ups → details. Notes,
 * media and older chats are folded away at the end.
 */

const toast = new ToastMessageService();
const fmtDate = (v?: unknown) => (v ? new Date(v as string).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");
const fmtDateTime = (v: Date) => v.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const SECTION = "border-t border-[var(--ky-border)] px-4 py-4";
const SECTION_TITLE = "text-xs font-semibold uppercase tracking-wide text-[var(--ky-text-secondary)]";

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

  const [lead, setLead] = useState<TInboxLead | null | undefined>(undefined);
  const [previous, setPrevious] = useState<TConversation[] | null>(null);
  const [blocking, setBlocking] = useState(false);

  // The lead with this phone / email (server-side match, same rule the follow-ups use).
  useEffect(() => {
    setLead(undefined);
    if (!accountId || !canLeads) {
      setLead(null);
      return;
    }
    let alive = true;
    inboxApi
      .lead(accountId, conversation.id)
      .then((doc) => alive && setLead(doc))
      .catch(() => alive && setLead(null));
    return () => {
      alive = false;
    };
  }, [accountId, canLeads, conversation.id]);

  // Other chats with the same person.
  useEffect(() => {
    setPrevious(null);
    const key = phone ? phone.replace(/\D/g, "").slice(-10) : email;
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

  const media = useMemo(() => extractSharedMedia(messages).filter((m) => m.type === "image" || m.type === "video" || m.type === "document"), [messages]);
  const teamNotes = useMemo(() => notes.filter((n) => n.kind === "note").slice().reverse(), [notes]);
  const tags = (conversation.tags ?? []) as TConversationTag[];

  const saveTags = async (next: TTag[]) => {
    const list: TConversationTag[] = next.map((tag) => ({ label: tag.label, color: tag.color || tagColor(tag.label) }));
    try {
      const res = await conversationService.updateConversation(accountId, conversation.id, { tags: list } as never);
      const doc = res.data?.doc as Partial<TConversation> | undefined;
      patchConversation(conversation.id, { tags: doc?.tags ?? list });
      toast.success("Tags saved");
      return true;
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't save tags");
      return false;
    }
  };

  const toggleBlock = async () => {
    setBlocking(true);
    try {
      const doc = await inboxApi.update(accountId, conversation.id, { isBlocked: !conversation.isBlocked });
      if (doc?.id) updateRealtime({ conversation: doc });
      toast.success(conversation.isBlocked ? "Contact unblocked" : "Contact blocked. No bot replies or alerts from this chat.");
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't update");
    } finally {
      setBlocking(false);
    }
  };

  const createLead = () =>
    navigate(LEADS_PATHS.getCreate(accountId), {
      state: {
        prefill: {
          name: conversation.contact?.name || "",
          email,
          phone,
          mobile: conversation.platform === "whatsapp" ? phone : "",
          source: conversation.platform === "chatbot" ? "website" : conversation.platform,
          message: conversation.lastMessage?.text || "",
        },
      },
    });
  const openLead = (id: string) => navigate(LEADS_PATHS.getLeadDetail(accountId, id));

  return (
    <aside aria-label="Contact profile" className={cn("flex min-h-0 flex-col bg-[var(--ky-bg-surface)]", variant === "pane" && "border-l border-[var(--ky-border)]")}>
      <div className="flex items-center justify-between px-4 pb-1 pt-4">
        <h2 className="text-base font-semibold text-[var(--ky-text)]">Profile</h2>
        <button type="button" onClick={onClose} aria-label="Close profile" className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)]">
          <X className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-6">
        {/* Who */}
        <div className="px-4 pb-4 pt-2">
          <div className="flex items-center gap-3">
            {conversation.contact?.profilePicture ? (
              <img src={conversation.contact.profilePicture} alt="" className="size-12 rounded-2xl object-cover" />
            ) : (
              <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl text-sm font-bold", hasPersonName(conversation) ? avatarTone(name) : UNNAMED_TONE)} aria-hidden>
                {hasPersonName(conversation) ? initials(name) : <UserRound className="size-6" />}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-[var(--ky-text)]">{name}</p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-[var(--ky-text-secondary)]">
                <span className={cn("size-1.5 rounded-full", channel.dot)} aria-hidden />
                {channel.label} · {statusLabel(conversation.status)}
                {conversation.isBlocked && <span className="font-semibold text-[var(--ky-danger,#dc2626)]">· Blocked</span>}
              </p>
            </div>
          </div>
          <dl className="mt-3 space-y-1.5 text-sm">
            {phone && (
              <div className="flex items-center gap-2">
                <dt className="sr-only">Phone</dt>
                <Phone className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
                <dd className="min-w-0 truncate">
                  <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="text-[var(--ky-text)] hover:underline">
                    {phone}
                  </a>
                </dd>
              </div>
            )}
            {email && (
              <div className="flex items-center gap-2">
                <dt className="sr-only">Email</dt>
                <Mail className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
                <dd className="min-w-0 truncate">
                  <a href={`mailto:${email}`} className="text-[var(--ky-text)] hover:underline">
                    {email}
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Reply window */}
        <ReplyWindowCard conversation={conversation} />

        {/* Lead */}
        <section aria-labelledby="pp-lead" className={SECTION}>
          <h3 id="pp-lead" className={SECTION_TITLE}>
            Lead
          </h3>
          <div className="mt-2.5">
            {lead === undefined ? (
              <div className="h-14 animate-pulse rounded-xl bg-[var(--ky-bg-surface-sunken)]" aria-label="Looking for a lead" />
            ) : lead ? (
              <button type="button" onClick={() => openLead(lead.id)} className="flex w-full items-center gap-3 rounded-xl border border-[var(--ky-border)] p-3 text-left transition-colors hover:bg-[var(--ky-bg-surface-sunken)]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[var(--ky-text)]">{lead.name || lead.phone || lead.email}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[var(--ky-primary-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ky-primary-text)]">{statusLabel(lead.stage || "new")}</span>
                    {lead.convertedAt && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-[color-mix(in_oklab,#10b981_16%,var(--ky-bg-surface))] px-1.5 py-0.5 text-[11px] font-semibold text-[color-mix(in_oklab,#047857_90%,var(--ky-text))]">
                        <BadgeCheck className="size-3" aria-hidden /> Converted{/whatsapp/i.test(lead.conversionSource || "") ? " on WhatsApp" : ""}
                      </span>
                    )}
                    {lead.source?.name && <span className="text-[11px] text-[var(--ky-text-secondary)]">from {statusLabel(lead.source.name)}</span>}
                  </span>
                </span>
                <ExternalLink className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-label="Open lead" />
              </button>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--ky-border)] p-3">
                <p className="text-sm text-[var(--ky-text-secondary)]">Not a lead yet</p>
                {canCreateLead && (
                  <button type="button" onClick={createLead} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--ky-brand-solid)] px-3 text-xs font-semibold text-[var(--ky-brand-on-solid)]">
                    <UserPlus className="size-3.5" /> Create lead
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Follow-ups */}
        <section aria-labelledby="pp-follow" className={SECTION}>
          <div className="flex items-center justify-between">
            <h3 id="pp-follow" className={SECTION_TITLE}>
              Follow-ups
            </h3>
            <AddFollowUpButton accountId={accountId} target={{ type: "conversation", id: conversation.id }} disabled={!canEdit} />
          </div>
          <div className="mt-2">
            <FollowUpList accountId={accountId} target={{ type: "conversation", id: conversation.id }} canEdit={canEdit} emptyText="Nothing planned. Set a reminder to get back to them." />
          </div>
        </section>

        {/* Details */}
        <section aria-labelledby="pp-details" className={SECTION}>
          <h3 id="pp-details" className={SECTION_TITLE}>
            Details
          </h3>
          <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
            <Detail label="Assigned to" value={assignee?.name ?? "Nobody"} />
            <Detail label="Status" value={statusLabel(conversation.status)} />
            <Detail label="Started" value={fmtDate(conversation.createdAt)} />
            <Detail label="Messages" value={`${conversation.inboundCount ?? 0} in · ${conversation.outboundCount ?? 0} out`} />
          </dl>
          <p className={cn(SECTION_TITLE, "mt-4")}>Tags</p>
          <div className="mt-2">
            <Tags tags={tags} withColors canEdit={canEdit} onSave={saveTags} emptyText="No tags" />
          </div>
        </section>

        {/* More */}
        <Accordion type="multiple" className="border-t border-[var(--ky-border)] px-4">
          <Fold value="notes" title="Team notes" count={teamNotes.length}>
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
          </Fold>

          <Fold value="media" title="Photos and files" count={media.length}>
            {!media.length ? (
              <p className="text-sm text-[var(--ky-text-secondary)]">Nothing shared in the loaded messages.</p>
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
          </Fold>

          <Fold value="previous" title="Other chats" count={previous?.length}>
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
          </Fold>
        </Accordion>

        {canEdit && (
          <div className="px-4 pt-4">
            <button
              type="button"
              disabled={blocking}
              onClick={() => void toggleBlock()}
              className={cn(
                "inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold disabled:opacity-50",
                conversation.isBlocked ? "border-[var(--ky-border)] text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]" : "border-[color-mix(in_oklab,#dc2626_35%,var(--ky-border))] text-[var(--ky-danger,#dc2626)] hover:bg-[color-mix(in_oklab,#dc2626_8%,transparent)]",
              )}
            >
              <Ban className="size-4" /> {conversation.isBlocked ? "Unblock contact" : "Block contact"}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

/** Time left to reply freely (Meta's 24-hour rule), ticking every 30 s. */
function ReplyWindowCard({ conversation }: { conversation: TConversation }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  const w = liveWindow(conversation, now);
  if (w.state === "none") return null;
  const expires = conversation.customerWindowExpiresAt ? new Date(conversation.customerWindowExpiresAt as unknown as string) : null;
  const pct = w.msLeft ? Math.max(2, Math.min(100, (w.msLeft / (24 * 3600_000)) * 100)) : 0;
  const tone = w.state === "expired" ? "expired" : w.msLeft != null && w.msLeft <= 3600_000 ? "critical" : w.state === "expiring" ? "warning" : "ok";
  const channel = conversation.platform === "instagram" ? "Instagram" : "WhatsApp";

  return (
    <section aria-labelledby="pp-window" className={SECTION}>
      <div
        className={cn(
          "rounded-xl p-3",
          tone === "ok" && "bg-[color-mix(in_oklab,#10b981_10%,var(--ky-bg-surface))]",
          tone === "warning" && "bg-[color-mix(in_oklab,#f59e0b_14%,var(--ky-bg-surface))]",
          tone === "critical" && "bg-[color-mix(in_oklab,#ef4444_12%,var(--ky-bg-surface))]",
          tone === "expired" && "bg-[var(--ky-bg-surface-sunken)]",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 id="pp-window" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ky-text-secondary)]">
            <Hourglass className="size-3.5" aria-hidden /> Reply window
          </h3>
          <span
            className={cn(
              "text-sm font-bold tabular-nums",
              tone === "ok" && "text-[color-mix(in_oklab,#047857_90%,var(--ky-text))]",
              tone === "warning" && "text-[color-mix(in_oklab,#b45309_90%,var(--ky-text))]",
              tone === "critical" && "text-[var(--ky-danger,#dc2626)]",
              tone === "expired" && "text-[var(--ky-text-secondary)]",
            )}
          >
            {windowCountdown(w)}
          </span>
        </div>
        {tone !== "expired" && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--ky-text)_10%,transparent)]" role="progressbar" aria-label="Reply window left" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
            <div className={cn("h-full rounded-full", tone === "ok" && "bg-emerald-500", tone === "warning" && "bg-amber-500", tone === "critical" && "bg-red-500")} style={{ width: `${pct}%` }} />
          </div>
        )}
        <p className="mt-2 text-xs leading-relaxed text-[var(--ky-text-secondary)]">
          {tone === "expired"
            ? `${channel} only allows approved templates until the customer writes again.`
            : `You can reply freely until ${expires ? fmtDateTime(expires) : "the window closes"}. After that, only approved templates.`}
        </p>
      </div>
    </section>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--ky-text-secondary)]">{label}</dt>
      <dd className="mt-0.5 truncate font-medium text-[var(--ky-text)]">{value}</dd>
    </div>
  );
}

function Fold({ value, title, count, children }: { value: string; title: string; count?: number; children: React.ReactNode }) {
  return (
    <AccordionItem value={value} className="border-b border-[var(--ky-border)] last:border-b-0">
      <AccordionTrigger className="py-3.5 text-sm font-semibold text-[var(--ky-text)] hover:no-underline">
        <span className="flex items-center gap-2">
          {title}
          {!!count && <span className="rounded-full bg-[var(--ky-bg-surface-sunken)] px-1.5 text-[11px] font-semibold text-[var(--ky-text-secondary)]">{count}</span>}
        </span>
      </AccordionTrigger>
      <AccordionContent className="pb-4">{children}</AccordionContent>
    </AccordionItem>
  );
}
