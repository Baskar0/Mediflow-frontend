import { apiRequest } from "./client";

export function getAllergyClasses() {
  return apiRequest("/api/allergy-classes");
}

export function getPatientAllergies(patientId) {
  return apiRequest(`/api/patients/${patientId}/allergies`);
}

export function getPatientAllergyHistory(patientId) {
  return apiRequest(`/api/patients/${patientId}/allergies/history`);
}

export function addPatientAllergy(patientId, payload) {
  return apiRequest(`/api/patients/${patientId}/allergies`, {
    method: "POST",
    body: payload,
  });
}

export function deletePatientAllergy(patientId, allergyId) {
  return apiRequest(`/api/patients/${patientId}/allergies/${allergyId}`, {
    method: "DELETE",
  });
}

export function updatePatientAllergyStatus(patientId, status) {
  return apiRequest(`/api/patients/${patientId}/allergy-status`, {
    method: "PUT",
    body: { status },
  });
}
