import type { THeader } from "@/components/chatFlowEditior/types/types";
import { getDocumentMeta } from "@/components/chatFlowEditior/utils/getDocumentMeta";
import { Download, ExternalLink, Reply } from "lucide-react";
import { Link } from "react-router-dom";
import type { TMessage } from "../../types/message.type";
import { ChatImage } from "./media/ChatImage";
import { ChatVideoThumb } from "./media/ChatVideoThumb";

type TInteractiveButtonMessage = {
  message: TMessage;
  wrapperClass?: string;
  commonClass?: string;
  theme?: {
    backgroundColor?: string;
    color?: string;
  };
  isBot?: boolean;
  onButtonClick?: ({
    id,
    title,
  }: {
    id: string;
    title: string;
    messageId: string;
  }) => void;
};
const InteractiveButtonMessage = ({
  message,
  onButtonClick,
}: TInteractiveButtonMessage) => {
  const interactive =
    message?.type === "interactive" && message?.interactive?.type === "button"
      ? message?.interactive
      : null;

  if (!interactive) return null;

  // const isIncoming = message.from === "user";

  const { header, body, footer, action } = interactive;

  /** ---------- HEADER ---------- */
  const renderHeader = (header: THeader) => {
    if (!header) return null;
    const { type, text, image, video, document } = header;

    switch (type) {
      case "image":
        return image?.link ? <ChatImage src={image.link} ratio={1.91} className="w-full" /> : null;

      case "video":
        return video?.link ? <ChatVideoThumb src={video.link} ratio={16 / 9} className="w-full" /> : null;

      case "document": {
        const doc = getDocumentMeta({
          fileName: document?.link?.split("/").pop() || "Document",
        });
        const Icon = doc?.icon;

        const fileName = decodeURIComponent(
          document?.link?.split("/").pop() || "Document",
        );

        return (
          <div className="flex flex-col items-center justify-center gap-3 rounded-md bg-[var(--ky-chat-card)] p-2">
            <div
              style={{
                backgroundColor: doc?.badgeBg || "#ffffff",
                color: doc?.badgeText || "#000000",
              }}
              className="size-16 rounded-2xl flex items-center justify-center shadow-sm"
            >
              {Icon && <Icon className="size-5" />}
            </div>

            <div className="text-center space-y-1 px-4">
              <p className="text-sm font-medium">{doc?.label || "Document"}</p>

              <p className="max-w-[220px] text-xs break-words text-[var(--ky-chat-meta)]">
                {fileName}
              </p>
            </div>

            <a download href={document?.link} className="shrink-0">
              <Download className="size-5 text-[var(--ky-chat-link)]" />
            </a>
          </div>
        );
      }
      case "text":
      default:
        return text ? (
          <div className="text-sm font-semibold">{text}</div>
        ) : null;
    }
  };

  /** ---------- BUTTONS ---------- */
  const renderButtons = () => {
    // if (type !== "button" || !Array.isArray(action?.buttons)) return null;
    const buttons = action && "buttons" in action ? action.buttons : null;
    const urlButton =
      action && "parameters" in action ? action.parameters : null;

    return (
      <div className="-mx-2.5 mt-1.5 flex flex-col divide-y divide-[var(--ky-chat-border)] border-t border-[var(--ky-chat-border)]">
        {buttons &&
          buttons?.length > 0 &&
          buttons.map((b, i: number) => {
            const reply = b.type === "reply" ? b.reply : null;
            if (!reply) return null;
            return (
              <button
                key={reply.id || i}
                type="button"
                onClick={() =>
                  onButtonClick?.({
                    id: reply.id,
                    title: reply.title,
                    messageId: message?.messageId,
                  })
                }
                className="flex cursor-pointer items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-[var(--ky-chat-link)]"
              >
                <Reply className="size-4" aria-hidden />
                {reply.title}
              </button>
            );
          })}

        {urlButton && (
          <Link
            className="flex cursor-pointer items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-[var(--ky-chat-link)] hover:bg-[var(--ky-chat-card)]"
            to={urlButton?.url}
            target="_blank"
          >
            <ExternalLink className="size-4" aria-hidden /> {urlButton?.display_text}
          </Link>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-[min(330px,68vw)]">
      {/* Header */}
      {header && (
        <div className="overflow-x-hidden">{renderHeader(header)}</div>
      )}

      {/* Body + footer */}
      {(body?.text || footer?.text) && (
        <div className="space-y-1 pt-1">
          {body?.text && <p className="whitespace-pre-wrap">{body.text}</p>}
          {footer?.text && <p className="text-xs text-[var(--ky-chat-meta)]">{footer.text}</p>}
        </div>
      )}

      {/* Buttons */}
      {renderButtons()}
    </div>
  );
};

export default InteractiveButtonMessage;
