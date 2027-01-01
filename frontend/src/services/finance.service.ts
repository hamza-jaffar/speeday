import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  BankAccount,
  CodCollectionDetailResponse,
  CodCollectionsResponse,
  FinanceOverviewResponse,
  FinancialTransaction,
  Settlement,
  SettlementDetailResponse,
  SettlementPreviewResponse,
  SettlementsResponse,
  TransactionsResponse,
} from "@/types/finance";

export interface BankAccountPayload {
  id?: number;
  bank_name: string;
  account_title: string;
  account_number: string;
  iban?: string;
  branch_name?: string;
  branch_code?: string;
  is_default?: boolean;
}

export interface SettlementRequestPayload {
  bank_account_id: number;
  period_start?: string;
  period_end?: string;
  transaction_ids?: number[];
}

export const financeService = {
  async getOverview(): Promise<FinanceOverviewResponse> {
    const { data } = await apiClient.get<ApiResponse<FinanceOverviewResponse>>(
      "/finance/overview",
    );
    return data.data;
  },

  // Bank accounts
  async listBankAccounts(): Promise<BankAccount[]> {
    const { data } = await apiClient.get<
      ApiResponse<{ accounts: BankAccount[] }>
    >("/finance/bank-accounts");
    return data.data.accounts;
  },

  async createBankAccount(payload: BankAccountPayload): Promise<BankAccount> {
    const { data } = await apiClient.post<
      ApiResponse<{ account: BankAccount }>
    >("/finance/bank-accounts", payload);
    return data.data.account;
  },

  async updateBankAccount(
    payload: BankAccountPayload & { id: number },
  ): Promise<BankAccount> {
    const { data } = await apiClient.put<ApiResponse<{ account: BankAccount }>>(
      "/finance/bank-accounts",
      payload,
    );
    return data.data.account;
  },

  async setDefaultBankAccount(id: number): Promise<BankAccount> {
    const { data } = await apiClient.post<
      ApiResponse<{ account: BankAccount }>
    >("/finance/bank-accounts/default", { id });
    return data.data.account;
  },

  async removeBankAccount(
    id: number,
  ): Promise<{ mode: "deleted" | "deactivated"; account: BankAccount }> {
    const { data } = await apiClient.delete<
      ApiResponse<{ mode: "deleted" | "deactivated"; account: BankAccount }>
    >("/finance/bank-accounts", { params: { id } });
    return data.data;
  },

  // COD collections
  async listCodCollections(
    params: {
      page?: number;
      per_page?: number;
      status?: string;
      date_from?: string;
      date_to?: string;
      search?: string;
    } = {},
  ): Promise<CodCollectionsResponse> {
    const { data } = await apiClient.get<ApiResponse<CodCollectionsResponse>>(
      "/finance/cod-collections",
      { params },
    );
    return data.data;
  },

  async getCodCollectionById(id: number): Promise<CodCollectionDetailResponse> {
    const { data } = await apiClient.get<
      ApiResponse<CodCollectionDetailResponse>
    >("/finance/cod-collections/show", { params: { id } });
    return data.data;
  },

  async syncCodCollections(): Promise<{
    synced_count: number;
    collected_transactions_created: number;
  }> {
    const { data } = await apiClient.post<
      ApiResponse<{
        synced_count: number;
        collected_transactions_created: number;
      }>
    >("/finance/cod-collections/sync", {});
    return data.data;
  },

  // Financial transactions / ledger
  async listTransactions(
    params: {
      page?: number;
      per_page?: number;
      transaction_type?: string;
      direction?: string;
      status?: string;
      date_from?: string;
      date_to?: string;
      search?: string;
    } = {},
  ): Promise<TransactionsResponse> {
    const { data } = await apiClient.get<ApiResponse<TransactionsResponse>>(
      "/finance/transactions",
      { params },
    );
    return data.data;
  },

  async listSettleableTransactions(): Promise<FinancialTransaction[]> {
    const { data } = await apiClient.get<
      ApiResponse<{ transactions: FinancialTransaction[] }>
    >("/finance/transactions/settleable");
    return data.data.transactions;
  },

  async previewSettlement(
    params: { period_start?: string; period_end?: string } = {},
  ): Promise<SettlementPreviewResponse> {
    const { data } = await apiClient.get<
      ApiResponse<SettlementPreviewResponse>
    >("/finance/settlements/preview", { params });
    return data.data;
  },

  // Settlements
  async listSettlements(
    params: {
      page?: number;
      per_page?: number;
      status?: string;
      date_from?: string;
      date_to?: string;
      search?: string;
    } = {},
  ): Promise<SettlementsResponse> {
    const { data } = await apiClient.get<ApiResponse<SettlementsResponse>>(
      "/finance/settlements",
      { params },
    );
    return data.data;
  },

  async getSettlementByReference(
    reference: string,
  ): Promise<SettlementDetailResponse> {
    const { data } = await apiClient.get<ApiResponse<SettlementDetailResponse>>(
      "/finance/settlements/show",
      { params: { reference } },
    );
    return data.data;
  },

  async requestSettlement(
    payload: SettlementRequestPayload,
  ): Promise<SettlementDetailResponse> {
    const { data } = await apiClient.post<
      ApiResponse<SettlementDetailResponse>
    >("/finance/settlements", payload);
    return data.data;
  },

  async cancelSettlement(id: number, reason?: string): Promise<Settlement> {
    const { data } = await apiClient.post<
      ApiResponse<{ settlement: Settlement }>
    >("/finance/settlements/cancel", { id, reason });
    return data.data.settlement;
  },
};

export function formatMoney(value: number, currency = "PKR"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
): void {
  const escape = (cell: string | number | null | undefined): string => {
    const value = cell === null || cell === undefined ? "" : String(cell);
    return `"${value.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.map(escape).join(","),
    ...rows.map((row) => row.map(escape).join(",")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
