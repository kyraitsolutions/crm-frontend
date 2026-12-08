import { BellOff, Check, MoreHorizontal } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { TNotification } from "../types/notification.type";
import { moduleLook, notificationTime } from "../notification.utils";

// One row inside a Today / Earlier card of the bell panel (Figma 51:7783): unread dot, icon chip (or the
// sender's photo with the chip as a badge), title, two-line body, kind · time, and a
// "…" menu. The menu has its own column, so it never sits on top of the text.

type Props = {
  data: TNotification;
  onOpen: () => void;
  onMarkRead: () => void;
  onMute: () => void;
  /** More padding for the full Notifications page (the bell panel stays compact). */
  roomy?: boolean;
};

const NotificationCard = ({ data, onOpen, onMarkRead, onMute, roomy = false }: Props) => {
  const look = moduleLook(data);
  const Icon = look.icon;
  const unread = !data.isRead;
  const grouped = Number(data.unreadCount) > 1 ? Number(data.unreadCount) : 0;
  const time = notificationTime(data.createdAt);

  return (
    <li
      className={cn(
        "group relative flex items-start transition-colors hover:bg-[var(--ky-bg-surface-sunken)]",
        roomy ? "gap-3.5 px-5 py-4" : "gap-2.5 px-3 py-2.5",
        unread && "bg-[var(--ky-brand-500)]/[0.06]",
      )}
    >
      <span
        aria-hidden
        className={cn("mt-3.5 size-1.5 shrink-0 rounded-full", unread ? "bg-[var(--ky-brand-500)]" : "bg-transparent")}
      />

      <span className="relative mt-0.5 shrink-0" aria-hidden>
        {data.image ? (
          <>
            <img src={data.image} alt="" className="size-8 rounded-full object-cover" />
            <span className={cn("absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full ring-2 ring-[var(--ky-bg-surface)]", look.chip)}>
              <Icon className="size-3" />
            </span>
          </>
        ) : (
          <span className={cn("grid size-8 place-items-center rounded-full", look.chip)}>
            <Icon className="size-4" />
          </span>
        )}
      </span>

      {/* The whole text block opens the record; it is a real button for keyboard users. */}
      <button
        type="button"
        onClick={onOpen}
        className="min-w-0 flex-1 rounded-md text-left outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[var(--ky-brand-400)]"
      >
        <span className={cn("line-clamp-2 break-words text-[13px] leading-5 text-[var(--ky-text)]", unread ? "font-medium" : "font-normal")}>
          {data.title || look.label}
        </span>
        {data.description && data.description !== data.title && (
          <span className="mt-0.5 line-clamp-2 break-words text-xs leading-[18px] text-[var(--ky-text-secondary)]">{data.description}</span>
        )}
        <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--ky-text-secondary)]">
          <span>{look.label}</span>
          {time && (
            <>
              <span aria-hidden>·</span>
              <time dateTime={data.createdAt}>{time}</time>
            </>
          )}
          {grouped > 0 && (
            <span className="rounded-full bg-[var(--ky-bg-surface-sunken)] px-1.5 py-px text-[11px] font-semibold text-[var(--ky-text-secondary)]">
              {grouped} new
            </span>
          )}
        </span>
      </button>

      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label="Notification actions"
          className="relative z-10 -mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none transition hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)] data-[state=open]:bg-[var(--ky-bg-surface-sunken)] data-[state=open]:text-[var(--ky-text)] md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 md:data-[state=open]:opacity-100"
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {unread && (
            <DropdownMenuItem onSelect={onMarkRead}>
              <Check className="size-4" /> Mark as read
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={onMute}>
            <BellOff className="size-4" /> Mute for 24 hours
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
};

export default NotificationCard;
