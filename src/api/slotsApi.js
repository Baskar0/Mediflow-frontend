import { apiRequest } from "./client";

export function createSlot(payload) {
  return apiRequest("/api/slots", {
    method: "POST",
    body: payload,
  });
}

export function addDoctorSlot(doctorId, payload) {
  return apiRequest(`/api/doctors/${doctorId}/slots`, {
    method: "POST",
    body: payload,
  });
}

export function updateDoctorSlot(doctorId, slotId, payload) {
  return apiRequest(`/api/doctors/${doctorId}/slots/${slotId}`, {
    method: "PUT",
    body: payload,
  });
}

export function generateSlots(payload) {
  return apiRequest("/api/slots/generate", {
    method: "POST",
    body: payload,
  });
}

export function bulkCreateSlots(payload) {
  return apiRequest("/api/slots/bulk", {
    method: "POST",
    body: payload,
  });
}

export function blockSlot(slotId) {
  return apiRequest(`/api/slots/${slotId}/block`, {
    method: "POST",
  });
}

export function getSlots(doctorId, date) {
  const params = new URLSearchParams({ date });
  return apiRequest(`/api/doctors/${doctorId}/slots?${params.toString()}`);
}
