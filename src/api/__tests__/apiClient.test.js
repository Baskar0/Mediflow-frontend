/* global describe, expect, test, jest, beforeEach, afterEach */
import { getAppointments } from "../appointmentsApi";
import {
  ApiError,
  apiRequest,
  clearStoredAuth,
  consumeAuthNotice,
  downloadBlob,
  getApiBaseUrl,
  getStoredAuth,
  setAuthNotice,
  setStoredAuth,
  subscribeLoading,
} from "../client";
import { doctorPunchOut, getOrCreateDeviceFingerprint } from "../doctorAttendanceApi";

describe("MediFlow apiClient & exported helper coverage", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.__MEDIFLOW_CONFIG__ = { API_BASE_URL: "  https://mediflow.example.com/api/ " };
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    delete window.__MEDIFLOW_CONFIG__;
    globalThis.fetch = originalFetch;
  });

  test("reads/clears stored auth tokens, notices, and normalized base URL", () => {
    expect(getStoredAuth()).toBeNull();
    setStoredAuth({ token: "abc.def.ghi", role: "RECEPTIONIST" });
    expect(getStoredAuth()).toEqual({ token: "abc.def.ghi", role: "RECEPTIONIST" });
    clearStoredAuth();
    expect(getStoredAuth()).toBeNull();

    setAuthNotice("Session expired. Please log in again.");
    expect(consumeAuthNotice()).toBe("Session expired. Please log in again.");
    expect(consumeAuthNotice()).toBe("");

    expect(getApiBaseUrl()).toBe("https://mediflow.example.com");
  });

  test("attaches JWT Bearer token from localStorage, toggles loading listeners, and skips auth when requested", async () => {
    setStoredAuth({ token: "jwt-bearer-xyz", role: "ADMIN" });
    const loadingStates = [];
    const unsubscribe = subscribeLoading((active) => loadingStates.push(active));

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ items: [] }),
    });

    await getAppointments({ doctorId: 3, patientId: 9, search: "rahul" });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "https://mediflow.example.com/api/appointments?doctorId=3&patientId=9&search=rahul",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({ Authorization: "Bearer jwt-bearer-xyz" }),
      })
    );
    expect(loadingStates).toEqual([true, false]);
    unsubscribe();

    await apiRequest("/api/auth/login", {
      method: "POST",
      body: { email: "user@example.com", password: "secret" },
      skipAuth: true,
    });
    const loginCallHeaders = globalThis.fetch.mock.calls[1][1].headers;
    expect(loginCallHeaders.Authorization).toBeUndefined();
    expect(loginCallHeaders["Content-Type"]).toBe("application/json");
  });

  test("maps HTTP 403 server errors into ApiError and handles downloadBlob and punch-out fingerprint", async () => {
    setStoredAuth({ token: "doctor-jwt-2", role: "DOCTOR" });
    globalThis.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 403,
      headers: { get: () => "application/json" },
      json: async () => ({ message: "Forbidden record share", details: ["share_expired"] }),
    });

    await expect(apiRequest("/api/records/12/download")).rejects.toEqual(
      expect.objectContaining({
        status: 403,
        message: "Forbidden record share",
        details: ["share_expired"],
      })
    );

    const mockBlob = new Blob(["PDF-BYTES"], { type: "application/pdf" });
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: { get: () => "application/pdf" },
      blob: async () => mockBlob,
    });
    const downloaded = await downloadBlob("/api/prescriptions/5/pdf");
    expect(downloaded).toBe(mockBlob);

    const fp = getOrCreateDeviceFingerprint();
    expect(fp).toMatch(/^mf-/);
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ status: "CHECKED_OUT", dutyDurationMinutes: 480 }),
    });
    const out = await doctorPunchOut();
    expect(out.status).toBe("CHECKED_OUT");
    expect(new ApiError({ message: "test", status: 400 }).name).toBe("ApiError");
  });
});
