import {
  ArrowLeft,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  Clock,
  Mail,
  MailCheck,
  MailOpen,
  MailX,
  MessageCircle,
  MousePointerClick,
  Pencil,
  Phone,
  Send,
  ShieldCheck,
  ShieldOff,
  UserRound,
  UsersRound,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { useEmailCompose } from "@/components/email/compose/compose.store";
import Tags, { type TTag } from "@/components/Tag/Tags";
import { KyraButton } from "@/components/kyra";
import { CONTACT_PATHS } from "@/constants/routes/contact.path";
import { cn } from "@/lib/utils";
import { emailPaths } from "@/pages/EmailMarketing/email-paths";
import { CARD, CARD_TITLE, EmailPage, ErrorBanner, MUTED, PageHeader, Pill, Skeleton, VerifyPill, day, groupColor, num, when } from "@/pages/EmailMarketing/ui/email-ui";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { AddToGroupDialog } from "../components/AddToGroupDialog";
import { contactService } from "../services/contact.service";
import { useContactStore } from "../store/contact.store";
import type { TContactProfile, TCreateContact } from "../types/contact.type";

type TTab = "timeline" | "emails";
const toast = new ToastMessageService();
/** Same quick picks as the contact form's Tag field. */
const TAG_SUGGESTIONS = ["hot", "warm", "cold"];
const STATUS_TONE = { subscribed: "success", unsubscribed: "neutral", bounced: "danger" } as const;
const ACTION_LABEL: Record<string, string> = { CREATE: "Contact created", CREATED: "Contact created", UPDATE: "Details updated", UPDATED: "Details updated", DELETE: "Deleted", IMPORT: "Imported" };
const SUPPRESSION: Record<string, string> = {
  UNSUBSCRIBED: "Unsubscribed from emails",
  HARD_BOUNCE: "Address doesn't work (hard bounce)",
  SOFT_BOUNCES: "Bounced 3 times in a row",
  SPAM_COMPLAINT: "Marked an email as spam",
  INVALID_EMAIL: "Not a real address",
};

/** One contact (Figma N5 "Contact details"): who they are, how to reach them, what they got. */
export default function ContactDetailsPage() {
  const { contactId = "" } = useParams();
  const accountId = String(useAuthStore((s) => s.accountId) || "");
  const permissions = useAccountAccessStore((s) => s.permissions);
  const canEdit = hasPermission(permissions, PERMISSIONS.CONTACTS.CREATE);
  const canEmailMarketing = hasPermission(permissions, PERMISSIONS.EMAIL_MARKETING.CREATE);
  const editContact = useContactStore((s) => s.editContact);
  const popupOpen = useContactStore((s) => s.open);
  const openCompose = useEmailCompose((s) => s.openCompose);
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") === "emails" ? "emails" : "timeline") as TTab;
  const [data, setData] = useState<TContactProfile | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [grouping, setGrouping] = useState(false);

  const load = useCallback(async () => {
    if (!accountId || !contactId) return;
    try {
      setData((await contactService.profile(accountId, contactId)).data.doc);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, contactId]);
  useEffect(() => {
    void load();
  }, [load]);
  // Reload after the edit popup closes.
  useEffect(() => {
    if (!popupOpen && data) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [popupOpen]);

  const timeline = useMemo(() => {
    if (!data) return [];
    const rows: { id: string; at: string; icon: LucideIcon; tint: string; title: string; detail?: string }[] = [];
    for (const e of data.emails) {
      if (!e.at) continue;
      const via = e.kind === "direct" ? "Email" : e.kind === "automation" ? "Automation email" : "Campaign";
      rows.push({ id: `${e.id}-s`, at: e.at, icon: e.kind === "automation" ? Workflow : Send, tint: "text-sky-500", title: `${via} sent: ${e.subject || "(no subject)"}`, detail: e.name });
      if (e.openedAt) rows.push({ id: `${e.id}-o`, at: e.openedAt, icon: MailOpen, tint: "text-violet-500", title: `Opened “${e.subject}”` });
      if (e.clickedAt) rows.push({ id: `${e.id}-c`, at: e.clickedAt, icon: MousePointerClick, tint: "text-sky-500", title: `Clicked a link in “${e.subject}”` });
      if (e.bounce) rows.push({ id: `${e.id}-b`, at: e.at, icon: MailX, tint: "text-rose-500", title: `Bounced: ${e.bounce}`, detail: e.subject });
    }
    for (const g of data.groups) rows.push({ id: `g-${g.id}`, at: g.since, icon: UsersRound, tint: "text-emerald-500", title: `Added to the group “${g.name}”` });
    for (const a of data.activity) rows.push({ id: a.id, at: a.at, icon: UserRound, tint: "text-[var(--ky-text-secondary)]", title: ACTION_LABEL[a.action] ?? a.action.replace(/_/g, " ").toLowerCase(), detail: a.actor !== "system" ? `by ${a.actor}` : undefined });
    return rows.sort((a, b) => +new Date(b.at) - +new Date(a.at));
  }, [data]);

  if (state === "error" && !data) {
    return (
      <EmailPage>
        <ErrorBanner text="Couldn't load this contact. It may have been deleted." onRetry={load} />
        <KyraButton asChild variant="link" className="mt-4">
          <Link to={CONTACT_PATHS.getList(accountId)}>Back to contacts</Link>
        </KyraButton>
      </EmailPage>
    );
  }
  if (!data) {
    return (
      <EmailPage>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="mt-6 h-28" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)_18rem]">
          <Skeleton className="h-72" />
          <Skeleton className="h-96" />
          <Skeleton className="h-72" />
        </div>
      </EmailPage>
    );
  }

  const c = data.contact;
  const phoneDigits = String(c.phone ?? "").replace(/\D/g, "");
  const tags = (Array.isArray(c.tags) ? c.tags : c.tags ? [c.tags] : []).map(String);
  const h = data.health;
  const reachable = !!c.email && !h.suppressed && !h.hardBounce;
  const setTab = (t: TTab) => setParams(t === "timeline" ? {} : { tab: t }, { replace: true });
  const saveTags = async (next: TTag[]) => {
    try {
      // The update route clears the email when it's left out, so name and email go along with the tags.
      await contactService.updateContact({ accountId, contactId: c.id, name: c.name, email: c.email || undefined, tags: next.map((t) => t.label) } as TCreateContact & { contactId: string });
      setData((prev) => (prev ? { ...prev, contact: { ...prev.contact, tags: next.map((t) => t.label) } } : prev));
      toast.success("Tags saved");
      return true;
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't save the tags. Try again.");
      return false;
    }
  };

  return (
    <EmailPage>
      <PageHeader
        eyebrow="CRM"
        title="Contact details"
        description={[c.name, c.email].filter(Boolean).join(" · ")}
        back={
          <Link to={CONTACT_PATHS.getList(accountId)} className={cn("mb-3 inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--ky-text)]", MUTED)}>
            <ArrowLeft className="size-3.5" aria-hidden /> Contacts
          </Link>
        }
      />

      {/* Who */}
      <section className={cn(CARD, "mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center")}>
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[var(--ky-primary-subtle)] text-xl font-semibold text-[var(--ky-primary-text)]" aria-hidden>
          {c.name?.trim() ? c.name.trim().slice(0, 1).toUpperCase() : <UserRound className="size-6" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold capitalize text-[var(--ky-text)]">{c.name}</h2>
          <p className={cn("mt-0.5 flex flex-wrap items-center gap-2 text-sm", MUTED)}>
            Contact · {String(c.source).replace(/_/g, " ")}
            <Pill tone={STATUS_TONE[c.status as keyof typeof STATUS_TONE] ?? "neutral"} className="capitalize">
              {c.status}
            </Pill>
          </p>
          {/* Tags at the top, with the name. */}
          <Tags tags={tags.map((label) => ({ label }))} canEdit={canEdit} onSave={saveTags} suggestions={TAG_SUGGESTIONS} className="mt-2" />
        </div>
        <dl className="grid grid-cols-3 gap-6 text-right">
          {(
            [
              ["Emails", data.stats.emails],
              ["Opened", data.stats.opened],
              ["Clicked", data.stats.clicked],
            ] as const
          ).map(([l, v]) => (
            <div key={l}>
              <dt className={cn("text-xs", MUTED)}>{l}</dt>
              <dd className="text-lg font-semibold tabular-nums text-[var(--ky-text)]">{num(v)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Quick actions */}
      <div className="mt-4 flex flex-wrap gap-2">
        {phoneDigits && (
          <KyraButton asChild>
            <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden /> WhatsApp
            </a>
          </KyraButton>
        )}
        {phoneDigits && (
          <KyraButton asChild variant="secondary">
            <a href={`tel:${c.phone}`}>
              <Phone aria-hidden /> Call
            </a>
          </KyraButton>
        )}
        <KyraButton
          variant="secondary"
          disabled={!reachable}
          title={!c.email ? "No email address" : !reachable ? "This address can't receive emails" : undefined}
          onClick={() => openCompose({ title: `Email to ${c.name}`, contactId: c.id, to: [{ email: String(c.email), name: c.name }] })}
        >
          <Mail aria-hidden /> Email
        </KyraButton>
        {canEmailMarketing && c.email && (
          <KyraButton variant="secondary" onClick={() => setGrouping(true)}>
            <UsersRound aria-hidden /> Add to email group
          </KyraButton>
        )}
        {canEdit && (
          <KyraButton variant="ghost" onClick={() => editContact(c)}>
            <Pencil aria-hidden /> Edit
          </KyraButton>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)_19rem]">
        {/* Contact info */}
        <section className={cn(CARD, "self-start p-5")} aria-labelledby="cd-info">
          <h2 id="cd-info" className={CARD_TITLE}>
            Contact info
          </h2>
          <dl className="mt-3 divide-y divide-[var(--ky-border)] text-sm">
            <Info icon={Mail} label="Email" value={c.email ? <a href={`mailto:${c.email}`} className="break-all text-[var(--ky-primary-text)] hover:underline">{c.email}</a> : "—"} />
            <Info icon={Phone} label="Phone" value={c.phone || "—"} />
            <Info icon={UserRound} label="Source" value={<span className="capitalize">{String(c.source).replace(/_/g, " ")}</span>} />
            <Info icon={CalendarDays} label="Added" value={day(String(c.createdAt))} />
            <Info icon={Clock} label="Last activity" value={c.lastActivity ? when(String(c.lastActivity)) : "—"} />
            <Info icon={ShieldCheck} label="Marketing consent" value={c.consent?.marketing ? "Yes" : "Not recorded"} />
          </dl>
        </section>

        {/* Timeline / Emails */}
        <section className={cn(CARD, "min-w-0")} aria-label="History">
          <div role="tablist" aria-label="History" className="flex gap-1 border-b border-[var(--ky-border)] px-3">
            {(
              [
                ["timeline", "Timeline", Clock],
                ["emails", `Emails (${data.emails.length})`, Mail],
              ] as const
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cn(
                  "-mb-px inline-flex h-11 items-center gap-1.5 border-b-2 px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                  tab === k ? "border-[var(--ky-brand-solid)] text-[var(--ky-text)]" : "border-transparent text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                )}
              >
                <Icon className="size-4" aria-hidden /> {label}
              </button>
            ))}
          </div>
          <div className="p-5">
            {tab === "timeline" ? (
              !timeline.length ? (
                <p className={cn("py-10 text-center text-sm", MUTED)}>Nothing here yet. Emails, opens, clicks and changes show up as they happen.</p>
              ) : (
                <ol className="relative space-y-5 border-l border-[var(--ky-border)] pl-6">
                  {timeline.slice(0, 60).map((r) => (
                    <li key={r.id} className="relative">
                      <span className="absolute -left-[37px] grid size-6 place-items-center rounded-full border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]">
                        <r.icon className={cn("size-3.5", r.tint)} aria-hidden />
                      </span>
                      <p className="text-sm text-[var(--ky-text)] first-letter:uppercase">{r.title}</p>
                      <p className={cn("text-xs", MUTED)}>
                        {when(r.at)}
                        {r.detail && ` · ${r.detail}`}
                      </p>
                    </li>
                  ))}
                </ol>
              )
            ) : !data.emails.length ? (
              <div className="py-10 text-center">
                <Mail className="mx-auto size-6 text-[var(--ky-text-secondary)]" aria-hidden />
                <p className={cn("mt-2 text-sm", MUTED)}>No emails yet.</p>
                {reachable && (
                  <KyraButton size="sm" className="mt-4" onClick={() => openCompose({ title: `Email to ${c.name}`, contactId: c.id, to: [{ email: String(c.email), name: c.name }] })}>
                    <Mail aria-hidden /> Write an email
                  </KyraButton>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-[var(--ky-border)]">
                {data.emails.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 py-3">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)]">
                      {e.kind === "automation" ? <Workflow className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> : e.kind === "campaign" ? <Send className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> : <Mail className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--ky-text)]">{e.subject || "(no subject)"}</p>
                      <p className={cn("truncate text-xs", MUTED)}>
                        {e.kind === "direct" ? "Written in Kyra" : e.kind === "automation" ? "Automation" : "Campaign"}
                        {e.name && e.kind === "campaign" && (
                          <>
                            {" · "}
                            <Link to={emailPaths(accountId).campaign(String(e.campaignId))} className="hover:text-[var(--ky-primary-text)] hover:underline">
                              {e.name}
                            </Link>
                          </>
                        )}
                        {e.at && ` · ${when(e.at)}`}
                      </p>
                    </div>
                    <span className="shrink-0">
                      {e.bounce ? (
                        <Pill tone="danger">Bounced</Pill>
                      ) : e.clickedAt ? (
                        <Pill tone="brand">Clicked</Pill>
                      ) : e.openedAt ? (
                        <Pill tone="success">Opened</Pill>
                      ) : (
                        <Pill tone="neutral" className="capitalize">
                          {e.status.toLowerCase()}
                        </Pill>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Email health + groups */}
        <div className="space-y-6 lg:col-span-2 xl:col-span-1">
          <section className={cn(CARD, "p-5")} aria-labelledby="cd-health">
            <h2 id="cd-health" className={cn(CARD_TITLE, "flex items-center gap-2")}>
              <MailCheck className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Email address
            </h2>
            {!c.email ? (
              <p className={cn("mt-3 text-sm", MUTED)}>No email address. Edit the contact to add one.</p>
            ) : (
              <div className="mt-3 space-y-3 text-sm">
                {h.suppressed ? (
                  <p className="flex items-start gap-2 text-[var(--ky-danger)]">
                    <ShieldOff className="mt-0.5 size-4 shrink-0" aria-hidden /> Not emailed: {SUPPRESSION[h.suppressed.reason] ?? h.suppressed.reason} ({day(h.suppressed.at)})
                  </p>
                ) : h.hardBounce ? (
                  <p className="flex items-start gap-2 text-[var(--ky-danger)]">
                    <MailX className="mt-0.5 size-4 shrink-0" aria-hidden /> Bounced — the address doesn't work.
                  </p>
                ) : h.softBounces > 0 ? (
                  <p className="flex items-start gap-2 text-[var(--ky-warning)]">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {h.softBounces} soft bounce{h.softBounces === 1 ? "" : "s"} recently (paused after 3).
                  </p>
                ) : (
                  <p className="flex items-start gap-2 text-[var(--ky-success)]">
                    <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> Can receive emails
                  </p>
                )}
                {h.lastBounce && (
                  <p className={cn("text-xs", MUTED)}>
                    Last bounce {when(h.lastBounce.at)}: {h.lastBounce.label}
                    {h.lastBounce.smtp && <span className="font-mono"> ({h.lastBounce.smtp})</span>}
                  </p>
                )}
                {h.lastDeliveredAt && <p className={cn("text-xs", MUTED)}>Last delivered {when(h.lastDeliveredAt)}</p>}
              </div>
            )}
          </section>

          <section className={cn(CARD, "p-5")} aria-labelledby="cd-groups">
            <div className="flex items-center justify-between gap-2">
              <h2 id="cd-groups" className={cn(CARD_TITLE, "flex items-center gap-2")}>
                <UsersRound className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Email groups
              </h2>
              {canEmailMarketing && c.email && (
                <KyraButton variant="link" size="sm" onClick={() => setGrouping(true)}>
                  Add
                </KyraButton>
              )}
            </div>
            {!data.groups.length ? (
              <p className={cn("mt-3 text-sm", MUTED)}>Not in any group.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.groups.map((g) => (
                  <li key={g.id} className="flex items-center gap-2 text-sm">
                    <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: groupColor(g.color) }} />
                    <Link to={emailPaths(accountId).group(g.id)} className="min-w-0 flex-1 truncate text-[var(--ky-text)] hover:text-[var(--ky-primary-text)] hover:underline">
                      {g.name}
                    </Link>
                    <VerifyPill status={g.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <AddToGroupDialog open={grouping} onClose={() => { setGrouping(false); void load(); }} accountId={accountId} contactIds={[c.id]} selectAllMatching={false} filters={{}} count={1} />
    </EmailPage>
  );
}

function Info({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
      <div className="min-w-0">
        <dt className={cn("text-xs", MUTED)}>{label}</dt>
        <dd className="mt-0.5 text-[var(--ky-text)]">{value}</dd>
      </div>
    </div>
  );
}
