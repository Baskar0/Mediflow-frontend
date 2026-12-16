/* global describe, expect, test, jest, beforeEach */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LoginPage from "../pages/LoginPage";

const mockLogin = jest.fn();
const mockGoogleLogin = jest.fn();
const mockShowToast = jest.fn();
const mockGetMyPatientProfile = jest.fn();

jest.mock("../context/AuthContext", () => ({
  useAuth: () => ({
    login: mockLogin,
    googleLogin: mockGoogleLogin,
  }),
}));

jest.mock("../components/ToastProvider", () => ({
  useToast: () => ({
    showToast: mockShowToast,
  }),
}));

jest.mock("../api/patientsApi", () => ({
  getMyPatientProfile: (...args) => mockGetMyPatientProfile(...args),
}));

jest.mock("../components/CookieConsentBanner", () => function MockCookieBanner() {
  return null;
});

jest.mock("@react-oauth/google", () => ({
  GoogleLogin: () => <div data-testid="google-login-widget">Google Sign-In</div>,
}));

jest.mock("gsap", () => ({
  __esModule: true,
  default: {
    context: (cb) => {
      cb();
      return { revert: () => {} };
    },
    from: () => {},
  },
}));

describe("LoginPage client-side validation & submission", () => {
  beforeEach(() => {
    mockLogin.mockReset();
    mockGoogleLogin.mockReset();
    mockShowToast.mockReset();
    mockGetMyPatientProfile.mockReset();
  });

  test("renders login form, shows required-field validation alert when empty, and calls login on valid submit", async () => {
    mockLogin.mockResolvedValue({
      token: "jwt-token-123",
      role: "DOCTOR",
      email: "deepak.peds@example.com",
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const emailInput = screen.getByLabelText(/^email$/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    const signInButton = screen.getByRole("button", { name: /^sign in$/i });

    expect(emailInput).toBeInTheDocument();
    expect(passwordInput).toBeInTheDocument();

    // Submit empty credentials -> displays client-side validation alert and skips login call
    fireEvent.click(signInButton);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /please enter both email and password/i
    );
    expect(mockLogin).not.toHaveBeenCalled();

    // Fill valid doctor credentials and submit
    fireEvent.change(emailInput, { target: { value: "  deepak.peds@example.com  " } });
    fireEvent.change(passwordInput, { target: { value: "ClinicPass#2026" } });
    fireEvent.click(signInButton);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledTimes(1);
      expect(mockLogin).toHaveBeenCalledWith({
        email: "deepak.peds@example.com",
        password: "ClinicPass#2026",
      });
    });
  });
});
