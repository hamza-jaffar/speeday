import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  ComplaintCategory,
  ComplaintDetail,
  ComplaintTicket,
} from "@/types/complaint";
import type { PaginationMeta } from "@/types/credit-ledger";

export const complaintService = {
  async list(params: {
    page?: number;
    per_page?: number;
    status?: string;
    category?: string;
    search?: string;
  } = {}): Promise<{
    tickets: ComplaintTicket[];
    unread_count: number;
    categories: ComplaintCategory[];
    pagination: PaginationMeta;
  }> {
    const { data } = await apiClient.get<
      ApiResponse<{
        tickets: ComplaintTicket[];
        unread_count: number;
        categories: ComplaintCategory[];
        pagination: PaginationMeta;
      }>
    >("/complaints", { params });
    return data.data;
  },

  async show(ticketNumberOrId: string): Promise<ComplaintDetail> {
    const { data } = await apiClient.get<ApiResponse<ComplaintDetail>>(
      "/complaints/show",
      { params: { number: ticketNumberOrId } },
    );
    return data.data;
  },

  async create(formData: FormData): Promise<ComplaintDetail> {
    const { data } = await apiClient.post<ApiResponse<ComplaintDetail>>(
      "/complaints",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return data.data;
  },

  async reply(formData: FormData): Promise<ComplaintDetail> {
    const { data } = await apiClient.post<ApiResponse<ComplaintDetail>>(
      "/complaints/reply",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return data.data;
  },
};
