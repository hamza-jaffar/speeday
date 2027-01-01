import * as React from "react";
import {
  BarChart3Icon,
  HistoryIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  MessageSquareIcon,
  PackageIcon,
  SearchIcon,
  ShoppingBagIcon,
  WalletIcon,
} from "lucide-react";
import { Link } from "react-router-dom";

import Logo from "@/components/logo";
import { NavMain, type NavMainItem } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

const navMain: NavMainItem[] = [
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: <LayoutDashboardIcon />,
  },
  {
    title: "Shipments",
    url: "/shipments",
    icon: <PackageIcon />,
    items: [
      {
        title: "All Shipments",
        url: "/shipments",
      },
      {
        title: "Create Shipment",
        url: "/shipments/create",
      },
      {
        title: "Bulk Upload",
        url: "/shipments/bulk",
      },
      {
        title: "Pickup Requests",
        url: "/shipments/pickups",
      },
      {
        title: "Load Sheets",
        url: "/shipments/load-sheets",
      },
      {
        title: "Shipper Advice",
        url: "/shipments/advice",
      },
      {
        title: "Returns",
        url: "/shipments/returns",
      },
    ],
  },
  {
    title: "Finance",
    url: "/finance",
    icon: <WalletIcon />,
    items: [
      {
        title: "Overview",
        url: "/finance",
      },
      {
        title: "COD Collections",
        url: "/finance/cod-collections",
      },
      {
        title: "Settlements",
        url: "/finance/settlements",
      },
      {
        title: "Transactions & Ledger",
        url: "/finance/transactions",
      },
      {
        title: "Bank Accounts",
        url: "/finance/bank-accounts",
      },
      {
        title: "Credit Ledger",
        url: "/finance/credit-ledger",
      },
    ],
  },
  {
    title: "Complaints",
    url: "/complaints",
    icon: <MessageSquareIcon />,
  },
  {
    title: "Track Parcel",
    url: "/track",
    icon: <SearchIcon />,
  },
  {
    title: "Reports",
    url: "/reports/shipments",
    icon: <BarChart3Icon />,
    items: [
      {
        title: "Shipment Reports",
        url: "/reports/shipments",
      },
      {
        title: "Delivery Performance",
        url: "/reports/delivery-performance",
      },
      {
        title: "RTO Reports",
        url: "/reports/rto",
      },
      {
        title: "COD Reports",
        url: "/reports/cod",
      },
    ],
  },
  {
    title: "Shopify",
    url: "/integrations/shopify",
    icon: <ShoppingBagIcon />,
  },
  {
    title: "API Keys",
    url: "/settings/api-keys",
    icon: <KeyRoundIcon />,
  },
  {
    title: "Audit Logs",
    url: "/audit-logs",
    icon: <HistoryIcon />,
  },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Speeday Merchant Portal"
              render={<Link to="/dashboard" />}
              className="hover:bg-transparent active:bg-transparent"
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
                S
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <Logo className="text-lg" />
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavMain items={navMain} />
      </SidebarContent>

      <SidebarFooter>
        <NavUser />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
