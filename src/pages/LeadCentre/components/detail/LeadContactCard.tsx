import { useEffect, useRef, useState, type ComponentType } from "react";
import {
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  Copy,
  Globe,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Target,
  UserCheck,
  UserRound,
  X,
} from "lucide-react";
import { format } from "date-fns";

import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ITeam } from "@/types/teams.type";

import type { ILead } from "../../types/lead.type";
import { CARD, CARD_TITLE, ICON_BUTTON, MUTED, locationOf, ownerOf, userName } from "./lead-detail.utils";

type EditableKey = "name" | "email" | "phone" | "company" | "title" | "website";

interface LeadContactCardProps {
  lead: ILead;
  users: ITeam[];
  canEdit: boolean;
  onSave: (field: EditableKey | "assignedTo", value: string) => Promise<boolean>;
}

interface FieldProps {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  field?: EditableKey;
  type?: "text" | "email" | "tel" | "url";
  href?: string | null;
  copy?: boolean;
  canEdit: boolean;
  onSave?: (value: string) => Promise<boolean>;
}

function Field({ icon: Icon, label, value, field, type = "text", href, copy, canEdit, onSave }: FieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);

  const editable = canEdit && field && onSave;

  const save = async () => {
    const next = draft.trim();
    if (next === value.trim()) return setEditing(false);
    if (field === "name" && !next) return; // a lead must keep a name
    setSaving(true);
    const ok = await onSave!(next);
    setSaving(false);
    if (ok) setEditing(false);
  };

  const copyValue = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };

  return (
    <div className="group/field flex items-start gap-3 py-2.5">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-xs", MUTED)}>{label}</p>
        {editing ? (
          <form
            className="mt-1 flex items-center gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <input
              ref={input}
              type={type}
              value={draft}
              disabled={saving}
              aria-label={label}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  setEditing(false);
                }
              }}
              className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-2 text-sm text-[var(--ky-text)] outline-none focus:border-[var(--ky-brand-solid)] focus:ring-2 focus:ring-[var(--ky-ring)]"
            />
            <button type="submit" disabled={saving} aria-label={`Save ${label.toLowerCase()}`} className={ICON_BUTTON}>
              <Check className="size-4" />
            </button>
            <button type="button" disabled={saving} onClick={() => setEditing(false)} aria-label="Cancel" className={ICON_BUTTON}>
              <X className="size-4" />
            </button>
          </form>
        ) : (
          <div className="flex min-h-6 items-center gap-1">
            {value ? (
              href ? (
                <a
                  href={href}
                  target={href.startsWith("http") ? "_blank" : undefined}
                  rel="noreferrer"
                  className="min-w-0 truncate text-sm text-[var(--ky-text)] hover:text-[var(--ky-primary-text)] hover:underline"
                >
                  {value}
                </a>
              ) : (
                <span className="min-w-0 truncate text-sm text-[var(--ky-text)]" title={value}>
                  {value}
                </span>
              )
            ) : (
              <span className={cn("text-sm", MUTED)}>Not added</span>
            )}
            <span className="ml-auto flex shrink-0 items-center opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within/field:opacity-100 sm:group-hover/field:opacity-100">
              {copy && value && (
                <button type="button" onClick={copyValue} aria-label={`Copy ${label.toLowerCase()}`} title={copied ? "Copied" : "Copy"} className={cn(ICON_BUTTON, "size-7")}>
                  {copied ? <Check className="size-3.5 text-[var(--ky-success)]" /> : <Copy className="size-3.5" />}
                </button>
              )}
              {editable && (
                <button type="button" onClick={() => setEditing(true)} aria-label={`Edit ${label.toLowerCase()}`} title="Edit" className={cn(ICON_BUTTON, "size-7")}>
                  <Pencil className="size-3.5" />
                </button>
              )}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/** Figma "Contact info": who the lead is, how to reach them and who owns them. */
const LeadContactCard = ({ lead, users, canEdit, onSave }: LeadContactCardProps) => {
  const owner = ownerOf(lead, users);
  const [savingOwner, setSavingOwner] = useState(false);
  const website = lead.website?.trim() || "";
  const websiteHref = website ? (/^https?:\/\//i.test(website) ? website : `https://${website}`) : null;
  const created = lead.createdAt ? format(new Date(lead.createdAt), "d MMM yyyy, h:mm a") : "";
  const location = locationOf(lead);

  const field = (key: EditableKey) => (value: string) => onSave(key, value);

  return (
    <section aria-labelledby="lead-contact-title" className={cn(CARD, "p-5")}>
      <h2 id="lead-contact-title" className={CARD_TITLE}>
        Contact info
      </h2>

      <div className="mt-2 divide-y divide-[var(--ky-border)]">
        <Field icon={UserRound} label="Name" value={lead.name || ""} field="name" canEdit={canEdit} onSave={field("name")} />
        <Field icon={Building2} label="Company" value={lead.company || ""} field="company" canEdit={canEdit} onSave={field("company")} />
        <Field icon={Briefcase} label="Job title" value={lead.title || ""} field="title" canEdit={canEdit} onSave={field("title")} />
        <Field icon={Mail} label="Email" type="email" value={lead.email || ""} href={lead.email ? `mailto:${lead.email}` : null} copy field="email" canEdit={canEdit} onSave={field("email")} />
        <Field icon={Phone} label="Phone" type="tel" value={lead.phone || ""} copy field="phone" canEdit={canEdit} onSave={field("phone")} />
        <Field icon={Globe} label="Website" type="url" value={website} href={websiteHref} field="website" canEdit={canEdit} onSave={field("website")} />

        <div className="flex items-start gap-3 py-2.5">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
            <UserCheck className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className={cn("text-xs", MUTED)} id="lead-owner-label">
              Owner
            </p>
            {canEdit && users.length ? (
              <Select
                value={owner.id || undefined}
                disabled={savingOwner}
                onValueChange={async (value) => {
                  setSavingOwner(true);
                  await onSave("assignedTo", value);
                  setSavingOwner(false);
                }}
              >
                <SelectTrigger aria-labelledby="lead-owner-label" className="mt-1 h-8 w-full text-sm">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((user) => (
                    <SelectItem key={user.userId} value={user.userId}>
                      {userName(user)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-sm text-[var(--ky-text)]">{owner.name || "Unassigned"}</p>
            )}
          </div>
        </div>

        <Field icon={Target} label="Source" value={lead.source?.name || ""} canEdit={false} />
        {location && <Field icon={MapPin} label="Location" value={location} canEdit={false} />}
        <Field icon={CalendarDays} label="Created" value={created} canEdit={false} />
      </div>
    </section>
  );
};

export default LeadContactCard;
