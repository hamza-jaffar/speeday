import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import GuestRoute from "@/components/routes/guest-route";
import ProtectedRoute from "@/components/routes/protected-route";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/auth-context";
import MerchantLayout from "@/layouts/merchant-layout";
import ForgotPasswordPage from "@/pages/auth/forgot-password";
import LoginPage from "@/pages/auth/login";
import PendingApprovalPage from "@/pages/auth/pending-approval";
import RegisterPage from "@/pages/auth/register";
import ResetPasswordPage from "@/pages/auth/reset-password";
import AuditLogsPage from "@/pages/audit/audit-logs";
import ComplaintDetailPage from "@/pages/complaints/complaint-detail";
import ComplaintsListPage from "@/pages/complaints/complaints-list";
import DashboardPage from "@/pages/dashboard/dashboard";
import BankAccountsPage from "@/pages/finance/bank-accounts";
import CodCollectionsPage from "@/pages/finance/cod-collections";
import CreditInvoiceDetailPage from "@/pages/finance/credit-invoice-detail";
import CreditLedgerPage from "@/pages/finance/credit-ledger";
import FinanceOverviewPage from "@/pages/finance/finance-overview";
import SettlementDetailPage from "@/pages/finance/settlement-detail";
import SettlementsPage from "@/pages/finance/settlements";
import TransactionsPage from "@/pages/finance/transactions";
import ShopifyIntegrationPage from "@/pages/integrations/shopify";
import NotificationsPage from "@/pages/notifications/notifications";
import ProfilePage from "@/pages/profile/profile";
import CodReportsPage from "@/pages/reports/cod-reports";
import DeliveryPerformancePage from "@/pages/reports/delivery-performance";
import RtoReportsPage from "@/pages/reports/rto-reports";
import ShipmentReportsPage from "@/pages/reports/shipment-reports";
import ApiKeysPage from "@/pages/settings/api-keys";
import SettingsPage from "@/pages/settings/settings";
import BulkUploadPage from "@/pages/shipments/bulk-upload";
import LoadSheetsPage from "@/pages/shipments/load-sheets";
import PickupRequestsPage from "@/pages/shipments/pickup-requests";
import ShipmentCreatePage from "@/pages/shipments/shipment-create";
import ShipmentDetailPage from "@/pages/shipments/shipment-detail";
import ShipmentReturnsPage from "@/pages/shipments/shipment-returns";
import ShipperAdvicePage from "@/pages/shipments/shipper-advice";
import ShipmentsListPage from "@/pages/shipments/shipments-list";
import PublicTrackingPage from "@/pages/tracking/public-tracking";

export default function App() {
  return (
    <TooltipProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/track" element={<PublicTrackingPage />} />
            <Route path="/track/:cn" element={<PublicTrackingPage />} />

            <Route element={<GuestRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/forgot-password"
                element={<ForgotPasswordPage />}
              />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>

            <Route path="/pending-approval" element={<PendingApprovalPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<MerchantLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/settings/api-keys" element={<ApiKeysPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/shipments" element={<ShipmentsListPage />} />
                <Route
                  path="/shipments/create"
                  element={<ShipmentCreatePage />}
                />
                <Route path="/shipments/bulk" element={<BulkUploadPage />} />
                <Route
                  path="/shipments/pickups"
                  element={<PickupRequestsPage />}
                />
                <Route
                  path="/shipments/load-sheets"
                  element={<LoadSheetsPage />}
                />
                <Route
                  path="/shipments/advice"
                  element={<ShipperAdvicePage />}
                />
                <Route
                  path="/shipments/returns"
                  element={<ShipmentReturnsPage />}
                />
                <Route
                  path="/shipments/:trackingNumber"
                  element={<ShipmentDetailPage />}
                />
                <Route path="/finance" element={<FinanceOverviewPage />} />
                <Route
                  path="/finance/cod-collections"
                  element={<CodCollectionsPage />}
                />
                <Route
                  path="/finance/settlements"
                  element={<SettlementsPage />}
                />
                <Route
                  path="/finance/settlements/:reference"
                  element={<SettlementDetailPage />}
                />
                <Route
                  path="/finance/transactions"
                  element={<TransactionsPage />}
                />
                <Route
                  path="/finance/bank-accounts"
                  element={<BankAccountsPage />}
                />
                <Route
                  path="/finance/credit-ledger"
                  element={<CreditLedgerPage />}
                />
                <Route
                  path="/finance/credit-ledger/invoices/:invoiceNumber"
                  element={<CreditInvoiceDetailPage />}
                />
                <Route path="/complaints" element={<ComplaintsListPage />} />
                <Route
                  path="/complaints/:ticketNumber"
                  element={<ComplaintDetailPage />}
                />
                <Route
                  path="/reports"
                  element={<Navigate to="/reports/shipments" replace />}
                />
                <Route
                  path="/reports/shipments"
                  element={<ShipmentReportsPage />}
                />
                <Route
                  path="/reports/delivery-performance"
                  element={<DeliveryPerformancePage />}
                />
                <Route path="/reports/rto" element={<RtoReportsPage />} />
                <Route path="/reports/cod" element={<CodReportsPage />} />
                <Route
                  path="/integrations/shopify"
                  element={<ShopifyIntegrationPage />}
                />
                <Route path="/audit-logs" element={<AuditLogsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
          <Toaster />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  );
}
