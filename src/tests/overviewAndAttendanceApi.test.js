/* global describe, expect, test, jest, beforeEach */
import {
  getAdminAuditLogs,
  getAttendanceOverview,
  getDiseaseAnalytics,
  getDoctorBookingsAnalytics,
  getDoctorMonthlyAttendance,
  getIncomeAnalytics,
  updateDoctorAbsenceReason,
} from "../api/adminOverviewApi";
import {
  doctorPunchIn,
  doctorPunchOut,
  getMyAttendanceStatus,
} from "../api/doctorAttendanceApi";
import { normalizeApiBaseUrl } from "../api/urlHelper";

const mockApiRequest = jest.fn(async (endpoint, options = {}) => ({
  url: `${normalizeApiBaseUrl("http://localhost:8080/api/")}${endpoint}`,
  method: options.method || "GET",
  body: options.body,
}));

jest.mock("../api/client", () => ({
  apiRequest: (...args) => mockApiRequest(...args),
}));

describe("Admin Overview & Doctor Attendance API route alignment", () => {
  beforeEach(() => {
    mockApiRequest.mockClear();
  });

  test("normalizeApiBaseUrl prevents //api and /api/api Endpoint not found mismatches", () => {
    expect(normalizeApiBaseUrl("http://localhost:8080/")).toBe("http://localhost:8080");
    expect(normalizeApiBaseUrl("http://localhost:8080/api")).toBe("http://localhost:8080");
    expect(normalizeApiBaseUrl("http://localhost:8080/api/")).toBe("http://localhost:8080");
    expect(normalizeApiBaseUrl("")).toBe("http://localhost:8080");
  });

  test("targets exact backend /api/admin/overview endpoints", async () => {
    const income = await getIncomeAnalytics({ period: "monthly", year: 2026, month: 12 });
    expect(income.url).toBe(
      "http://localhost:8080/api/admin/overview/income?period=monthly&year=2026&month=12"
    );

    const diseases = await getDiseaseAnalytics({ period: "daily", date: "2026-12-15", limit: 8 });
    expect(diseases.url).toBe(
      "http://localhost:8080/api/admin/overview/diseases?period=daily&date=2026-12-15&limit=8"
    );

    const bookings = await getDoctorBookingsAnalytics("2026-12-15");
    expect(bookings.url).toBe(
      "http://localhost:8080/api/admin/overview/doctor-bookings?date=2026-12-15"
    );

    const attendance = await getAttendanceOverview("2026-12-15");
    expect(attendance.url).toBe(
      "http://localhost:8080/api/admin/overview/attendance?date=2026-12-15"
    );

    const absence = await updateDoctorAbsenceReason(42, {
      date: "2026-12-15",
      absenceCategory: "APPROVED_LEAVE",
      absenceReason: "Approved Leave",
    });
    expect(absence.url).toBe(
      "http://localhost:8080/api/admin/overview/attendance/42/absence-reason"
    );
    expect(absence.method).toBe("PUT");

    const monthly = await getDoctorMonthlyAttendance(42, { year: 2026, month: 12 });
    expect(monthly.url).toBe(
      "http://localhost:8080/api/admin/overview/doctors/42/monthly-attendance?year=2026&month=12"
    );

    const auditLogs = await getAdminAuditLogs({ limit: 50 });
    expect(auditLogs.url).toBe("http://localhost:8080/api/admin/audit-logs?limit=50");
    expect(auditLogs.method).toBe("GET");
  });

  test("hits exact doctor duty punch-in / punch-out / status endpoints", async () => {
    const status = await getMyAttendanceStatus();
    expect(status.url).toBe("http://localhost:8080/api/doctor/attendance/status");

    const punchIn = await doctorPunchIn({ checkinPin: "123456" });
    expect(punchIn.url).toBe("http://localhost:8080/api/doctor/attendance/punch-in");
    expect(punchIn.method).toBe("POST");

    const punchOut = await doctorPunchOut();
    expect(punchOut.url).toBe("http://localhost:8080/api/doctor/attendance/punch-out");
    expect(punchOut.method).toBe("POST");
  });
});
