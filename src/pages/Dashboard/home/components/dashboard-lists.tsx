import {
  AlarmClock,
  BellRing,
  Bot,
  CircleAlert,
  CircleCheck,
  Hourglass,
  Instagram,
  ListTodo,
  MessageCircle,
  MessagesSquare,
  Trophy,
  UserPlus,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";

import type { DashboardHome } from "../dashboard-home.service";
import { CARD, CARD_TITLE, MUTED, formatCount, initialsOf, timeAgo } from "../dashboard-home.utils";

type Links = {
  lead: ((id: string) => string) | null;
  leads: string | null;
  inbox: ((conversationId?: string) => string) | null;
};

function ListCard({ title, icon: Icon, action, children, dimmed }: { title: string; icon: LucideIcon; action?: ReactNode; children: ReactNode; dimmed?: boolean }) {
  return (
    <section aria-label={title} className={cn(CARD, "flex min-w-0 flex-col p-4 transition-opacity sm:p-5", dimmed && "opacity-60")}>
      <div className="flex items-center justify-between gap-3 border-b border-[var(--ky-border)] pb-3">
        <h2 className={cn(CARD_TITLE, "flex items-center gap-2")}>
          <Icon className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
          {title}
        </h2>
        {action}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

function ViewAll({ to, label }: { to: string | null; label: string }) {
  if (!to) return null;
  return (
    <Link to={to} className="rounded text-xs font-medium text-[var(--ky-primary-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
      {label}
    </Link>
  );
}

function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <p className={cn("flex items-center gap-2 py-6 text-sm", MUTED)}>
      <Icon className="size-4 shrink-0" aria-hidden /> {text}
    </p>
  );
}

/** One row: avatar/icon, two lines, a right-hand note. A link when `to` is given. */
function Row({ to, lead, title, sub, note }: { to?: string | null; lead: ReactNode; title: ReactNode; sub?: ReactNode; note?: ReactNode }) {
  const content = (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-[var(--ky-text)]">{title}</span>
        {sub && <span className={cn("block truncate text-xs", MUTED)}>{sub}</span>}
      </span>
      {note && <span className={cn("shrink-0 text-xs tabular-nums", MUTED)}>{note}</span>}
    </>
  );
  const className = "flex items-center gap-3 rounded-lg px-2 py-2.5 -mx-2";
  return (
    <li>
      {to ? (
        <Link to={to} className={cn(className, "outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]")}>
          {content}
        </Link>
      ) : (
        <div className={className}>{content}</div>
      )}
    </li>
  );
}

const Avatar = ({ name, src }: { name?: string | null; src?: string | null }) =>
  src ? (
    <img src={src} alt="" className="size-8 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-xs font-semibold text-[var(--ky-primary-text)]">
      {name?.trim() ? initialsOf(name) : <UserRound className="size-4" aria-hidden />}
    </span>
  );

const PLATFORM: Record<string, { icon: LucideIcon; tone: string; label: string }> = {
  whatsapp: { icon: MessageCircle, tone: "text-emerald-500", label: "WhatsApp" },
  instagram: { icon: Instagram, tone: "text-pink-500", label: "Instagram" },
  chatbot: { icon: Bot, tone: "text-sky-500", label: "Website chat" },
};

export function RecentLeadsCard({ data, links, dimmed }: { data: DashboardHome; links: Links; dimmed?: boolean }) {
  return (
    <ListCard title="Recent leads" icon={UserPlus} dimmed={dimmed} action={<ViewAll to={links.leads} label="All leads" />}>
      {!data.recentLeads.length ? (
        <Empty icon={UserPlus} text="No leads yet." />
      ) : (
        <ul className="mt-2 space-y-1">
          {data.recentLeads.map((lead) => (
            <Row
              key={lead.id}
              to={links.lead?.(lead.id)}
              lead={<Avatar name={lead.name} />}
              title={lead.name}
              sub={lead.source}
              note={timeAgo(lead.createdAt)}
            />
          ))}
        </ul>
      )}
    </ListCard>
  );
}

function messagePreview(c: DashboardHome["recentConversations"][number]) {
  const prefix = c.lastMessageFrom === "me" || c.lastMessageFrom === "bot" ? "You: " : "";
  if (c.lastMessage) return prefix + c.lastMessage;
  if (c.lastMessageType && c.lastMessageType !== "text") return `${prefix}${c.lastMessageType[0].toUpperCase()}${c.lastMessageType.slice(1)}`;
  return "No messages yet";
}

export function RecentConversationsCard({ data, links, dimmed }: { data: DashboardHome; links: Links; dimmed?: boolean }) {
  return (
    <ListCard title="Recent conversations" icon={MessagesSquare} dimmed={dimmed} action={<ViewAll to={links.inbox?.() ?? null} label="Open inbox" />}>
      {!data.recentConversations.length ? (
        <Empty icon={MessagesSquare} text="No conversations yet." />
      ) : (
        <ul className="mt-2 space-y-1">
          {data.recentConversations.map((c) => {
            const platform = PLATFORM[c.platform] ?? { icon: MessagesSquare, tone: "text-[var(--ky-text-secondary)]", label: c.platform };
            const name = c.name || c.phone || "Visitor";
            return (
              <Row
                key={c.id}
                to={links.inbox?.(c.id)}
                lead={
                  <span className="relative">
                    <Avatar name={c.name} />
                    <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-[var(--ky-bg-surface)]" title={platform.label}>
                      <platform.icon className={cn("size-3", platform.tone)} aria-label={platform.label} />
                    </span>
                  </span>
                }
                title={name}
                sub={messagePreview(c)}
                note={
                  c.unread ? (
                    <span className="rounded-full bg-[var(--ky-brand-solid)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ky-brand-on-solid)]" aria-label={`${c.unread} unread`}>
                      {c.unread}
                    </span>
                  ) : (
                    timeAgo(c.at)
                  )
                }
              />
            );
          })}
        </ul>
      )}
    </ListCard>
  );
}

export function AlertsCard({ data, links, dimmed }: { data: DashboardHome; links: Links; dimmed?: boolean }) {
  const a = data.alerts;
  const plural = (n: number, one: string, many: string) => `${formatCount(n)} ${n === 1 ? one : many}`;
  const items = [
    a.waitingChats > 0 && {
      key: "waiting",
      icon: Hourglass,
      tone: "text-[var(--ky-warning)]",
      text: `${plural(a.waitingChats, "chat has", "chats have")} waited over an hour for a reply`,
      to: links.inbox?.() ?? null,
    },
    a.expiringWindows > 0 && {
      key: "window",
      icon: AlarmClock,
      tone: "text-[var(--ky-warning)]",
      text: `${plural(a.expiringWindows, "WhatsApp reply window closes", "WhatsApp reply windows close")} within 2 hours`,
      to: links.inbox?.() ?? null,
    },
    a.failedMessages > 0 && {
      key: "failed",
      icon: CircleAlert,
      tone: "text-[var(--ky-danger)]",
      text: `${plural(a.failedMessages, "message", "messages")} failed to send in this period`,
      to: links.inbox?.() ?? null,
    },
    a.overdueTasks > 0 && {
      key: "overdue",
      icon: ListTodo,
      tone: "text-[var(--ky-danger)]",
      text: `${plural(a.overdueTasks, "task is", "tasks are")} overdue`,
      to: null,
    },
    a.dueTodayTasks > 0 && {
      key: "due",
      icon: ListTodo,
      tone: "text-[var(--ky-info)]",
      text: `${plural(a.dueTodayTasks, "task is", "tasks are")} due in the next 24 hours`,
      to: null,
    },
  ].filter(Boolean) as { key: string; icon: LucideIcon; tone: string; text: string; to: string | null }[];

  return (
    <ListCard title="Alerts" icon={BellRing} dimmed={dimmed}>
      {!items.length ? (
        <Empty icon={CircleCheck} text="All clear. Nothing needs you right now." />
      ) : (
        <ul className="mt-2 space-y-1">
          {items.map((item) => (
            <Row
              key={item.key}
              to={item.to}
              lead={
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--ky-bg-surface-sunken)]">
                  <item.icon className={cn("size-4", item.tone)} aria-hidden />
                </span>
              }
              title={<span className="whitespace-normal">{item.text}</span>}
            />
          ))}
        </ul>
      )}
    </ListCard>
  );
}

export function AgentPerformanceCard({ data, dimmed }: { data: DashboardHome; dimmed?: boolean }) {
  return (
    <ListCard title="Agent performance" icon={Trophy} dimmed={dimmed}>
      {!data.agents.length ? (
        <Empty icon={Trophy} text="Assign leads to teammates to see who's closing them." />
      ) : (
        <ul className="mt-2 space-y-1">
          {data.agents.map((agent) => (
            <Row
              key={agent.id}
              lead={<Avatar name={agent.name} src={agent.avatar} />}
              title={agent.name}
              sub={`${formatCount(agent.leads)} ${agent.leads === 1 ? "lead" : "leads"} assigned`}
              note={<span className="font-medium text-[var(--ky-text)]">{formatCount(agent.won)} won</span>}
            />
          ))}
        </ul>
      )}
    </ListCard>
  );
}
