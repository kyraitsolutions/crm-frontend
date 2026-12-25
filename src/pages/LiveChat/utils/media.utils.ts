import type { TMessage } from "../types/message.type";
import { getWhatsappMediaUrl } from "./getWhatsappMediaUrl";

/** A WhatsApp media object as stored on a message: Meta's id (served by our media proxy) or a link. */
export type TMediaRef = { id?: string; link?: string; caption?: string; mimetype?: string; mime_type?: string; filename?: string; size?: number } | undefined | null;

/** Where the browser loads a file from: the media proxy for Meta-held files, else the stored link. */
export const mediaSrc = (accountId: string | null | undefined, media: TMediaRef) => {
  if (!media) return "";
  if (media.id) return getWhatsappMediaUrl(String(accountId ?? ""), media.id);
  return media.link || "";
};

/** "1.2 MB", "820 KB". Empty for unknown sizes. */
export const formatBytes = (bytes?: number | null) => {
  if (!bytes || bytes <= 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** i;
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
};

/** "0:07", "12:30", "1:02:03". */
export const formatDuration = (seconds?: number | null) => {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds % 60);
  const m = Math.floor((seconds / 60) % 60);
  const h = Math.floor(seconds / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};

/** A photo or video the full-screen viewer can show. */
export type TViewerItem = { key: string; kind: "image" | "video"; src: string; caption?: string; at?: string; fromCustomer?: boolean };

const keyOf = (m: TMessage) => String(m.messageId || (m as { clientMessageId?: string }).clientMessageId || "");

/**
 * Every photo and video of the open chat, oldest first, so the viewer can step through them like
 * WhatsApp's media viewer. Files removed in Settings › Storage are left out.
 */
export function viewerItemsFromMessages(messages: TMessage[], accountId: string | null | undefined): TViewerItem[] {
  const items: TViewerItem[] = [];
  const sorted = [...messages].sort((a, b) => new Date(String(a.createdAt)).getTime() - new Date(String(b.createdAt)).getTime());
  for (const m of sorted) {
    const media = (m as { media?: { removedAt?: string; image?: TMediaRef; video?: TMediaRef } }).media;
    if (!media || media.removedAt) continue;
    if (m.type === "image" && media.image) {
      const src = mediaSrc(accountId, media.image);
      if (src) items.push({ key: keyOf(m), kind: "image", src, caption: media.image.caption, at: String(m.createdAt), fromCustomer: m.from === "user" });
    } else if (m.type === "video" && media.video) {
      const src = mediaSrc(accountId, media.video);
      if (src) items.push({ key: keyOf(m), kind: "video", src, caption: media.video.caption, at: String(m.createdAt), fromCustomer: m.from === "user" });
    }
  }
  return items;
}

/** Saves a file. Cross-origin links ignore the download attribute, so it is fetched first. */
export async function downloadFile(src: string, fileName: string) {
  try {
    const response = await fetch(src, { credentials: "omit" });
    if (!response.ok) throw new Error(String(response.status));
    const url = URL.createObjectURL(await response.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  } catch {
    window.open(src, "_blank", "noopener,noreferrer");
  }
}

/** A file name for a download: "photo-2026-12-25.jpg". */
export const fileNameFor = (kind: "image" | "video", at?: string) => {
  const day = at ? new Date(at) : new Date();
  const stamp = Number.isNaN(day.getTime()) ? "" : `-${day.toISOString().slice(0, 10)}`;
  return kind === "image" ? `photo${stamp}.jpg` : `video${stamp}.mp4`;
};
