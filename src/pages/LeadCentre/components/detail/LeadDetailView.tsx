import { useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { ArrowLeft, ArrowRightLeft, Clock3, Mail, MessageCircle, Phone, UserRound } from "lucide-react";

import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { ToastMessageService } from "@/services";
import { LEADS_PATHS } from "@/constants/routes/leads.path";
import { LIVE_CHAT_PATHS } from "@/constants/routes/livechat.path";
import type { ConfigurationItem } from "@/pages/Settings/configuration/store/configuration.store";
import type { ITeam } from "@/types/teams.type";
import type { ApiError } from "@/types";

import { useLeadsStore } from "../../store/lead.store";
import type { ILead } from "../../types/lead.type";
import { useEmailCompose } from "@/components/email/compose/compose.store";
import { useLeadChats } from "./LeadEngagementCards";
import LeadActivityPanel, { type ActivityTab } from "./LeadActivityPanel";
import LeadTags from "../common/Tag";
import LeadContactCard from "./LeadContactCard";
import LeadSidePanel from "./LeadSidePanel";
import LeadStageBar from "./LeadStageBar";
import {
  CARD,
  MUTED,
  initialsOf,
  orderedStages,
  stageLabel,
  telLink,
  whatsappLink,
  whatsappNumberOf,
  type NoteSource,
} from "./lead-detail.utils";

interface ILeadDetailViewProps {
  lead: ILead;
  leadStages: ConfigurationItem[];
  users: ITeam[];
}

const toast = new ToastMessageService();

const ACTION =
  "inline-flex h-9 min-w-0 items-center justify-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-sm font-medium text-[var(--ky-text)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] aria-disabled:pointer-events-none aria-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50";
/** Figma makes WhatsApp the main action (filled brand button). */
const ACTION_PRIMARY =
  "inline-flex h-9 min-w-0 items-center justify-center gap-2 rounded-lg border border-transparent bg-[var(--ky-brand-solid)] px-3 text-sm font-medium text-[var(--ky-brand-on-solid)] outline-none transition-colors hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] aria-disabled:pointer-events-none aria-disabled:opacity-50";

function ActionLink({ href, icon: Icon, label, hint, tone, primary }: { href: string | null; icon: ComponentType<{ className?: string }>; label: string; hint: string; tone?: string; primary?: boolean }) {
  const className = primary ? ACTION_PRIMARY : ACTION;
  const content = (
    <>
      <Icon className={cn("size-4 shrink-0", !primary && tone)} /> <span className="truncate">{label}</span>
    </>
  );
  if (!href) {
    return (
      <span role="link" aria-disabled="true" title={hint} className={className}>
        {content}
      </span>
    );
  }
  return (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={className}>
      {content}
    </a>
  );
}

/**
 * WhatsApp opens the lead's chat in our inbox when there is one (replies go from the business
 * number and are logged), else WhatsApp itself via wa.me. With no usable number it still answers
 * a click, saying what's missing, instead of sitting there dead.
 */
function WhatsAppAction({ lead, chatPath }: { lead: ILead; chatPath: string | null }) {
  const content = (
    <>
      <MessageCircle className="size-4 shrink-0" /> <span className="truncate">WhatsApp</span>
    </>
  );
  if (chatPath) {
    return (
      <Link to={chatPath} title="Open the WhatsApp chat in the inbox" className={ACTION_PRIMARY}>
        {content}
      </Link>
    );
  }
  const href = whatsappLink(whatsappNumberOf(lead));
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" title="Open in WhatsApp" className={ACTION_PRIMARY}>
        {content}
      </a>
    );
  }
  return (
    <button
      type="button"
      title="Add a WhatsApp number with country code first"
      onClick={() => toast.error("Add a WhatsApp or phone number with the country code (e.g. +91…) to message this lead.")}
      className={cn(ACTION_PRIMARY, "opacity-60")}
    >
      {content}
    </button>
  );
}

/** WhatsApp · Call · Email · Convert. Shown in the header from 640px, and as a bar pinned to the bottom on phones. */
function QuickActions({ lead, label, className, onEmail, chatPath }: { lead: ILead; label: string; className?: string; onEmail: () => void; chatPath: string | null }) {
  return (
    <div role="group" aria-label={label} className={className}>
      <WhatsAppAction lead={lead} chatPath={chatPath} />
      <ActionLink href={telLink(lead.phone)} icon={Phone} label="Call" hint="Add a phone number to call" tone="text-sky-500" />
      <button type="button" className={ACTION} disabled={!lead.email} title={lead.email ? `Email ${lead.email}` : "Add an email address first"} onClick={onEmail}>
        <Mail className="size-4 shrink-0 text-violet-500" /> <span className="truncate">Email</span>
      </button>
      <button type="button" disabled title="Converting a lead to a deal comes with the Deals module" className={cn(ACTION, "disabled:cursor-not-allowed")}>
        <ArrowRightLeft className="size-4 shrink-0 text-emerald-500" /> <span className="truncate">Convert</span>
      </button>
    </div>
  );
}

