import { generateCode128Svg } from "@/components/shipments/awb/code128-barcode";
import type { Shipment } from "@/types/shipment";

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Builds a standalone 4x6-inch Air Waybill (AWB) HTML document for PDF/label printing.
 */
export function buildAwbPrintHtml(shipment: Shipment): string {
  const barcodeSvg = generateCode128Svg(shipment.tracking_number, {
    height: 56,
    barWidth: 2,
  });

  const isCod = shipment.payment_type === "cod";
  const codDisplay = isCod
    ? `${escapeHtml(shipment.currency)} ${shipment.cod_amount.toFixed(2)}`
    : `${escapeHtml(shipment.currency)} 0.00 (PREPAID)`;

  const dimensions =
    shipment.length || shipment.width || shipment.height
      ? `${shipment.length ?? "-"} × ${shipment.width ?? "-"} × ${shipment.height ?? "-"} cm`
      : "Standard";

  const createdDate = new Date(shipment.created_at).toLocaleDateString("en-PK", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>AWB - ${escapeHtml(shipment.tracking_number)}</title>
  <style>
    @page {
      size: 4in 6in;
      margin: 0.14in;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: "Segoe UI", Arial, Helvetica, sans-serif;
      color: #111111;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .awb-sheet {
      width: 100%;
      max-width: 3.72in;
      margin: 0 auto;
      border: 1px solid #222222;
      background: #ffffff;
    }
    .row {
      display: flex;
      width: 100%;
      border-bottom: 1px solid #d4d4d8;
    }
    .row:last-child {
      border-bottom: none;
    }
    .header {
      justify-content: space-between;
      align-items: center;
      padding: 8px 10px;
      background: #ffffff;
      color: #111111;
    }
    .brand-name {
      font-size: 16px;
      font-weight: 600;
      letter-spacing: 0.05em;
    }
    .brand-sub {
      font-size: 9px;
      font-weight: 400;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #666666;
    }
    .service-badge {
      border: 1px solid #222222;
      color: #111111;
      padding: 2px 8px;
      font-size: 10px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .barcode-section {
      flex-direction: column;
      align-items: center;
      padding: 10px 12px 8px;
      text-align: center;
    }
    .barcode-wrap {
      width: 100%;
      max-width: 3.2in;
    }
    .tracking-text {
      margin-top: 4px;
      font-size: 13px;
      font-weight: 500;
      letter-spacing: 0.1em;
    }
    .route-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
    }
    .route-cell {
      padding: 6px 10px;
      font-size: 10px;
    }
    .route-cell:first-child {
      border-right: 1px solid #d4d4d8;
    }
    .label {
      font-size: 8.5px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #666666;
      margin-bottom: 2px;
    }
    .city-big {
      font-size: 13px;
      font-weight: 500;
      text-transform: uppercase;
    }
    .cod-box {
      justify-content: space-between;
      align-items: center;
      padding: 8px 10px;
      background: #fafafa;
    }
    .cod-amount {
      font-size: 14px;
      font-weight: 600;
    }
    .party-block {
      flex-direction: column;
      padding: 8px 10px;
      gap: 2px;
    }
    .party-name {
      font-size: 11.5px;
      font-weight: 500;
    }
    .party-text {
      font-size: 10px;
      font-weight: 400;
      line-height: 1.35;
    }
    .specs-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      width: 100%;
    }
    .spec-cell {
      padding: 6px 8px;
      border-right: 1px solid #d4d4d8;
      font-size: 10px;
    }
    .spec-cell:last-child {
      border-right: none;
    }
    .spec-val {
      font-weight: 500;
      font-size: 10.5px;
    }
    .notes-block {
      flex-direction: column;
      padding: 6px 10px;
      font-size: 9.5px;
      line-height: 1.35;
    }
    .footer {
      justify-content: space-between;
      align-items: center;
      padding: 6px 10px;
      font-size: 8.5px;
      color: #444444;
    }
    @media screen {
      body {
        padding: 20px;
        background: #f3f4f6;
      }
      .awb-sheet {
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.12);
      }
    }
  </style>
