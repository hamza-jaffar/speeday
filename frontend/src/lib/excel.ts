import * as XLSX from "xlsx";

/**
 * Download a SheetJS workbook as a native .xlsx file using Blob + object URL
 * (avoids XLSX.writeFile quirks in Vite/ESM bundlers).
 */
export function downloadWorkbookAsXlsx(
  workbook: XLSX.WorkBook,
  fileName: string,
): void {
  const safeName = fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`;
  const output = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "array",
  }) as ArrayBuffer;

  const blob = new Blob([output], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", safeName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Parse RFC-4180 CSV text into a 2D array of cell strings (handles quotes, commas, CRLF, BOM).
 */
export function parseCsvToAoa(csvText: string): string[][] {
  const text = csvText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/**
 * Export tabular rows into a native Excel (.xlsx) file.
 */
export function exportRowsToXlsx(
  rows: Record<string, string | number | boolean | null | undefined>[],
  sheetName: string,
  fileName: string,
): void {
  const safeRows = rows.length > 0 ? rows : [{ Message: "No records found" }];
  const worksheet = XLSX.utils.json_to_sheet(safeRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  downloadWorkbookAsXlsx(workbook, fileName);
}

/**
 * Parse an uploaded .xlsx, .xls, or .csv File into normalized row objects.
 */
export async function parseSpreadsheetFile(
  file: File,
  maxRows = 1000,
): Promise<Record<string, string>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
  });

  if (raw.length > maxRows) {
    throw new Error(`Spreadsheet exceeds the maximum allowed limit of ${maxRows} rows.`);
  }

  return raw.map((row) => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      out[k.trim()] = String(v ?? "").trim();
    }
    return out;
  });
}
