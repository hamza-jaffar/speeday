import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  BulkUpload,
  BulkUploadDetail,
  PickupRequest,
  Shipment,
  ShipmentCharges,
  ShipmentDetailResponse,
  ShipmentFilters,
  ShipmentListResponse,
  ShipmentReturn,
} from "@/types/shipment";

export interface ShipmentPayload {
  id?: number;
  order_reference?: string;
  sender_name: string;
  sender_phone: string;
  pickup_address: string;
  pickup_city: string;
  receiver_name: string;
  receiver_phone: string;
  receiver_alternate_phone?: string;
  delivery_address: string;
  delivery_city: string;
  delivery_instructions?: string;
  parcel_description?: string;
  quantity: number;
  weight: number;
  length?: number | null;
  width?: number | null;
  height?: number | null;
  declared_value?: number | null;
  payment_type: "cod" | "prepaid";
  cod_amount: number;
  status?: "pending" | "booked";
}

export const shipmentService = {
  async list(filters: ShipmentFilters = {}): Promise<ShipmentListResponse> {
    const { data } = await apiClient.get<ApiResponse<ShipmentListResponse>>(
      "/shipments",
      { params: filters },
    );
    return data.data;
  },

  async getById(id: number): Promise<ShipmentDetailResponse> {
    const { data } = await apiClient.get<ApiResponse<ShipmentDetailResponse>>(
      "/shipments/show",
      { params: { id } },
    );
    return data.data;
  },

  async getByTrackingNumber(
    trackingNumber: string,
  ): Promise<ShipmentDetailResponse> {
    const { data } = await apiClient.get<ApiResponse<ShipmentDetailResponse>>(
      "/shipments/show",
      { params: { tracking_number: trackingNumber } },
    );
    return data.data;
  },

  async calculateCharges(
    payload: Partial<ShipmentPayload>,
  ): Promise<ShipmentCharges> {
    const { data } = await apiClient.post<
      ApiResponse<{ charges: ShipmentCharges }>
    >("/shipments/calculate-charges", payload);
    return data.data.charges;
  },

  async create(payload: ShipmentPayload): Promise<Shipment> {
    const { data } = await apiClient.post<ApiResponse<{ shipment: Shipment }>>(
      "/shipments",
      payload,
    );
    return data.data.shipment;
  },

  async update(payload: ShipmentPayload & { id: number }): Promise<Shipment> {
    const { data } = await apiClient.put<ApiResponse<{ shipment: Shipment }>>(
      "/shipments",
      payload,
    );
    return data.data.shipment;
  },

  async book(id: number): Promise<Shipment> {
    const { data } = await apiClient.post<ApiResponse<{ shipment: Shipment }>>(
      "/shipments/book",
      { id },
    );
    return data.data.shipment;
  },

  async cancel(id: number, reason?: string): Promise<Shipment> {
    const { data } = await apiClient.post<ApiResponse<{ shipment: Shipment }>>(
      "/shipments/cancel",
      { id, reason },
    );
    return data.data.shipment;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete("/shipments", { params: { id } });
  },

  // Pickup requests
  async listPickups(): Promise<PickupRequest[]> {
    const { data } = await apiClient.get<
      ApiResponse<{ pickups: PickupRequest[] }>
    >("/shipments/pickups");
    return data.data.pickups;
  },

  async createPickup(payload: {
    pickup_contact_name: string;
    pickup_phone: string;
    pickup_address: string;
    pickup_city: string;
    requested_date: string;
    preferred_time?: string;
    instructions?: string;
    shipment_ids: number[];
  }): Promise<PickupRequest> {
    const { data } = await apiClient.post<
      ApiResponse<{ pickup: PickupRequest }>
    >("/shipments/pickups", payload);
    return data.data.pickup;
  },

  async cancelPickup(id: number): Promise<PickupRequest> {
    const { data } = await apiClient.post<
      ApiResponse<{ pickup: PickupRequest }>
    >("/shipments/pickups/cancel", { id });
    return data.data.pickup;
  },

  // Returns
  async listReturns(): Promise<ShipmentReturn[]> {
    const { data } = await apiClient.get<
      ApiResponse<{ returns: ShipmentReturn[] }>
    >("/shipments/returns");
    return data.data.returns;
  },

  async createReturn(payload: {
    shipment_id: number;
    return_type: "rto" | "merchant_requested";
    reason: string;
  }): Promise<ShipmentReturn> {
    const { data } = await apiClient.post<
      ApiResponse<{ return: ShipmentReturn }>
    >("/shipments/returns", payload);
    return data.data.return;
  },

  async cancelReturn(id: number): Promise<ShipmentReturn> {
    const { data } = await apiClient.post<
      ApiResponse<{ return: ShipmentReturn }>
    >("/shipments/returns/cancel", { id });
    return data.data.return;
  },

  // Bulk uploads
  async listBulkUploads(): Promise<BulkUpload[]> {
    const { data } = await apiClient.get<
      ApiResponse<{ uploads: BulkUpload[] }>
    >("/shipments/bulk");
    return data.data.uploads;
  },

  async getBulkUpload(id: number): Promise<BulkUploadDetail> {
    const { data } = await apiClient.get<ApiResponse<BulkUploadDetail>>(
      "/shipments/bulk/show",
      { params: { id } },
    );
    return data.data;
  },

  async uploadBulkFile(file: File): Promise<BulkUploadDetail> {
    const formData = new FormData();
    formData.append("file", file);

    const { data } = await apiClient.post<ApiResponse<BulkUploadDetail>>(
      "/shipments/bulk/upload",
      formData,
      {
        headers: {
          "Content-Type": undefined,
        },
      },
    );
    return data.data;
  },

  async processBulkUpload(id: number): Promise<BulkUploadDetail> {
    const { data } = await apiClient.post<ApiResponse<BulkUploadDetail>>(
      "/shipments/bulk/process",
      { id },
    );
    return data.data;
  },

  getBulkTemplateUrl(): string {
    const base = apiClient.defaults.baseURL ?? "/speeday/backend";
    return `${base}/shipments/bulk/template`;
  },
};
