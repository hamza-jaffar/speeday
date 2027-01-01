import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CheckCheck,
  KeyRound,
  LoaderCircle,
  MessageSquare,
  Package,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { extractApiError } from "@/lib/axios";
import { notificationService } from "@/services/notification.service";
import type { NotificationItem } from "@/types/notification";

const POLL_INTERVAL_MS = 30_000;

function formatRelativeTime(value: string): string {
  const parsed = new Date(value.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return value;

  const diffSec = Math.floor((Date.now() - parsed.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function NotificationIcon({ category }: { category: string }) {
  switch (category) {
    case "shipment":
      return <Package size={15} className="text-primary" />;
    case "cod":
      return <Wallet size={15} className="text-emerald-600" />;
    case "return":
      return <RotateCcw size={15} className="text-amber-600" />;
    case "integration":
      return <KeyRound size={15} className="text-sky-600" />;
    case "account":
      return <ShieldCheck size={15} className="text-violet-600" />;
    case "complaint":
      return <MessageSquare size={15} className="text-rose-600" />;
    default:
      return <Bell size={15} className="text-muted-foreground" />;
  }
}

export function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const count = await notificationService.unreadCount();
      setUnreadCount(count);
    } catch {
      // Silent background poll failure
    }
  }, []);

  const fetchRecent = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationService.list({ page: 1, per_page: 8 });
      setItems(res.notifications);
      setUnreadCount(res.unread_count);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to load notifications.").message,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch + lightweight polling paused when tab is hidden
  useEffect(() => {
    void fetchUnreadCount();

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchUnreadCount();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchUnreadCount();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchUnreadCount]);

  useEffect(() => {
    if (open) {
      void fetchRecent();
    }
  }, [open, fetchRecent]);

  const handleOpenNotification = async (item: NotificationItem) => {
    if (!item.is_read) {
      try {
        const res = await notificationService.markRead(item.id);
        setUnreadCount(res.unread_count);
        setItems((prev) =>
          prev.map((n) =>
            n.id === item.id ? { ...n, is_read: true, read_at: res.notification.read_at } : n,
          ),
        );
      } catch {
        // Navigate anyway even if read update failed transiently
      }
    }

    setOpen(false);
    if (item.action_url) {
      navigate(item.action_url);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationService.markAllRead();
      setUnreadCount(0);
      setItems((prev) =>
        prev.map((n) => ({
          ...n,
          is_read: true,
          read_at: n.read_at ?? new Date().toISOString(),
        })),
      );
      toast.success("All notifications marked as read.");
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to mark all notifications as read.")
          .message,
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative"
            aria-label="Notifications"
          />
        }
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
            {badgeText}
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0 sm:w-96">
        <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              Notifications
            </h3>
            {unreadCount > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                {unreadCount} unread
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={markingAll}
              onClick={() => void handleMarkAllRead()}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              {markingAll ? (
                <LoaderCircle size={12} className="animate-spin" />
              ) : (
                <CheckCheck size={13} />
              )}
              <span>Mark all read</span>
            </Button>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
              <LoaderCircle size={16} className="animate-spin text-primary" />
              <span>Loading notifications...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
              <Bell size={20} className="text-muted-foreground/60" />
              <p className="text-xs font-medium text-foreground">
                No notifications yet
              </p>
              <p className="text-[11px] text-muted-foreground">
                Updates about shipments, COD, and settlements will appear here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void handleOpenNotification(item)}
                    className={`flex w-full items-start gap-3 px-3.5 py-3 text-left transition-colors hover:bg-muted/60 ${
                      !item.is_read ? "bg-primary/[0.03]" : ""
                    }`}
                  >
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <NotificationIcon category={item.category} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`truncate text-xs ${
                            !item.is_read
                              ? "font-semibold text-foreground"
                              : "font-medium text-foreground/85"
                          }`}
                        >
                          {item.title}
                        </p>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {formatRelativeTime(item.created_at)}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                        {item.message}
                      </p>
                    </div>
                    {!item.is_read && (
                      <span
                        className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary"
                        aria-label="Unread"
                      />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-border px-3.5 py-2 text-center">
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="inline-flex text-xs font-medium text-primary hover:underline"
          >
            View all notifications
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
