import { useEffect, useRef } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getDefaultRouteForRole, isRouteAllowed } from "../config/roleAccess";
import { useAuth } from "../context/AuthContext";
import AppLayout from "./AppLayout";
import SkeletonLoader from "./SkeletonLoader";
import { useToast } from "./ToastProvider";
import TopProgressBar from "./TopProgressBar";

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, role, loading } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const notifiedPathRef = useRef("");

  const unauthorizedRoute = !loading && isAuthenticated && !isRouteAllowed(role, location.pathname);

  useEffect(() => {
    if (unauthorizedRoute && notifiedPathRef.current !== location.pathname) {
      notifiedPathRef.current = location.pathname;
      showToast({
        variant: "error",
        title: "You do not have permission",
        message: `Your role (${String(role || "").toUpperCase()}) cannot access ${location.pathname}.`,
      });
    }
  }, [unauthorizedRoute, location.pathname, role, showToast]);

  if (loading) {
    return (
      <>
        <TopProgressBar active />
        <AppLayout>
          <div className="page-stack">
            <SkeletonLoader variant="card" count={2} />
          </div>
        </AppLayout>
      </>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (unauthorizedRoute) {
    return (
      <Navigate
        to={getDefaultRouteForRole(role)}
        replace
        state={{ deniedFrom: location.pathname }}
      />
    );
  }

  return <AppLayout>{children}</AppLayout>;
}
