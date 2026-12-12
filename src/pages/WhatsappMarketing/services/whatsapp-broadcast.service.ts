import { ApiService } from "@/services";
import type { ApiResponse } from "@/types";

import type { TAudience, TCampaignVariable, TRetargetSegment } from "../types";

export type TCampaignPayload = {
  name?: string;
  templateId?: string;
  audience?: TAudience;
  excludeOptedOut?: boolean;
  timezone?: string;
  variables?: TCampaignVariable[];
};

const base = (accountId: string) => `/whatsapp/account/${accountId}/broadcast`;

export class WhatsAppBroadcastService extends ApiService {
  context(accountId: string): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/context`);
  }

  insights(accountId: string, range: string, tz: string): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/insights`, { range, tz });
  }

  /** Campaign results per template (non-draft campaigns), keyed by templateId. */
  templatePerformance(accountId: string): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/templates/performance`);
  }

  overview(accountId: string): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/overview`);
  }

  templates(accountId: string): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/templates`);
  }

  listCampaigns(accountId: string, params?: Record<string, string | number | undefined>): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/campaigns`, params);
  }

  getCampaign(accountId: string, id: string): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/campaigns/${id}`);
  }

  createCampaign(accountId: string, payload: TCampaignPayload): Promise<ApiResponse<any>> {
    return this.post(`${base(accountId)}/campaigns`, payload);
  }

  updateCampaign(accountId: string, id: string, payload: TCampaignPayload): Promise<ApiResponse<any>> {
    return this.patch(`${base(accountId)}/campaigns/${id}`, payload);
  }

  deleteCampaign(accountId: string, id: string): Promise<ApiResponse<any>> {
    return this.delete(`${base(accountId)}/campaigns/${id}`);
  }

  sendNow(accountId: string, id: string): Promise<ApiResponse<any>> {
    return this.post(`${base(accountId)}/campaigns/${id}/send`, {});
  }

  schedule(accountId: string, id: string, payload: { scheduledAt: string; timezone?: string }): Promise<ApiResponse<any>> {
    return this.post(`${base(accountId)}/campaigns/${id}/schedule`, payload);
  }

  pause(accountId: string, id: string): Promise<ApiResponse<any>> {
    return this.post(`${base(accountId)}/campaigns/${id}/pause`, {});
  }

  cancel(accountId: string, id: string): Promise<ApiResponse<any>> {
    return this.post(`${base(accountId)}/campaigns/${id}/cancel`, {});
  }

  /** Retry failures: a new campaign to retryable failed recipients, sent now. */
  resend(accountId: string, id: string): Promise<ApiResponse<any>> {
    return this.post(`${base(accountId)}/campaigns/${id}/resend`, {});
  }

  /** A draft follow-up to one group of this campaign (didn't read / failed / no reply). */
  retarget(accountId: string, id: string, segment: TRetargetSegment): Promise<ApiResponse<any>> {
    return this.post(`${base(accountId)}/campaigns/${id}/retarget`, { segment });
  }

  analytics(accountId: string, id: string): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/campaigns/${id}/analytics`);
  }

  recipients(accountId: string, id: string, params?: Record<string, string | number | undefined>): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/campaigns/${id}/recipients`, params);
  }

  audienceOptions(accountId: string): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/audiences/options`);
  }

  previewAudience(accountId: string, payload: { audience: TAudience; excludeOptedOut: boolean }): Promise<ApiResponse<any>> {
    return this.post(`${base(accountId)}/audiences/preview`, payload);
  }

  test(accountId: string, payload: { templateId?: string; campaignId?: string; phone: string; name?: string; variables?: TCampaignVariable[] }): Promise<ApiResponse<any>> {
    return this.post(`${base(accountId)}/test`, payload);
  }

  getOptIn(accountId: string): Promise<ApiResponse<any>> {
    return this.get(`${base(accountId)}/optin`);
  }

  updateOptIn(accountId: string, payload: unknown): Promise<ApiResponse<any>> {
    return this.put(`${base(accountId)}/optin`, payload);
  }
}

export const whatsappBroadcastService = new WhatsAppBroadcastService();
