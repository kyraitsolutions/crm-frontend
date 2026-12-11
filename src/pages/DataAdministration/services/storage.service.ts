import { ApiService } from "@/services";

export type TStorageModule = { key: string; label: string; group: string; count: number; approxBytes: number };
export type TStorageSummary = {
  modules: TStorageModule[];
  totals: { records: number; approxBytes: number };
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
