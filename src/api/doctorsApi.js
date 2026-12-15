import { apiRequest } from "./client";

export function getDoctors() {
  return apiRequest("/api/doctors");
}

export function getMyDoctorProfile() {
  return apiRequest("/api/doctors/me");
}

export function getDoctorById(id) {
  return apiRequest(`/api/doctors/${id}`);
}

export function createDoctor(payload) {
  return apiRequest("/api/doctors", {
    method: "POST",
    body: payload,
  });
}

export function updateDoctor(id, payload) {
  return apiRequest(`/api/doctors/${id}`, {
    method: "PUT",
    body: payload,
  });
}

export function deleteDoctor(id) {
  return apiRequest(`/api/doctors/${id}`, {
    method: "DELETE",
  });
}
