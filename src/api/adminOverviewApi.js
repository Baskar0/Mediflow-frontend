import { apiRequest } from "./client";

function buildQuery(paramsObj) {
  const params = new URLSearchParams();
  Object.entries(paramsObj).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      params.set(k, String(v));
    }
  });
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function getIncomeAnalytics({ period = "daily", date, year, month } = {}) {
  return apiRequest(`/api/admin/overview/income${buildQuery({ period, date, year, month })}`);
}

export function getDiseaseAnalytics({ period = "daily", date, year, month, limit = 10 } = {}) {
  return apiRequest(
    `/api/admin/overview/diseases${buildQuery({ period, date, year, month, limit })}`
  );
}

export function getDoctorBookingsAnalytics(date) {
  return apiRequest(`/api/admin/overview/doctor-bookings${buildQuery({ date })}`);
}

export function getAttendanceOverview(date) {
  return apiRequest(`/api/admin/overview/attendance${buildQuery({ date })}`);
}

export function overrideDoctorAttendance(payload) {
  return apiRequest("/api/admin/overview/attendance/override", {
    method: "POST",
    body: payload,
  });
}

export function generateAttendancePin() {
  return apiRequest("/api/admin/overview/attendance/pin", {
    method: "POST",
  });
}

export function updateAttendancePolicy(payload, date) {
  return apiRequest(`/api/admin/overview/attendance/policy${buildQuery({ date })}`, {
    method: "PUT",
    body: payload,
  });
}

export function updateDoctorAbsenceReason(doctorId, payload) {
  return apiRequest(`/api/admin/overview/attendance/${doctorId}/absence-reason`, {
    method: "PUT",
    body: payload,
  });
}

export function getDoctorMonthlyAttendance(doctorId, { year, month } = {}) {
  return apiRequest(
    `/api/admin/overview/doctors/${doctorId}/monthly-attendance${buildQuery({ year, month })}`
  );
}

export function getAdminAuditLogs({ limit = 100 } = {}) {
  return apiRequest(`/api/admin/audit-logs${buildQuery({ limit })}`);
}
