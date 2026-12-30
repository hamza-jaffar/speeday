import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import GuestRoute from "@/components/routes/guest-route";
import ProtectedRoute from "@/components/routes/protected-route";
import { AuthProvider } from "@/contexts/auth-context";
import LoginPage from "@/pages/auth/login";
import PendingApprovalPage from "@/pages/auth/pending-approval";
import RegisterPage from "@/pages/auth/register";
import DashboardPage from "@/pages/dashboard/dashboard";

export default function App() {
  return (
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
            <Route path="/dashboard" element={<DashboardPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
