import { API_ENDPOINT_PATH } from "@/constants/api's-path";
import type { ApiResponse, TOnboardingDraftDoc, TOnboardingDraftRequest, TOnboardingRequest } from "@/types";
import { ApiService } from "./api.service";

export class UserService extends ApiService {
  async createOnboarding(data: TOnboardingRequest): Promise<ApiResponse<{ id: string; name: string }>> {
    return await this.post(
      `${API_ENDPOINT_PATH?.ORGANIZATION?.ONBOARDING}`,
      data,
    );
  }

  /** Saved unfinished onboarding, or `doc: null`. */
  async getOnboardingDraft(): Promise<ApiResponse<TOnboardingDraftDoc | null>> {
    return await this.get(`${API_ENDPOINT_PATH?.ORGANIZATION?.ONBOARDING_DRAFT}`);
  }

  async saveOnboardingDraft(data: TOnboardingDraftRequest): Promise<ApiResponse<TOnboardingDraftDoc>> {
    return await this.put(`${API_ENDPOINT_PATH?.ORGANIZATION?.ONBOARDING_DRAFT}`, data);
  }
}
