import { apiRequest } from "./client";

export function getMedicines(search = "") {
  if (search && String(search).trim()) {
    const params = new URLSearchParams({ search: String(search).trim() });
    return apiRequest(`/api/medicines?${params.toString()}`);
  }
  return apiRequest("/api/medicines");
}

export function getLowStockMedicines() {
  return apiRequest("/api/medicines/low-stock");
}

export function getExpiringSoonMedicines(days = 60) {
  return apiRequest(`/api/medicines/expiring-soon?days=${days}`);
}

export function getMedicineById(id) {
  return apiRequest(`/api/medicines/${id}`);
}

export function createMedicine(payload) {
  return apiRequest("/api/medicines", {
    method: "POST",
    body: payload,
  });
}

export function updateMedicine(id, payload) {
  return apiRequest(`/api/medicines/${id}`, {
    method: "PUT",
    body: payload,
  });
}

export function adjustMedicineStock(id, payload) {
  return apiRequest(`/api/medicines/${id}/stock`, {
    method: "POST",
    body: payload,
  });
}

export function deleteMedicine(id) {
  return apiRequest(`/api/medicines/${id}`, {
    method: "DELETE",
  });
}
