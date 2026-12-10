import { ExternalLink, FileSpreadsheet, FileText, Presentation } from "lucide-react";
import { cn } from "@/lib/utils";
import { extensionOf, formatBytes, isPdf, type TCannedMediaKind } from "../../utils/canned-media";

const DOC_ICON: Record<string, typeof FileText> = { xls: FileSpreadsheet, xlsx: FileSpreadsheet, ppt: Presentation, pptx: Presentation };

/** Shows a saved-reply file the way it will look: picture, playable video / audio, PDF pages, or a document card. */
export function CannedMediaPreview({
  kind,
  url,
  fileName,
  mimeType,
  size,
  compact = false,
  className,
}: {
  kind: TCannedMediaKind;
  url: string;
  fileName?: string | null;
  mimeType?: string | null;
  size?: number | null;
  compact?: boolean;
  className?: string;
}) {
  const name = fileName || "Attached file";
  if (kind === "image") {
    return <img src={url} alt={name} className={cn("w-full rounded-xl bg-[var(--ky-bg-surface-sunken)] object-contain", compact ? "max-h-48" : "max-h-80", className)} />;
  }
  if (kind === "video") {
    return (
      <video controls preload="metadata" src={url} className={cn("w-full rounded-xl bg-black", compact ? "max-h-48" : "max-h-80", className)}>
        <track kind="captions" />
      </video>
    );
  }
  if (kind === "audio") {
    return (
      <div className={cn("rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3", className)}>
        <audio controls preload="metadata" src={url} className="w-full" aria-label={name} />
        <p className="mt-1.5 truncate text-xs text-[var(--ky-text-secondary)]">{name}</p>
      </div>
    );
  }
  const Icon = DOC_ICON[extensionOf(name)] ?? FileText;
  return (
    <div className={cn("overflow-hidden rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]", className)}>
      {!compact && isPdf(mimeType, name) && <iframe src={`${url}#toolbar=0&view=FitH`} title={`Preview of ${name}`} className="h-80 w-full border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)]" />}
      <div className="flex items-center gap-3 p-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-[var(--ky-text)]">{name}</p>
          <p className="text-xs uppercase text-[var(--ky-text-secondary)]">
            {extensionOf(name) || "file"}
            {size ? ` · ${formatBytes(size)}` : ""}
          </p>
        </div>
        {!url.startsWith("blob:") && (
          <a href={url} target="_blank" rel="noreferrer" aria-label={`Open ${name}`} title="Open" className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
            <ExternalLink className="size-4" aria-hidden />
          </a>
        )}
      </div>
    </div>
  );
}
