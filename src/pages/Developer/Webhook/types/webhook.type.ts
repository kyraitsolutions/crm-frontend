// Incoming-webhook API tokens (Settings › Webhooks). The full token is never in these:
// it comes back once when created, or from "show token" after an email code.
export type TWebhookToken = {
  id: string;
  name: string;
  description?: string;
  /** First 18 characters, e.g. "webhook_3fa9c01b2d". */
  tokenPrefix: string;
  isActive: boolean;
  lastUsedAt?: string | null;
  pausedAt?: string | null;
  createdAt: string;
};

/** Tokens used and allowed by the plan across the organization (limit -1 = unlimited). */
export type TTokenUsage = { used: number; limit: number } | null;

export type TTokenList = { docs: TWebhookToken[]; usage: TTokenUsage; revealUnlocked: boolean };
