import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getMyPatientProfile, updateMyPatientProfile } from "../api/patientsApi";
import ActionCardHeader from "../components/ActionCardHeader";
import SkeletonLoader from "../components/SkeletonLoader";
import { useToast } from "../components/ToastProvider";

export default function CompleteProfilePage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    phone: "",
    dob: "",
    gender: "MALE",
    bloodGroup: "O+",
    emergencyContact: "",
  });
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getMyPatientProfile()
      .then((profile) => {
        if (!active || !profile) return;
        setForm({
          name: profile.name || "",
          phone: (profile.phone || "").trim(),
          dob: profile.dob || "",
          gender: profile.gender || "MALE",
          bloodGroup: profile.bloodGroup || "O+",
          emergencyContact: profile.emergencyContact || "",
        });
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load your profile");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!form.phone.trim()) {
      setError("Please enter a valid phone number.");
      return;
    }
    if (!consentAccepted) {
      setError("Please accept the clinical data and privacy consent to continue.");
      return;
    }
    setSaving(true);
    try {
      await updateMyPatientProfile({ ...form, consentAccepted: true });
      showToast({
        variant: "success",
        title: "Profile completed",
        message: "Your patient details have been saved.",
      });
      navigate("/queue", { replace: true });
    } catch (err) {
      const msg = err.message || "Could not update profile";
      setError(msg);
      showToast({ variant: "error", title: "Save failed", message: msg });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Complete Your Patient Profile</h1>
          <p className="muted">
            Add your contact phone number and demographics before booking appointments.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <ActionCardHeader icon="patient" title="Patient Details" />
        {loading ? (
          <SkeletonLoader variant="form" fields={5} />
        ) : (
          <form className="patient-form-grid" onSubmit={handleSubmit}>
            <label>
              Full Name *
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label>
              Phone Number *
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210"
              />
            </label>
            <label>
              Date of Birth
              <input
                type="date"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
              />
            </label>
            <label>
              Gender
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="MALE">MALE</option>
                <option value="FEMALE">FEMALE</option>
                <option value="OTHER">OTHER</option>
              </select>
            </label>
            <label>
              Blood Group
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
              >
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Emergency Contact
              <input
                type="text"
                maxLength={60}
                value={form.emergencyContact}
                onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                placeholder="Name / phone (optional)"
              />
            </label>
            <div style={{ gridColumn: "1 / -1" }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "0.6rem",
                  fontSize: "0.9rem",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  required
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  style={{ width: "auto", marginTop: "0.2rem" }}
                />
                <span>
                  I consent to MediFlow securely storing and processing my outpatient clinical
                  records, allergies, and appointment history.
                </span>
              </label>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving || !consentAccepted}>
                {saving ? "Saving..." : "Save & Continue"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
