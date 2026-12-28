import { API_ENDPOINT_PATH } from "@/constants/api's-path";
import { ApiService } from "@/services";
import type {
  TFacebookCommentList,
  TFacebookPermissionCheck,
  TFacebookInsights,
  TFacebookLead,
  TFacebookLeadForm,
  TFacebookPost,
  TMetaPaginatedResponse,
  TMetaPagination,
} from "../types/meta-page.type";

type MetaListPayload<T> = {
  docs?: T[];
  warning?: string | null;
  pagination?: Partial<TMetaPagination> & Record<string, unknown>;
};

function readMetaList<T>(
  payload: MetaListPayload<T> | undefined,
): TMetaPaginatedResponse<T> {
  const pagination = payload?.pagination;
  return {
    docs: payload?.docs ?? [],
    warning: payload?.warning ?? null,
    pagination: pagination
      ? {
          page: Number(pagination.page) || 1,
          limit: Number(pagination.limit) || 0,
          totalDocs: Number(pagination.totalDocs) || 0,
          totalPages: Number(pagination.totalPages) || 1,
          hasNextPage: Boolean(pagination.hasNextPage),
          hasPrevPage: Boolean(pagination.hasPrevPage),
        }
      : undefined,
  };
}

export class MetaService extends ApiService {
  async connect(payload: { accountId: string }) {
    const response = await this.post<{
      signupUrl?: string;
      doc?: { signupUrl?: string };
    }>(API_ENDPOINT_PATH.INTEGRATION.META.CONNECT, payload);

    return response.data;
  }

  async disconnect(payload: { accountId: string; integrationId: string }) {
    const response = await this.post(
      API_ENDPOINT_PATH.INTEGRATION.META.DISCONNECT,
      payload,
    );

    return response.data;
  }

  async getPosts(
    accountId: string,
    params?: { page?: number; limit?: number },
  ): Promise<TMetaPaginatedResponse<TFacebookPost>> {
    const response = await this.get<TFacebookPost>(
      API_ENDPOINT_PATH.INTEGRATION.META.POSTS(accountId),
      params,
    );

    return readMetaList<TFacebookPost>(response.data);
  }

  async getLeadForms(
    accountId: string,
    params?: { page?: number; limit?: number },
  ): Promise<TMetaPaginatedResponse<TFacebookLeadForm>> {
    const response = await this.get<TFacebookLeadForm>(
      API_ENDPOINT_PATH.INTEGRATION.META.LEAD_FORMS(accountId),
      params,
    );

    return readMetaList<TFacebookLeadForm>(response.data);
  }

  async getLeads(
    accountId: string,
    params?: { page?: number; limit?: number; search?: string },
  ): Promise<TMetaPaginatedResponse<TFacebookLead>> {
    const response = await this.get<TFacebookLead>(
      API_ENDPOINT_PATH.INTEGRATION.META.LEADS(accountId),
      params,
    );

    return readMetaList<TFacebookLead>(response.data);
  }

  async getInsights(
    accountId: string,
    days = 30,
  ): Promise<{ doc: TFacebookInsights | null }> {
    const response = await this.get<TFacebookInsights>(
      API_ENDPOINT_PATH.INTEGRATION.META.INSIGHTS(accountId),
      { days },
    );

    return {
      doc: response.data?.doc ?? null,
    };
  }

  /** Comments on a post, or replies to a comment when `commentId` is given. */
  async getComments(
    accountId: string,
    target: { postId: string } | { commentId: string },
    after?: string | null,
  ): Promise<TFacebookCommentList> {
    const path =
      "postId" in target
        ? API_ENDPOINT_PATH.INTEGRATION.META.POST_COMMENTS(accountId, target.postId)
        : API_ENDPOINT_PATH.INTEGRATION.META.COMMENT_REPLIES(accountId, target.commentId);
    const response = await this.get<TFacebookCommentList>(path, after ? { after } : undefined);
    const doc = response.data?.doc;
    return { docs: doc?.docs ?? [], total: doc?.total ?? 0, after: doc?.after ?? null, warning: doc?.warning ?? null };
  }

  async replyToComment(accountId: string, commentId: string, message: string) {
    const response = await this.post<{ id: string | null }>(API_ENDPOINT_PATH.INTEGRATION.META.COMMENT_REPLY(accountId, commentId), { message });
    return response.data?.doc ?? null;
  }

  async setCommentHidden(accountId: string, commentId: string, hidden: boolean) {
    await this.put(API_ENDPOINT_PATH.INTEGRATION.META.COMMENT_HIDDEN(accountId, commentId), { hidden });
  }

  async deleteComment(accountId: string, commentId: string) {
    await this.delete(API_ENDPOINT_PATH.INTEGRATION.META.COMMENT(accountId, commentId));
  }

  async getPermissions(accountId: string): Promise<TFacebookPermissionCheck | null> {
    const response = await this.get<TFacebookPermissionCheck>(API_ENDPOINT_PATH.INTEGRATION.META.PERMISSIONS(accountId));
    return response.data?.doc ?? null;
  }

  async setActivePage(accountId: string, pageId: string) {
    const response = await this.post(
      API_ENDPOINT_PATH.INTEGRATION.META.ACTIVE_PAGE(accountId),
      { pageId },
    );

    return response.data;
  }
}

export const metaService = new MetaService();
