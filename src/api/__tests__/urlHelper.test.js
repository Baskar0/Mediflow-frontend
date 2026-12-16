/* global describe, expect, test */
import { normalizeApiBaseUrl } from "../urlHelper";

describe("normalizeApiBaseUrl", () => {
  test("returns empty string when rawValue is undefined, null, or whitespace", () => {
    expect(normalizeApiBaseUrl(undefined)).toBe("");
    expect(normalizeApiBaseUrl(null)).toBe("");
    expect(normalizeApiBaseUrl("   ")).toBe("");
  });

  test("trims whitespace and strips trailing slashes", () => {
    expect(normalizeApiBaseUrl("  https://mediflow-backend-f7li.onrender.com///  ")).toBe(
      "https://mediflow-backend-f7li.onrender.com"
    );
  });

  test("strips trailing /api or /api/ suffix to prevent duplicate /api/api paths", () => {
    expect(normalizeApiBaseUrl("https://mediflow-backend-f7li.onrender.com/api")).toBe(
      "https://mediflow-backend-f7li.onrender.com"
    );
    expect(normalizeApiBaseUrl("http://localhost:8080/api/")).toBe("http://localhost:8080");
  });
});
