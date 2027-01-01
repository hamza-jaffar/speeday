import { useState } from "react";
import { Download, FileSpreadsheet, LoaderCircle, Printer } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { extractApiError } from "@/lib/axios";
import { reportService } from "@/services/report.service";
import type { ReportType } from "@/types/report";

interface ReportExportActionsProps {
  reportType: ReportType;
  filters: Record<string, string | number | undefined>;
  onPrint?: () => void;
  disabled?: boolean;
}

export function ReportExportActions({
  reportType,
  filters,
  onPrint,
  disabled = false,
}: ReportExportActionsProps) {
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingXlsx, setExportingXlsx] = useState(false);

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      await reportService.exportCsv(reportType, filters);
      toast.success("CSV report downloaded successfully.");
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to export report CSV.").message,
      );
    } finally {
      setExportingCsv(false);
    }
  };

  const handleExportXlsx = async () => {
    setExportingXlsx(true);
    try {
      await reportService.exportXlsx(reportType, filters);
      toast.success("Excel (.xlsx) report downloaded successfully.");
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to export Excel report.").message,
      );
    } finally {
      setExportingXlsx(false);
    }
  };

  const handlePrint = () => {
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handlePrint}
        disabled={disabled}
      >
        <Printer size={14} />
        <span>Print</span>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void handleExportCsv()}
        disabled={disabled || exportingCsv || exportingXlsx}
      >
        {exportingCsv ? (
          <LoaderCircle size={14} className="animate-spin" />
        ) : (
          <Download size={14} />
        )}
        <span>Export CSV</span>
      </Button>
      <Button
        type="button"
        size="sm"
        onClick={() => void handleExportXlsx()}
        disabled={disabled || exportingCsv || exportingXlsx}
      >
        {exportingXlsx ? (
          <LoaderCircle size={14} className="animate-spin" />
        ) : (
          <FileSpreadsheet size={14} />
        )}
        <span>Export Excel</span>
      </Button>
    </div>
  );
}
