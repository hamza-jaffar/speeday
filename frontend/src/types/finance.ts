export type BankAccountStatus = "pending" | "verified" | "rejected" | "inactive";

export type CodCollectionStatus =
  | "pending"
  | "collected"
  | "partially_collected"
  | "failed"
  | "reversed";

export type SettlementStatus =
  | "pending"
  | "processing"
  | "paid"
  | "failed"
  | "cancelled";

export type FinancialTransactionType =
  | "cod_collection"
  | "shipping_charge"
  | "other_charge"
  | "adjustment"
  | "refund"
  | "reversal";

export type FinancialTransactionDirection = "credit" | "debit";

export type FinancialTransactionStatus =
  | "pending"
  | "available"
  | "settled"
  | "reversed";

export interface BankAccount {
  id: number;
  merchant_id: number;
  bank_name: string;
  account_title: string;
  account_number_masked: string;
  iban_masked: string | null;
  branch_name: string | null;
  branch_code: string | null;
  is_default: boolean;
  status: BankAccountStatus;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CodCollection {
  id: number;
  merchant_id: number;
  shipment_id: number;
  tracking_number: string | null;
  order_reference: string | null;
  receiver_name: string | null;
  receiver_phone?: string | null;
  delivery_city: string | null;
  shipment_status: string | null;
  shipment_delivered_at: string | null;
  expected_amount: number;
  collected_amount: number;
  remaining_amount: number;
  currency: string;
  status: CodCollectionStatus;
  courier_reference: string | null;
  collected_at: string | null;
  verified_at: string | null;
  remarks: string | null;
  created_at: string;
  updated_at: string;
}

export interface CodCollectionDetailResponse {
  collection: CodCollection;
  transactions: FinancialTransaction[];
}

export interface CodSummary {
  total_count: number;
  total_expected: number;
  total_collected: number;
  pending_amount: number;
  pending_count: number;
  collected_count: number;
  partially_collected_count: number;
  failed_count: number;
  reversed_count: number;
  unsynced_cod_shipments: number;
}

export interface FinancialTransaction {
  id: number;
  merchant_id: number;
  shipment_id: number | null;
  tracking_number: string | null;
  cod_collection_id: number | null;
  settlement_id: number | null;
  settlement_reference: string | null;
  transaction_reference: string;
  transaction_type: FinancialTransactionType;
  direction: FinancialTransactionDirection;
  amount: number;
  currency: string;
  status: FinancialTransactionStatus;
  description: string | null;
  external_reference: string | null;
  transaction_date: string;
  created_at: string;
}

export interface LedgerSummary {
  total_credits: number;
  total_debits: number;
  available_balance: number;
  pending_balance: number;
  settled_balance: number;
  total_shipping_charges: number;
  total_other_charges: number;
  opening_balance?: number;
}

export interface Settlement {
  id: number;
  merchant_id: number;
  bank_account_id: number | null;
  settlement_reference: string;
  total_shipments: number;
  transaction_count?: number;
  gross_cod_amount: number;
  shipping_charges: number;
  other_charges: number;
  adjustments: number;
  net_payable_amount: number;
  currency: string;
  status: SettlementStatus;
  bank_name: string | null;
  account_title: string | null;
  account_number_masked: string | null;
  iban_masked: string | null;
  payment_reference: string | null;
  failure_reason: string | null;
  period_start: string | null;
  period_end: string | null;
  requested_at: string | null;
  processed_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SettlementPreviewItem {
  shipment_id: number | null;
  tracking_number: string | null;
  order_reference: string | null;
  transaction_date: string;
  cod_amount: number;
  shipping_charges: number;
  other_charges: number;
  adjustments: number;
  net_amount: number;
  transaction_ids: number[];
}

export interface SettlementPreviewResponse {
  transaction_count: number;
  shipment_count: number;
  gross_cod_amount: number;
  shipping_charges: number;
  other_charges: number;
  adjustments: number;
  net_payable_amount: number;
  currency: string;
  items: SettlementPreviewItem[];
}

export interface SettlementItem {
  id: number;
  settlement_id: number;
  financial_transaction_id: number;
  amount: number;
  transaction_reference: string;
  transaction_type: FinancialTransactionType;
  direction: FinancialTransactionDirection;
  description: string | null;
  transaction_date: string;
  tracking_number: string | null;
  receiver_name: string | null;
  delivery_city: string | null;
  created_at: string;
}

export interface SettlementEvent {
  id: number;
  settlement_id: number;
  merchant_id: number;
  event_type: string;
  description: string;
  old_status: string | null;
  new_status: string | null;
  event_source: "system" | "staff" | "bank" | "merchant";
  created_at: string;
}

export interface SettlementSummary {
  total_count: number;
  total_paid: number;
  paid_this_month: number;
  pending_amount: number;
  pending_count: number;
  processing_count: number;
  paid_count: number;
  failed_count: number;
  cancelled_count: number;
  last_payout: {
    settlement_reference: string;
    net_payable_amount: number;
    currency: string;
    paid_at: string | null;
    bank_name: string | null;
    account_number_masked: string | null;
  } | null;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface FinanceOverviewResponse {
  currency: string;
  cod: CodSummary;
  ledger: LedgerSummary;
  settlements: SettlementSummary;
  bank_accounts_count: number;
  default_bank_account: BankAccount | null;
  recent_settlements: Settlement[];
  recent_transactions: FinancialTransaction[];
}

export interface CodCollectionsResponse {
  collections: CodCollection[];
  summary: CodSummary;
  pagination: PaginationMeta;
}

export interface TransactionsResponse {
  transactions: FinancialTransaction[];
  summary: LedgerSummary;
  pagination: PaginationMeta;
}

export interface SettlementsResponse {
  settlements: Settlement[];
  summary: SettlementSummary;
  pagination: PaginationMeta;
}

export interface SettlementDetailResponse {
  settlement: Settlement;
  items: SettlementItem[];
  events: SettlementEvent[];
}
