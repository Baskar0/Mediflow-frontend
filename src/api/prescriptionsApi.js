import { apiRequest, downloadBlob } from "./client";

export function createPrescription(payload) {
  return apiRequest("/api/prescriptions", {
    method: "POST",
    body: payload,
  });
}

export function getPrescriptionById(id) {
  return apiRequest(`/api/prescriptions/${id}`);
}

export function checkPrescriptionAllergy({ patientId, consultationId, medicineId }) {
  const params = new URLSearchParams({
    medicineId: String(medicineId),
  });
  if (patientId) {
    params.set("patientId", String(patientId));
  }
  if (consultationId) {
    params.set("consultationId", String(consultationId));
  }
  return apiRequest(`/api/prescriptions/allergy-check?${params.toString()}`);
}

export function downloadPrescriptionPdf(prescriptionId) {
  return downloadBlob(`/api/prescriptions/${prescriptionId}/pdf`);
}

export function amendPrescription(prescriptionId, payload) {
  return apiRequest(`/api/prescriptions/${prescriptionId}/amend`, {
    method: "POST",
    body: payload,
  });
}

export function cancelPrescription(prescriptionId, reason) {
  return apiRequest(`/api/prescriptions/${prescriptionId}/cancel`, {
    method: "POST",
    body: { reason },
  });
}
