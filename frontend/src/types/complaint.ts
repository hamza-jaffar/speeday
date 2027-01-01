export interface ComplaintCategory {
  key: string;
  label: string;
  requires_cn: boolean;
  priority: "normal" | "high" | "critical";
}

export interface ComplaintTicket {
  id: number;
  ticket_number: string;
  shipment_id: number | null;
  tracking_number: string | null;
  category: string;
  category_label: string;
  priority: "normal" | "high" | "critical";
  subject: string;
  description: string;
  status: string;
  has_unread_support_reply: boolean;
  resolution_note: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ComplaintAttachment {
  id: number;
  original_name: string;
  mime_type: string;
  file_size: number;
  download_url: string;
  created_at: string;
}

export interface ComplaintMessage {
  id: number;
  sender_role: "merchant" | "support" | "system";
  sender_name: string;
  message: string;
  is_read: boolean;
  created_at: string;
  attachments: ComplaintAttachment[];
}

export interface ComplaintEvent {
  id: number;
  event_type: string;
  description: string;
  from_status: string | null;
  to_status: string | null;
  actor_role: string;
  actor_name: string | null;
  created_at: string;
}

export interface ComplaintDetail {
  ticket: ComplaintTicket;
  messages: ComplaintMessage[];
  attachments: ComplaintAttachment[];
  events: ComplaintEvent[];
}
