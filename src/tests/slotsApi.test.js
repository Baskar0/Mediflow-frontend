/* global describe, expect, test, jest, beforeEach */
import { addDoctorSlot, getSlots, updateDoctorSlot } from "../api/slotsApi";
import { normalizeApiBaseUrl } from "../api/urlHelper";

const mockApiRequest = jest.fn(async (endpoint, options = {}) => ({
  url: `${normalizeApiBaseUrl("http://localhost:8080")}${endpoint}`,
  method: options.method || "GET",
  body: options.body,
}));

jest.mock("../api/client", () => ({
  apiRequest: (...args) => mockApiRequest(...args),
}));

describe("Doctor Slots API alignment", () => {
  beforeEach(() => {
    mockApiRequest.mockClear();
  });

  test("getSlots, addDoctorSlot, and updateDoctorSlot hit /api/doctors/{doctorId}/slots", async () => {
    const listRes = await getSlots(7, "2026-12-16");
    expect(listRes.url).toBe("http://localhost:8080/api/doctors/7/slots?date=2026-12-16");
    expect(listRes.method).toBe("GET");

    const addRes = await addDoctorSlot(7, {
      slotDate: "2026-12-16",
      startTime: "13:00",
      endTime: "13:30",
    });
    expect(addRes.url).toBe("http://localhost:8080/api/doctors/7/slots");
    expect(addRes.method).toBe("POST");

    const editRes = await updateDoctorSlot(7, 99, {
      startTime: "13:15",
      endTime: "13:45",
      status: "AVAILABLE",
    });
    expect(editRes.url).toBe("http://localhost:8080/api/doctors/7/slots/99");
    expect(editRes.method).toBe("PUT");
  });
});
