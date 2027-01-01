import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  ListNotificationsParams,
  NotificationItem,
  NotificationsListResponse,
} from "@/types/notification";

export const notificationService = {
  async list(
    params: ListNotificationsParams = {},
  ): Promise<NotificationsListResponse> {
    const query: Record<string, string | number> = {};
    if (params.page) query.page = params.page;
    if (params.per_page) query.per_page = params.per_page;
    if (params.status && params.status !== "all") query.status = params.status;
    if (params.type && params.type !== "all") query.type = params.type;

    const { data } = await apiClient.get<
      ApiResponse<NotificationsListResponse>
    >("/notifications", { params: query });
    return data.data;
  },

  async unreadCount(): Promise<number> {
    const { data } = await apiClient.get<
      ApiResponse<{ unread_count: number }>
    >("/notifications/unread-count");
    return data.data.unread_count;
  },

  async markRead(id: number): Promise<{
    notification: NotificationItem;
    unread_count: number;
  }> {
    const { data } = await apiClient.patch<
      ApiResponse<{ notification: NotificationItem; unread_count: number }>
    >("/notifications/read", { id });
    return data.data;
  },

  async markAllRead(): Promise<{
    updated_count: number;
    unread_count: number;
  }> {
    const { data } = await apiClient.patch<
      ApiResponse<{ updated_count: number; unread_count: number }>
    >("/notifications/read-all", {});
    return data.data;
  },

  async remove(id: number): Promise<{
    deleted_id: number;
    unread_count: number;
  }> {
    const { data } = await apiClient.delete<
      ApiResponse<{ deleted_id: number; unread_count: number }>
    >("/notifications", { params: { id } });
    return data.data;
  },
};
