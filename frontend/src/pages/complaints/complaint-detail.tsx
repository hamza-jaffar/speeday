import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, LoaderCircle, Paperclip, Send } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { extractApiError } from "@/lib/axios";
import { complaintService } from "@/services/complaint.service";
import type { ComplaintDetail } from "@/types/complaint";

export default function ComplaintDetailPage() {
  const { ticketNumber = "" } = useParams();
  const [detail, setDetail] = useState<ComplaintDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  const [sending, setSending] = useState(false);

  const loadTicket = useCallback(async () => {
    setLoading(true);
    try {
      const res = await complaintService.show(ticketNumber);
      setDetail(res);
    } catch (err) {
      toast.error(extractApiError(err, "Complaint ticket not found.").message);
    } finally {
      setLoading(false);
    }
  }, [ticketNumber]);

  useEffect(() => {
    void loadTicket();
  }, [loadTicket]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !replyText.trim()) return;
    const fd = new FormData();
    fd.append("ticket_id", String(detail.ticket.id));
    fd.append("message", replyText.trim());
    if (files) {
      Array.from(files).forEach((f) => fd.append("attachments[]", f));
    }
    setSending(true);
    try {
      const updated = await complaintService.reply(fd);
      setDetail(updated);
      setReplyText("");
      setFiles(null);
      toast.success("Reply posted.");
    } catch (err) {
      toast.error(extractApiError(err, "Failed to send reply.").message);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle size={20} className="animate-spin text-primary" />
        <span>Loading ticket...</span>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" render={<Link to="/complaints" />}>
          <ArrowLeft size={14} />
          <span>Back to Complaints</span>
        </Button>
        <p className="text-sm text-muted-foreground">Ticket not found.</p>
      </div>
    );
  }

  const { ticket, messages } = detail;
  const apiBase = import.meta.env.VITE_API_BASE_URL ?? "/speeday/backend";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" render={<Link to="/complaints" />}>
          <ArrowLeft size={14} />
          <span>Back</span>
        </Button>
        <Heading title={ticket.ticket_number} description={ticket.subject} />
        <Badge variant="secondary" className="capitalize">
          {ticket.status.replace(/_/g, " ")}
        </Badge>
        <Badge
          variant={ticket.priority === "critical" ? "destructive" : "outline"}
          className="capitalize"
        >
          {ticket.priority}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Conversation Thread</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-xl border p-4 text-sm ${
                m.sender_role === "support"
                  ? "border-primary/30 bg-primary/5"
                  : "border-border bg-muted/20"
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold">
                  {m.sender_name}{" "}
                  <span className="font-normal text-muted-foreground capitalize">
                    ({m.sender_role})
                  </span>
                </span>
                <span className="text-muted-foreground">{m.created_at}</span>
              </div>
              <p className="whitespace-pre-wrap text-xs leading-relaxed">
                {m.message}
              </p>
              {m.attachments.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {m.attachments.map((att) => (
                    <a
                      key={att.id}
                      href={`${apiBase}${att.download_url}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 text-[11px] font-medium hover:bg-muted"
                    >
                      <Paperclip size={12} />
                      <span>{att.original_name}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}

          {ticket.status !== "closed" && (
            <form
              onSubmit={handleReply}
              className="space-y-3 border-t border-border pt-4"
            >
              <Textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={
                  ticket.status === "resolved"
                    ? "Reply to reopen this resolved ticket..."
                    : "Write your reply..."
                }
              />
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  multiple
                  onChange={(e) => setFiles(e.target.files)}
                  className="sm:max-w-xs"
                />
                <Button type="submit" size="sm" disabled={sending}>
                  {sending ? (
                    <LoaderCircle size={14} className="animate-spin" />
                  ) : (
                    <Send size={14} />
                  )}
                  <span>Send Reply</span>
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
