import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  KeyRound,
  LoaderCircle,
  MessageSquare,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Wallet,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Heading from "@/components/ui/heading";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { extractApiError } from "@/lib/axios";
import { notificationService } from "@/services/notification.service";
import type {
  NotificationItem,
  NotificationPagination,
} from "@/types/notification";

const CATEGORY_OPTIONS = [
  { value: "all", label: "All categories" },
  { value: "shipment", label: "Shipments" },
  { value: "cod", label: "COD & Settlements" },
  { value: "return", label: "Returns" },
  { value: "integration", label: "Integrations" },
  { value: "account", label: "Account" },
];

function formatDateTime(value: string): string {
  const parsed = new Date(value.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function NotificationIcon({ category }: { category: string }) {
  switch (category) {
    case "shipment":
      return <Package size={16} className="text-primary" />;
    case "cod":
      return <Wallet size={16} className="text-emerald-600" />;
    case "return":
      return <RotateCcw size={16} className="text-amber-600" />;
    case "integration":
      return <KeyRound size={16} className="text-sky-600" />;
    case "account":
      return <ShieldCheck size={16} className="text-violet-600" />;
    case "complaint":
      return <MessageSquare size={16} className="text-rose-600" />;
    default:
      return <Bell size={16} className="text-muted-foreground" />;
  }
}

export default function NotificationsPage() {
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<"all" | "unread" | "read">(
    "all",
  );
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pagination, setPagination] = useState<NotificationPagination>({
    page: 1,
    per_page: 15,
    total: 0,
    total_pages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(
    async (
      targetPage: number,
      targetStatus: "all" | "unread" | "read",
      targetCategory: string,
      isRefresh = false,
    ) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const res = await notificationService.list({
          page: targetPage,
          per_page: 15,
          status: targetStatus,
          type: targetCategory,
        });
        setItems(res.notifications);
        setUnreadCount(res.unread_count);
        setPagination(res.pagination);
      } catch (err) {
        setError(
          extractApiError(err, "Failed to load notifications.").message,
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadNotifications(page, statusFilter, categoryFilter);
  }, [loadNotifications, page, statusFilter, categoryFilter]);

  const handleMarkRead = async (item: NotificationItem) => {
    if (item.is_read) return;
    setBusyId(item.id);
    try {
      const res = await notificationService.markRead(item.id);
      setUnreadCount(res.unread_count);
      setItems((prev) =>
        statusFilter === "unread"
          ? prev.filter((n) => n.id !== item.id)
          : prev.map((n) => (n.id === item.id ? res.notification : n)),
      );
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to mark notification as read.").message,
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.is_read) {
      await handleMarkRead(item);
    }
    if (item.action_url) {
      navigate(item.action_url);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationService.markAllRead();
      toast.success("All notifications marked as read.");
      await loadNotifications(1, statusFilter, categoryFilter, true);
      setPage(1);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to mark all notifications as read.")
          .message,
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDelete = async (id: number) => {
    setBusyId(id);
    try {
      await notificationService.remove(id);
      toast.success("Notification deleted.");
      await loadNotifications(page, statusFilter, categoryFilter, true);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to delete notification.").message,
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Notifications"
          description="Stay updated on shipments, COD collections, settlements, returns, and integrations."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading || refreshing}
            onClick={() =>
              void loadNotifications(page, statusFilter, categoryFilter, true)
            }
          >
            <RefreshCw
              size={14}
              className={refreshing ? "animate-spin" : ""}
            />
            <span>Refresh</span>
          </Button>
          {unreadCount > 0 && (
            <Button
              type="button"
              size="sm"
              disabled={markingAll}
              onClick={() => void handleMarkAllRead()}
            >
              {markingAll ? (
                <LoaderCircle size={14} className="animate-spin" />
              ) : (
                <CheckCheck size={14} />
              )}
              <span>Mark All Read ({unreadCount})</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(["all", "unread", "read"] as const).map((tab) => {
            const active = statusFilter === tab;
            return (
              <Button
                key={tab}
                type="button"
                variant={active ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setStatusFilter(tab);
                  setPage(1);
                }}
              >
                <span className="capitalize">{tab}</span>
                {tab === "unread" && unreadCount > 0 && (
                  <span
                    className={`ml-1 rounded-full px-1.5 text-[10px] font-semibold ${
                      active
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-primary/10 text-primary"
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </Button>
            );
          })}
        </div>

        <div className="w-full sm:w-52">
          <Select
            value={categoryFilter}
            onValueChange={(value) => {
              setCategoryFilter(value ?? "all");
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle size={20} className="animate-spin text-primary" />
              <span>Loading notifications...</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle size={20} />
              </div>
              <p className="text-sm font-medium text-foreground">
                Unable to load notifications
              </p>
              <p className="text-xs text-muted-foreground">{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  void loadNotifications(page, statusFilter, categoryFilter)
                }
              >
                Try Again
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Bell size={22} />
              </div>
              <p className="text-sm font-semibold text-foreground">
                No notifications found
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {statusFilter === "unread"
                  ? "You are all caught up! No unread notifications."
                  : "Activity updates for your merchant account will appear here."}
              </p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-border/60">
                {items.map((item) => {
                  const busy = busyId === item.id;
                  return (
                    <li
                      key={item.id}
                      className={`flex flex-col gap-3 px-4 py-3.5 transition-colors sm:flex-row sm:items-start sm:justify-between ${
                        !item.is_read ? "bg-primary/[0.03]" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleOpenItem(item)}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <NotificationIcon category={item.category} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm ${
                                !item.is_read
                                  ? "font-semibold text-foreground"
                                  : "font-medium text-foreground/85"
                              }`}
                            >
                              {item.title}
                            </span>
                            {!item.is_read && (
                              <Badge className="h-4 px-1.5 text-[10px]">
                                Unread
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {item.message}
                          </p>
                          <p className="text-[11px] text-muted-foreground/80">
                            {formatDateTime(item.created_at)}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5 sm:pl-3">
                        {!item.is_read && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => void handleMarkRead(item)}
                          >
                            <Check size={13} />
                            <span>Mark Read</span>
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={busy}
                          onClick={() => void handleDelete(item.id)}
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Delete notification"
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {pagination.total_pages > 1 && (
                <div className="flex items-center justify-between border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
                  <span>
                    Page {pagination.page} of {pagination.total_pages} (
                    {pagination.total} total)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page <= 1 || loading || refreshing}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        page >= pagination.total_pages || loading || refreshing
                      }
                      onClick={() =>
                        setPage((p) =>
                          Math.min(pagination.total_pages, p + 1),
                        )
                      }
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
