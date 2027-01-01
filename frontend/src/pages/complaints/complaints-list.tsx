import { useCallback, useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  LoaderCircle,
  MessageSquarePlus,
  Search,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { extractApiError } from "@/lib/axios";
import { complaintService } from "@/services/complaint.service";
import type { ComplaintCategory, ComplaintTicket } from "@/types/complaint";

const STATUS_TABS = [
  { key: "", label: "All" },
  { key: "new", label: "New" },
  { key: "in_progress", label: "In Progress" },
  { key: "waiting_for_merchant", label: "Waiting" },
  { key: "resolved", label: "Resolved" },
  { key: "closed", label: "Closed" },
];

export default function ComplaintsListPage() {
  const [tickets, setTickets] = useState<ComplaintTicket[]>([]);
  const [categories, setCategories] = useState<ComplaintCategory[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [category, setCategory] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await complaintService.list({
        status: statusFilter || undefined,
        search: search || undefined,
      });
      setTickets(res.tickets);
      setCategories(res.categories);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load complaints.").message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const selectedCat = categories.find((c) => c.key === category);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category) {
      toast.error("Please select a category.");
      return;
    }
    const fd = new FormData();
    fd.append("category", category);
    fd.append("subject", subject);
    fd.append("description", description);
    if (trackingNumber.trim()) {
      fd.append("tracking_number", trackingNumber.trim());
    }
    if (files) {
      Array.from(files).forEach((file) => fd.append("attachments[]", file));
    }

    setSubmitting(true);
    try {
      await complaintService.create(fd);
      toast.success("Complaint submitted successfully.");
      setModalOpen(false);
      setCategory("");
      setTrackingNumber("");
      setSubject("");
      setDescription("");
      setFiles(null);
      await loadTickets();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to submit complaint.").message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Complaints & Support"
          description="Submit shipment or billing complaints and track support replies."
        />
        <Button type="button" size="sm" onClick={() => setModalOpen(true)}>
          <MessageSquarePlus size={14} />
          <span>New Complaint</span>
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TABS.map((t) => (
            <Button
              key={t.key || "all"}
              type="button"
              size="sm"
              variant={statusFilter === t.key ? "default" : "outline"}
              onClick={() => setStatusFilter(t.key)}
            >
              {t.label}
            </Button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            size={14}
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            placeholder="Search ticket, CN, subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle size={18} className="animate-spin text-primary" />
              <span>Loading tickets...</span>
            </div>
          ) : tickets.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-muted-foreground">
              No complaint tickets found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Ticket #</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>CN</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tickets.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        <div className="flex items-center gap-2">
                          <span>{t.ticket_number}</span>
                          {t.has_unread_support_reply && (
                            <Badge className="h-4 px-1.5 text-[10px]">
                              New reply
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">{t.category_label}</TableCell>
                      <TableCell className="max-w-xs truncate text-xs font-medium">
                        {t.subject}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {t.tracking_number ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            t.priority === "critical" ? "destructive" : "outline"
                          }
                          className="text-[10px] capitalize"
                        >
                          {t.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-[10px] capitalize">
                          {t.status.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          render={<Link to={`/complaints/${t.ticket_number}`} />}
                        >
                          Open
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <DialogPrimitive.Root open={modalOpen} onOpenChange={setModalOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <DialogPrimitive.Title className="text-base font-semibold">
                  Submit Complaint
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-muted-foreground">
                  Attach evidence (JPG, PNG, PDF up to 5MB each) if available.
                </DialogPrimitive.Description>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v ?? "")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.key} value={c.key}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>
                  Shipment CN{" "}
                  {selectedCat?.requires_cn ? "(required)" : "(optional)"}
                </Label>
                <Input
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="SPD-YYYYMMDD-XXXXXX"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Subject</Label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of the issue"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Description</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  placeholder="Describe the issue in detail..."
                />
              </div>

              <div className="space-y-1.5">
                <Label>Attachments</Label>
                <Input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  multiple
                  onChange={(e) => setFiles(e.target.files)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting && (
                    <LoaderCircle size={14} className="animate-spin" />
                  )}
                  <span>Submit Ticket</span>
                </Button>
              </div>
            </form>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
