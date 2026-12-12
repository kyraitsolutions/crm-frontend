import { ApiService } from "@/services";
import type { ApiResponse, ApiResponseChatFlowDto } from "@/types";

import type { TChatFlowList, TChatFlowStatus, TChatFlowSummary, TChatFlowUsage } from "../types/chatflow.type";

type TListParams = { search?: string; status?: TChatFlowStatus; page?: number; limit?: number };
type TOne<T> = Promise<{ status: number; message: string; data: { doc: T } }>;

/** Chatflows API. Every call carries the workspace (the old id-only update / delete are not used). */
class ChatflowService extends ApiService {
  /** Every flow with nodes (pickers and the old store). */
  async getAllChatFlow(accountId: string): Promise<ApiResponse<ApiResponseChatFlowDto>> {
    return await this.get(`/chatflow/${accountId}`);
  }

  /** The Chatflows page: summaries with step count, usage and counts per status. */
  async list(accountId: string, params: TListParams = {}): Promise<{ data: TChatFlowList }> {
    const res = (await this.get(`/chatflow/${accountId}`, { summary: 1, ...params })) as unknown as { data?: TChatFlowList };
    return { data: res.data ?? { docs: [], counts: { all: 0, draft: 0, published: 0, archived: 0 } } };
  }

  async getChatFlow(accountId: string, chatflowId: string): Promise<ApiResponse<ApiResponseChatFlowDto>> {
    return await this.get(`/chatflow/${accountId}/flow/${chatflowId}`);
  }

  async createChatFlow(accountId: string, data: any): Promise<ApiResponse<ApiResponseChatFlowDto>> {
    return await this.post(`/chatflow/${accountId}/create`, data);
  }

  async updateChatFlow(accountId: string, chatflowId: string, data: any): Promise<ApiResponse<ApiResponseChatFlowDto>> {
    return await this.put(`/chatflow/${accountId}/flow/${chatflowId}`, data);
  }

  async setStatus(accountId: string, chatflowId: string, status: TChatFlowStatus) {
    return (await this.put(`/chatflow/${accountId}/flow/${chatflowId}`, { status })) as unknown as TOne<TChatFlowSummary>;
  }

  async duplicate(accountId: string, chatflowId: string) {
    return (await this.post(`/chatflow/${accountId}/flow/${chatflowId}/duplicate`, {})) as unknown as Awaited<TOne<{ id: string; name: string }>>;
  }

  async deleteChatFlow(accountId: string, chatflowId: string) {
    return (await this.delete(`/chatflow/${accountId}/flow/${chatflowId}`)) as unknown as Awaited<TOne<{ id: string; name: string; detached: TChatFlowUsage }>>;
  }

  async generateChatFlow(accountId: string, data: { name: string; prompt: string }): Promise<ApiResponse<ApiResponseChatFlowDto>> {
    return await this.post(`/chatflow/${accountId}/generate`, data);
  }
}

export const chatflowService = new ChatflowService();
