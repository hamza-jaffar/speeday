import { useState } from "react";
import { Download, LoaderCircle, Printer } from "lucide-react";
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
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await reportService.exportCsv(reportType, filters);
      toast.success("CSV report downloaded successfully.");
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to export report CSV.").message,
      );
    } finally {
      setExporting(false);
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
        className="h-9 rounded-lg"
      >
        <Printer size={14} />
        <span>Print</span>
      </Button>
      <Button
        type="button"
        size="sm"
        onClick={() => void handleExport()}
        disabled={disabled || exporting}
        className="h-9 rounded-lg"
      >
        {exporting ? (
          <LoaderCircle size={14} className="animate-spin" />
        ) : (
          <Download size={14} />
        )}
        <span>Export CSV</span>
      </Button>
    </div>
  );
}
