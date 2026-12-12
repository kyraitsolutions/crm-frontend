import type { ApiResponse } from "@/types";
import { ApiService } from "./api.service";
import type { IAccount } from "@/types/accounts.type";
import { API_ENDPOINT_PATH } from "@/constants/api's-path";

interface CreateAccountPayload {
  accountName: string;
  email: string;
}

export class AccountService extends ApiService {
  async createAccount(data: CreateAccountPayload): Promise<ApiResponse<any>> {
    return await this.post(API_ENDPOINT_PATH?.ACCOUNTS?.CREATE_ACCOUNT, data);
  }

  async getAccounts(): Promise<ApiResponse<IAccount>> {
    return await this.get(API_ENDPOINT_PATH?.ACCOUNTS?.GET_ACCOUNTS);
  }

  /** Workspace picker cards: members, plan and last activity per workspace. */
  async getWorkspaceSummaries(): Promise<ApiResponse<{ id: string; memberCount: number; plan: string | null; lastActiveAt: string | null }>> {
    return await this.get(`${API_ENDPOINT_PATH.ACCOUNTS.GET_ACCOUNTS}/workspaces/summary`);
  }

  async getAccountById(id: string): Promise<ApiResponse<IAccount>> {
    return await this.get(API_ENDPOINT_PATH?.ACCOUNTS?.getAccountByIdPath(id));
  }

  async getAccountAccess(id: string): Promise<ApiResponse<any>> {
    return await this.get(
      API_ENDPOINT_PATH?.ACCOUNTS?.getAccountAccessPath(id),
    );
  }

  /** Rename a workspace or change its email. */
  async updateAccount(id: string, data: Partial<CreateAccountPayload>): Promise<ApiResponse<IAccount>> {
    return await this.put(API_ENDPOINT_PATH.ACCOUNTS.updateAccountPath(id), data);
  }

  async deleteAccount(id: string): Promise<ApiResponse<any>> {
    return await this.delete(`/account/${id}`);
  }
}
