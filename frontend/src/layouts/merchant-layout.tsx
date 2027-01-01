import { Outlet, useLocation } from "react-router-dom";

import { AppSidebar } from "@/components/app-sidebar";
import { NotificationBell } from "@/components/notifications/notification-bell";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/use-auth";

const routeTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/profile": "Profile & Merchant",
  "/shipments": "All Shipments",
  "/shipments/create": "Create Shipment",
  "/shipments/bulk": "Bulk Upload",
  "/shipments/pickups": "Pickup Requests",
  "/shipments/returns": "Shipment Returns",
  "/finance": "Finance Overview",
  "/finance/cod-collections": "COD Collections",
  "/finance/settlements": "Settlements",
  "/finance/transactions": "Transactions & Ledger",
  "/finance/bank-accounts": "Bank Accounts",
  "/integrations/shopify": "Shopify Integration",
  "/settings": "Settings",
  "/settings/api-keys": "API Keys",
  "/notifications": "Notifications",
  "/audit-logs": "Audit Logs",
};

export default function MerchantLayout() {
  const { pathname } = useLocation();
  const { merchant } = useAuth();
  const pageTitle =
    routeTitles[pathname] ??
    (pathname.startsWith("/shipments/")
      ? "Shipment Details"
      : pathname.startsWith("/finance/settlements/")
        ? "Settlement Details"
        : "Merchant Portal");

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 overflow-x-clip">
        <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-2 border-b bg-card/95 px-4 backdrop-blur-sm transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className="-ml-1 shrink-0" />
            <Separator
              orientation="vertical"
              className="mr-2 shrink-0 data-[orientation=vertical]:h-4"
            />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList>
                <BreadcrumbItem className="min-w-0">
                  <BreadcrumbPage className="truncate">{pageTitle}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex min-w-0 items-center gap-3">
            <NotificationBell />
            <div className="hidden min-w-0 items-center gap-2 text-right sm:flex">
              <span className="truncate text-sm font-medium text-foreground">
                {merchant?.business_name}
              </span>
              <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {merchant?.merchant_code}
              </span>
            </div>
          </div>
        </header>

        <div className="min-w-0 flex-1 p-4 md:p-8">
          <div className="mx-auto w-full min-w-0">
            <Outlet />
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
