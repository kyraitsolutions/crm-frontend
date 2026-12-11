import { ChevronDown, Download, ExternalLink, FileSpreadsheet, FileText, Film, Image, Loader2, Mic, Paperclip, Presentation, Trash2, Upload, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { KyraButton } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WORKSPACE_DIALOG } from "@/components/workspace/workspace-editor";
import { cn } from "@/lib/utils";
import { api, ToastMessageService } from "@/services";
import type { ApiError } from "@/types";
import { timeAgo } from "@/utils/date.utils";
import { mediaLibraryApi, type TMediaItem, type TMediaListKind, type TStorageSummary } from "../services/storage.service";

// Settings › Data › Storage › Media files: each kind opens a list of its files. A file opens in
// a preview (photo, video player, audio player, PDF / text inline, other documents with Open),
// can be deleted to free space, and new files can be uploaded. Uploads are checked here (type,
// size) and again by the server, which also checks the file's content before keeping it.

const toast = new ToastMessageService();
const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
const MB = 1024 * 1024;

export const KIND_ICON: Record<string, LucideIcon> = { image: Image, video: Film, audio: Mic, document: FileText, emailAttachment: Paperclip };

/** What can be uploaded, by kind (same lists and limits as the server). */
export const UPLOAD_RULES: { kind: TMediaListKind; label: string; maxSize: number; types: Record<string, string> }[] = [
  { kind: "image", label: "Photos (JPG, PNG, WebP) up to 5 MB", maxSize: 5 * MB, types: { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" } },
  { kind: "video", label: "Videos (MP4, 3GP, WebM, MOV) up to 100 MB", maxSize: 100 * MB, types: { mp4: "video/mp4", "3gp": "video/3gpp", webm: "video/webm", mov: "video/quicktime" } },
  { kind: "audio", label: "Audio (MP3, M4A, AAC, OGG, AMR, WAV) up to 16 MB", maxSize: 16 * MB, types: { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", opus: "audio/ogg", amr: "audio/amr", wav: "audio/wav" } },
  {
    kind: "document",
    label: "Documents (PDF, Word, Excel, PowerPoint, text) up to 100 MB",
    maxSize: 100 * MB,
    types: {
      pdf: "application/pdf",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ppt: "application/vnd.ms-powerpoint",
      pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      txt: "text/plain",
    },
  },
];
const ACCEPT = UPLOAD_RULES.flatMap((r) => Object.keys(r.types).map((ext) => `.${ext}`)).join(",");

/** The MIME type to upload with (from the extension, which browsers report more reliably), its kind and limit; or why it can't be uploaded. */
export function checkUpload(file: { name: string; size: number }): { ok: true; mimeType: string; kind: TMediaListKind } | { ok: false; reason: string } {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const rule = UPLOAD_RULES.find((r) => ext in r.types);
  if (!rule) return { ok: false, reason: `${file.name}: this file type can't be uploaded.` };
  if (file.size <= 0) return { ok: false, reason: `${file.name} is empty.` };
  if (file.size > rule.maxSize) return { ok: false, reason: `${file.name} is too large. ${rule.label}.` };
  return { ok: true, mimeType: rule.types[ext], kind: rule.kind };
}

export const formatSize = (bytes?: number | null) => {
  if (!bytes) return "Size unknown";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  if (bytes < 1024 * MB) return `${(bytes / MB).toFixed(bytes < 100 * MB ? 1 : 0)} MB`;
  return `${(bytes / 1024 / MB).toFixed(1)} GB`;
};

/** "PDF", "Word document", … from the MIME type or the name. */
export function docType(item: Pick<TMediaItem, "mimeType" | "name">) {
  const mime = item.mimeType ?? "";
  const ext = item.name.split(".").pop()?.toLowerCase() ?? "";
  if (mime.includes("pdf") || ext === "pdf") return { label: "PDF", icon: FileText, inline: true };
  if (mime.startsWith("image/")) return { label: "Photo", icon: Image, inline: true };
  if (mime.startsWith("video/")) return { label: "Video", icon: Film, inline: true };
  if (mime.startsWith("audio/")) return { label: "Audio", icon: Mic, inline: true };
  if (mime === "text/plain" || ext === "txt") return { label: "Text file", icon: FileText, inline: true };
  if (mime.includes("word") || ["doc", "docx"].includes(ext)) return { label: "Word document", icon: FileText, inline: false };
  if (mime.includes("sheet") || mime.includes("excel") || ["xls", "xlsx", "csv"].includes(ext)) return { label: "Excel spreadsheet", icon: FileSpreadsheet, inline: false };
  if (mime.includes("presentation") || mime.includes("powerpoint") || ["ppt", "pptx"].includes(ext)) return { label: "PowerPoint", icon: Presentation, inline: false };
  return { label: "Document", icon: FileText, inline: false };
}

export const fileUrl = (item: TMediaItem) => item.url || (item.proxyPath ? `${api.getBaseUrl()}${item.proxyPath}` : "");

/** What a preview shows: "image" | "video" | "audio" | "frame" (PDF, text) | "card" (open in a new tab). */
export function previewMode(item: TMediaItem): "image" | "video" | "audio" | "frame" | "card" {
  const mime = item.mimeType ?? "";
  if (item.kind === "image" || mime.startsWith("image/")) return "image";
  if (item.kind === "video" || mime.startsWith("video/")) return "video";
  if (item.kind === "audio" || mime.startsWith("audio/")) return "audio";
  return docType(item).inline ? "frame" : "card";
}

const sourceLabel = (item: TMediaItem) =>
  item.source === "upload" ? "Uploaded" : item.source === "email" ? `Email${item.subject ? ` · ${item.subject}` : ""}` : `WhatsApp · ${item.direction === "received" ? "received" : "sent"}`;

/** PUT to S3 with progress. */
function putFile(url: string, file: File, contentType: string, onProgress: (pct: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed")));
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.send(file);
  });
}

/** A photo thumbnail; files WhatsApp no longer serves show an icon instead of a broken image. */
function Thumb({ url, Icon }: { url: string; Icon: LucideIcon }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="flex flex-col items-center gap-1 px-2 text-center">
        <Icon className="size-6" aria-hidden />
        <span className="text-[10px] leading-tight">Preview unavailable</span>
      </span>
    );
  }
  return <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} className="size-full object-cover" />;
}

