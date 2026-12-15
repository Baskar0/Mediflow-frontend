import { apiRequest } from './client';

export function normalizePatientPayload(formValues) {
  const parsedUserId =
    formValues.userId === '' || formValues.userId === null || formValues.userId === undefined
      ? null
      : Number(formValues.userId);

  return {
    userId: Number.isNaN(parsedUserId) ? null : parsedUserId,
    name: formValues.name.trim(),
    dob: formValues.dob || null,
    gender: formValues.gender || null,
    phone: formValues.phone.trim(),
    bloodGroup: formValues.bloodGroup || null,
  };
}

export function getPatients(search = '') {
  if (search && String(search).trim()) {
    const params = new URLSearchParams({ search: String(search).trim() });
    return apiRequest(`/api/patients?${params.toString()}`);
  }
  return apiRequest('/api/patients');
}

export function getMyPatientProfile() {
  return apiRequest('/api/patients/me');
}

export function updateMyPatientProfile(formValues) {
  return apiRequest('/api/patients/me', {
    method: 'PUT',
    body: {
      ...normalizePatientPayload(formValues),
      consentAccepted: Boolean(formValues.consentAccepted),
    },
  });
}

export function getPatientById(id) {
  return apiRequest(`/api/patients/${id}`);
}

export function getPatientHistory(patientId) {
  return apiRequest(`/api/patients/${patientId}/history`);
}

export function exportMyPatientData() {
  return apiRequest('/api/me/export');
}

export function createPatient(formValues) {
  return apiRequest('/api/patients', {
    method: 'POST',
    body: normalizePatientPayload(formValues),
  });
}

export function updatePatient(id, formValues) {
  return apiRequest(`/api/patients/${id}`, {
    method: 'PUT',
    body: normalizePatientPayload(formValues),
  });
}

export function deletePatient(id) {
  return apiRequest(`/api/patients/${id}`, {
    method: 'DELETE',
  });
}
