import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import GuestRoute from "@/components/routes/guest-route";
import ProtectedRoute from "@/components/routes/protected-route";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/auth-context";
import MerchantLayout from "@/layouts/merchant-layout";
import LoginPage from "@/pages/auth/login";
import PendingApprovalPage from "@/pages/auth/pending-approval";
import RegisterPage from "@/pages/auth/register";
import AuditLogsPage from "@/pages/audit/audit-logs";
import DashboardPage from "@/pages/dashboard/dashboard";
import ProfilePage from "@/pages/profile/profile";
import BulkUploadPage from "@/pages/shipments/bulk-upload";
import PickupRequestsPage from "@/pages/shipments/pickup-requests";
import ShipmentCreatePage from "@/pages/shipments/shipment-create";
import ShipmentDetailPage from "@/pages/shipments/shipment-detail";
import ShipmentReturnsPage from "@/pages/shipments/shipment-returns";
import ShipmentsListPage from "@/pages/shipments/shipments-list";

export default function App() {
  return (
    <TooltipProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            <Route element={<GuestRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            <Route path="/pending-approval" element={<PendingApprovalPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<MerchantLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/profile" element={<ProfilePage />} />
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
                  path="/shipments/returns"
                  element={<ShipmentReturnsPage />}
                />
                <Route path="/shipments/:id" element={<ShipmentDetailPage />} />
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
