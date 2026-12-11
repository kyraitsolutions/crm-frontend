import { ApiService } from "@/services";

export type TStorageModule = { key: string; label: string; group: string; count: number; approxBytes: number };
export type TMediaKind = { key: string; label: string; count: number; bytes: number; withSize: number };
export type TStorageSummary = {
  modules: TStorageModule[];
  totals: { records: number; approxBytes: number };
  /** Chat media and email attachments (absent from servers before Dec 2026). */
  media?: { kinds: TMediaKind[]; totals: { files: number; bytes: number } };
  recycleBin: number;
  updatedAt: string;
};

// GET /account/:accountId/storage (crm-backend services/storage.service.ts).
export class StorageService extends ApiService {
  async summary(accountId: string, fresh = false) {
    const res = await this.get(`/account/${accountId}/storage`, fresh ? { fresh: "1" } : undefined);
    return (res.data as unknown as { doc: TStorageSummary }).doc;
  }
}

export const storageService = new StorageService();

// Storage › Media files (crm-backend services/media-library.service.ts).
export type TMediaListKind = "image" | "video" | "audio" | "document" | "emailAttachment";
export type TMediaItem = {
  id: string;
  kind: TMediaListKind;
  source: "whatsapp" | "upload" | "email";
  name: string;
  mimeType: string | null;
  size: number | null;
  createdAt: string;
  /** Signed S3 link (15 minutes) or the file's own link. */
  url?: string;
  /** WhatsApp files kept by Meta: API path of the media proxy. */
  proxyPath?: string;
  direction?: "received" | "sent";
  conversationId?: string;
  subject?: string;
};
export type TUploadTicket = { uploadUrl: string; key: string; contentType: string; kind: TMediaListKind; maxSize: number };

export class MediaLibraryApi extends ApiService {
  async list(accountId: string, kind: TMediaListKind, before?: string | null) {
    const params: Record<string, string> = { kind, limit: "24" };
    if (before) params.before = before;
    const res = await this.get(`/account/${accountId}/storage/media`, params);
    return res.data as unknown as { docs: TMediaItem[]; nextBefore: string | null };
  }

  async uploadUrl(accountId: string, file: { fileName: string; mimeType: string; fileSize: number }) {
    const res = await this.post(`/account/${accountId}/storage/media/upload-url`, file);
    return (res.data as unknown as { doc: TUploadTicket }).doc;
  }

  async confirm(accountId: string, key: string, name: string) {
    const res = await this.post(`/account/${accountId}/storage/media`, { key, name });
    return (res.data as unknown as { doc: TMediaItem }).doc;
  }

  /** To the recycle bin (30 days), or deleted for good with `permanent`. */
  async remove(accountId: string, fileId: string, permanent = false) {
    const res = await this.delete(`/account/${accountId}/storage/media/${encodeURIComponent(fileId)}${permanent ? "?permanent=1" : ""}`);
    return (res.data as unknown as { doc: { removed: number; bytes: number; permanent: boolean } }).doc;
  }
}

export const mediaLibraryApi = new MediaLibraryApi();
