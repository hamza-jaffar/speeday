import { generateCode128Svg } from "@/components/shipments/awb/code128-barcode";
import type { LoadSheetDetailResponse } from "@/types/load-sheet";

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMoney(value: number, currency = "PKR"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Generates a standalone A4 portrait printable Load Sheet HTML document
 * including barcode, summary totals, destination breakdown, itemized shipments,
 * and handover signature areas.
 */
export function buildLoadSheetPrintHtml(
  detail: LoadSheetDetailResponse,
  merchantName = "Merchant",
): string {
  const { load_sheet: ls, shipments } = detail;
  const barcodeSvg = generateCode128Svg(ls.load_sheet_number, {
    height: 44,
    barWidth: 1.8,
  });

  const printedAt = new Date().toLocaleString("en-PK", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  const rowsHtml =
    shipments.length > 0
      ? shipments
          .map(
            (s, idx) => `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td class="mono bold">${escapeHtml(s.tracking_number)}${
              s.order_reference
                ? `<div class="sub-text">Ref: ${escapeHtml(s.order_reference)}</div>`
                : ""
            }</td>
            <td>${escapeHtml(s.receiver_name)}<div class="sub-text">${escapeHtml(s.receiver_phone)}</div></td>
            <td>${escapeHtml(s.delivery_city)}</td>
            <td style="text-align:center;">${s.quantity}</td>
            <td style="text-align:right;">${s.weight.toFixed(2)} kg</td>
            <td style="text-align:center;">${escapeHtml(s.payment_type.toUpperCase())}</td>
            <td style="text-align:right;" class="bold">${
              s.payment_type === "cod"
                ? escapeHtml(formatMoney(s.cod_amount, s.currency))
                : "—"
            }</td>
          </tr>`,
          )
          .join("")
      : `<tr><td colspan="8" style="text-align:center;padding:18px;color:#6b7280;">No shipments assigned to this load sheet.</td></tr>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Load Sheet - ${escapeHtml(ls.load_sheet_number)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Arial, Helvetica, sans-serif;
      color: #111827;
      background: #ffffff;
      font-size: 9.5px;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      width: 100%;
      max-width: 190mm;
      margin: 0 auto;
    }
    .toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 12px;
    }
    .btn {
      border: 1px solid #d1d5db;
      background: #fff;
      color: #111827;
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary {
      background: #eb6119;
      border-color: #eb6119;
      color: #fff;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 12px;
      border-bottom: 2px solid #eb6119;
      gap: 12px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo-mark {
      width: 34px;
      height: 34px;
      border-radius: 8px;
      background: #eb6119;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      font-weight: 800;
    }
    .brand-name {
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.04em;
    }
    .brand-sub {
      font-size: 9.5px;
      color: #6b7280;
    }
    .barcode-box {
      text-align: right;
    }
    .barcode-box svg {
      max-width: 210px;
      height: 40px;
    }
    .sheet-number {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      font-weight: 700;
      margin-top: 2px;
      letter-spacing: 0.04em;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      margin-top: 12px;
      padding: 8px 10px;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      font-size: 9px;
    }
    .meta-label {
      color: #6b7280;
      text-transform: uppercase;
      font-size: 8px;
      letter-spacing: 0.04em;
    }
    .meta-value {
      font-weight: 600;
      color: #111827;
      margin-top: 1px;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      margin-top: 10px;
    }
    .kpi {
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 8px 10px;
    }
    .kpi-label {
      font-size: 8px;
      font-weight: 600;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .kpi-value {
      font-size: 14px;
      font-weight: 700;
      margin-top: 2px;
      font-variant-numeric: tabular-nums;
    }
    .destinations-bar {
      margin-top: 10px;
      padding: 6px 10px;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      font-size: 9px;
      background: #fff7ed;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 12px;
      font-size: 8.5px;
      font-variant-numeric: tabular-nums;
    }
    thead {
      display: table-header-group;
    }
    tr {
      page-break-inside: avoid;
    }
    th {
      background: #f3f4f6;
      border-top: 1px solid #d1d5db;
      border-bottom: 1px solid #d1d5db;
      padding: 5px 5px;
      font-size: 7.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      text-align: left;
    }
    td {
      border-bottom: 1px solid #e5e7eb;
      padding: 5px 5px;
      vertical-align: top;
      word-wrap: break-word;
    }
    tbody tr:nth-child(even) td {
      background: #fcfcfc;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .bold {
      font-weight: 600;
    }
    .sub-text {
      font-size: 7.5px;
      color: #6b7280;
    }
    .totals-row td {
      background: #f3f4f6 !important;
      font-weight: 700;
      border-top: 1.5px solid #374151;
      border-bottom: 1.5px solid #374151;
    }
    .notes-box {
      margin-top: 10px;
      padding: 6px 10px;
      border: 1px dashed #d1d5db;
      border-radius: 6px;
      font-size: 8.5px;
      color: #374151;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
      margin-top: 22px;
      page-break-inside: avoid;
    }
    .sig-box {
      border: 1px solid #d1d5db;
      border-radius: 6px;
      padding: 10px 10px 8px;
      min-height: 92px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .sig-title {
      font-size: 8.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #374151;
    }
    .sig-line {
      border-top: 1px solid #111827;
      margin-top: 34px;
      padding-top: 4px;
      font-size: 7.5px;
      color: #6b7280;
      display: flex;
      justify-content: space-between;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      margin-top: 16px;
      padding-top: 8px;
      border-top: 1px solid #e5e7eb;
      font-size: 8px;
      color: #6b7280;
    }
    @media print {
      .toolbar { display: none !important; }
      body { padding: 0; background: #fff; }
      .sheet { max-width: none; box-shadow: none; padding: 0; }
    }
    @media screen {
      body { background: #f3f4f6; padding: 24px; }
      .sheet { background: #fff; padding: 24px; border-radius: 10px; box-shadow: 0 12px 32px rgba(0,0,0,0.08); }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="toolbar">
      <button type="button" class="btn" onclick="window.close()">Close</button>
      <button type="button" class="btn btn-primary" onclick="window.print()">Print A4 Load Sheet</button>
    </div>

    <header class="header">
      <div class="brand">
        <div class="logo-mark">S</div>
        <div>
          <div class="brand-name">SPEEDAY</div>
          <div class="brand-sub">Dispatch Load Sheet &bull; Handover Manifest</div>
        </div>
      </div>
      <div class="barcode-box">
        ${barcodeSvg}
        <div class="sheet-number">${escapeHtml(ls.load_sheet_number)}</div>
      </div>
    </header>

    <div class="meta-grid">
      <div>
        <div class="meta-label">Merchant</div>
        <div class="meta-value">${escapeHtml(merchantName)}</div>
      </div>
      <div>
        <div class="meta-label">Status</div>
        <div class="meta-value" style="text-transform:uppercase;">${escapeHtml(ls.status.replace(/_/g, " "))}</div>
      </div>
      <div>
        <div class="meta-label">Rider / Vehicle</div>
        <div class="meta-value">${escapeHtml(ls.rider_name || "—")}${ls.vehicle_number ? ` (${escapeHtml(ls.vehicle_number)})` : ""}</div>
      </div>
      <div>
        <div class="meta-label">Generated Date</div>
        <div class="meta-value">${escapeHtml(ls.created_at.slice(0, 16))}</div>
      </div>
    </div>

    <div class="summary-grid">
      <div class="kpi">
        <div class="kpi-label">Total Shipments</div>
        <div class="kpi-value">${ls.total_shipments}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Total Pieces</div>
        <div class="kpi-value">${ls.total_pieces}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Total Weight</div>
        <div class="kpi-value">${ls.total_weight.toFixed(2)} kg</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Total COD</div>
        <div class="kpi-value" style="color:#eb6119;">${escapeHtml(formatMoney(ls.total_cod_amount, ls.currency))}</div>
      </div>
    </div>

    ${
      ls.destinations_summary
        ? `<div class="destinations-bar"><strong>Destinations:</strong> ${escapeHtml(ls.destinations_summary)}</div>`
        : ""
    }

    <table>
      <thead>
        <tr>
          <th style="width:28px;text-align:center;">#</th>
          <th style="width:125px;">Tracking / Ref</th>
          <th>Consignee &amp; Phone</th>
          <th style="width:82px;">Destination</th>
          <th style="width:36px;text-align:center;">Pcs</th>
          <th style="width:58px;text-align:right;">Weight</th>
          <th style="width:52px;text-align:center;">Type</th>
          <th style="width:82px;text-align:right;">COD Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        ${
          shipments.length > 0
            ? `<tr class="totals-row">
                <td colspan="4" style="text-align:right;">TOTAL (${ls.total_shipments} shipment${ls.total_shipments === 1 ? "" : "s"})</td>
                <td style="text-align:center;">${ls.total_pieces}</td>
                <td style="text-align:right;">${ls.total_weight.toFixed(2)} kg</td>
                <td></td>
                <td style="text-align:right;">${escapeHtml(formatMoney(ls.total_cod_amount, ls.currency))}</td>
              </tr>`
            : ""
        }
      </tbody>
    </table>

    ${
      ls.notes
        ? `<div class="notes-box"><strong>Handover Notes:</strong> ${escapeHtml(ls.notes)}</div>`
        : ""
    }

    <section class="signatures">
      <div class="sig-box">
        <div class="sig-title">Merchant / Shipper Handover</div>
        <div class="sig-line">
          <span>Signature &amp; Stamp</span>
          <span>Date / Time</span>
        </div>
      </div>
      <div class="sig-box">
        <div class="sig-title">Courier / Rider Received By</div>
        <div class="sig-line">
          <span>Name &amp; Signature</span>
          <span>Date / Time</span>
        </div>
      </div>
      <div class="sig-box">
        <div class="sig-title">Hub / Operations Verification</div>
        <div class="sig-line">
          <span>Officer Signature</span>
          <span>Date / Time</span>
        </div>
      </div>
    </section>

    <footer class="footer">
      <span>Confirm parcel count and physical condition before signing handover.</span>
      <span>Printed: ${escapeHtml(printedAt)}</span>
    </footer>
  </div>

  <script>
    window.addEventListener("load", function () {
      setTimeout(function () {
        window.focus();
        window.print();
      }, 180);
    });
  </script>
</body>
</html>`;
}

export function printLoadSheet(
  detail: LoadSheetDetailResponse,
  merchantName?: string,
): void {
  const html = buildLoadSheetPrintHtml(detail, merchantName);
  const printWindow = window.open("", "_blank", "width=880,height=920");

  if (!printWindow) {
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
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 2500);
    }
    return;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
