import { apiRequest } from "./client";

export function getAppointments({ doctorId, patientId, search } = {}) {
  const params = new URLSearchParams();
  if (doctorId) {
    params.set("doctorId", String(doctorId));
  }
  if (patientId) {
    params.set("patientId", String(patientId));
  }
  if (search && String(search).trim()) {
    params.set("search", String(search).trim());
  }
  const query = params.toString();
  return apiRequest(query ? `/api/appointments?${query}` : "/api/appointments");
}

export function getMyAppointments() {
  return apiRequest("/api/appointments/my");
}

export function bookAppointment(payload) {
  return apiRequest("/api/appointments", {
    method: "POST",
    body: payload,
  });
}

export function registerWalkIn(payload) {
  return apiRequest("/api/appointments/walk-in", {
    method: "POST",
    body: payload,
  });
}

export function checkInAppointment(id) {
  return apiRequest(`/api/appointments/${id}/check-in`, {
    method: "PATCH",
  });
}

export function startAppointment(id) {
  return apiRequest(`/api/appointments/${id}/start`, {
    method: "PATCH",
  });
}

export function completeAppointment(id) {
  return apiRequest(`/api/appointments/${id}/complete`, {
    method: "PATCH",
  });
}

export function noShowAppointment(id) {
  return apiRequest(`/api/appointments/${id}/no-show`, {
    method: "PATCH",
  });
}

export function cancelAppointment(id) {
  return apiRequest(`/api/appointments/${id}/cancel`, {
    method: "PATCH",
  });
}

export function rescheduleAppointment(id, newSlotId) {
  return apiRequest(`/api/appointments/${id}/reschedule`, {
    method: "POST",
    body: { newSlotId: Number(newSlotId) },
  });
}
