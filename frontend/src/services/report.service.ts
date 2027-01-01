import * as XLSX from "xlsx";

import { apiClient } from "@/lib/axios";
import { downloadWorkbookAsXlsx, parseCsvToAoa } from "@/lib/excel";
import type { ApiResponse } from "@/types/auth";
import type {
  CodReportFilters,
  CodReportResponse,
  DeliveryPerformanceFilters,
  DeliveryPerformanceResponse,
  ReportType,
  RtoReportFilters,
  RtoReportResponse,
  ShipmentReportFilters,
  ShipmentReportResponse,
} from "@/types/report";

export const reportService = {
  async getShipmentsReport(
    params: ShipmentReportFilters = {},
  ): Promise<ShipmentReportResponse> {
    const { data } = await apiClient.get<ApiResponse<ShipmentReportResponse>>(
      "/reports/shipments",
      { params },
    );
    return data.data;
  },

  async getDeliveryPerformance(
    params: DeliveryPerformanceFilters = {},
  ): Promise<DeliveryPerformanceResponse> {
    const { data } = await apiClient.get<
      ApiResponse<DeliveryPerformanceResponse>
    >("/reports/delivery-performance", { params });
    return data.data;
  },

  async getRtoReport(
    params: RtoReportFilters = {},
  ): Promise<RtoReportResponse> {
    const { data } = await apiClient.get<ApiResponse<RtoReportResponse>>(
      "/reports/rto",
      { params },
    );
    return data.data;
  },

  async getCodReport(
    params: CodReportFilters = {},
  ): Promise<CodReportResponse> {
    const { data } = await apiClient.get<ApiResponse<CodReportResponse>>(
      "/reports/cod",
      { params },
    );
    return data.data;
  },

  /**
   * Streams the full filtered CSV directly from the backend API.
   * Uses axios blob response so authentication credentials/headers are preserved.
   */
  async exportCsv(
    type: ReportType,
    filters: Record<string, string | number | undefined>,
  ): Promise<void> {
    const cleanParams: Record<string, string | number> = { type };
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "" && value !== "all") {
        cleanParams[key] = value;
      }
    });

    const response = await apiClient.get("/reports/export", {
      params: cleanParams,
      responseType: "blob",
    });

    const disposition = String(response.headers["content-disposition"] ?? "");
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename =
      match?.[1] ??
      `${type}-report-${new Date().toISOString().slice(0, 10)}.csv`;

    const blob = new Blob([response.data], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  /**
   * Fetches the authenticated, merchant-scoped CSV from the backend and converts it
   * into a native Excel (.xlsx) workbook on the client with zero backend duplication.
   */
  async exportXlsx(
    type: ReportType,
    filters: Record<string, string | number | undefined>,
  ): Promise<void> {
    const cleanParams: Record<string, string | number> = { type };
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "" && value !== "all") {
        cleanParams[key] = value;
      }
    });

    const response = await apiClient.get("/reports/export", {
      params: cleanParams,
      responseType: "text",
    });

    const csvText =
      typeof response.data === "string"
        ? response.data
        : String(response.data ?? "");

    const aoa = parseCsvToAoa(csvText);
    const safeAoa = aoa.length > 0 ? aoa : [["No records found"]];
    const worksheet = XLSX.utils.aoa_to_sheet(safeAoa);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `${type} Report`.slice(0, 31));
    downloadWorkbookAsXlsx(
      workbook,
      `${type}-report-${new Date().toISOString().slice(0, 10)}.xlsx`,
    );
  },
};

export function formatDateRangeLabel(dateFrom?: string, dateTo?: string): string {
  if (dateFrom && dateTo) return `${dateFrom} to ${dateTo}`;
  if (dateFrom) return `From ${dateFrom}`;
  if (dateTo) return `Until ${dateTo}`;
  return "All time";
}

export function formatDurationHours(hours: number | null): string {
  if (hours === null || Number.isNaN(hours)) return "—";
  if (hours < 24) return `${hours.toFixed(1)}h`;
  const days = Math.floor(hours / 24);
  const rem = Math.round(hours % 24);
  return rem > 0 ? `${days}d ${rem}h` : `${days}d`;
}
