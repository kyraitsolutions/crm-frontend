import { BadgeCheck, CalendarClock, ChevronRight, Hourglass, MessagesSquare } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { AddFollowUpButton, FollowUpList } from "@/components/follow-ups/FollowUps";
import { LIVE_CHAT_PATHS } from "@/constants/routes/livechat.path";
import { cn } from "@/lib/utils";
import { channelMeta, liveWindow, previewOf, shortTime, windowCountdown, windowUrgency } from "@/pages/LiveChat/inbox/inbox.utils";
import type { TConversation } from "@/pages/LiveChat/types/conversation.type";
import { ApiService } from "@/services";

import type { ILead } from "../../types/lead.type";
import { CARD, CARD_TITLE, MUTED } from "./lead-detail.utils";

/**
 * Lead ↔ chat, the Lead Centre side: follow-ups (shared with the lead's WhatsApp chat) and
 * the lead's chats with their 24-hour reply window, each opening in the inbox.
 */

class LeadChatsApi extends ApiService {
  async list(accountId: string, leadId: string): Promise<TConversation[]> {
    const res = await this.get(`/account/${accountId}/lead/${leadId}/conversations`);
    return ((res.data as { docs?: TConversation[] })?.docs ?? []) as TConversation[];
  }
}
const leadChatsApi = new LeadChatsApi();

/** The lead's chats, newest first as the API returns them; null while loading. */
export function useLeadChats(accountId: string, leadId: string) {
  const [chats, setChats] = useState<TConversation[] | null>(null);
  useEffect(() => {
    let alive = true;
    setChats(null);
    leadChatsApi
      .list(accountId, leadId)
      .then((docs) => alive && setChats(docs))
      .catch(() => alive && setChats([]));
    return () => {
      alive = false;
    };
  }, [accountId, leadId]);
  return chats;
}

export function LeadFollowUpsCard({ lead, accountId, canEdit }: { lead: ILead; accountId: string; canEdit: boolean }) {
  const target = { type: "lead" as const, id: lead.id };
  return (
    <section aria-labelledby="lead-followups-title" className={cn(CARD, "p-5")}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-amber-500/15 text-amber-500">
            <CalendarClock className="size-4" aria-hidden />
          </span>
          <h2 id="lead-followups-title" className={CARD_TITLE}>
            Follow-ups
          </h2>
        </div>
        <AddFollowUpButton accountId={accountId} target={target} disabled={!canEdit} />
      </div>
      <div className="mt-3">
        <FollowUpList accountId={accountId} target={target} canEdit={canEdit} emptyText="Nothing planned. Add one and you'll get a reminder when it's due." />
      </div>
    </section>
  );
}

export function LeadChatsCard({ lead, accountId }: { lead: ILead; accountId: string }) {
  const chats = useLeadChats(accountId, lead.id);
  const converted = (lead as ILead & { convertedAt?: string | null; conversionSource?: string }).convertedAt;
  const conversionSource = (lead as ILead & { conversionSource?: string }).conversionSource || "";

  return (
    <section aria-labelledby="lead-chats-title" className={cn(CARD, "p-5")}>
      <div className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-emerald-500/15 text-emerald-500">
          <MessagesSquare className="size-4" aria-hidden />
        </span>
        <h2 id="lead-chats-title" className={CARD_TITLE}>
          Chats
        </h2>
      </div>

      {converted && /whatsapp/i.test(conversionSource) && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[color-mix(in_oklab,#10b981_14%,var(--ky-bg-surface))] px-2.5 py-1.5 text-xs font-semibold text-[color-mix(in_oklab,#047857_90%,var(--ky-text))]">
          <BadgeCheck className="size-3.5" aria-hidden /> Converted in a WhatsApp chat · {new Date(converted).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
        </p>
      )}

      <div className="mt-3">
        {chats === null ? (
          <div className="h-14 animate-pulse rounded-xl bg-[var(--ky-bg-surface-sunken)]" aria-label="Loading chats" />
        ) : !chats.length ? (
          <p className={cn("text-sm", MUTED)}>No chats with this lead yet. A WhatsApp message from their number shows here.</p>
        ) : (
          <ul className="space-y-2">
            {chats.map((c) => {
              const w = liveWindow(c);
              const urgency = windowUrgency(w);
              const ch = channelMeta(c.platform);
              return (
                <li key={c.id}>
                  <Link to={LIVE_CHAT_PATHS.getConversation(accountId, c.id)} className="flex items-center gap-3 rounded-xl border border-[var(--ky-border)] p-3 transition-colors hover:bg-[var(--ky-bg-surface-sunken)]">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ky-text)]">
                          <span className={cn("size-1.5 rounded-full", ch.dot)} aria-hidden />
                          {ch.label}
                        </span>
                        <span className={cn("shrink-0 text-xs", MUTED)}>{shortTime(c.lastMessage?.createdAt ?? (c.updatedAt as unknown as string))}</span>
                      </span>
                      <span className={cn("mt-0.5 block truncate text-[13px]", MUTED)}>{previewOf(c)}</span>
                      {w.state !== "none" && (
                        <span
                          className={cn(
                            "mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold",
                            w.state === "expired" ? MUTED : urgency === "critical" ? "text-[var(--ky-danger,#dc2626)]" : urgency === "warning" ? "text-[color-mix(in_oklab,#b45309_90%,var(--ky-text))]" : "text-[color-mix(in_oklab,#047857_90%,var(--ky-text))]",
                          )}
                        >
                          <Hourglass className="size-3" aria-hidden />
                          {w.state === "expired" ? "Reply window closed · templates only" : `Reply window: ${windowCountdown(w)}`}
                        </span>
                      )}
                    </span>
                    {c.unreadCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--ky-brand-solid)] px-1 text-[10px] font-bold text-[var(--ky-brand-on-solid)]">{c.unreadCount}</span>}
                    <ChevronRight className={cn("size-4 shrink-0", MUTED)} aria-label="Open in inbox" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
