import { GoogleOAuthProvider } from "@react-oauth/google";
import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./App.css";
import ProtectedRoute from "./components/ProtectedRoute";
import { ToastProvider } from "./components/ToastProvider";
import TopProgressBar from "./components/TopProgressBar";
import { AuthProvider, useAuth } from "./context/AuthContext";

import { getDefaultRouteForRole } from "./config/roleAccess";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const CompleteProfilePage = lazy(() => import("./pages/CompleteProfilePage"));
const OverviewPage = lazy(() => import("./pages/OverviewPage"));
const PatientsPage = lazy(() => import("./pages/PatientsPage"));
const DoctorsSlotsPage = lazy(() => import("./pages/DoctorsSlotsPage"));
const AppointmentsQueuePage = lazy(() => import("./pages/AppointmentsQueuePage"));
const ConsultationsPage = lazy(() => import("./pages/ConsultationsPage"));
const PrescriptionsPage = lazy(() => import("./pages/PrescriptionsPage"));
const PharmacyPage = lazy(() => import("./pages/PharmacyPage"));
const BillingPage = lazy(() => import("./pages/BillingPage"));
const MedicalRecordsPage = lazy(() => import("./pages/MedicalRecordsPage"));
const AuditReportsPage = lazy(() => import("./pages/AuditReportsPage"));
const MyHistoryPage = lazy(() => import("./pages/MyHistoryPage"));
const MyAllergiesPage = lazy(() => import("./pages/MyAllergiesPage"));
const WaitingBoardPage = lazy(() => import("./pages/WaitingBoardPage"));
const ClinicSettingsPage = lazy(() => import("./pages/ClinicSettingsPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading, role } = useAuth();
  if (loading) {
    return <TopProgressBar active />;
  }
  if (isAuthenticated) {
    return <Navigate to={getDefaultRouteForRole(role)} replace />;
  }
  return children;
}

function AppRoutes() {
  const { loading } = useAuth();

  return (
    <>
      <TopProgressBar active={loading} />
      <Suspense fallback={<TopProgressBar active />}>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <RegisterPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicOnlyRoute>
                <ForgotPasswordPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/reset-password"
            element={
              <PublicOnlyRoute>
                <ResetPasswordPage />
              </PublicOnlyRoute>
            }
          />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route
            path="/complete-profile"
            element={
              <ProtectedRoute>
                <CompleteProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/"
            element={
              <PublicOnlyRoute>
                <LandingPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/welcome"
            element={
              <PublicOnlyRoute>
                <LandingPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/overview"
            element={
              <ProtectedRoute>
                <OverviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/overview/analytics"
            element={
              <ProtectedRoute>
                <OverviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/overview/bookings"
            element={
              <ProtectedRoute>
                <OverviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/overview/attendance"
            element={
              <ProtectedRoute>
                <OverviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/overview/audit-logs"
            element={
              <ProtectedRoute>
                <OverviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/patients"
            element={
              <ProtectedRoute>
                <PatientsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctors"
            element={
              <ProtectedRoute>
                <DoctorsSlotsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/queue"
            element={
              <ProtectedRoute>
                <AppointmentsQueuePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/board"
            element={
              <ProtectedRoute>
                <WaitingBoardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/consultations"
            element={
              <ProtectedRoute>
                <ConsultationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/prescriptions"
            element={
              <ProtectedRoute>
                <PrescriptionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/clinical"
            element={
              <ProtectedRoute>
                <PharmacyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pharmacy"
            element={
              <ProtectedRoute>
                <PharmacyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing"
            element={
              <ProtectedRoute>
                <BillingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/records"
            element={
              <ProtectedRoute>
                <MedicalRecordsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing-records"
            element={
              <ProtectedRoute>
                <AuditReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/audit"
            element={
              <ProtectedRoute>
                <AuditReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-history"
            element={
              <ProtectedRoute>
                <MyHistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-allergies"
            element={
              <ProtectedRoute>
                <MyAllergiesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/clinic-settings"
            element={
              <ProtectedRoute>
                <ClinicSettingsPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

export default function App() {
  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}
