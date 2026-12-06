import { API_ENDPOINT_PATH } from "@/constants/api's-path";
import type { ApiResponse, TOnboardingRequest } from "@/types";
import { ApiService } from "./api.service";

export class OrganizationService extends ApiService {
  async createOnboarding(data: TOnboardingRequest): Promise<ApiResponse<{ id: string; name: string }>> {
    return await this.get(
      `${API_ENDPOINT_PATH?.ORGANIZATION?.ONBOARDING}`,
      data,
    );
  }

  async getOrganizationDetailsByOrganizationId(id: string) {
    return await this.get(
      `${API_ENDPOINT_PATH?.ORGANIZATION?.getOrganizationDetailsByOrganizationIdPath(id)}`,
    );
  }


    async updateOrganizationProfile(id:string,data: any): Promise<ApiResponse<any>> {
      return await this.post(
      `${API_ENDPOINT_PATH?.ORGANIZATION?.updateOrganizationPath(id)}`,
        data
    );
    }
}
