import { ApiService } from "@/services";
import { API_ENDPOINT_PATH } from "@/constants/api's-path";

export type TRecycleItem = {
  id: string;
  name: string;
  /** "conversation" | "contact" */
  type: string;
  deletedAt?: string;
  expiresAt?: string;
  deletedBy?: string;
  /** Files (type "media"): image | video | audio | document | emailAttachment. */
  kind?: string;
  source?: "whatsapp" | "upload" | "email";
  size?: number;
};

// Each method returns the response's `result`.
export class RecyclebinService extends ApiService {
  private async result<T>(call: Promise<{ data: unknown }>): Promise<T> {
    return (await call).data as T;
  }

  list(accountId: string) {
    return this.result<{ docs: TRecycleItem[] }>(this.get(API_ENDPOINT_PATH.RECYCLEBIN.list(accountId)));
  }

  restore(accountId: string, ids: string[]) {
    return this.result<{ doc: { restored: number; skipped?: number } }>(this.post(API_ENDPOINT_PATH.RECYCLEBIN.restore(accountId), { ids }));
  }

  remove(accountId: string, ids: string[]) {
    return this.result<{ doc: { deleted: number } }>(this.post(API_ENDPOINT_PATH.RECYCLEBIN.remove(accountId), { ids }));
  }

  empty(accountId: string) {
    return this.result<{ doc: { deleted: number } }>(this.post(API_ENDPOINT_PATH.RECYCLEBIN.empty(accountId), {}));
  }
}

export const recyclebinService = new RecyclebinService();
