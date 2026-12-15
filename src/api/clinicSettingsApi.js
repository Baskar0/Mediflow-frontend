import { apiRequest } from "./client";

export function getClinicSettings() {
  return apiRequest("/api/clinic-settings");
}

export function updateClinicSettings(payload) {
  return apiRequest("/api/clinic-settings", {
    method: "PUT",
    body: payload,
  });
}
