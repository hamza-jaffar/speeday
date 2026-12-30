import { useEffect, useState, type ReactNode } from "react";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import Logo from "@/components/logo";
import { useAuth } from "@/hooks/use-auth";

interface NavSubItem {
  label: string;
  to: string;
  icon: ReactNode;
}

type NavItem =
  | {
      type: "link";
      id: string;
      label: string;
      to: string;
      icon: ReactNode;
    }
  | {
      type: "dropdown";
      id: string;
      label: string;
      icon: ReactNode;
      children: NavSubItem[];
    };

const navigationItems: NavItem[] = [
  {
    type: "link",
    id: "dashboard",
    label: "Dashboard",
    to: "/dashboard",
    icon: <LayoutDashboard size={19} />,
  },
  {
    type: "dropdown",
    id: "shipments",
    label: "Shipments",
    icon: <Package size={19} />,
    children: [
      {
        label: "All Shipments",
        to: "/shipments",
        icon: <Package size={16} />,
      },
      {
        label: "Create Shipment",
        to: "/shipments/create",
        icon: <PlusCircle size={16} />,
      },
    ],
  },
  {
    type: "dropdown",
    id: "account",
    label: "Account",
    icon: <Settings size={19} />,
    children: [
      {
        label: "Profile & Merchant",
        to: "/profile",
        icon: <UserRound size={16} />,
      },
    ],
  },
];

function getInitialOpenGroups(pathname: string): Record<string, boolean> {
  const open: Record<string, boolean> = {};
  for (const item of navigationItems) {
    if (
      item.type === "dropdown" &&
      item.children.some((child) => pathname.startsWith(child.to))
    ) {
      open[item.id] = true;
    }
  }
  return open;
}

export default function MerchantLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, merchant, logout } = useAuth();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    getInitialOpenGroups(location.pathname),
  );
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleGroup = (groupId: string) => {
    if (isCollapsed) {
      setIsCollapsed(false);
      setOpenGroups((prev) => ({ ...prev, [groupId]: true }));
      return;
    }

    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-dvh bg-[#F7F5F1] text-ink">
      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#E8E2DA] bg-white transition-all duration-200 ease-out lg:sticky lg:top-0 lg:h-dvh ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${isCollapsed ? "w-64 lg:w-20" : "w-64"}`}
        aria-label="Merchant sidebar navigation"
      >
        {/* Sidebar Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[#EFECE7] px-4 ${
            isCollapsed ? "lg:justify-center" : "justify-between"
          }`}
        >
          <Link
            to="/dashboard"
            className={`flex items-center overflow-hidden ${
              isCollapsed ? "lg:hidden" : ""
            }`}
          >
            <Logo className="text-xl" />
          </Link>

          {isCollapsed && (
            <Link
              to="/dashboard"
              title="Speeday Merchant Portal"
              className="hidden h-9 w-9 items-center justify-center rounded-xl bg-brand-orange text-sm font-bold text-white lg:flex"
            >
              S
            </Link>
          )}

          {/* Desktop collapse toggle */}
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#68645D] transition hover:bg-[#F7F5F1] hover:text-[#171717] lg:flex"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
          </button>

          {/* Mobile close button */}
          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#68645D] transition hover:bg-[#F7F5F1] hover:text-[#171717] lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>
        </div>

        {/* Collapsed expand button below logo on desktop */}
        {isCollapsed && (
          <div className="hidden justify-center border-b border-[#EFECE7] py-2 lg:flex">
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#68645D] transition hover:bg-[#F7F5F1] hover:text-[#171717]"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen size={17} />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
          {navigationItems.map((item) => {
            if (item.type === "link") {
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  onClick={() => setIsMobileOpen(false)}
                  title={isCollapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      isCollapsed ? "lg:justify-center lg:px-0" : ""
                    } ${
                      isActive
                        ? "bg-orange-50 font-semibold text-brand-orange"
                        : "text-[#514C45] hover:bg-[#F7F5F1] hover:text-[#171717]"
                    }`
                  }
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className={isCollapsed ? "lg:hidden" : ""}>
                    {item.label}
                  </span>
                </NavLink>
              );
            }

            const isGroupActive = item.children.some((child) =>
              location.pathname.startsWith(child.to),
            );
            const isOpen = Boolean(openGroups[item.id]);

            return (
              <div key={item.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  aria-expanded={isOpen}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isCollapsed ? "lg:justify-center lg:px-0" : ""
                  } ${
                    isGroupActive
                      ? "bg-orange-50/70 font-semibold text-brand-orange"
                      : "text-[#514C45] hover:bg-[#F7F5F1] hover:text-[#171717]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="shrink-0">{item.icon}</span>
                    <span className={isCollapsed ? "lg:hidden" : ""}>
                      {item.label}
                    </span>
                  </span>

                  <ChevronDown
                    size={16}
                    className={`shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    } ${isCollapsed ? "lg:hidden" : ""}`}
                  />
                </button>

                {isOpen && (
                  <div
                    className={`space-y-1 pl-4 ${
                      isCollapsed ? "lg:hidden" : ""
                    }`}
                  >
                    {item.children.map((child) => (
                      <NavLink
                        key={child.to}
                        to={child.to}
                        end
                        onClick={() => setIsMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors ${
                            isActive
                              ? "bg-orange-50 font-semibold text-brand-orange"
                              : "text-[#68645D] hover:bg-[#F7F5F1] hover:text-[#171717]"
                          }`
                        }
                      >
                        <span className="shrink-0">{child.icon}</span>
                        <span>{child.label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="border-t border-[#EFECE7] p-3">
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title={isCollapsed ? "Sign out" : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#68645D] transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-60 ${
              isCollapsed ? "lg:justify-center lg:px-0" : ""
            }`}
          >
            <LogOut size={18} className="shrink-0" />
            <span className={isCollapsed ? "lg:hidden" : ""}>
              {loggingOut ? "Signing out..." : "Sign out"}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-[#E8E2DA] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8E2DA] text-[#514C45] transition hover:bg-[#F7F5F1] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu size={19} />
            </button>

            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-[#171717]">
                {merchant?.business_name}
              </p>
              <p className="text-xs text-[#858078]">
                {merchant?.merchant_code}
              </p>
            </div>
          </div>

          <Link
            to="/profile"
            className="flex items-center gap-3 rounded-xl px-2.5 py-1.5 transition hover:bg-[#F7F5F1]"
          >
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-[#171717]">
                {user?.name}
              </p>
              <p className="text-xs text-[#858078]">{user?.email}</p>
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-50 text-sm font-bold text-brand-orange">
              {user?.name?.charAt(0).toUpperCase() ?? "M"}
            </div>
          </Link>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
