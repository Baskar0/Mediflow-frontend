import { apiRequest } from "./client";

const DEVICE_FP_KEY = "mediflow_device_fp";

export function getOrCreateDeviceFingerprint() {
  try {
    let existing = localStorage.getItem(DEVICE_FP_KEY);
    if (!existing) {
      const randomToken =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2, 12)}`;
      existing = `mf-${randomToken}`;
      localStorage.setItem(DEVICE_FP_KEY, existing);
    }
    return existing;
  } catch {
    return "mf-browser-session";
  }
}

export function getMyAttendanceStatus() {
  return apiRequest("/api/doctor/attendance/status");
}

export function doctorPunchIn(payload = {}) {
  const deviceFingerprint = payload.deviceFingerprint || getOrCreateDeviceFingerprint();
  return apiRequest("/api/doctor/attendance/punch-in", {
    method: "POST",
    headers: { "X-Device-Fingerprint": deviceFingerprint },
    body: {
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      deviceFingerprint,
      checkinPin: payload.checkinPin || null,
    },
  });
}

export function doctorPunchOut(payload = {}) {
  const deviceFingerprint = payload.deviceFingerprint || getOrCreateDeviceFingerprint();
  return apiRequest("/api/doctor/attendance/punch-out", {
    method: "POST",
    headers: { "X-Device-Fingerprint": deviceFingerprint },
    body: {
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      deviceFingerprint,
    },
  });
}

export const doctorCheckIn = doctorPunchIn;
export const doctorCheckOut = doctorPunchOut;
