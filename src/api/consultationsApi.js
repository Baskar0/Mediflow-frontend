import { apiRequest } from "./client";

export function getConsultations() {
  return apiRequest("/api/consultations");
}

export function createConsultation(payload) {
  return apiRequest("/api/consultations", {
    method: "POST",
    body: payload,
  });
}