import { useEffect, useMemo, useState, type ComponentType } from "react";
import { formatDistanceToNow, format } from "date-fns";
import {
  ChevronDown,
  History,
  Mail,
  MessageCircle,
  MessageSquare,
  NotebookPen,
  PhoneCall,
  Send,
  StickyNote,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ActivityLogLists from "@/pages/Settings/activityLogs/components/ActivityLogLists";
import { useActivityLogStore } from "@/pages/Settings/activityLogs/store/activity-logs.store";
import type { ITeam } from "@/types/teams.type";

import type { ILead } from "../../types/lead.type";
import {
  CARD,
  MUTED,
  NOTE_SOURCES,
  htmlToText,
  noteSourceLabel,
  userName,
  type NoteSource,
} from "./lead-detail.utils";

export type ActivityTab = "activity" | "notes" | "whatsapp" | "calls" | "emails";

interface LeadEmail {
  id?: string;
  _id?: string;
  to?: string;
  subject?: string;
  html?: string;
  status?: "queued" | "sent" | "failed";
  sentAt?: string;
  createdAt?: string;
  fromEmail?: string;
}

interface LeadActivityPanelProps {
  lead: ILead;
  accountId: string;
  users: ITeam[];
  currentUserId?: string;
  canEdit: boolean;
  tab: ActivityTab;
  onTabChange: (tab: ActivityTab) => void;
  onAddNote: (source: NoteSource, message: string) => Promise<boolean>;
  onCompose: () => void;
}

const SOURCE_ICON: Record<string, ComponentType<{ className?: string }>> = {
  note: StickyNote,
  phone_call: PhoneCall,
  whatsapp: MessageCircle,
  email: Mail,
  message: MessageSquare,
};

const EMAIL_STATUS: Record<string, string> = {
  sent: "bg-[var(--ky-success-bg)] text-[var(--ky-success)]",
  failed: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]",
  queued: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]",
};

const TABS: { id: ActivityTab; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: "activity", label: "Activity", icon: History },
  { id: "notes", label: "Notes", icon: NotebookPen },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { id: "calls", label: "Calls", icon: PhoneCall },
  { id: "emails", label: "Emails", icon: Mail },
];

function when(value?: string) {
  if (!value) return { relative: "", exact: "" };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { relative: "", exact: "" };
  return { relative: formatDistanceToNow(date, { addSuffix: true }), exact: format(date, "d MMM yyyy, h:mm a") };
}

function Composer({ onAdd, initialSource = "note" }: { onAdd: (source: NoteSource, message: string) => Promise<boolean>; initialSource?: NoteSource }) {
  const [source, setSource] = useState<NoteSource>(initialSource);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const text = message.trim();
    if (!text || saving) return;
    setSaving(true);
    const ok = await onAdd(source, text);
    setSaving(false);
    if (ok) setMessage("");
  };

  return (
    <form
      className="border-t border-[var(--ky-border)] p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <label htmlFor="lead-note" className="sr-only">
        Write a note
      </label>
      <textarea
        id="lead-note"
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            void submit();
          }
        }}
        rows={2}
        maxLength={5000}
        placeholder="Write a note… (Ctrl + Enter to add)"
        className="block w-full resize-y rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 py-2.5 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-disabled)] focus:border-[var(--ky-brand-solid)] focus:ring-2 focus:ring-[var(--ky-ring)]"
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Select value={source} onValueChange={(value) => setSource(value as NoteSource)}>
          <SelectTrigger aria-label="Note type" className="h-9 w-40 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {NOTE_SOURCES.map((item) => {
              const Icon = SOURCE_ICON[item.value];
              return (
                <SelectItem key={item.value} value={item.value}>
                  <span className="flex items-center gap-2">
                    <Icon className="size-4" /> {item.label}
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
        <button
          type="submit"
          disabled={!message.trim() || saving}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--ky-brand-solid)] px-3.5 text-sm font-medium text-[var(--ky-brand-on-solid)] outline-none transition-colors hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:pointer-events-none disabled:opacity-50"
        >
          <Send className="size-4" /> {saving ? "Adding…" : "Add note"}
        </button>
      </div>
    </form>
  );
}

function Empty({ icon: Icon, title, text }: { icon: ComponentType<{ className?: string }>; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
        <Icon className="size-5" />
      </span>
      <p className="mt-3 text-sm font-medium text-[var(--ky-text)]">{title}</p>
      <p className={cn("mt-1 max-w-72 text-xs", MUTED)}>{text}</p>
    </div>
  );
}

