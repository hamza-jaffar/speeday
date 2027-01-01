import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  CreditInvoice,
  CreditInvoiceDetail,
  CreditLedgerEntry,
  CreditLedgerSummary,
  PaginationMeta,
} from "@/types/credit-ledger";

export const creditLedgerService = {
  async listEntries(params: {
    page?: number;
    per_page?: number;
    entry_type?: string;
    date_from?: string;
    date_to?: string;
    search?: string;
  } = {}): Promise<{
    entries: CreditLedgerEntry[];
    summary: CreditLedgerSummary;
    pagination: PaginationMeta;
  }> {
    const { data } = await apiClient.get<
      ApiResponse<{
        entries: CreditLedgerEntry[];
        summary: CreditLedgerSummary;
        pagination: PaginationMeta;
      }>
    >("/finance/credit-ledger", { params });
    return data.data;
  },

  async listInvoices(params: {
    page?: number;
    per_page?: number;
    status?: string;
    search?: string;
  } = {}): Promise<{
    invoices: CreditInvoice[];
    pagination: PaginationMeta;
  }> {
    const { data } = await apiClient.get<
      ApiResponse<{
        invoices: CreditInvoice[];
        pagination: PaginationMeta;
      }>
    >("/finance/credit-invoices", { params });
    return data.data;
  },

  async getInvoice(numberOrId: string): Promise<CreditInvoiceDetail> {
    const { data } = await apiClient.get<ApiResponse<CreditInvoiceDetail>>(
      "/finance/credit-invoices/show",
      { params: { number: numberOrId } },
    );
    return data.data;
  },
};
