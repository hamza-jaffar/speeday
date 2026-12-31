import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import GuestRoute from "@/components/routes/guest-route";
import ProtectedRoute from "@/components/routes/protected-route";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/auth-context";
import MerchantLayout from "@/layouts/merchant-layout";
import LoginPage from "@/pages/auth/login";
import PendingApprovalPage from "@/pages/auth/pending-approval";
import RegisterPage from "@/pages/auth/register";
import DashboardPage from "@/pages/dashboard/dashboard";
import ProfilePage from "@/pages/profile/profile";
import ShipmentsPlaceholderPage from "@/pages/shipments/shipments-placeholder";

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
                <Route
                  path="/shipments"
                  element={
                    <ShipmentsPlaceholderPage
                      title="All Shipments"
                      description="Your merchant shipments list and tracking history will appear here."
                    />
                  }
                />
                <Route
                  path="/shipments/create"
                  element={
                    <ShipmentsPlaceholderPage
                      title="Create Shipment"
                      description="Book a new courier pickup and generate shipping labels here."
                    />
                  }
                />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  );
}
