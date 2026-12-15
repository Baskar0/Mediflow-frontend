import { apiRequest, downloadBlob } from "./client";

export function getAccessLogs() {
  return apiRequest("/api/audit-reports/access-logs");
}

export function getAuditDashboard() {
  return apiRequest("/api/audit-reports/dashboard");
}

export function exportAuditReport(type = "summary", format = "csv") {
  const params = new URLSearchParams({ type, format });
  return downloadBlob(`/api/audit-reports/export?${params.toString()}`);
}