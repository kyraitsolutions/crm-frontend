import { AlertTriangle, Loader2, RefreshCw, Trash2, UploadCloud, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { mediaService } from "@/services/media.service";
import { uploadFileToS3WithPresignedUrl } from "@/utils/s3-upload.utils";
import { WA_BUTTON, WA_PRIMARY } from "../../settings/WhatsAppPageHeader";
import type { CannedMessageMedia } from "../../types/canned-message.type";
import { acceptFor, CANNED_MEDIA, checkCannedFile, formatBytes, type TCannedMediaKind } from "../../utils/canned-media";
import { CannedMediaPreview } from "./CannedMediaPreview";

interface CannedMediaUploaderProps {
  type: TCannedMediaKind;
  media: CannedMessageMedia;
  onChange: (media: CannedMessageMedia) => void;
  /** Tells the form an upload is running (so it can't be saved half way). */
  onBusyChange?: (busy: boolean) => void;
}

type Pending = { file: File; mime: string; previewUrl: string };

/**
 * Pick → check against WhatsApp's rules → preview and confirm → upload with progress.
 * Removing or replacing an uploaded file asks first.
 */
const CannedMediaUploader = ({ type, media, onChange, onBusyChange }: CannedMediaUploaderProps) => {
  const rule = CANNED_MEDIA[type];
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Free the local preview when it's no longer shown.
  useEffect(() => () => {
    if (pending) URL.revokeObjectURL(pending.previewUrl);
  }, [pending]);

  useEffect(() => onBusyChange?.(progress !== null), [progress, onBusyChange]);

  const choose = (file?: File | null) => {
    if (!file) return;
    setConfirmRemove(false);
    const check = checkCannedFile(type, file);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError(null);
    setPending({ file, mime: check.mime, previewUrl: URL.createObjectURL(file) });
  };

  const upload = async () => {
    if (!pending) return;
    setProgress(0);
    setError(null);
    try {
      const response = await mediaService.getMediaUploadPresignedUrl({ fileName: pending.file.name, mimeType: pending.mime, fileSize: pending.file.size, type: "template" });
      const doc = response.data?.doc;
      if (!doc?.uploadUrl || !doc?.fileUrl) throw new Error("Couldn't start the upload. Try again.");
      await uploadFileToS3WithPresignedUrl(doc.uploadUrl, pending.file, setProgress, doc.contentType || pending.mime);
      onChange({ url: doc.fileUrl, key: doc.key, fileName: pending.file.name, mimeType: pending.mime, size: pending.file.size });
      setPending(null);
    } catch (err) {
      setError((err as { message?: string })?.message || "Upload failed. Check your connection and try again.");
    } finally {
      setProgress(null);
    }
  };

  const picker = (
    <input
      ref={inputRef}
      type="file"
      hidden
      accept={acceptFor(type)}
      onChange={(e) => {
        choose(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  const errorBox = error && (
    <p role="alert" className="flex items-start gap-2 rounded-xl bg-[var(--ky-danger-bg)] px-3 py-2.5 text-sm text-[var(--ky-danger)]">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      {error}
    </p>
  );

  // 1. Picked, not uploaded: preview and confirm.
  if (pending) {
    const uploading = progress !== null;
    return (
      <div className="space-y-3 rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-4">
        <p className="text-sm font-medium text-[var(--ky-text)]">Upload this {rule.label.toLowerCase()}?</p>
        <CannedMediaPreview kind={type} url={pending.previewUrl} fileName={pending.file.name} mimeType={pending.mime} size={pending.file.size} />
        <p className="text-xs text-[var(--ky-text-secondary)]">
          {pending.file.name} · {formatBytes(pending.file.size)} · up to {formatBytes(rule.maxSize)} allowed
        </p>
        {uploading && (
          <div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ky-border)]" role="progressbar" aria-valuenow={progress ?? 0} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
              <div className="h-full rounded-full bg-[var(--ky-brand-solid)] transition-[width]" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1 text-xs tabular-nums text-[var(--ky-text-secondary)]">Uploading… {progress}%</p>
          </div>
        )}
        {errorBox}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void upload()} disabled={uploading} className={WA_PRIMARY}>
            {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UploadCloud className="size-4" aria-hidden />}
            {uploading ? "Uploading…" : "Yes, upload"}
          </button>
          <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading} className={WA_BUTTON}>
            Choose another
          </button>
          <button
            type="button"
            onClick={() => {
              setPending(null);
              setError(null);
            }}
            disabled={uploading}
            className={WA_BUTTON}
          >
            <X className="size-4" aria-hidden /> Cancel
          </button>
        </div>
        {picker}
      </div>
    );
  }

  // 2. Uploaded: preview, replace, remove (asks first).
  if (media?.url) {
    return (
      <div className="space-y-3 rounded-2xl border border-[var(--ky-border)] p-4">
        <CannedMediaPreview kind={type} url={media.url} fileName={media.fileName} mimeType={media.mimeType} size={media.size} />
        {errorBox}
        {confirmRemove ? (
          <div role="alertdialog" aria-label="Remove file" className="flex flex-col gap-3 rounded-xl bg-[var(--ky-danger-bg)] p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-[var(--ky-danger)]">Remove this {rule.label.toLowerCase()} from the reply?</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setConfirmRemove(false);
                }}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ky-danger)] px-3.5 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
              >
                Remove
              </button>
              <button type="button" onClick={() => setConfirmRemove(false)} className={WA_BUTTON}>
                Keep
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 truncate text-sm text-[var(--ky-text-secondary)]">
              {media.fileName || "Uploaded file"}
              {media.size ? ` · ${formatBytes(media.size)}` : ""}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => inputRef.current?.click()} className={WA_BUTTON}>
                <RefreshCw className="size-4" aria-hidden /> Replace
              </button>
              <button type="button" onClick={() => setConfirmRemove(true)} className={cn(WA_BUTTON, "text-[var(--ky-danger)]")}>
                <Trash2 className="size-4" aria-hidden /> Remove
              </button>
            </div>
          </div>
        )}
        {picker}
      </div>
    );
  }

  // 3. Empty: drop zone.
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          choose(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
          dragging ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)]" : "border-[var(--ky-border)] hover:border-[var(--ky-border-strong)] hover:bg-[var(--ky-bg-surface-sunken)]",
        )}
      >
        <UploadCloud className="mb-2 size-8 text-[var(--ky-text-secondary)]" aria-hidden />
        <span className="text-sm font-medium text-[var(--ky-text)]">Drop a {rule.label.toLowerCase() === "audio" ? "audio file" : rule.label.toLowerCase()} here, or click to choose</span>
        <span className="mt-1 text-xs text-[var(--ky-text-secondary)]">
          {rule.formats} · up to {formatBytes(rule.maxSize)}
        </span>
      </button>
      {rule.note && <p className="text-xs text-[var(--ky-text-secondary)]">{rule.note}</p>}
      {errorBox}
      {picker}
    </div>
  );
};

export default CannedMediaUploader;
