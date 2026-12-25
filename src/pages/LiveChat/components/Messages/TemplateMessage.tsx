import { FileText, Phone, Reply, SquareArrowOutUpRight } from "lucide-react";

import { useAuthStore } from "@/stores";
import type { TMessage } from "../../types/message.type";
import { mediaSrc, type TMediaRef } from "../../utils/media.utils";
import { ChatImage } from "./media/ChatImage";
import { ChatVideoThumb } from "./media/ChatVideoThumb";

// A template message as WhatsApp shows it: header, body, footer in the bubble, buttons below a
// divider. Display only (the customer taps the buttons on their phone).

type TemplateComponent = {
  type: string;
  text?: string;
  format?: string;
  buttons?: Array<{ type: string; text: string; url?: string; phone_number?: string }>;
  parameters?: Array<{ type?: string; image?: TMediaRef; video?: TMediaRef; document?: TMediaRef }>;
};

const TemplateMessage = ({ message }: { message: TMessage }) => {
  const accountId = useAuthStore((state) => state.accountId);
  if (message.type !== "template") return null;

  const components = (message.template?.components as TemplateComponent[]) ?? [];
  const find = (type: string) => components.find((c) => c.type?.toUpperCase() === type);
  const header = find("HEADER");
  const body = find("BODY");
  const footer = find("FOOTER");
  const buttons = find("BUTTONS")?.buttons ?? [];
  const fallbackText = body?.text || (message as { body?: { text?: string } })?.body?.text || message.template?.name || "Template message";
  // Header photo / video / document sent with the template (its parameter holds the link).
  const headerParam = header?.parameters?.find((p) => p?.image || p?.video || p?.document);
  const headerMedia = headerParam?.image ? { kind: "image" as const, src: mediaSrc(accountId, headerParam.image) } : headerParam?.video ? { kind: "video" as const, src: mediaSrc(accountId, headerParam.video) } : headerParam?.document ? { kind: "document" as const, src: mediaSrc(accountId, headerParam.document), name: headerParam.document.filename } : null;
  const structured = Boolean(header?.text || body?.text || footer?.text || buttons.length || headerMedia);

  return (
    <div className="min-w-[200px] max-w-[min(330px,68vw)]">
      {structured ? (
        <>
          {headerMedia?.src && headerMedia.kind === "image" && <ChatImage src={headerMedia.src} ratio={1.91} className="-mx-1.5 -mt-0.5 mb-1.5 w-[calc(100%+12px)]" />}
          {headerMedia?.src && headerMedia.kind === "video" && <ChatVideoThumb src={headerMedia.src} ratio={16 / 9} className="-mx-1.5 -mt-0.5 mb-1.5 w-[calc(100%+12px)]" />}
          {headerMedia?.src && headerMedia.kind === "document" && (
            <a href={headerMedia.src} target="_blank" rel="noopener noreferrer" className="mb-1.5 flex items-center gap-2 rounded-md bg-[var(--ky-chat-card)] p-2 text-sm">
              <FileText className="size-5 shrink-0 text-[#E24B4A]" aria-hidden />
              <span className="truncate">{headerMedia.name || "Document"}</span>
            </a>
          )}
          {header?.text && <p className="font-semibold">{header.text}</p>}
          {body?.text && <p className="whitespace-pre-wrap">{body.text}</p>}
          {footer?.text && <p className="mt-1 text-xs text-[var(--ky-chat-meta)]">{footer.text}</p>}
        </>
      ) : (
        <>
          <p className="text-[11px] font-semibold tracking-wide text-[var(--ky-chat-meta)] uppercase">Template</p>
          <p className="whitespace-pre-wrap">{fallbackText}</p>
        </>
      )}
      {buttons.length > 0 && (
        <ul className="-mx-2.5 mt-1.5 border-t border-[var(--ky-chat-border)]" aria-label="Template buttons">
          {buttons.map((button, index) => {
            const kind = button.type?.toUpperCase();
            const Icon = kind === "URL" ? SquareArrowOutUpRight : kind === "PHONE_NUMBER" ? Phone : Reply;
            return (
              <li
                key={`${button.text}-${index}`}
                className="flex items-center justify-center gap-1.5 border-[var(--ky-chat-border)] px-3 py-2 text-sm font-medium text-[var(--ky-chat-link)] not-first:border-t"
              >
                <Icon className="size-4" aria-hidden />
                {button.text}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default TemplateMessage;
