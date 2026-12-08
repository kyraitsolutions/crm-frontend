import type { ApiResponse } from "@/types";

import { API_ENDPOINT_PATH } from "@/constants/api's-path";
import { ApiService } from "@/services";
import type { TNotification } from "../types/notification.type";

export type NotificationPage = {
  docs: TNotification[];
  total: number;
  page: number;
  hasMore: boolean;
  unreadCount: number;
  unreadByModule: Record<string, number>;
};

export class NotificationService extends ApiService {
  async getNotifications(
    organizationId: string,
  ): Promise<ApiResponse<TNotification>> {
    return await this.get(
      `${API_ENDPOINT_PATH?.NOTIFICATIONS?.GET_NOTIFICATIONS}/${organizationId}`,
    );
  }

  /** One page for the Notifications page (server filters by category, unread and search). */
  async getPage(
    organizationId: string,
    params: { page: number; limit?: number; module?: string; unread?: boolean; q?: string },
  ): Promise<NotificationPage> {
    const query = new URLSearchParams({ page: String(params.page), limit: String(params.limit ?? 20) });
    if (params.module) query.set("module", params.module);
    if (params.unread) query.set("unread", "1");
    if (params.q) query.set("q", params.q);
    const res = await this.get(
      `${API_ENDPOINT_PATH.NOTIFICATIONS.GET_NOTIFICATIONS}/${organizationId}?${query.toString()}`,
    );
    const data = (res?.data ?? {}) as Partial<NotificationPage>;
    return {
      docs: Array.isArray(data.docs) ? data.docs : [],
      total: Number(data.total) || 0,
      page: Number(data.page) || params.page,
      hasMore: Boolean(data.hasMore),
      unreadCount: Number(data.unreadCount) || 0,
      unreadByModule: data.unreadByModule ?? {},
    };
  }

  async markAsRead(notificationId: string) {
    return this.patch(
      `${API_ENDPOINT_PATH.NOTIFICATIONS.GET_NOTIFICATIONS}/${notificationId}/read`,
    );
  }

  async markAllAsRead() {
    return this.post(API_ENDPOINT_PATH.NOTIFICATIONS.MARK_ALL_READ);
  }
}
