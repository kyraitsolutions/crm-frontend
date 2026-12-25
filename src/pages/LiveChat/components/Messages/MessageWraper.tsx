import { AlertCircle, Bot, Check, CheckCheck, Clock3, ExternalLink, RotateCw } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { formatTime } from "@/utils/date-utils";

/**
 * A chat bubble in WhatsApp's look: customer on the left (white / dark grey), the team on the
 * right (green), a small tail on the top corner, a hairline border, time and delivery ticks.
 * A failed send keeps the bubble and adds a red box with the reason (links shortened) and Retry.
 */

interface MessageWraperProps {
  children: ReactNode;
  isIncoming: boolean;
  fromBot?: boolean;
  timestamp?: string;
  status?: string;
  error?: { code?: number; title?: string; message?: string; details?: string };
  onRetry?: () => Promise<void> | void;
  /**
   * default: text bubble. media: photo / video / map / file with a thin frame like WhatsApp
   * (with `timeOverlay`, the time sits on the photo when there is no caption). bare: a sticker,
   * no bubble behind it.
   */
  layout?: "default" | "media" | "bare";
  timeOverlay?: boolean;
}

const STATUS_LABEL: Record<string, string> = { pending: "Sending", queued: "Sending", sent: "Sent", delivered: "Delivered", read: "Read", failed: "Not sent" };

const URL_RE = /(https?:\/\/[^\s<>"']+)/g;

/** A readable name for a link in an error ("Meta Business settings" instead of a 200-character URL). */
export const linkLabel = (url: string) => {
  try {
    const { hostname } = new URL(url);
    if (/(^|\.)(facebook|meta)\.com$/.test(hostname) && /business|billing/i.test(url)) return "Meta Business settings";
    return hostname.replace(/^www\./, "");
  } catch {
    return "link";
  }
};

/** The error text with URLs turned into short links. Trailing punctuation stays text. */
export function ErrorText({ text }: { text: string }) {
  const parts = text.replace(/^[·\s]+/, "").split(URL_RE);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        const [, url, tail] = part.match(/^(.*?)([.,;:)]*)$/) ?? [part, part, ""];
        return (
          <Fragment key={i}>
            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-semibold underline underline-offset-2">
              {linkLabel(url)}
              <ExternalLink className="size-3" aria-hidden />
            </a>
            {tail}
          </Fragment>
        );
      })}
    </>
  );
}

const MessageWrapper = ({ children, isIncoming, fromBot, timestamp, status, error, onRetry, layout = "default", timeOverlay = false }: MessageWraperProps) => {
  const bare = layout === "bare";
  const media = layout === "media";
  const overlay = (media && timeOverlay) || bare;
  const [retrying, setRetrying] = useState(false);
  const failed = !isIncoming && status === "failed";
  const reason = error?.details || error?.message;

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
        return <CheckCheck className="size-3.5 !text-[var(--ky-chat-read)]" aria-label={label} />;
      case "failed":
        return <AlertCircle className="size-3.5 text-[var(--ky-chat-failed-text)]" aria-label={label} />;
      default:
        return null;
    }
  };

  return (
    <div className={cn("flex min-w-0", isIncoming ? "justify-start pl-2" : "justify-end pr-2")}>
      <div
        className={cn(
          "ky-chat-bubble relative w-fit max-w-[min(85%,560px)] text-sm leading-[1.45] text-[var(--ky-chat-text)] [overflow-wrap:anywhere]",
          bare
            ? "pb-1"
            : cn(
                "min-w-[88px] rounded-lg border border-[var(--ky-chat-border)] shadow-[var(--ky-chat-shadow)]",
                media ? "p-1" : "px-2.5 pt-1.5 pb-1",
                isIncoming ? "rounded-tl-none bg-[var(--ky-chat-in)]" : "ky-chat-out-bubble rounded-tr-none bg-[var(--ky-chat-out)]",
              ),
        )}
      >
        {/* Tail on the top corner, like WhatsApp. */}
        {!bare && (
          <span
            aria-hidden
            className={cn("absolute -top-px size-2", isIncoming ? "-left-2 bg-[var(--ky-chat-in)]" : "-right-2 bg-[var(--ky-chat-out)]")}
            style={{ clipPath: isIncoming ? "polygon(0 0, 100% 0, 100% 100%)" : "polygon(0 0, 100% 0, 0 100%)" }}
          />
        )}
        {fromBot && !isIncoming && (
          <span className="mb-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ky-chat-meta)]">
            <Bot className="size-3" aria-hidden /> Bot
          </span>
        )}
        {children}

        {failed && (
          <div role="alert" className="mt-1.5 flex gap-2 rounded-md bg-[var(--ky-chat-failed)] px-2.5 py-2 text-xs leading-[1.45] text-[var(--ky-chat-failed-text)]">
            <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
            <div className="min-w-0">
              <p className="font-semibold">Message not sent</p>
              {reason && (
                <p className="mt-0.5">
                  <ErrorText text={reason} />
                </p>
              )}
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
                  className="mt-1 inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline disabled:opacity-60"
                >
                  <RotateCw className={cn("size-3", retrying && "animate-spin")} aria-hidden /> Retry
                </button>
              )}
            </div>
          </div>
        )}

        {timestamp &&
          (overlay ? (
            // On the photo (or under a sticker): a dark pill, white text, like WhatsApp.
            <span
              className={cn(
                "pointer-events-none flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] text-white [&_svg]:text-white",
                bare ? "mt-1 ml-auto w-fit bg-black/45" : "absolute right-2.5 bottom-2.5 bg-black/45",
                failed && !bare && "bottom-auto top-2.5",
              )}
            >
              {formatTime(timestamp)}
              {tick()}
            </span>
          ) : (
            <span className={cn("mt-0.5 flex items-center justify-end gap-1 text-[11px] text-[var(--ky-chat-meta)]", media && "px-1.5")}>
              {formatTime(timestamp)}
              {tick()}
            </span>
          ))}
      </div>
    </div>
  );
};

export default MessageWrapper;
