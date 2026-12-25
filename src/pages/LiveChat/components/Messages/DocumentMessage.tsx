import { Download } from "lucide-react";

import { getDocumentMeta } from "@/components/chatFlowEditior/utils/getDocumentMeta";
import { useAuthStore } from "@/stores";
import type { TMessage } from "../../types/message.type";
import { downloadFile, formatBytes, mediaSrc } from "../../utils/media.utils";

const nameFromLink = (url?: string) => {
  if (!url) return "";
  try {
    return decodeURIComponent(new URL(url, window.location.href).pathname.split("/").pop() || "");
  } catch {
    return "";
  }
};

/** A file, like WhatsApp: type badge, name, "PDF · 1.2 MB", download; the card opens it in a new tab. */
const DocumentMessage = ({ message }: { message: TMessage }) => {
  const accountId = useAuthStore((state) => state.accountId);
  if (message.type !== "document") return null;

  const document = message.media?.document as (typeof message.media.document & { caption?: string; mime_type?: string }) | undefined;
  const src = mediaSrc(accountId, document);
  const fileName = document?.filename || nameFromLink(document?.link) || "Document";
  const mimeType = document?.mimetype || document?.mime_type || "";
  const meta = getDocumentMeta({ fileName, mimeType });
  const Icon = meta.icon;
  const details = [meta.label !== "FILE" ? meta.label : fileName.split(".").pop()?.toUpperCase(), formatBytes(document?.size)].filter(Boolean).join(" · ");

  return (
    <div className="w-[min(330px,68vw)] max-w-full">
      <div className="flex items-center gap-3 rounded-md bg-[var(--ky-chat-card)] p-2.5">
        <a href={src || undefined} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-[var(--ky-chat-link)]">
          <span className="grid size-10 shrink-0 place-items-center rounded-md" style={{ backgroundColor: meta.badgeBg, color: meta.badgeText || meta.iconColor }}>
            <Icon className="size-5" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="line-clamp-2 text-sm font-medium [overflow-wrap:anywhere]">{fileName}</span>
            {details && <span className="mt-0.5 block text-xs text-[var(--ky-chat-meta)]">{details}</span>}
          </span>
        </a>
        {src && (
          <button
            type="button"
            onClick={() => downloadFile(src, fileName)}
            aria-label={`Download ${fileName}`}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-[var(--ky-chat-border)] text-[var(--ky-chat-meta)] transition-colors hover:text-[var(--ky-chat-text)]"
          >
            <Download className="size-4" aria-hidden />
          </button>
        )}
      </div>
      {document?.caption && <p className="px-1 pt-1.5 whitespace-pre-wrap [overflow-wrap:anywhere]">{document.caption}</p>}
    </div>
  );
};

export default DocumentMessage;
