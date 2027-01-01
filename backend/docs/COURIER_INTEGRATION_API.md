# SPEEDAY Merchant Portal — Courier Back-Office Integration Contract & External Setup Guide

This document defines the trusted machine-to-machine (M2M) integration contract for external courier, hub, rider, finance, and support systems connecting to the SPEEDAY Merchant Portal backend.

> **Security invariant:** None of the privileged operations below are exposed on merchant-authenticated portal routes. Merchants cannot self-update courier statuses, confirm COD collections, confirm credit invoice payments, post support replies, or verify return handovers.

---

## 1. Trusted Backend Service Operations (Internal M2M Contract)

External back-office services (behind a dedicated M2M auth middleware using HMAC-SHA256 / mutual TLS / internal API token with explicit operation scopes and `Idempotency-Key` headers) must invoke the following existing service methods:

| Operation | Service Method | Idempotency Key | Audit Action | Notification |
| --- | --- | --- | --- | --- |
| Shipment lifecycle scan (`picked_up`, `received_at_hub`, `in_transit`, `out_for_delivery`, `delivered`, `delivery_failed`, `rto`) | `ShipmentService::recordEvent($db, $shipmentId, $merchantId, $eventType, $description, $location, $status, 'courier')` | `shipment:{id}:{notificationType}` | Recorded in `shipment_events` | `shipment.*` |
| Confirm COD collection | `FinanceService::confirmCodCollection($codCollectionId, $collectedAmount, $status, $courierRef, $remarks)` | `cod:{id}:cod.{status}` | Finance ledger entry | `cod.collected` / `cod.partially_collected` / `cod.failed` |
| Reverse COD collection | `FinanceService::reverseCodCollection($codCollectionId, $remarks)` | `cod:{id}:cod.reversed` | Immutable reversal entry | `cod.reversed` |
| Update settlement status (`processing`, `paid`, `failed`) | `FinanceService::updateSettlementStatus($settlementId, $newStatus, $paymentRef, $failureReason, 'staff')` | `settlement:{id}:cod.settlement_{status}` | `settlement_events` | `cod.settlement_processing` / `completed` / `failed` |
| Post credit ledger charge | `CreditLedgerService::postLedgerEntry($merchantId, $entryType, $direction, $amount, $description, $shipmentId, $invoiceId, $extRef, $idempotencyKey)` | `uq_credit_ledger_merchant_idempotency` | Ledger immutable row | — |
| Generate credit invoice | `CreditLedgerService::generateInvoice($merchantId, $periodStart, $periodEnd, $dueDays, $notes)` | `uq_credit_invoices_merchant_period` | `credit_invoice_issued` | `cod.invoice_issued` |
| Confirm credit invoice payment | `CreditLedgerService::recordInvoicePayment($invoiceId, $amount, $paymentRef, $method, $notes, 'finance_staff')` | `payment_reference` UNIQUE + `inv_pay:{ref}` | `credit_invoice_paid` / `partially_paid` | `cod.invoice_paid` / `payment_received` |
| Approve contact / bank change request | `ChangeRequestService::approve($id, $adminNotes)` | Row lock (`FOR UPDATE`) + status check | `change_requests` | `account.*_approved` |
| Support agent reply / resolve ticket | `ComplaintService::addSupportReply($ticketId, $agentName, $message, $newStatus)` | Transaction (`FOR UPDATE`) | `complaint_events` | `complaint.replied` / `resolved` |
| Issue return handover OTP | `ReturnHandoverService::issueOtp($returnId, $recipientPhone)` | Cooldown (60s) + invalidates prior active OTP | `return_handover_otp_issued` | — |
| Verify return handover OTP | `ReturnHandoverService::verifyOtpAndConfirmHandover($returnId, $otp, $receivedBy, $branchLocation, $source)` | `return_id` UNIQUE on `return_handover_proofs` | `return_handover_verified` | `return.handed_over` |

---

## 2. Example M2M Request / Response Contract

### Required Headers
```http
Authorization: Bearer <M2M_SERVICE_TOKEN>
X-Idempotency-Key: <unique-event-uuid>
X-Event-Timestamp: 2027-01-01T12:00:00Z
Content-Type: application/json
```

### Example: Shipment Delivery Scan Event
```json
{
  "merchant_id": 1,
  "tracking_number": "SPD-20261231-ABC123",
  "event_type": "delivered",
  "status": "delivered",
  "location": "Karachi Gulshan Hub",
  "description": "Parcel delivered to consignee.",
  "source": "courier"
}
```
Response (`200 OK`):
```json
{
  "success": true,
  "message": "Event processed.",
  "data": { "deduplicated": false, "tracking_number": "SPD-20261231-ABC123", "status": "delivered" }
}
```

### Example: Credit Invoice Payment Confirmation
```json
{
  "invoice_id": 42,
  "amount": 1250.00,
  "payment_reference": "BNK-TXN-20270101-8891",
  "payment_method": "bank_transfer",
  "notes": "Verified against bank statement"
}
```

---

## 3. WhatsApp OTP Live Setup Checklist (`BLOCKED`)

Set the following environment variables in `backend/.env`:
```env
WHATSAPP_API_URL=https://graph.facebook.com/v21.0/<PHONE_NUMBER_ID>/messages
WHATSAPP_API_TOKEN=<PERMANENT_SYSTEM_USER_TOKEN>
WHATSAPP_TIMEOUT=10
```

Verification procedure once configured:
1. Ensure a test return has `status = 'received'`.
2. Call `ReturnHandoverService::issueOtp($returnId, '+92300XXXXXXX')`.
3. Confirm `delivery_status === 'sent'` and a `provider_message_id` is stored (and NO plaintext OTP appears in logs or DB).
4. Call `ReturnHandoverService::verifyOtpAndConfirmHandover(...)` with the received OTP and confirm an immutable `RHP-*` receipt is created.

---

## 4. Shopify Live Integration Setup Checklist (`BLOCKED`)

Backend `.env` variables required:
```env
SHOPIFY_API_KEY=<APP_CLIENT_ID>
SHOPIFY_API_SECRET=<APP_CLIENT_SECRET>
SHOPIFY_API_VERSION=2025-01
SHOPIFY_SCOPES=read_orders
SHOPIFY_REDIRECT_URI=https://<PUBLIC_HOST>/speeday/backend/integrations/shopify/callback
SHOPIFY_WEBHOOK_BASE_URL=https://<PUBLIC_HOST>/speeday/backend
SHOPIFY_ENCRYPTION_KEY=base64:<32_BYTE_RANDOM_KEY>
```

Live QA procedure:
1. Expose backend over HTTPS (e.g., staging domain or tunnel) matching `SHOPIFY_REDIRECT_URI`.
2. Connect a Shopify Partner **development store** from `/integrations/shopify`.
3. Verify OAuth state/HMAC callback persists an AES-256-GCM encrypted token in `shopify_connections`.
4. Trigger a test `orders/create` webhook with auto-sync **disabled** (verify no shipment booked) and **enabled** (verify single shipment booked + duplicate webhook ignored).
5. Disconnect the store and verify credentials are revoked while existing shipments remain intact.
