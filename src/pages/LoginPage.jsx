import { GoogleLogin } from "@react-oauth/google";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { consumeAuthNotice } from "../api/client";
import { getMyPatientProfile } from "../api/patientsApi";
import CookieConsentBanner from "../components/CookieConsentBanner";
import { useToast } from "../components/ToastProvider";
import { getDefaultRouteForRole, isRouteAllowed } from "../config/roleAccess";
import { useAuth } from "../context/AuthContext";

const CAPABILITY_BADGES = [
  {
    label: "Role-Based Access",
    icon: "shield",
  },
  {
    label: "Encrypted Records",
    icon: "lock",
  },
  {
    label: "Live Queue & Billing",
    icon: "pulse",
  },
];

function CapabilityIcon({ name }) {
  const common = {
    width: 14,
    height: 14,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.1,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };

  switch (name) {
    case "shield":
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "lock":
      return (
        <svg {...common}>
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M3 12h4l3-7 4 14 3-7h4" />
        </svg>
      );
  }
}

export default function LoginPage() {
  const { login, googleLogin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || "";
  const hasGoogleClientId = Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim());

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(() => consumeAuthNotice());
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    const ctx = gsap.context(() => {
      gsap.from(".js-login-enter", {
        y: 10,
        opacity: 0,
        duration: 0.3,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, wrapperRef);

    return () => ctx.revert();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both email and password.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const session = await login({ email: trimmedEmail, password });
      let needsProfileCompletion = false;
      if (String(session?.role || "").toUpperCase() === "PATIENT") {
        try {
          const profile = await getMyPatientProfile();
          if (profile && profile.profileCompleted === false) {
            needsProfileCompletion = true;
          }
        } catch {
          needsProfileCompletion = false;
        }
      }
      const target = needsProfileCompletion
        ? "/complete-profile"
        : redirectTo && isRouteAllowed(session?.role, redirectTo)
        ? redirectTo
        : getDefaultRouteForRole(session?.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || "Invalid credentials");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    const idToken = credentialResponse?.credential;
    if (!idToken) {
      const msg = "Google sign-in did not return an ID token.";
      setError(msg);
      showToast({ variant: "error", title: "Google Sign-In failed", message: msg });
      return;
    }

    setError("");
    setGoogleSubmitting(true);
    try {
      const session = await googleLogin(idToken);
      let needsProfileCompletion = false;
      if (String(session?.role || "").toUpperCase() === "PATIENT") {
        try {
          const profile = await getMyPatientProfile();
          if (!profile || profile.profileCompleted === false) {
            needsProfileCompletion = true;
          }
        } catch {
          needsProfileCompletion = true;
        }
      }
      showToast({
        variant: "success",
        title: "Welcome to MediFlow",
        message: needsProfileCompletion
          ? "Please complete your patient profile before booking."
          : `Signed in as ${session?.email || "patient"} via Google.`,
      });
      navigate(
        needsProfileCompletion ? "/complete-profile" : getDefaultRouteForRole(session?.role),
        { replace: true }
      );
    } catch (err) {
      const msg = err.message || "Google sign-in failed";
      setError(msg);
      showToast({ variant: "error", title: "Google Sign-In failed", message: msg });
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleGoogleError = () => {
    const msg = "Google sign-in was cancelled or failed. Please try again.";
    setError(msg);
    showToast({ variant: "error", title: "Google Sign-In failed", message: msg });
  };

  const handleUnconfiguredGoogle = () => {
    const msg = "Google Sign-In is not configured (missing VITE_GOOGLE_CLIENT_ID).";
    setError(msg);
    showToast({ variant: "warning", title: "Google Sign-In unavailable", message: msg });
  };

  return (
    <div className="auth-wrapper" ref={wrapperRef}>
      <div className="auth-shell-card auth-shell-card--split">
        <section className="auth-form-panel js-login-enter" aria-label="Sign In Form">
          <div className="auth-form-inner">
            <div className="auth-form-brand-row">
              <Link to="/" className="auth-brand-header">
                <div className="brand-mark" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 4v16M4 12h16"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <span className="brand-title">MediFlow</span>
              </Link>
              <Link to="/" className="auth-back-link">
                &larr; Home
              </Link>
            </div>

            <h1>Welcome Back!</h1>
            <p className="muted">
              Sign in to access your clinic workspace and patient portal.
            </p>

            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <form
              noValidate
              onSubmit={handleSubmit}
              className="form-grid"
              style={{ marginTop: error ? "14px" : 0 }}
            >
              <div className="field">
                <label htmlFor="login-email">Email</label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <rect
                        x="3"
                        y="5"
                        width="18"
                        height="14"
                        rx="2"
                        stroke="currentColor"
                        strokeWidth="1.9"
                      />
                      <path
                        d="M3 7l9 6 9-6"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <input
                    id="login-email"
                    type="email"
                    inputMode="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="login-password">Password</label>
                <div className="auth-input-wrap password-input-wrap">
                  <span className="auth-input-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <rect
                        x="5"
                        y="11"
                        width="14"
                        height="10"
                        rx="2"
                        stroke="currentColor"
                        strokeWidth="1.9"
                      />
                      <path
                        d="M8 11V7a4 4 0 018 0v4"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 4.2A10.9 10.9 0 0112 4c5.5 0 9.8 4.2 11 8-0.5 1.7-1.6 3.5-3.2 4.9M6.6 6.6C4.4 8.1 2.7 10.1 2 12c1.2 3.8 5.5 8 10 8 1.6 0 3.1-0.4 4.5-1.1"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12z"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.9" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="auth-forgot-row">
                <Link to="/forgot-password">Forgot Password?</Link>
              </div>

              <button
                type="submit"
                className="btn btn-primary auth-submit-btn"
                disabled={submitting || googleSubmitting}
              >
                {submitting ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <div className="auth-divider auth-divider--upper">OR</div>

            <div className="auth-google-slot">
              {hasGoogleClientId ? (
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={handleGoogleError}
                  theme="outline"
                  size="large"
                  text="continue_with"
                  shape="rectangular"
                  logo_alignment="center"
                  width="320"
                />
              ) : (
                <button
                  type="button"
                  className="btn-google"
                  onClick={handleUnconfiguredGoogle}
                  disabled={googleSubmitting}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1C3.3 21.3 7.3 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.3 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.3C.5 8.2 0 10 0 12s.5 3.8 1.3 5.4l4-3.1z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"
                    />
                  </svg>
                  <span>{googleSubmitting ? "Signing in with Google..." : "Continue with Google"}</span>
                </button>
              )}
            </div>

            <div className="auth-footer-links">
              <p className="auth-footer">
                Don&apos;t have an Account? <Link to="/register">Create patient account</Link>
              </p>
              <Link to="/privacy" className="auth-privacy-link">
                Privacy Policy
              </Link>
            </div>
          </div>
        </section>

        <aside className="auth-hero-panel js-login-enter" aria-label="MediFlow Clinical Overview">
          <div className="auth-hero-panel__content">
            <h2>Streamlined Outpatient Care, Built for Clinics</h2>

            <blockquote className="auth-hero-quote">
              <span className="auth-hero-quote__mark" aria-hidden="true">
                &ldquo;
              </span>
              <p>
                Real-time queue tokens, allergy-checked digital prescriptions, and patient-owned
                encrypted medical records brought together in one unified clinic workspace.
              </p>
            </blockquote>

            <div className="auth-hero-attribution">
              <div className="auth-hero-attribution__avatar" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 4v16M4 12h16"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div>
                <div className="auth-hero-attribution__title">MediFlow Outpatient Suite</div>
                <div className="auth-hero-attribution__sub">
                  OPD Queue &bull; Prescriptions &bull; Records &amp; Billing
                </div>
              </div>
            </div>
          </div>

          <div className="auth-hero-panel__footer">
            <div className="auth-hero-eyebrow">BUILT FOR CLINICAL TEAMS &amp; PATIENTS</div>
            <div className="auth-capability-row">
              {CAPABILITY_BADGES.map((badge) => (
                <span className="auth-capability-badge" key={badge.label}>
                  <CapabilityIcon name={badge.icon} />
                  <span>{badge.label}</span>
                </span>
              ))}
            </div>
            <p className="auth-hero-disclaimer">
              Decision support only. The doctor remains responsible.
            </p>
          </div>
        </aside>
      </div>
      <CookieConsentBanner />
    </div>
  );
}
