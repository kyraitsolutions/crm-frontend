// What WhatsApp (Cloud API) accepts for each saved-reply media type. The backend checks the
// same list (canned.constant.ts › CANNED_MEDIA_RULES); a type WhatsApp refuses would only fail
// when an agent sends the reply.

export type TCannedMediaKind = "image" | "video" | "audio" | "document";

type Rule = { label: string; maxSize: number; mimeTypes: string[]; extensions: string[]; formats: string; note?: string };

const MB = 1024 * 1024;

export const CANNED_MEDIA: Record<TCannedMediaKind, Rule> = {
  image: { label: "Image", maxSize: 5 * MB, mimeTypes: ["image/jpeg", "image/png"], extensions: ["jpg", "jpeg", "png"], formats: "JPG, PNG" },
  video: {
    label: "Video",
    maxSize: 16 * MB,
    mimeTypes: ["video/mp4", "video/3gpp"],
    extensions: ["mp4", "3gp"],
    formats: "MP4, 3GP",
    note: "Use H.264 video with AAC sound; phones play these everywhere.",
  },
  audio: {
    label: "Audio",
    maxSize: 16 * MB,
    mimeTypes: ["audio/aac", "audio/amr", "audio/mpeg", "audio/mp4", "audio/ogg"],
    extensions: ["aac", "amr", "mp3", "m4a", "ogg", "opus"],
    formats: "MP3, M4A, AAC, AMR, OGG (Opus)",
  },
  document: {
    label: "Document",
    maxSize: 100 * MB,
    mimeTypes: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "text/plain",
    ],
    extensions: ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt"],
    formats: "PDF, Word, Excel, PowerPoint, TXT",
  },
};

/** Browsers name some types differently (or not at all); WhatsApp wants these. */
const BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  mp4: "video/mp4",
  "3gp": "video/3gpp",
  aac: "audio/aac",
  amr: "audio/amr",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
};
const ALIASES: Record<string, string> = { "audio/x-m4a": "audio/mp4", "audio/m4a": "audio/mp4", "audio/x-aac": "audio/aac", "audio/mp3": "audio/mpeg", "image/jpg": "image/jpeg", "audio/opus": "audio/ogg" };

export const extensionOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

/** The type to sign the upload with: the browser's type when WhatsApp knows it, else from the extension. */
export function resolveMime(file: Pick<File, "name" | "type">) {
  const raw = (file.type || "").split(";")[0].trim().toLowerCase();
  const type = ALIASES[raw] ?? raw;
  const all = Object.values(CANNED_MEDIA).flatMap((rule) => rule.mimeTypes);
  if (type && all.includes(type)) return type;
  return BY_EXTENSION[extensionOf(file.name)] ?? type;
}

export const acceptFor = (kind: TCannedMediaKind) => [...CANNED_MEDIA[kind].mimeTypes, ...CANNED_MEDIA[kind].extensions.map((ext) => `.${ext}`)].join(",");

export const formatBytes = (bytes?: number | null) => {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / MB).toLocaleString(undefined, { maximumFractionDigits: 1 })} MB`;
};

/** Can WhatsApp send this file as this kind? Returns the type to upload with, or why not. */
export function checkCannedFile(kind: TCannedMediaKind, file: Pick<File, "name" | "type" | "size">): { ok: true; mime: string } | { ok: false; error: string } {
  const rule = CANNED_MEDIA[kind];
  const mime = resolveMime(file);
  if (!rule.mimeTypes.includes(mime)) {
    return { ok: false, error: `WhatsApp can't send “${file.name}” as ${rule.label.toLowerCase() === "audio" ? "audio" : `a ${rule.label.toLowerCase()}`}. Use ${rule.formats}.` };
  }
  if (file.size > rule.maxSize) return { ok: false, error: `“${file.name}” is ${formatBytes(file.size)}. WhatsApp allows up to ${formatBytes(rule.maxSize)} for ${rule.label.toLowerCase()}.` };
  if (file.size === 0) return { ok: false, error: `“${file.name}” is empty.` };
  return { ok: true, mime };
}

export const isPdf = (mime?: string | null, name?: string | null) => mime === "application/pdf" || extensionOf(name ?? "") === "pdf";