/** Figma "Timeline and composer": what happened with this lead, notes and emails. */
const LeadActivityPanel = ({
  lead,
  accountId,
  users,
  currentUserId,
  canEdit,
  tab,
  onTabChange,
  onAddNote,
  onCompose,
}: LeadActivityPanelProps) => {
  const fetchLeadLogs = useActivityLogStore((state) => state.fetchLeadLogs);
  const [openEmail, setOpenEmail] = useState<string | null>(null);

  // Reload the activity log when the lead (or its last change) moves on.
  useEffect(() => {
    if (accountId && lead.id) void fetchLeadLogs(accountId, lead.id).catch(() => undefined);
  }, [accountId, lead.id, lead.updatedAt, fetchLeadLogs]);

  const notes = useMemo(
    () => [...(lead.notes ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [lead.notes],
  );
  const emails = useMemo(
    () =>
      [...((lead.emails ?? []) as LeadEmail[])].sort(
        (a, b) => new Date(b.sentAt || b.createdAt || 0).getTime() - new Date(a.sentAt || a.createdAt || 0).getTime(),
      ),
    [lead.emails],
  );

  const authorOf = (id?: string) => {
    if (!id) return "Someone";
    if (currentUserId && String(id) === currentUserId) return "You";
    return userName(users.find((user) => String(user.userId) === String(id))) || "A teammate";
  };

  const whatsappNotes = notes.filter((note) => note.activitySource === "whatsapp");
  const callNotes = notes.filter((note) => note.activitySource === "phone_call");
  const counts: Record<ActivityTab, number | null> = {
    activity: null,
    notes: notes.length,
    whatsapp: whatsappNotes.length,
    calls: callNotes.length,
    emails: emails.length,
  };
  const composerSource: NoteSource = tab === "whatsapp" ? "whatsapp" : tab === "calls" ? "phone_call" : "note";

  const noteList = (list: typeof notes, empty: { title: string; text: string }) =>
    list.length ? (
      <ul className="divide-y divide-[var(--ky-border)]">
        {list.map((note, index) => {
          const Icon = SOURCE_ICON[note.activitySource] ?? StickyNote;
          const time = when(note.createdAt);
          return (
            <li key={`${note.createdAt}-${index}`} className="flex gap-3.5 px-5 py-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
                <Icon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-wrap break-words text-sm text-[var(--ky-text)]">{note.message}</p>
                <p className={cn("mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs", MUTED)}>
                  <span>{noteSourceLabel(note.activitySource)}</span>
                  <span aria-hidden>·</span>
                  <span>{authorOf(note.createdBy)}</span>
                  {time.relative && (
                    <>
                      <span aria-hidden>·</span>
                      <time dateTime={note.createdAt} title={time.exact}>
                        {time.relative}
                      </time>
                    </>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    ) : (
      <Empty icon={tab === "whatsapp" ? MessageCircle : tab === "calls" ? PhoneCall : NotebookPen} title={empty.title} text={empty.text} />
    );

  return (
    <section aria-label="Lead activity" className={cn(CARD, "flex min-w-0 flex-col overflow-hidden")}>
      <div role="tablist" aria-label="Lead activity" className="flex gap-1 overflow-x-auto border-b border-[var(--ky-border)] px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((item) => {
          const active = item.id === tab;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`lead-tab-${item.id}`}
              aria-selected={active}
              aria-controls={`lead-panel-${item.id}`}
              onClick={() => onTabChange(item.id)}
              className={cn(
                "relative inline-flex h-12 shrink-0 items-center gap-2 px-3 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ky-ring)]",
                active ? "font-semibold text-[var(--ky-text)]" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {item.label}
              {counts[item.id] ? (
                <span className="min-w-5 rounded-full bg-[var(--ky-bg-surface-sunken)] px-1.5 text-center text-[11px] font-semibold leading-5 text-[var(--ky-text-secondary)]">
                  {counts[item.id]}
                </span>
              ) : null}
              {active && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--ky-brand-solid)]" />}
            </button>
          );
        })}
        {tab === "emails" && (
          <button
            type="button"
            onClick={onCompose}
            disabled={!lead.email}
            title={lead.email ? "Write an email" : "Add an email address first"}
            className="my-2 ml-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[var(--ky-primary-text)] outline-none hover:bg-[var(--ky-primary-subtle)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:pointer-events-none disabled:opacity-50"
          >
            <Send className="size-4" /> New email
          </button>
        )}
      </div>

      <div id={`lead-panel-${tab}`} role="tabpanel" aria-labelledby={`lead-tab-${tab}`} className="min-h-64 flex-1">
        {tab === "activity" && (
          <div className="px-5 py-5">
            <ActivityLogLists />
          </div>
        )}

        {tab === "notes" &&
          noteList(notes, { title: "No notes yet", text: "Log a call, a WhatsApp chat or a quick note so the team knows where things stand." })}
        {tab === "whatsapp" &&
          noteList(whatsappNotes, { title: "No WhatsApp chats logged", text: "Log what was said on WhatsApp so the whole team can see it." })}
        {tab === "calls" && noteList(callNotes, { title: "No calls logged", text: "After a call, add a short note on how it went." })}


        {tab === "emails" &&
          (emails.length ? (
            <ul className="divide-y divide-[var(--ky-border)]">
              {emails.map((email, index) => {
                const id = email.id || email._id || String(index);
                const open = openEmail === id;
                const time = when(email.sentAt || email.createdAt);
                const body = open ? htmlToText(email.html) : "";
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => setOpenEmail(open ? null : id)}
                      aria-expanded={open}
                      className="flex w-full items-start gap-3.5 px-5 py-4 text-left outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ky-ring)]"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sky-500/15 text-sky-500">
                        <Mail className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-[var(--ky-text)]">{email.subject || "(No subject)"}</span>
                          {email.status && (
                            <span className={cn("shrink-0 rounded-full px-2 text-[11px] font-medium capitalize leading-5", EMAIL_STATUS[email.status])}>
                              {email.status}
                            </span>
                          )}
                        </span>
                        <span className={cn("mt-1 block truncate text-xs", MUTED)}>
                          To {email.to || lead.email}
                          {time.relative && ` · ${time.relative}`}
                        </span>
                      </span>
                      <ChevronDown className={cn("mt-1 size-4 shrink-0 text-[var(--ky-text-secondary)] transition-transform", open && "rotate-180")} aria-hidden />
                    </button>
                    {open && (
                      <p className="whitespace-pre-wrap break-words px-5 pb-4 pl-[4.25rem] text-sm text-[var(--ky-text-secondary)]">
                        {body || "This email has no text."}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty
              icon={Mail}
              title="No emails yet"
              text={lead.email ? "Emails you send to this lead from Kyra show up here." : "Add an email address to this lead to send emails."}
            />
          ))}
      </div>

      {canEdit && tab !== "emails" && <Composer key={composerSource} initialSource={composerSource} onAdd={onAddNote} />}
    </section>
  );
};

export default LeadActivityPanel;
