import { ApiService } from "@/services";
import type { ApiResponse } from "@/types";

import type { TChatbotListItem } from "./chatbot-form";

const base = (accountId: string) => `/account/${accountId}`;

export type TChatbotList = {
  docs?: TChatbotListItem[];
  counts?: { total: number; active: number };
  pagination?: { totalDocs?: number; totalPages?: number };
};

/** The API sends the chatbot as `docs` (one object, not a list). */
type TOne = { data?: { docs?: any } };

class ChatbotApi extends ApiService {
  async list(accountId: string, params?: { search?: string; page?: number; limit?: number }): Promise<{ data?: TChatbotList }> {
    return (await this.get(`${base(accountId)}/chatbots`, params)) as unknown as { data?: TChatbotList };
  }

  async getOne(accountId: string, id: string): Promise<TOne> {
    return (await this.get(`${base(accountId)}/chatbot/${id}`)) as unknown as TOne;
  }

  async create(accountId: string, payload: unknown): Promise<TOne> {
    return (await this.post(`${base(accountId)}/chatbot`, payload)) as unknown as TOne;
  }

  /** Changes only the fields sent: { status }, { flowId } or the full settings. */
  async update(accountId: string, id: string, payload: unknown): Promise<TOne> {
    return (await this.put(`${base(accountId)}/chatbot/${id}`, payload)) as unknown as TOne;
  }

  remove(accountId: string, id: string): Promise<ApiResponse<unknown>> {
    return this.delete(`${base(accountId)}/chatbot/${id}`);
  }
}

export const chatbotApi = new ChatbotApi();
