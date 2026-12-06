import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";

// Layouts
import { AuthLayout, DashboardLayout } from "./components/layout";
import { AnalyticsTracker } from "./components/AnalyticsTracker";
import ScrollToTop from "./components/ScrollToTop";

// Auth Guards
import { RequireAuth, RequireAdmin, GuestOnly } from "./components/auth";

// Public Pages
import {
  LandingPage,
  LoginPage,
  RegisterPage,
  ForgotPasswordPage,
  BuyPage,
  PaymentCallbackPage,
  OrderTrackingPage,
  TermsPage,
  PrivacyPage,
  SupportPage,
  MaintenancePage,
} from "./pages/public";

// Dashboard Pages
import { DashboardPage, ProfilePage, SettingsPage } from "./pages/dashboard";

// Agent Pages
import {
  AgentOrdersPage,
  AgentWalletPage,
  AgentWithdrawalsPage,
  AgentPricingPage,
  AgentSubAgentsPage,
  AgentCustomersPage,
} from "./pages/agent";

// Admin Pages
import {
  AdminDashboardPage,
  AdminUsersPage,
  AdminOrdersPage,
  AdminBundlesPage,
  AdminCustomersPage,
  AdminWithdrawalsPage,
  AdminSystemPage,
  AdminReportsPage,
  AdminSmsPage,
  AdminPushPage,
  AdminAnalyticsPage,
  AdminProfitPage,
  AdminEventsPage,
  AdminPromotionsPage,
} from "./pages/admin";

function App() {
  const isMaintenanceMode = import.meta.env.VITE_MAINTENANCE_MODE === "true";

  if (isMaintenanceMode) {
    return <MaintenancePage />;
  }

  return (
    <BrowserRouter>
      <ScrollToTop />
      <AnalyticsTracker />
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/buy/:code" element={<BuyPage />} />
        <Route path="/payment/callback" element={<PaymentCallbackPage />} />
        <Route path="/track" element={<OrderTrackingPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/support" element={<SupportPage />} />

        {/* Auth Routes - Only for non-authenticated users */}
        <Route element={<GuestOnly />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/register/:code" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>
        </Route>

        {/* Protected Routes - Require authentication */}
        <Route element={<RequireAuth />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/orders" element={<AgentOrdersPage />} />
            <Route path="/bundles" element={<Navigate to="/pricing" replace />} />
            <Route path="/wallet" element={<AgentWalletPage />} />
            <Route path="/withdrawals" element={<AgentWithdrawalsPage />} />
            <Route path="/pricing" element={<AgentPricingPage />} />
            <Route path="/sub-agents" element={<AgentSubAgentsPage />} />
            <Route path="/customers" element={<AgentCustomersPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        {/* Admin Routes */}
        <Route element={<RequireAdmin />}>
          <Route element={<DashboardLayout />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/orders" element={<AdminOrdersPage />} />
            <Route path="/admin/bundles" element={<AdminBundlesPage />} />
            <Route path="/admin/promotions" element={<AdminPromotionsPage />} />
            <Route path="/admin/customers" element={<AdminCustomersPage />} />
            <Route
              path="/admin/withdrawals"
              element={<AdminWithdrawalsPage />}
            />
            <Route path="/admin/system" element={<AdminSystemPage />} />
            <Route path="/admin/reports" element={<AdminReportsPage />} />
            <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
            <Route path="/admin/profit" element={<AdminProfitPage />} />
            <Route path="/admin/sms" element={<AdminSmsPage />} />
            <Route path="/admin/push" element={<AdminPushPage />} />
            <Route path="/admin/events" element={<AdminEventsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        {/* Catch all - redirect to home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Global Toast Notifications */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: "#000000",
            color: "#FFFFFF",
            borderRadius: "14px",
            fontSize: "13px",
            padding: "12px 16px",
            boxShadow: "0 16px 40px rgba(0, 0, 0, 0.18)",
            whiteSpace: "pre-line",
            maxWidth: "460px",
          },
          success: {
            iconTheme: {
              primary: "#4ADE80",
              secondary: "#000000",
            },
          },
          error: {
            iconTheme: {
              primary: "#F87171",
              secondary: "#000000",
            },
            style: {
              background: "#000000",
              color: "#FFFFFF",
              borderRadius: "14px",
              fontSize: "13px",
              padding: "12px 16px",
              boxShadow: "0 16px 40px rgba(0, 0, 0, 0.18)",
              whiteSpace: "pre-line",
              maxWidth: "460px",
            },
          },
        }}
      />
    </BrowserRouter>
  );
}

export default App;
