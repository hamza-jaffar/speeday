import { useCallback, useEffect, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  LoaderCircle,
  Play,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { BulkUploadRowsTable } from "@/components/table/bulk-upload-rows-table";
import { BulkUploadsTable } from "@/components/table/bulk-uploads-table";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { extractApiError } from "@/lib/axios";
import { shipmentService } from "@/services/shipment.service";
import type { BulkUpload, BulkUploadDetail } from "@/types/shipment";

export default function BulkUploadPage() {
  const [uploads, setUploads] = useState<BulkUpload[]>([]);
  const [activeBatch, setActiveBatch] = useState<BulkUploadDetail | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const loadUploads = useCallback(async () => {
    setLoading(true);
    try {
      const list = await shipmentService.listBulkUploads();
      setUploads(list);
    } catch (err) {
      setError(
        extractApiError(err, "Failed to load bulk upload history.").message,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    shipmentService
      .listBulkUploads()
      .then((list) => {
        if (!active) return;
        setUploads(list);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          extractApiError(err, "Failed to load bulk upload history.").message,
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      const msg = "Please select a CSV file to upload.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setUploading(true);
    setError("");
    try {
      const detail = await shipmentService.uploadBulkFile(selectedFile);
      setActiveBatch(detail);
      setSelectedFile(null);
      toast.success(
        `Uploaded ${detail.upload.file_name}: ${detail.upload.successful_rows} valid row(s), ${detail.upload.failed_rows} invalid row(s).`,
      );
      await loadUploads();
    } catch (err) {
      const msg = extractApiError(err, "Bulk upload failed.").message;
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleViewBatch = async (id: number) => {
    setError("");
    try {
      const detail = await shipmentService.getBulkUpload(id);
      setActiveBatch(detail);
    } catch (err) {
      const msg = extractApiError(err, "Failed to load batch details.").message;
      setError(msg);
      toast.error(msg);
    }
  };

  const handleProcessBatch = async (id: number) => {
    setProcessing(true);
    setError("");
    try {
      const detail = await shipmentService.processBulkUpload(id);
      setActiveBatch(detail);
      toast.success(
        `Batch processed: ${detail.upload.successful_rows} shipment(s) created, ${detail.upload.failed_rows} failed.`,
      );
      await loadUploads();
    } catch (err) {
      const msg = extractApiError(err, "Failed to process batch.").message;
      setError(msg);
      toast.error(msg);
    } finally {
      setProcessing(false);
    }
  };

  const hasValidRows =
    activeBatch?.rows.some((r) => r.status === "valid") ?? false;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-foreground sm:text-3xl">
            Bulk Shipment Upload
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload a CSV file to validate and create multiple shipments at once.
            Files are stored in{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
              storage/public/shipment_bulk
            </code>
            .
          </p>
        </div>

        <a
          href={shipmentService.getBulkTemplateUrl()}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-input bg-card px-4 text-sm font-medium transition hover:bg-accent"
        >
          <Download size={16} />
          <span>Download CSV Template</span>
        </a>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Upload Card */}
      <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <CardTitle className="text-base">Upload CSV File</CardTitle>
              <CardDescription className="text-xs">
                Sender/pickup fields default to your merchant profile if left
                blank in the CSV.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-5">
          <form
            onSubmit={handleUpload}
            className="flex flex-col gap-4 sm:flex-row sm:items-center"
          >
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="block w-full flex-1 cursor-pointer rounded-xl border border-dashed border-input bg-background/40 px-4 py-2.5 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary-foreground"
            />
            <Button
              type="submit"
              disabled={uploading || !selectedFile}
              className="h-11 rounded-md px-6 font-semibold"
            >
              {uploading ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <Upload size={16} />
              )}
              <span>Upload &amp; Validate</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Active Batch Rows Preview */}
      {activeBatch && (
        <Card className="overflow-hidden rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <CardTitle className="text-base">
                  Batch #{activeBatch.upload.id} —{" "}
                  {activeBatch.upload.file_name}
                </CardTitle>
                <ShipmentStatusBadge status={activeBatch.upload.status} />
              </div>
              <CardDescription className="mt-1 text-xs">
                Stored at{" "}
                <code className="rounded bg-muted px-1 py-0.5">
                  {activeBatch.upload.file_path}
                </code>{" "}
                • Total: {activeBatch.upload.total_rows} • Valid/Success:{" "}
                {activeBatch.upload.successful_rows} • Failed/Invalid:{" "}
                {activeBatch.upload.failed_rows}
              </CardDescription>
            </div>

            {hasValidRows && activeBatch.upload.status !== "completed" && (
              <Button
                type="button"
                disabled={processing}
                onClick={() => void handleProcessBatch(activeBatch.upload.id)}
                className="h-10 rounded-md px-5 font-semibold"
              >
                {processing ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <Play size={16} />
                )}
                <span>Create Valid Shipments</span>
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <BulkUploadRowsTable rows={activeBatch.rows} />
          </CardContent>
        </Card>
      )}

      {/* Upload History */}
      <Card className="overflow-hidden rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle className="text-base">Upload History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <BulkUploadsTable
            uploads={uploads}
            loading={loading}
            onInspect={(id) => void handleViewBatch(id)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
