import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CheckCheck, Settings, X } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// Bell panel header (Figma 51:7777): "Notifications" with "Mark all read" on the right.
// Added beyond the frame: the unread count, a settings gear, and a close button on phones
// (the panel is full screen there, so there is nothing outside it to click).

const ICON_BUTTON =
  "grid size-8 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]";

type Props = {
  unread: number;
  onMarkAllRead: () => void;
  onOpenSettings: () => void;
};

const NotificationHeader = ({ unread, onMarkAllRead, onOpenSettings }: Props) => (
  <div className="flex items-center gap-2 px-4 pb-2 pt-3.5">
    <div className="min-w-0 flex-1">
      <DialogPrimitive.Title className="text-base font-semibold leading-6 text-[var(--ky-text)]">Notifications</DialogPrimitive.Title>
      <DialogPrimitive.Description className="text-xs text-[var(--ky-text-secondary)]">
        {unread > 0 ? `${unread > 99 ? "99+" : unread} unread` : "You're all caught up"}
      </DialogPrimitive.Description>
    </div>

    <button
      type="button"
      onClick={onMarkAllRead}
      disabled={unread === 0}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[var(--ky-primary-text)] outline-none transition-colors hover:bg-[var(--ky-primary-subtle)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)] disabled:pointer-events-none disabled:text-[var(--ky-text-disabled)]"
    >
      <CheckCheck className="size-4" />
      Mark all read
    </button>

    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" onClick={onOpenSettings} aria-label="Notification settings" className={ICON_BUTTON}>
          <Settings className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent>Notification settings</TooltipContent>
    </Tooltip>

    <DialogPrimitive.Close aria-label="Close notifications" className={`${ICON_BUTTON} sm:hidden`}>
      <X className="size-5" />
    </DialogPrimitive.Close>
  </div>
);

export default NotificationHeader;
