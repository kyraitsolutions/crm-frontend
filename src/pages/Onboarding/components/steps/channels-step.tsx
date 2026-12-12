import { Loader2, MessagesSquare, Plug } from "lucide-react";
import type { ComponentType } from "react";
import { FaFacebookF, FaInstagram, FaWhatsapp } from "react-icons/fa6";

import { cn } from "@/lib/utils";
import { AuthOutlineButton } from "@/pages/Auth/components";
import { StepHeading } from "../onboarding-layout";
import { CARD_GRID } from "./step-types";

// Figma 04 · Connect channels. "Connect" opens the existing channel setup page
// (the workspace exists by now); "Skip for now" just marks the card.

export type TChannel = {
  id: "whatsapp" | "instagram" | "facebook" | "website";
  name: string;
  description: string;
  action: string;
  path: string;
  icon: ComponentType<{ className?: string }>;
  tile: string;
};

export const CHANNELS: TChannel[] = [
  {
    id: "whatsapp",
    name: "WhatsApp",
    description: "Talk to customers on WhatsApp.",
    action: "Connect with Meta",
    path: "/dashboard/settings/whatsapp",
    icon: FaWhatsapp,
    tile: "bg-ky-success-bg text-ky-success",
  },
  {
    id: "instagram",
    name: "Instagram",
    description: "Reply to Instagram messages.",
    action: "Connect",
    path: "/dashboard/settings/instagram",
    icon: FaInstagram,
    tile: "bg-ky-primary-subtle text-ky-primary-hover",
  },
  {
    id: "facebook",
    name: "Facebook",
    description: "Bring Messenger conversations to your inbox.",
    action: "Connect",
    path: "/dashboard/settings/facebook",
    icon: FaFacebookF,
    tile: "bg-ky-info-bg text-ky-info",
  },
  {
    id: "website",
    name: "Website chat",
    description: "Chat with visitors on your website.",
    action: "Connect",
    path: "/dashboard/settings/chatbot",
    icon: MessagesSquare,
    tile: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  },
];

type TProps = {
  skipped: TChannel["id"][];
  onToggleSkip: (id: TChannel["id"]) => void;
  onConnect: (channel: TChannel) => void;
  /** Channel being opened (spinner), or null. */
  connecting: TChannel["id"] | null;
};

export const ChannelsStep = ({ skipped, onToggleSkip, onConnect, connecting }: TProps) => (
  <div className="flex flex-col gap-[22px]">
    <StepHeading section="Channels" overline="Step 4 of 4" title="Connect channels" description="Choose where you’ll talk to customers. You can skip any channel for now." icon={Plug} />
    <ul className={CARD_GRID}>
      {CHANNELS.map((channel) => {
        const { id, name, description, action, icon: Icon, tile } = channel;
        const isSkipped = skipped.includes(id);
        return (
          <li key={id} className={cn("flex flex-col gap-3 rounded-[14px] border border-ky-border bg-ky-bg-surface p-4 transition-opacity", isSkipped && "opacity-60")}>
            <div className="flex items-center gap-3">
              <span aria-hidden className={cn("flex size-9 shrink-0 items-center justify-center rounded-ky-md", tile)}>
                <Icon className="size-[18px]" />
              </span>
              <div className="flex min-w-0 flex-col gap-[3px]">
                <p className="text-sm font-medium leading-5 text-ky-text">{name}</p>
                <p className="text-xs leading-4 text-ky-text-secondary">{isSkipped ? "Skipped. You can connect it later in Settings." : description}</p>
              </div>
            </div>
            <div className="flex items-center gap-3.5">
              <AuthOutlineButton className="w-auto px-4" disabled={!!connecting} onClick={() => onConnect(channel)} aria-label={`${action}: ${name}`}>
                {connecting === id && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {action}
              </AuthOutlineButton>
              <button
                type="button"
                onClick={() => onToggleSkip(id)}
                disabled={!!connecting}
                aria-pressed={isSkipped}
                aria-label={isSkipped ? `Undo skip: ${name}` : `Skip ${name} for now`}
                className="rounded-ky-sm text-xs leading-4 text-ky-primary-hover hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring disabled:opacity-60"
              >
                {isSkipped ? "Undo" : "Skip for now"}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  </div>
);