/** Lead details, laid out as Figma N5 "Lead details" (desktop 51:3499, tablet 51:3595, phone 51:3691). */
const LeadDetailView = ({ lead, users, leadStages }: ILeadDetailViewProps) => {
  const { accountId, user } = useAuthStore((state) => state);
  const permissions = useAccountAccessStore((state) => state.permissions);
  const updateLeadField = useLeadsStore((state) => state.updateLeadField);

  const [tab, setTab] = useState<ActivityTab>("activity");
  const openCompose = useEmailCompose((s) => s.openCompose);
  const composeEmail = () => {
    if (!lead.email) return;
    openCompose({ leadId: String(lead.id), title: `Email to ${lead.name}`, to: [{ email: lead.email, name: lead.name }] });
  };
  const [savingStage, setSavingStage] = useState(false);

  const canEdit = hasPermission(permissions, PERMISSIONS.LEADS.UPDATE);
  const stages = orderedStages(leadStages);
  const account = String(accountId);
  const chats = useLeadChats(account, lead.id);
  const whatsappChat = chats?.find((c) => String(c.platform).toLowerCase() === "whatsapp");
  const chatPath = whatsappChat ? LIVE_CHAT_PATHS.getConversation(account, whatsappChat.id) : null;

  const save = async (field: Parameters<typeof updateLeadField>[2], value: unknown, success = "Lead updated") => {
    try {
      await updateLeadField(account, lead.id, field, value);
      toast.success(success);
      return true;
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't update the lead. Try again.");
      return false;
    }
  };

  const changeStage = async (key: string) => {
    setSavingStage(true);
    await save("stage", key, `Moved to ${stageLabel(stages, key)}`);
    setSavingStage(false);
  };

  const addNote = (source: NoteSource, message: string) =>
    save(
      "notes",
      [...(lead.notes ?? []), { activitySource: source, attachment: "", message, createdBy: user?.id != null ? String(user.id) : undefined, createdAt: new Date().toISOString() }],
      "Note added",
    );

  const updated = lead.updatedAt ? formatDistanceToNow(new Date(lead.updatedAt), { addSuffix: true }) : "";
  // A chat or webhook lead may not have given a name yet: show "Visitor" (or their email / phone) until they do.
  const named = !!lead.name?.trim();
  const title = lead.name?.trim() || lead.email || lead.phone || "Visitor";
  const subtitle = [lead.company, lead.email !== title && lead.email].filter(Boolean).join(" · ");

  return (
    <div className="min-h-full bg-[var(--ky-bg-canvas)] px-4 py-5 sm:px-6 lg:px-7">
      <Link
        to={LEADS_PATHS.getList(account)}
        className={cn("inline-flex items-center gap-1.5 rounded-md text-[13px] outline-none hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]", MUTED)}
      >
        <ArrowLeft className="size-4" /> Leads
      </Link>

      {/* Figma "Stage and actions" */}
      <header className={cn(CARD, "mt-3 p-5")}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            {lead.profileImage ? (
              <img src={lead.profileImage} alt="" className="size-12 shrink-0 rounded-full object-cover" />
            ) : (
              <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-base font-semibold text-[var(--ky-primary-text)]">
                {named ? initialsOf(lead.name) : <UserRound className="size-6" />}
              </span>
            )}
            <div className="min-w-0">
              <h1 className="line-clamp-2 break-words text-lg font-semibold leading-6 text-[var(--ky-text)] sm:truncate sm:text-xl sm:leading-7">{title}</h1>
              <p className={cn("mt-0.5 text-[13px]", MUTED)}>Lead · {stageLabel(stages, lead.stage)}</p>
              {subtitle && <p className={cn("truncate text-[13px]", MUTED)} title={subtitle}>{subtitle}</p>}
              {/* Tags sit with the name so they're seen first (they used to be the last card on the page). */}
              <LeadTags lead={lead} canEdit={canEdit} className="mt-2" />
            </div>
          </div>

          <QuickActions lead={lead} label="Lead actions" className="hidden flex-wrap items-center gap-2 sm:flex" onEmail={() => composeEmail()} chatPath={chatPath} />
        </div>

        {stages.length > 0 && (
          <div className="mt-5 border-t border-[var(--ky-border)] pt-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--ky-text-secondary)]">Stage</p>
              {updated && (
                <p className={cn("flex items-center gap-1 text-xs", MUTED)}>
                  <Clock3 className="size-3.5" aria-hidden /> Updated {updated}
                </p>
              )}
            </div>
            <LeadStageBar stages={stages} stage={lead.stage} canEdit={canEdit} saving={savingStage} onChange={changeStage} />
          </div>
        )}
      </header>

      {/* minmax(0,1fr): a plain 1fr column grows to its widest child and pushes cards off a phone screen. */}
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)_320px]">
        <div className="order-2 min-w-0 lg:order-none lg:col-start-1 lg:row-start-1">
          <LeadContactCard lead={lead} users={users} canEdit={canEdit} onSave={(field, value) => save(field, value)} />
        </div>

        <div className="order-1 min-w-0 lg:order-none lg:col-start-2 lg:row-span-2 lg:row-start-1 2xl:row-span-1">
          <LeadActivityPanel
            lead={lead}
            accountId={account}
            users={users}
            currentUserId={user?.id != null ? String(user.id) : undefined}
            canEdit={canEdit}
            tab={tab}
            onTabChange={setTab}
            onAddNote={addNote}
            onCompose={() => composeEmail()}
          />
        </div>

        <div className="order-3 min-w-0 lg:order-none lg:col-start-1 lg:row-start-2 2xl:col-start-3 2xl:row-start-1">
          <LeadSidePanel lead={lead} accountId={account} canEdit={canEdit} />
        </div>
      </div>

      {/* Figma phone "Bottom action bar": always in reach while scrolling. */}
      <QuickActions
        lead={lead}
        label="Quick actions"
        className="sticky bottom-0 z-10 -mx-4 -mb-5 mt-5 grid grid-cols-4 gap-2 border-t border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 py-2 sm:hidden [&>*]:h-12 [&>*]:flex-col [&>*]:gap-1 [&>*]:px-1 [&>*]:text-xs"
        onEmail={() => composeEmail()}
        chatPath={chatPath}
      />

    </div>
  );
};

export default LeadDetailView;
