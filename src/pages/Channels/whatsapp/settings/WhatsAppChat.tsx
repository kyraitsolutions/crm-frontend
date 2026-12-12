import { CheckCheck } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

/** WhatsApp's own light colours: the chat looks the same in Kyra's light and dark themes. */
const WA_LIGHT = {
  "--ky-bg-surface": "#ffffff",
  "--ky-bg-surface-sunken": "#f0f2f5",
  "--ky-text": "#111b21",
  "--ky-text-secondary": "#667781",
  "--ky-border": "#e2e6e8",
} as CSSProperties;

/** Chat background with the "Today" chip (Figma N7 saved-reply previews). */
export function WhatsAppChatCanvas({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-wa-phone style={WA_LIGHT} className={cn("rounded-xl bg-[#efe7de] p-4 text-[#111b21]", className)}>
      <p className="mx-auto w-fit rounded-md bg-[#ffffffe6] px-2 py-0.5 text-[11px] text-[#54656f] shadow-sm">Today</p>
      <div className="mt-3">{children}</div>
    </div>
  );
}

/** A sent message: green bubble on the right, 9:41 AM and blue ticks. */
export function WhatsAppOutgoingBubble({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("ml-auto w-fit min-w-[9rem] max-w-[88%] rounded-lg rounded-tr-none bg-[#d9fdd3] p-2 shadow-sm", className)}>
      <div className="space-y-2">{children}</div>
      <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-[#667781]">
        9:41 AM <CheckCheck className="size-3.5 text-[#53bdeb]" aria-label="Read" />
      </p>
    </div>
  );
}
