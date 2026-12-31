import { Outlet, useLocation } from "react-router-dom";

import { AppSidebar } from "@/components/app-sidebar";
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
  "/audit-logs": "Audit Logs",
};

export default function MerchantLayout() {
  const { pathname } = useLocation();
  const { merchant } = useAuth();
  const pageTitle =
    routeTitles[pathname] ??
    (pathname.startsWith("/shipments/") ? "Shipment Details" : "Merchant Portal");

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-2 border-b bg-card/95 px-4 backdrop-blur-sm transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-[orientation=vertical]:h-4"
            />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbPage>{pageTitle}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="hidden items-center gap-2 text-right sm:flex">
            <span className="text-sm font-medium text-foreground">
              {merchant?.business_name}
            </span>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {merchant?.merchant_code}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
