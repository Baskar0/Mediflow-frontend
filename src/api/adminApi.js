import { apiRequest } from "./client";

export function createStaffUser(payload) {
  return apiRequest("/api/admin/users", {
    method: "POST",
    body: payload,
  });
}

export function deactivateUser(userId) {
  return apiRequest(`/api/admin/users/${userId}`, {
    method: "DELETE",
  });
}
