export interface CreditLedgerSummary {
  currency: string;
  total_charges: number;
  total_paid: number;
  total_credits: number;
  outstanding_balance: number;
  overdue_amount: number;
  uninvoiced_charges: number;
  outstanding_invoices_count: number;
}

export interface CreditLedgerEntry {
  id: number;
  entry_reference: string;
  entry_type: string;
  direction: "debit" | "credit";
  amount: number;
  running_balance: number | null;
  currency: string;
  description: string;
  shipment_id: number | null;
  tracking_number: string | null;
  invoice_id: number | null;
  invoice_number: string | null;
  external_reference: string | null;
  entry_date: string;
}

export interface CreditInvoice {
  id: number;
  invoice_number: string;
  period_start: string;
  period_end: string;
  issue_date: string;
  due_date: string;
  total_shipments: number;
  shipment_charges: number;
  packaging_charges: number;
  special_service_charges: number;
  insurance_charges: number;
  adjustments: number;
  total_amount: number;
  amount_paid: number;
  outstanding_amount: number;
  currency: string;
  status: string;
  notes: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface CreditInvoicePayment {
  id: number;
  invoice_id: number;
  payment_reference: string;
  amount: number;
  currency: string;
  payment_method: string;
  payment_date: string;
  notes: string | null;
  confirmed_by_source: string;
}

export interface CreditInvoiceDetail {
  invoice: CreditInvoice;
  items: CreditLedgerEntry[];
  payments: CreditInvoicePayment[];
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}
