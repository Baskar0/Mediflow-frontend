/* global describe, expect, test */
import {
  getAllowedRoutes,
  getDefaultRouteForRole,
  isRouteAllowed,
} from "../config/roleAccess";

describe("roleAccess ADMIN panel refactor", () => {
  const removedAdminRoutes = [
    "/patients",
    "/doctors",
    "/queue",
    "/board",
    "/consultations",
    "/prescriptions",
    "/pharmacy",
    "/billing",
    "/records",
    "/audit-reports",
    "/clinic-settings",
    "/my-history",
    "/my-allergies",
  ];

  test("ADMIN only has access to Overview sub-views and defaults to /overview", () => {
    expect(getAllowedRoutes("ADMIN")).toEqual([
      "/",
      "/overview",
      "/overview/analytics",
      "/overview/bookings",
      "/overview/attendance",
      "/overview/audit-logs",
    ]);
    expect(getDefaultRouteForRole("ADMIN")).toBe("/overview");
    expect(isRouteAllowed("ADMIN", "/")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/overview")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/overview/analytics")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/overview/bookings")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/overview/attendance")).toBe(true);
    expect(isRouteAllowed("ADMIN", "/overview/audit-logs")).toBe(true);

    removedAdminRoutes.forEach((route) => {
      expect(isRouteAllowed("ADMIN", route)).toBe(false);
    });
  });

  test("non-admin roles keep their clinical portal routes", () => {
    expect(isRouteAllowed("DOCTOR", "/overview")).toBe(true);
    expect(isRouteAllowed("DOCTOR", "/consultations")).toBe(true);
    expect(isRouteAllowed("DOCTOR", "/prescriptions")).toBe(true);
    expect(isRouteAllowed("RECEPTIONIST", "/queue")).toBe(true);
    expect(isRouteAllowed("RECEPTIONIST", "/billing")).toBe(true);
    expect(isRouteAllowed("PATIENT", "/my-history")).toBe(true);
    expect(isRouteAllowed("PATIENT", "/my-allergies")).toBe(true);
  });
});