function Unavailable({ item }: { item: TMediaItem }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 p-10 text-center">
      <p className="text-sm font-medium text-[var(--ky-text)]">This file is no longer available</p>
      <p className="max-w-sm text-xs text-[var(--ky-text-secondary)]">
        {item.source === "whatsapp"
          ? "WhatsApp keeps chat media for a limited time and has dropped this one. You can delete it here to clear it from the list."
          : "It may have been deleted from storage. You can delete it here to clear it from the list."}
      </p>
    </div>
  );
}

function Preview({ item, onClose }: { item: TMediaItem | null; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [item?.id]);
  if (!item) return null;
  const url = fileUrl(item);
  const mode = previewMode(item);
  const type = docType(item);
  const TypeIcon = type.icon;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn(WORKSPACE_DIALOG, "sm:max-w-3xl")}>
        <DialogHeader>
          <DialogTitle className="truncate pr-8">{item.name}</DialogTitle>
          <DialogDescription>
            {type.label} · {formatSize(item.size)} · {sourceLabel(item)} · {timeAgo(item.createdAt)}
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 grid place-items-center overflow-hidden rounded-xl bg-[var(--ky-bg-surface-sunken)]">
          {!url || failed ? (
            <Unavailable item={item} />
          ) : mode === "image" ? (
            <img src={url} alt={item.name} onError={() => setFailed(true)} className="max-h-[65vh] w-auto max-w-full object-contain" />
          ) : mode === "video" ? (
            <video src={url} controls autoPlay onError={() => setFailed(true)} className="max-h-[65vh] w-full bg-black" aria-label={item.name} />
          ) : mode === "audio" ? (
            <div className="flex w-full flex-col items-center gap-4 p-8">
              <span className="grid size-14 place-items-center rounded-2xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
                <Mic className="size-6" aria-hidden />
              </span>
              <audio src={url} controls autoPlay onError={() => setFailed(true)} className="w-full max-w-md" aria-label={item.name} />
            </div>
          ) : mode === "frame" ? (
            <iframe src={url} title={item.name} className="h-[65vh] w-full border-0 bg-white" />
          ) : (
            <div className="flex flex-col items-center gap-3 p-10 text-center">
              <span className="grid size-14 place-items-center rounded-2xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
                <TypeIcon className="size-6" aria-hidden />
              </span>
              <p className="text-sm font-medium text-[var(--ky-text)]">{type.label}</p>
              <p className="max-w-sm text-xs text-[var(--ky-text-secondary)]">Browsers can't show this type here. Open it to view it in a new tab, or download it.</p>
            </div>
          )}
        </div>
        <DialogFooter className="mt-3 gap-2">
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--ky-border)] px-3 text-sm font-medium text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]"
            >
              {mode === "card" ? <Download className="size-4" aria-hidden /> : <ExternalLink className="size-4" aria-hidden />}
              {mode === "card" ? "Open / download" : "Open in new tab"}
            </a>
          )}
          <KyraButton variant="secondary" onClick={onClose}>
            Close
          </KyraButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function KindFiles({ accountId, kind, canEdit, version, onOpen, onDelete }: { accountId: string; kind: TMediaListKind; canEdit: boolean; version: number; onOpen: (item: TMediaItem) => void; onDelete: (item: TMediaItem) => void }) {
  const [items, setItems] = useState<TMediaItem[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [more, setMore] = useState(false);

  const load = useCallback(
    async (before?: string | null) => {
      try {
        const page = await mediaLibraryApi.list(accountId, kind, before);
        setItems((prev) => (before ? [...prev, ...page.docs] : page.docs));
        setNext(page.nextBefore);
        setStatus("ready");
      } catch {
        setStatus((s) => (before ? s : "error"));
        if (before) toast.error("Couldn't load more files.");
      }
    },
    [accountId, kind],
  );

  useEffect(() => {
    void load();
  }, [load, version]);

  if (status === "loading") {
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] p-4" aria-busy="true" aria-label="Loading files">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="aspect-[4/5] animate-pulse rounded-xl bg-[var(--ky-bg-surface-sunken)]" />
        ))}
      </div>
    );
  }
  if (status === "error") {
    return (
      <p role="alert" className="p-4 text-sm text-[var(--ky-text-secondary)]">
        Couldn't load these files.{" "}
        <button type="button" className="font-semibold text-[var(--ky-primary-text)]" onClick={() => void load()}>
          Try again
        </button>
      </p>
    );
  }
  if (!items.length) return <p className="p-4 text-sm text-[var(--ky-text-secondary)]">No files here yet.</p>;

  return (
    <div className="p-4">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]" aria-label="Files">
        {items.map((item) => {
          const type = docType(item);
          const Icon = KIND_ICON[item.kind] === Paperclip ? type.icon : (KIND_ICON[item.kind] ?? FileText);
          const url = fileUrl(item);
          return (
            <li key={item.id} className="group relative overflow-hidden rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]">
              <button type="button" onClick={() => onOpen(item)} className="block w-full text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]" aria-label={`View ${item.name}`}>
                <span className="grid aspect-[4/3] place-items-center overflow-hidden bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
                  {item.kind === "image" && url ? <Thumb url={url} Icon={Icon} /> : <Icon className="size-7" aria-hidden />}
                </span>
                <span className="block px-2.5 pt-2 pb-2.5">
                  <span className="block truncate text-xs font-medium text-[var(--ky-text)]" title={item.name}>
                    {item.name}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-[var(--ky-text-secondary)]">
                    {item.size ? `${formatSize(item.size)} · ` : ""}
                    {timeAgo(item.createdAt)}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-[var(--ky-text-secondary)]">{sourceLabel(item)}</span>
                </span>
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  aria-label={`Delete ${item.name}`}
                  title="Delete"
                  className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-lg bg-[var(--ky-bg-surface)]/90 text-[var(--ky-danger)] shadow-sm outline-none hover:bg-[var(--ky-danger-bg)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {next && (
        <div className="mt-3 flex justify-center">
          <KyraButton
            variant="secondary"
            size="sm"
            loading={more}
            loadingText="Loading…"
            onClick={async () => {
              setMore(true);
              await load(next);
              setMore(false);
            }}
          >
            Load more
          </KyraButton>
        </div>
      )}
    </div>
  );
}

export function MediaLibrary({ accountId, media, canEdit, onChanged }: { accountId: string; media: NonNullable<TStorageSummary["media"]>; canEdit: boolean; onChanged: () => void }) {
  const [open, setOpen] = useState<TMediaListKind | null>(null);
  const [preview, setPreview] = useState<TMediaItem | null>(null);
  const [toDelete, setToDelete] = useState<TMediaItem | null>(null);
  const [deleting, setDeleting] = useState<false | "bin" | "forever">(false);
  const [upload, setUpload] = useState<{ name: string; pct: number; step: "uploading" | "checking" } | null>(null);
  const [version, setVersion] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const largest = Math.max(1, ...media.kinds.map((k) => k.bytes));
  const unsized = media.kinds.reduce((sum, k) => sum + (k.count - k.withSize), 0);

  const refresh = () => {
    setVersion((v) => v + 1);
    onChanged();
  };

  const remove = async (permanent: boolean) => {
    if (!toDelete) return;
    setDeleting(permanent ? "forever" : "bin");
    try {
      await mediaLibraryApi.remove(accountId, toDelete.id, permanent);
      toast.success(permanent ? `${toDelete.name} deleted forever` : `${toDelete.name} moved to the recycle bin`);
      setToDelete(null);
      refresh();
    } catch (e) {
      toast.apiError((e as ApiError)?.message || "Couldn't delete. Try again.");
    } finally {
      setDeleting(false);
    }
  };

  const startUpload = async (files: FileList | null) => {
    for (const file of Array.from(files ?? [])) {
      const check = checkUpload(file);
      if (!check.ok) {
        toast.error(check.reason);
        continue;
      }
      setUpload({ name: file.name, pct: 0, step: "uploading" });
      try {
        const ticket = await mediaLibraryApi.uploadUrl(accountId, { fileName: file.name, mimeType: check.mimeType, fileSize: file.size });
        await putFile(ticket.uploadUrl, file, ticket.contentType, (pct) => setUpload({ name: file.name, pct, step: "uploading" }));
        setUpload({ name: file.name, pct: 100, step: "checking" });
        await mediaLibraryApi.confirm(accountId, ticket.key, file.name);
        toast.success(`${file.name} uploaded`);
        setOpen(check.kind);
        refresh();
      } catch (e) {
        toast.apiError((e as ApiError)?.message || `Couldn't upload ${file.name}. Try again.`);
      }
    }
    setUpload(null);
    if (input.current) input.current.value = "";
  };

  return (
    <section aria-labelledby="storage-media" className={cn(CARD, "mt-6 overflow-hidden")}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ky-border)] px-4 py-3 sm:px-5">
        <div>
          <h2 id="storage-media" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
            <Image className="size-[18px] text-[var(--ky-primary-text)]" aria-hidden /> Media files
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ky-text-secondary)] tabular-nums">
            {media.totals.files.toLocaleString()} files · {formatSize(media.totals.bytes)}
          </p>
        </div>
        {canEdit && (
          <>
            <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" id="media-upload" onChange={(e) => void startUpload(e.target.files)} />
            <KyraButton size="sm" onClick={() => input.current?.click()} disabled={Boolean(upload)}>
              <Upload className="size-4" aria-hidden /> Upload files
            </KyraButton>
          </>
        )}
      </div>

      {upload && (
        <div className="border-b border-[var(--ky-border)] px-4 py-3 sm:px-5" role="status" aria-live="polite">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-2 text-[var(--ky-text)]">
              <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />
              <span className="truncate">{upload.step === "checking" ? `Checking ${upload.name}…` : `Uploading ${upload.name}…`}</span>
            </span>
            <span className="text-[var(--ky-text-secondary)] tabular-nums">{upload.pct}%</span>
          </div>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]" aria-hidden>
            <span className="block h-full rounded-full bg-[var(--ky-primary)] transition-[width]" style={{ width: `${upload.pct}%` }} />
          </span>
        </div>
      )}

      <ul className="divide-y divide-[var(--ky-border)]" aria-label="Media files by type">
        {media.kinds.map((kind) => {
          const Icon = KIND_ICON[kind.key] ?? FileText;
          const expanded = open === kind.key;
          const panel = `media-${kind.key}`;
          return (
            <li key={kind.key}>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={panel}
                onClick={() => setOpen(expanded ? null : (kind.key as TMediaListKind))}
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 text-left outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] focus-visible:ring-inset sm:px-5"
              >
                <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
                  <Icon className="size-4" />
                </span>
                <span className="truncate text-sm font-medium text-[var(--ky-text)]">{kind.label}</span>
                <span className="text-sm text-[var(--ky-text)] tabular-nums">
                  {kind.count.toLocaleString()} <span className="sr-only">files</span>
                </span>
                <span className="w-16 text-right text-xs text-[var(--ky-text-secondary)] tabular-nums">{formatSize(kind.bytes || null).replace("Size unknown", "0 KB")}</span>
                <ChevronDown className={cn("size-4 text-[var(--ky-text-secondary)] transition-transform", expanded && "rotate-180")} aria-hidden />
                <span className="col-span-3 col-start-2 h-1.5 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]" aria-hidden>
                  <span className="block h-full rounded-full bg-[var(--ky-primary)]" style={{ width: `${Math.max(kind.bytes ? 2 : 0, Math.round((kind.bytes / largest) * 100))}%` }} />
                </span>
              </button>
              {expanded && (
                <div id={panel} className="border-t border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)]/40">
                  <KindFiles accountId={accountId} kind={kind.key as TMediaListKind} canEdit={canEdit} version={version} onOpen={setPreview} onDelete={setToDelete} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="border-t border-[var(--ky-border)] px-4 py-2.5 text-xs text-[var(--ky-text-secondary)] sm:px-5">
        Photos, videos, voice notes and documents from WhatsApp chats or uploaded here, and email attachments. Open a type to view or delete its files; deleted files wait in the recycle bin for 30 days.
        {unsized > 0 && ` ${unsized.toLocaleString()} older ${unsized === 1 ? "file has" : "files have"} no recorded size, so the total may be a little higher.`}
      </p>

      <Preview item={preview} onClose={() => setPreview(null)} />

      <Dialog open={Boolean(toDelete)} onOpenChange={(o) => !o && !deleting && setToDelete(null)}>
        <DialogContent className={WORKSPACE_DIALOG}>
          <DialogHeader>
            <DialogTitle>Delete {toDelete?.name}?</DialogTitle>
            <DialogDescription>
              Move it to the recycle bin: it's hidden right away and you can restore it for 30 days, then it's deleted for good. Or delete it forever now
              {toDelete?.source === "whatsapp" ? " (the chat message stays, marked as deleted)" : toDelete?.source === "email" ? " (it's taken off the sent email)" : ""}; that can't be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex-wrap gap-2">
            <KyraButton variant="ghost" onClick={() => setToDelete(null)} disabled={Boolean(deleting)}>
              Cancel
            </KyraButton>
            <KyraButton variant="danger" loading={deleting === "forever"} loadingText="Deleting…" disabled={Boolean(deleting)} onClick={() => void remove(true)}>
              Delete forever
            </KyraButton>
            <KyraButton loading={deleting === "bin"} loadingText="Moving…" disabled={Boolean(deleting)} onClick={() => void remove(false)}>
              <Trash2 className="size-4" aria-hidden /> Move to recycle bin
            </KyraButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
