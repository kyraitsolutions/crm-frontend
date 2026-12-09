import { AlertCircle, Bot, Check, CheckCheck, Clock3, RotateCw } from "lucide-react";
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { formatTime } from "@/utils/date-utils";

/**
 * A chat bubble (Figma "N6"): customer on the left in white, the team on the right in the
 * brand tint, with time and delivery ticks. A failed send says so, with Retry.
 */

interface MessageWraperProps {
  children: ReactNode;
  isIncoming: boolean;
  fromBot?: boolean;
  timestamp?: string;
  status?: string;
  error?: { code?: number; title?: string; message?: string; details?: string };
  onRetry?: () => Promise<void> | void;
}

const STATUS_LABEL: Record<string, string> = { pending: "Sending", queued: "Sending", sent: "Sent", delivered: "Delivered", read: "Read", failed: "Not sent" };

const MessageWrapper = ({ children, isIncoming, fromBot, timestamp, status, error, onRetry }: MessageWraperProps) => {
  const [retrying, setRetrying] = useState(false);
  const failed = !isIncoming && status === "failed";

  const tick = () => {
    if (isIncoming || !status) return null;
    const label = STATUS_LABEL[status] ?? status;
    switch (status) {
      case "pending":
      case "queued":
        return <Clock3 className="size-3.5" aria-label={label} />;
      case "sent":
        return <Check className="size-3.5" aria-label={label} />;
      case "delivered":
        return <CheckCheck className="size-3.5" aria-label={label} />;
      case "read":
        return <CheckCheck className="size-3.5 text-[#0ea5e9]" aria-label={label} />;
      case "failed":
        return <AlertCircle className="size-3.5 text-[var(--ky-chat-failed-text)]" aria-label={label} />;
      default:
        return null;
    }
  };

  return (
    <div className={cn("flex", isIncoming ? "justify-start" : "justify-end")}>
      <div
        className={cn(
          "w-fit min-w-[88px] max-w-[min(85%,520px)] rounded-2xl px-3 pb-1.5 pt-2.5 text-sm leading-relaxed text-[var(--ky-text)] shadow-[0_1px_1px_rgb(0_0_0/0.06)]",
          failed ? "bg-[var(--ky-chat-failed)]" : isIncoming ? "rounded-tl-md bg-[var(--ky-chat-in)]" : "rounded-tr-md bg-[var(--ky-chat-out)]",
        )}
      >
        {fromBot && !isIncoming && (
          <span className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ky-text-secondary)]">
            <Bot className="size-3" aria-hidden /> Bot
          </span>
        )}
        {children}

        {failed && (
          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-xs font-medium text-[var(--ky-chat-failed-text)]">
            Message not sent
            {(error?.details || error?.message) && <span className="font-normal opacity-90">· {error.details || error.message}</span>}
            {onRetry && (
              <button
                type="button"
                disabled={retrying}
                onClick={async () => {
                  setRetrying(true);
                  try {
                    await onRetry();
                  } finally {
                    setRetrying(false);
                  }
                }}
                className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline disabled:opacity-60"
              >
                · <RotateCw className={cn("size-3", retrying && "animate-spin")} /> Retry
              </button>
            )}
          </p>
        )}

        {timestamp && (
          <span className="mt-1 flex items-center justify-end gap-1 text-[11px] text-[var(--ky-text-secondary)]">
            {formatTime(timestamp)}
            {tick()}
          </span>
        )}
      </div>
    </div>
  );
};

export default MessageWrapper;
