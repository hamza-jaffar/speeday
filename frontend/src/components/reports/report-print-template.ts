export interface PrintKpiItem {
  label: string;
  value: string;
  sublabel?: string;
  tone?: "default" | "success" | "warning" | "danger" | "primary";
}

export interface PrintTableColumn {
  label: string;
  align?: "left" | "right" | "center";
  width?: string;
}

export interface PrintTableSection {
  title?: string;
  columns: PrintTableColumn[];
  rows: (string | number | null | undefined)[][];
  emptyText?: string;
}

export interface PrintDocumentOptions {
  title: string;
  subtitle?: string;
  badge?: string;
  metaItems?: { label: string; value: string }[];
  kpis?: PrintKpiItem[];
  sections: PrintTableSection[];
  footerNote?: string;
  orientation?: "portrait" | "landscape";
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function kpiToneColor(tone: PrintKpiItem["tone"]): string {
  switch (tone) {
    case "success":
      return "#047857";
    case "warning":
      return "#b45309";
    case "danger":
      return "#be123c";
    case "primary":
      return "#eb6119";
    default:
      return "#111827";
  }
}

/**
 * Generates a polished, standalone print-ready HTML document for Speeday reports and ledgers.
 */
export function buildReportPrintHtml(options: PrintDocumentOptions): string {
  const orientation = options.orientation ?? "portrait";
  const generatedAt = new Date().toLocaleString("en-PK", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  const metaHtml =
    options.metaItems && options.metaItems.length > 0
      ? `<div class="meta-bar">
          ${options.metaItems
            .map(
              (m) =>
                `<div class="meta-item"><span class="meta-label">${escapeHtml(m.label)}:</span> <span class="meta-value">${escapeHtml(m.value)}</span></div>`,
            )
            .join("")}
        </div>`
      : "";

  const kpisHtml =
    options.kpis && options.kpis.length > 0
      ? `<div class="kpi-grid" style="grid-template-columns: repeat(${Math.min(options.kpis.length, 5)}, minmax(0, 1fr));">
          ${options.kpis
            .map(
              (kpi) => `
            <div class="kpi-card">
              <div class="kpi-label">${escapeHtml(kpi.label)}</div>
              <div class="kpi-value" style="color: ${kpiToneColor(kpi.tone)};">${escapeHtml(kpi.value)}</div>
              ${kpi.sublabel ? `<div class="kpi-sub">${escapeHtml(kpi.sublabel)}</div>` : ""}
            </div>`,
            )
            .join("")}
        </div>`
      : "";

  const sectionsHtml = options.sections
    .map((section) => {
      const colCount = section.columns.length;
      const thead = section.columns
        .map(
          (col) =>
            `<th style="text-align:${col.align ?? "left"};${col.width ? `width:${col.width};` : ""}">${escapeHtml(col.label)}</th>`,
        )
        .join("");

      const tbody =
        section.rows.length > 0
          ? section.rows
              .map(
                (row) =>
                  `<tr>${row
                    .map((cell, idx) => {
                      const align = section.columns[idx]?.align ?? "left";
                      return `<td style="text-align:${align};">${escapeHtml(cell === null || cell === undefined || cell === "" ? "—" : cell)}</td>`;
                    })
                    .join("")}</tr>`,
              )
              .join("")
          : `<tr><td colspan="${colCount}" class="empty-row">${escapeHtml(section.emptyText ?? "No records found.")}</td></tr>`;

      return `
        <section class="table-section">
          ${section.title ? `<h2 class="section-title">${escapeHtml(section.title)}</h2>` : ""}
          <table>
            <thead><tr>${thead}</tr></thead>
            <tbody>${tbody}</tbody>
          </table>
        </section>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(options.title)} — Speeday</title>
  <style>
    @page {
      size: A4 ${orientation};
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
      max-width: ${orientation === "landscape" ? "277mm" : "190mm"};
      margin: 0 auto;
      background: #ffffff;
    }
    .brand-bar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 14px;
      border-bottom: 2px solid #eb6119;
    }
    .brand-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo-mark {
      width: 34px;
      height: 34px;
      border-radius: 8px;
      background: #eb6119;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      font-weight: 800;
      flex-shrink: 0;
    }
    .brand-name {
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #111827;
    }
    .brand-tagline {
      font-size: 10px;
      color: #6b7280;
    }
    .doc-right {
      text-align: right;
    }
    .doc-title {
      font-size: 18px;
      font-weight: 700;
      color: #111827;
    }
    .doc-subtitle {
      font-size: 10.5px;
      color: #6b7280;
      margin-top: 2px;
    }
    .doc-badge {
      display: inline-block;
      margin-top: 6px;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      background: #fff4ed;
      color: #c2410c;
      border: 1px solid #fdba74;
    }
    .meta-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 18px;
      margin-top: 12px;
      padding: 8px 12px;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      font-size: 10px;
    }
    .meta-label {
      color: #6b7280;
      font-weight: 500;
    }
    .meta-value {
      color: #111827;
      font-weight: 600;
    }
    .kpi-grid {
      display: grid;
      gap: 10px;
      margin-top: 14px;
    }
    .kpi-card {
      padding: 10px 12px;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      background: #ffffff;
    }
    .kpi-label {
      font-size: 9.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #6b7280;
    }
    .kpi-value {
      font-size: 15px;
      font-weight: 700;
      margin-top: 3px;
      font-variant-numeric: tabular-nums;
    }
    .kpi-sub {
      font-size: 9.5px;
      color: #6b7280;
      margin-top: 2px;
    }
    .table-section {
      margin-top: 18px;
      page-break-inside: auto;
    }
    .section-title {
      font-size: 12px;
      font-weight: 700;
      color: #111827;
      margin-bottom: 6px;
      padding-left: 8px;
      border-left: 3px solid #eb6119;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: auto;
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
      color: #374151;
      font-weight: 700;
      text-transform: uppercase;
      font-size: 7.5px;
      letter-spacing: 0.03em;
      padding: 5px 5px;
      border-top: 1px solid #d1d5db;
      border-bottom: 1px solid #d1d5db;
      word-wrap: break-word;
    }
    td {
      padding: 5px 5px;
      border-bottom: 1px solid #e5e7eb;
      color: #1f2937;
      vertical-align: top;
      word-wrap: break-word;
      overflow-wrap: anywhere;
    }
    tbody tr:nth-child(even) td {
      background: #fcfcfc;
    }
    .empty-row {
      text-align: center !important;
      padding: 18px;
      color: #6b7280;
      font-style: italic;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 20px;
      padding-top: 10px;
      border-top: 1px solid #e5e7eb;
      font-size: 9.5px;
      color: #6b7280;
    }
    .toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 14px;
    }
    .btn {
      appearance: none;
      border: 1px solid #d1d5db;
      background: #ffffff;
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
      color: #ffffff;
    }
    @media print {
      .toolbar {
        display: none !important;
      }
      body {
        padding: 0;
        background: #ffffff;
      }
      .sheet {
        max-width: none;
        box-shadow: none;
        padding: 0;
      }
    }
    @media screen {
      body {
        background: #f3f4f6;
        padding: 24px;
      }
      .sheet {
        padding: 28px;
        border-radius: 12px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08);
      }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="toolbar">
      <button type="button" class="btn" onclick="window.close()">Close</button>
      <button type="button" class="btn btn-primary" onclick="window.print()">Print / Save PDF</button>
    </div>

    <header class="brand-bar">
      <div class="brand-left">
        <div class="logo-mark">S</div>
        <div>
          <div class="brand-name">SPEEDAY</div>
          <div class="brand-tagline">Courier Management System • Merchant Portal</div>
        </div>
      </div>
      <div class="doc-right">
        <div class="doc-title">${escapeHtml(options.title)}</div>
        ${options.subtitle ? `<div class="doc-subtitle">${escapeHtml(options.subtitle)}</div>` : ""}
        ${options.badge ? `<div class="doc-badge">${escapeHtml(options.badge)}</div>` : ""}
      </div>
    </header>

    ${metaHtml}
    ${kpisHtml}
    ${sectionsHtml}

    <footer class="footer">
      <span>${escapeHtml(options.footerNote ?? "System-generated statement from Speeday Merchant Portal.")}</span>
      <span>Generated: ${escapeHtml(generatedAt)}</span>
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

/**
 * Opens a dedicated standalone print/PDF window with the formatted HTML document,
 * falling back to a hidden iframe if popups are blocked.
 */
export function openStandalonePrint(options: PrintDocumentOptions): void {
  const html = buildReportPrintHtml(options);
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
