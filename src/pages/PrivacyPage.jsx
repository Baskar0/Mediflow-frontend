import { Link } from "react-router-dom";
import CookieConsentBanner from "../components/CookieConsentBanner";
import { useAuth } from "../context/AuthContext";

export default function PrivacyPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f8fafc",
        padding: "32px 16px 48px",
        color: "#1e293b",
      }}
    >
      <div style={{ maxWidth: "820px", margin: "0 auto", display: "grid", gap: "20px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <span className="role-badge">MediFlow Privacy &amp; Clinical Safety</span>
            <h1 style={{ margin: "10px 0 4px", color: "#0f172a" }}>Privacy Policy</h1>
            <p className="muted" style={{ margin: 0 }}>
              How outpatient clinical records, allergy flags, and audit trails are protected.
            </p>
          </div>
          <div className="inline-actions">
            <Link to={isAuthenticated ? "/overview" : "/"} className="btn btn-secondary btn-sm">
              {isAuthenticated ? "Back to Dashboard" : "Back to Home"}
            </Link>
            {!isAuthenticated && (
              <Link to="/login" className="btn btn-primary btn-sm">
                Sign In
              </Link>
            )}
          </div>
        </div>

        <section className="card">
          <h2>1. Patient-Owned Clinical Records</h2>
          <p>
            Diagnostic files uploaded by patients belong solely to the patient account. Doctors can
            view or download shared files only through explicit, time-limited shares granted by the
            patient, and patients may revoke shares at any time.
          </p>
        </section>

        <section className="card">
          <h2>2. Access Audit Logging &amp; Allergy Safety Trail</h2>
          <p>
            Every record upload, share grant, revocation, file download, and denied access attempt
            is recorded in immutable audit logs visible to the patient (&ldquo;Who accessed my
            records&rdquo;) and clinic administrators. Allergy additions, soft-removals, and
            prescribing overrides are similarly retained in the clinical audit trail.
          </p>
        </section>

        <section className="card">
          <h2>3. Data Export, Consent &amp; 30-Day Retention</h2>
          <p>
            Account registration and Google onboarding require explicit privacy consent before
            clinical booking. Patients can export their full history, appointments, prescriptions,
            invoices, and access logs as JSON at any time from <strong>My History</strong>, or
            soft-delete uploaded diagnostic files from <strong>Medical Records</strong> (stored
            binaries are removed after a 30-day retention window while immutable audit logs remain).
          </p>
        </section>

        <section className="card">
          <h2>4. Clinical Decision-Support Disclaimer</h2>
          <p style={{ margin: 0 }}>
            <strong>Decision support only. The doctor remains responsible.</strong> MediFlow
            allergy alerts, dose format hints, and wait-time estimates assist outpatient clinic
            workflows and do not replace licensed medical judgment.
          </p>
        </section>
      </div>
      <CookieConsentBanner />
    </div>
  );
}
