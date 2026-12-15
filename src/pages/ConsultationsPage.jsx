import { useEffect, useMemo, useState } from "react";
import { getAppointments } from "../api/appointmentsApi";
import { createConsultation, getConsultations } from "../api/consultationsApi";
import ActionCardHeader from "../components/ActionCardHeader";
import SearchableSelect from "../components/SearchableSelect";
import SkeletonLoader from "../components/SkeletonLoader";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../components/ToastProvider";

export default function ConsultationsPage() {
  const { showToast } = useToast();

  const [appointments, setAppointments] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);

  const [appointmentId, setAppointmentId] = useState("");
  const [complaint, setComplaint] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function refreshData() {
    setLoading(true);
    setError("");
    try {
      const [apptList, consultList] = await Promise.all([getAppointments(), getConsultations()]);
      setAppointments(Array.isArray(apptList) ? apptList : []);
      setConsultations(Array.isArray(consultList) ? consultList : []);
    } catch (err) {
      setError(err.message || "Failed to load consultations");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([getAppointments(), getConsultations()])
      .then(([apptList, consultList]) => {
        if (!active) return;
        setAppointments(Array.isArray(apptList) ? apptList : []);
        setConsultations(Array.isArray(consultList) ? consultList : []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load consultations");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const appointmentOptions = useMemo(
    () =>
      appointments
        .filter((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW")
        .map((a) => ({
          value: String(a.id),
          label: `${a.patientName || "Patient"} — ${a.doctorName || "Doctor"} (${
            a.tokenNo != null ? `Token #${a.tokenNo}` : a.slotDate || "Visit"
          } • ${a.status})`,
          sublabel: a.slotDate || a.tokenDate || "",
        })),
    [appointments]
  );

  async function handleSubmit(e) {
    e.preventDefault();
    if (!appointmentId) {
      setError("Please select an appointment.");
      return;
    }
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const created = await createConsultation({
        appointmentId: Number(appointmentId),
        complaint: complaint.trim(),
        diagnosis: diagnosis.trim(),
        notes: notes.trim() || null,
      });
      const msg = `Consultation recorded for ${created.patientName || "patient"}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Consultation saved", message: msg });
      setAppointmentId("");
      setComplaint("");
      setDiagnosis("");
      setNotes("");
      await refreshData();
    } catch (err) {
      const msg = err.message || "Failed to save consultation";
      setError(msg);
      showToast({ variant: "error", title: "Save failed", message: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Consultations</h1>
          <p className="muted">Document chief complaints, diagnoses, and clinical encounter notes.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={refreshData} disabled={loading}>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <section className="card">
        <ActionCardHeader icon="consultation" title="Record Consultation" />
        <form className="patient-form-grid" onSubmit={handleSubmit}>
          <SearchableSelect
            label="Appointment *"
            value={appointmentId}
            onChange={setAppointmentId}
            options={appointmentOptions}
            placeholder="Select checked-in or active appointment..."
            emptyMessage="No eligible appointments found"
            required
          />

          <label>
            Chief Complaint *
            <input
              type="text"
              required
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              placeholder="e.g. Fever and sore throat for 3 days"
            />
          </label>

          <label>
            Diagnosis *
            <input
              type="text"
              required
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="e.g. Acute bacterial pharyngitis"
            />
          </label>

          <label>
            Clinical Notes
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Vitals, exam findings, follow-up instructions..."
            />
          </label>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={submitting || !appointmentId}>
              {submitting ? "Saving..." : "Save Consultation"}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <ActionCardHeader icon="consultation" title={`Consultation History (${consultations.length})`} />
        {loading ? (
          <SkeletonLoader variant="table-rows" rows={4} columns={5} />
        ) : consultations.length === 0 ? (
          <p className="empty-state">No consultations recorded yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Complaint</th>
                  <th>Diagnosis</th>
                  <th>Notes</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {consultations.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.patientName || `Patient #${c.patientId}`}</strong>
                    </td>
                    <td>{c.doctorName || "—"}</td>
                    <td>{c.complaint || "—"}</td>
                    <td>{c.diagnosis || "—"}</td>
                    <td>{c.notes || "—"}</td>
                    <td>
                      <StatusBadge status={c.endedAt ? "COMPLETED" : "ACTIVE"} label={c.endedAt ? "Closed" : "Recorded"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
