import { apiRequest } from "./client";

export function getTodayQueue(doctorId) {
  const params = new URLSearchParams({
    doctorId: String(doctorId),
  });
  return apiRequest(`/api/queue/today?${params.toString()}`);
}

export function getQueueBoard(doctorId) {
  const params = new URLSearchParams({
    doctorId: String(doctorId),
  });
  return apiRequest(`/api/queue/board?${params.toString()}`);
}
