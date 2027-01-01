export type NotificationCategory =
  | "shipment"
  | "cod"
  | "return"
  | "account"
  | "integration"
  | "complaint";

export interface NotificationItem {
  id: number;
  user_id: number | null;
  type: string;
  category: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  action_url: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationPagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface NotificationsListResponse {
  notifications: NotificationItem[];
  unread_count: number;
  pagination: NotificationPagination;
}

export interface ListNotificationsParams {
  page?: number;
  per_page?: number;
  status?: "all" | "unread" | "read";
  type?: string;
}