</head>
<body>
  <div class="awb-sheet">
    <div class="row header">
      <div>
        <div class="brand-name">SPEEDAY</div>
        <div class="brand-sub">Air Waybill • Express Courier</div>
      </div>
      <div class="service-badge">${isCod ? "COD" : "PREPAID"}</div>
    </div>

    <div class="row barcode-section">
      <div class="barcode-wrap">${barcodeSvg}</div>
      <div class="tracking-text">${escapeHtml(shipment.tracking_number)}</div>
    </div>

    <div class="row route-row">
      <div class="route-cell">
        <div class="label">Origin</div>
        <div class="city-big">${escapeHtml(shipment.pickup_city)}</div>
      </div>
      <div class="route-cell">
        <div class="label">Destination</div>
        <div class="city-big">${escapeHtml(shipment.delivery_city)}</div>
      </div>
    </div>

    <div class="row cod-box">
      <div>
        <div class="label">Amount to Collect</div>
        <div class="cod-amount">${codDisplay}</div>
      </div>
      <div style="text-align: right;">
        <div class="label">Date</div>
        <div style="font-size: 10.5px; font-weight: 500;">${escapeHtml(createdDate)}</div>
      </div>
    </div>

    <div class="row party-block">
      <div class="label">Consignee (Deliver To)</div>
      <div class="party-name">${escapeHtml(shipment.receiver_name)}</div>
      <div class="party-text">
        Tel: ${escapeHtml(shipment.receiver_phone)}${
          shipment.receiver_alternate_phone
            ? ` / ${escapeHtml(shipment.receiver_alternate_phone)}`
            : ""
        }
      </div>
      <div class="party-text">${escapeHtml(shipment.delivery_address)}, ${escapeHtml(shipment.delivery_city)}</div>
    </div>

    <div class="row party-block">
      <div class="label">Shipper (From)</div>
      <div class="party-name">${escapeHtml(shipment.sender_name)}</div>
      <div class="party-text">Tel: ${escapeHtml(shipment.sender_phone)}</div>
      <div class="party-text">${escapeHtml(shipment.pickup_address)}, ${escapeHtml(shipment.pickup_city)}</div>
    </div>

    <div class="row specs-grid">
      <div class="spec-cell">
        <div class="label">Weight</div>
        <div class="spec-val">${escapeHtml(shipment.weight)} kg</div>
      </div>
      <div class="spec-cell">
        <div class="label">Pieces</div>
        <div class="spec-val">${escapeHtml(shipment.quantity)}</div>
      </div>
      <div class="spec-cell">
        <div class="label">Order Ref</div>
        <div class="spec-val">${escapeHtml(shipment.order_reference || "—")}</div>
      </div>
      <div class="spec-cell">
        <div class="label">Dim</div>
        <div class="spec-val">${escapeHtml(dimensions)}</div>
      </div>
    </div>

    <div class="row notes-block">
      <div>Contents: ${escapeHtml(shipment.parcel_description || "General Parcel")}</div>
      ${
        shipment.delivery_instructions
          ? `<div style="margin-top: 2px;">Instructions: ${escapeHtml(shipment.delivery_instructions)}</div>`
          : ""
      }
    </div>

    <div class="row footer">
      <span>Merchant ID: #${escapeHtml(shipment.merchant_id)}</span>
      <span>Charges: ${escapeHtml(shipment.currency)} ${shipment.total_charges.toFixed(2)}</span>
    </div>
  </div>

  <script>
    window.addEventListener("load", function () {
      setTimeout(function () {
        window.focus();
        window.print();
      }, 150);
    });
  </script>
</body>
</html>`;
}

/**
 * Opens a dedicated print/PDF window containing only the formatted 4x6 AWB label.
 */
export function printAwbLabel(shipment: Shipment): void {
  const html = buildAwbPrintHtml(shipment);
  const printWindow = window.open("", "_blank", "width=460,height=720");

  if (!printWindow) {
    // Fallback to hidden iframe if popup blocker prevents window.open
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 2000);
    }
    return;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
