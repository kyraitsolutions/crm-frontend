import { ApiService } from "@/services";
import type { TTokenList, TWebhookToken } from "../types/webhook.type";

// /webhook/:accountId/tokens… (see crm-backend src/modules/webhook/routes/webhook.route.ts).
// Each method returns the response's `result` with its real shape.
export class WebhookService extends ApiService {
  private async result<T>(call: Promise<{ data: unknown }>): Promise<T> {
    return (await call).data as T;
  }

  list(accountId: string) {
    return this.result<TTokenList>(this.get(`/webhook/${accountId}/tokens`));
  }

  create(accountId: string, input: { name: string; description?: string }) {
    return this.result<{ doc: TWebhookToken; token: string }>(this.post(`/webhook/${accountId}/tokens`, input));
  }

  update(accountId: string, tokenId: string, change: Partial<Pick<TWebhookToken, "name" | "description" | "isActive">>) {
    return this.result<{ doc: TWebhookToken }>(this.patch(`/webhook/${accountId}/tokens/${tokenId}`, change));
  }

  remove(accountId: string, tokenId: string) {
    return this.result<{ doc: { id: string } }>(this.delete(`/webhook/${accountId}/tokens/${tokenId}`));
  }

  /** Emails a code to the signed-in user. */
  sendRevealCode(accountId: string) {
    return this.result<{ doc: { sentTo: string; expiresInSeconds: number } }>(this.post(`/webhook/${accountId}/tokens/reveal-code`));
  }

  /** The full token; 403 REVEAL_CODE_REQUIRED until a code was confirmed in the last few minutes. */
  reveal(accountId: string, tokenId: string, otp?: string) {
    return this.result<{ doc: { token: string; unlockedForSeconds: number } }>(this.post(`/webhook/${accountId}/tokens/${tokenId}/reveal`, otp ? { otp } : {}));
  }
}

export const webhookService = new WebhookService();
