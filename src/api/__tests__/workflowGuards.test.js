/* global describe, expect, test, jest, beforeEach, afterEach */
import { startAppointment } from "../appointmentsApi";
import { ApiError, clearStoredAuth, setStoredAuth } from "../client";
import { createConsultation } from "../consultationsApi";
import { doctorPunchIn } from "../doctorAttendanceApi";

describe("MediFlow clinical workflow & attendance guardrails", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    window.__MEDIFLOW_CONFIG__ = { API_BASE_URL: "http://localhost:8080" };
    setStoredAuth({ token: "doctor-jwt-token", role: "DOCTOR", email: "deepak.peds@example.com" });
  });

  afterEach(() => {
    clearStoredAuth();
    delete window.__MEDIFLOW_CONFIG__;
    globalThis.fetch = originalFetch;
  });

  test("rejects saving a consultation with 409 Conflict when appointment status is CHECKED_IN instead of IN_CONSULTATION", async () => {
    const conflictPayload = {
      status: 409,
      error: "Conflict",
      message:
        "Consultation requires appointment status IN_CONSULTATION (call /start first); current status is CHECKED_IN",
      path: "/api/consultations",
    };

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 409,
      headers: { get: () => "application/json" },
      json: async () => conflictPayload,
    });

    await expect(
      createConsultation({
        appointmentId: 51,
        complaint: "Persistent cough",
        diagnosis: "Acute bronchitis",
      })
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 409,
      message: expect.stringMatching(/IN_CONSULTATION[\s\S]*CHECKED_IN/),
    });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/consultations",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer doctor-jwt-token",
          "Content-Type": "application/json",
        }),
      })
    );
  });

  test("saves consultation successfully with 201 after appointment transitions via /start to IN_CONSULTATION", async () => {
    globalThis.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: { get: () => "application/json" },
        json: async () => ({ id: 51, status: "IN_CONSULTATION" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: { get: () => "application/json" },
        json: async () => ({
          id: 901,
          appointmentId: 51,
          complaint: "Persistent cough",
          diagnosis: "Acute bronchitis",
        }),
      });

    const started = await startAppointment(51);
    expect(started.status).toBe("IN_CONSULTATION");

    const saved = await createConsultation({
      appointmentId: 51,
      complaint: "Persistent cough",
      diagnosis: "Acute bronchitis",
    });
    expect(saved.id).toBe(901);
    expect(globalThis.fetch).toHaveBeenNthCalledWith(
      1,
      "http://localhost:8080/api/appointments/51/start",
      expect.objectContaining({ method: "PATCH" })
    );
    expect(globalThis.fetch).toHaveBeenNthCalledWith(
      2,
      "http://localhost:8080/api/consultations",
      expect.objectContaining({ method: "POST" })
    );
  });

  test("surfaces shared-device attendance anomaly flag from doctor punch-in", async () => {
    const flaggedAttendance = {
      doctorId: 12,
      status: "PRESENT",
      dutyStatusLabel: "On Duty",
      flagged: true,
      flagReason: "Device fingerprint shared with another doctor check-in today",
    };

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => flaggedAttendance,
    });

    const result = await doctorPunchIn({
      deviceFingerprint: "shared-kiosk-fp-01",
      checkinPin: "482910",
    });

    expect(result.flagged).toBe(true);
    expect(result.flagReason).toMatch(/Device fingerprint shared with another doctor check-in today/);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/doctor/attendance/punch-in",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer doctor-jwt-token",
          "X-Device-Fingerprint": "shared-kiosk-fp-01",
        }),
      })
    );
    expect(ApiError).toBeDefined();
  });
});
