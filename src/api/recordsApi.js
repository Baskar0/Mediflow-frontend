import { apiRequest, downloadBlob } from "./client";

export async function uploadMedicalRecord(file, patientId = null) {
  const formData = new FormData();
  formData.append("file", file);
  if (patientId !== null && patientId !== "" && patientId !== undefined) {
    formData.append("patientId", String(patientId));
  }

  return apiRequest("/api/records", {
    method: "POST",
    body: formData,
  });
}

export function getMyRecords() {
  return apiRequest("/api/records");
}

export function getMyShares() {
  return apiRequest("/api/shares");
}

export function createRecordShare(payload) {
  return apiRequest("/api/shares", {
    method: "POST",
    body: payload,
  });
}

export function revokeRecordShare(shareId) {
  return apiRequest(`/api/shares/${shareId}`, {
    method: "DELETE",
  });
}

export function getSharedRecords() {
  return apiRequest("/api/shared-records");
}

export function getMyAccessLogs() {
  return apiRequest("/api/access-logs/mine");
}

export function downloadMedicalRecord(recordId) {
  return downloadBlob(`/api/records/${recordId}/download`);
}

export function deleteMedicalRecord(recordId) {
  return apiRequest(`/api/records/${recordId}`, {
    method: "DELETE",
  });
}