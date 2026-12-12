import { emailPlusApi } from "@/pages/EmailMarketing/services/email-plus.api";

export const INLINE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
export const INLINE_IMAGE_MAX = 2 * 1024 * 1024;

/** Why a picture can't go in an email, or null when it can. */
export function inlineImageProblem(file: File): string | null {
  if (!INLINE_IMAGE_TYPES.includes(file.type)) return "Pictures must be PNG, JPG, GIF or WebP.";
  if (file.size > INLINE_IMAGE_MAX) return "Pictures up to 2 MB. Make it smaller and try again.";
  return null;
}

/**
 * Uploads a picture to Kyra's file storage and returns its public address. Pictures are linked,
 * not attached, so every email client shows them in the body (the way Gmail inserts photos).
 */
export async function uploadInlineImage(accountId: string, file: File): Promise<string> {
  const problem = inlineImageProblem(file);
  if (problem) throw new Error(problem);
  const res = (await emailPlusApi.imageUploadUrl(accountId, { fileName: file.name, size: file.size })).data.doc;
  const put = await fetch(res.uploadUrl, { method: "PUT", headers: { "Content-Type": res.contentType }, body: file });
  if (!put.ok) throw new Error("The picture didn't upload. Try again.");
  return res.publicUrl;
}

/** Google Drive / Docs links only: those are what "Insert from Drive" accepts. */
export function isDriveUrl(raw: string): boolean {
  try {
    const url = new URL(raw.trim());
    return url.protocol === "https:" && ["drive.google.com", "docs.google.com"].includes(url.hostname);
  } catch {
    return false;
  }
}

/** http(s) and mailto links only. Adds https:// when the scheme is missing ("kyracrm.com"). */
export function normalizeLink(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(text)) return text;
  if (/^[^\s@:/]+@[^\s@]+\.[^\s@]+$/.test(text)) return `mailto:${text}`;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}
