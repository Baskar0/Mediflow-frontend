const ADMIN_ROUTES = [
  "/",
  "/overview",
  "/overview/analytics",
  "/overview/bookings",
  "/overview/attendance",
  "/overview/audit-logs",
];

const ROLE_ROUTES = {
  ADMIN: ADMIN_ROUTES,
  DOCTOR: [
    "/",
    "/overview",
    "/patients",
    "/queue",
    "/consultations",
    "/prescriptions",
    "/records",
  ],
  RECEPTIONIST: [
    "/",
    "/overview",
    "/patients",
    "/doctors",
    "/queue",
    "/board",
    "/billing",
  ],
  PATIENT: [
    "/",
    "/overview",
    "/doctors",
    "/queue",
    "/records",
    "/billing",
    "/my-history",
    "/my-allergies",
    "/complete-profile",
  ],
};

export function getAllowedRoutes(role) {
  const normalized = String(role || "").toUpperCase();
  return ROLE_ROUTES[normalized] || ["/"];
}

export function isRouteAllowed(role, pathname) {
  return getAllowedRoutes(role).includes(pathname);
}

export function getDefaultRouteForRole(role) {
  const normalized = String(role || "").toUpperCase();
  if (normalized === "ADMIN") return "/overview";
  const allowed = getAllowedRoutes(role);
  if (allowed.includes("/patients")) return "/patients";
  if (allowed.includes("/queue")) return "/queue";
  return allowed[0] || "/";
}
