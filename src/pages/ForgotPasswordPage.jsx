import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ForgotPasswordPage() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const resp = await forgotPassword(email.trim());
      setMessage(
        resp?.message ||
          "If an account exists for that email, password reset instructions have been sent."
      );
    } catch (err) {
      setError(err.message || "Unable to submit password reset request");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="card auth-card">
        <h1>Forgot Password</h1>
        <p className="muted">
          Enter your email address to receive a single-use password reset token (valid for 30
          minutes).
        </p>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field">
            <label htmlFor="forgot-email">Email</label>
            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@clinic.com"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Sending..." : "Send Reset Instructions"}
          </button>
        </form>

        <p className="auth-footer">
          Already have a reset token? <Link to="/reset-password">Reset Password</Link> •{" "}
          <Link to="/login">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
}
