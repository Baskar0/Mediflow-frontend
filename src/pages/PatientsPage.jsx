import { useEffect, useMemo, useState } from "react";
import {
  addPatientAllergy,
  deletePatientAllergy,
  getAllergyClasses,
  getPatientAllergies,
  updatePatientAllergyStatus,
} from "../api/allergiesApi";
import {
  createPatient,
  deletePatient,
  getPatientById,
  getPatients,
  updatePatient,
} from "../api/patientsApi";
import ActionCardHeader from "../components/ActionCardHeader";
import SearchableSelect from "../components/SearchableSelect";
import SkeletonLoader from "../components/SkeletonLoader";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";

const INITIAL_PATIENT_FORM = {
  userId: "",
  name: "",
  dob: "",
  gender: "MALE",
  phone: "",
  bloodGroup: "O+",
  emergencyContact: "",
};

export default function PatientsPage() {
  const { role } = useAuth();
  const { showToast } = useToast();
  const upperRole = String(role || "").toUpperCase();
  const isAdmin = upperRole === "ADMIN";
  const canWritePatients = upperRole === "ADMIN" || upperRole === "RECEPTIONIST";
  const canManageAllergies = upperRole === "ADMIN" || upperRole === "DOCTOR";

  const [patients, setPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState(INITIAL_PATIENT_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  // Allergies panel
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [allergyClasses, setAllergyClasses] = useState([]);
  const [patientAllergies, setPatientAllergies] = useState([]);
  const [loadingAllergies, setLoadingAllergies] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [otherAllergyText, setOtherAllergyText] = useState("");
  const [allergyNote, setAllergyNote] = useState("");
  const [savingAllergy, setSavingAllergy] = useState(false);
  const [confirmingNone, setConfirmingNone] = useState(false);

  async function refreshPatients(query = searchTerm) {
    setLoading(true);
    setError("");
    try {
      const list = await getPatients(query);
      setPatients(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || "Failed to load patients");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([getPatients(), getAllergyClasses().catch(() => [])])
      .then(([patientList, classes]) => {
        if (!active) return;
        setPatients(Array.isArray(patientList) ? patientList : []);
        setAllergyClasses(Array.isArray(classes) ? classes : []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load patients");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allergyClassOptions = useMemo(
    () =>
      allergyClasses.map((cls) => ({
        value: String(cls.id),
        label: cls.name,
        sublabel: cls.description || "",
      })),
    [allergyClasses]
  );

  async function loadAllergiesForPatient(patient) {
    setSelectedPatient(patient);
    setLoadingAllergies(true);
    setError("");
    try {
      const [list, freshPatient] = await Promise.all([
        getPatientAllergies(patient.id),
        getPatientById(patient.id).catch(() => patient),
      ]);
      setSelectedPatient(freshPatient || patient);
      setPatientAllergies(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || "Failed to load patient allergies");
    } finally {
      setLoadingAllergies(false);
    }
  }

  async function handleSavePatient(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      if (editingId) {
        await updatePatient(editingId, form);
        showToast({ variant: "success", title: "Patient updated", message: `${form.name} updated.` });
        setSuccess(`Updated ${form.name}.`);
      } else {
        await createPatient(form);
        showToast({ variant: "success", title: "Patient added", message: `${form.name} registered.` });
        setSuccess(`Registered ${form.name}.`);
      }
      setEditingId(null);
      setForm(INITIAL_PATIENT_FORM);
      await refreshPatients();
    } catch (err) {
      const msg = err.message || "Failed to save patient";
      setError(msg);
      showToast({ variant: "error", title: "Save failed", message: msg });
    } finally {
      setSaving(false);
    }
  }

  function startEditPatient(p) {
    setEditingId(p.id);
    setForm({
      userId: p.userId ? String(p.userId) : "",
      name: p.name || "",
      dob: p.dob || "",
      gender: p.gender || "MALE",
      phone: p.phone || "",
      bloodGroup: p.bloodGroup || "O+",
      emergencyContact: p.emergencyContact || "",
    });
  }

  async function handleDeletePatient(p) {
    setError("");
    setSuccess("");
    try {
      await deletePatient(p.id);
      showToast({ variant: "success", title: "Patient removed", message: `${p.name} deleted.` });
      if (selectedPatient?.id === p.id) {
        setSelectedPatient(null);
        setPatientAllergies([]);
      }
      await refreshPatients();
    } catch (err) {
      const msg = err.message || "Failed to delete patient";
      setError(msg);
      showToast({ variant: "error", title: "Delete failed", message: msg });
    }
  }

  async function handleAddAllergy(e) {
    e.preventDefault();
    if (!selectedPatient) return;
    if (!selectedClassId && !otherAllergyText.trim()) {
      setError("Select an allergy class or enter a free-text allergy description.");
      return;
    }
    setError("");
    setSavingAllergy(true);
    try {
      await addPatientAllergy(selectedPatient.id, {
        allergyClassId: selectedClassId ? Number(selectedClassId) : null,
        otherText: otherAllergyText.trim() || null,
        note: allergyNote.trim() || null,
      });
      setSelectedClassId("");
      setOtherAllergyText("");
      setAllergyNote("");
      showToast({ variant: "success", title: "Allergy recorded", message: "Updated allergy profile." });
      await loadAllergiesForPatient(selectedPatient);
      await refreshPatients();
    } catch (err) {
      const msg = err.message || "Failed to add allergy";
      setError(msg);
      showToast({ variant: "error", title: "Add failed", message: msg });
    } finally {
      setSavingAllergy(false);
    }
  }

  async function handleConfirmNoneKnown() {
    if (!selectedPatient) return;
    setError("");
    setConfirmingNone(true);
    try {
      const updated = await updatePatientAllergyStatus(selectedPatient.id, "NONE_CONFIRMED");
      setSelectedPatient(updated);
      showToast({ variant: "success", title: "Confirmed", message: "Patient allergy status set to NONE_CONFIRMED." });
      await refreshPatients();
    } catch (err) {
      const msg = err.message || "Failed to confirm allergy status";
      setError(msg);
      showToast({ variant: "error", title: "Update failed", message: msg });
    } finally {
      setConfirmingNone(false);
    }
  }

  async function handleRemoveAllergy(allergyId) {
    if (!selectedPatient) return;
    setError("");
    try {
      await deletePatientAllergy(selectedPatient.id, allergyId);
      showToast({ variant: "success", title: "Allergy removed", message: "Allergy entry removed." });
      await loadAllergiesForPatient(selectedPatient);
      await refreshPatients();
    } catch (err) {
      const msg = err.message || "Failed to remove allergy";
      setError(msg);
      showToast({ variant: "error", title: "Remove failed", message: msg });
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Patients Directory</h1>
          <p className="muted">
            {canWritePatients
              ? "Register new patients, update contact records, and manage drug allergy alerts."
              : "Search clinic patients and review or update their recorded drug allergies."}
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => refreshPatients()} disabled={loading}>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {canWritePatients && (
        <section className="card">
          <ActionCardHeader
            icon="patient"
            title={editingId ? `Edit Patient #${editingId}` : "Register Patient"}
          />
          <form className="patient-form-grid" onSubmit={handleSavePatient}>
            <label>
              Full Name *
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Patient full name"
              />
            </label>

            <label>
              Phone
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210 (optional)"
              />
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
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </label>

            <label>
              Blood Group
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
              >
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
            </label>

            {isAdmin && (
              <label>
                Linked User ID (optional)
                <input
                  type="number"
                  min="1"
                  value={form.userId}
                  onChange={(e) => setForm({ ...form, userId: e.target.value })}
                  placeholder="Leave blank if walk-in"
                />
              </label>
            )}

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Update Patient" : "Add Patient"}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setEditingId(null);
                    setForm(INITIAL_PATIENT_FORM);
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <section className="card">
        <ActionCardHeader icon="patient" title={`Patients (${patients.length})`}>
          <form
            className="inline-actions"
            onSubmit={(e) => {
              e.preventDefault();
              refreshPatients(searchTerm);
            }}
          >
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name or phone..."
              aria-label="Search patients"
            />
            <button type="submit" className="btn btn-sm btn-secondary">
              Search
            </button>
          </form>
        </ActionCardHeader>

        {loading ? (
          <SkeletonLoader variant="table-rows" rows={5} columns={7} />
        ) : patients.length === 0 ? (
          <p className="empty-state">No patients found.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Emergency Contact</th>
                  <th>DOB</th>
                  <th>Gender</th>
                  <th>Blood Group</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                    </td>
                    <td>{p.phone || "—"}</td>
                    <td>{p.emergencyContact || "—"}</td>
                    <td>{p.dob || "—"}</td>
                    <td>{p.gender || "—"}</td>
                    <td>{p.bloodGroup || "—"}</td>
                    <td>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => loadAllergiesForPatient(p)}
                        >
                          Allergies
                        </button>
                        {canWritePatients && (
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => startEditPatient(p)}
                          >
                            Edit
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => handleDeletePatient(p)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedPatient && (
        <section className="card">
          <ActionCardHeader
            icon="prescription"
            title={`Allergies for ${selectedPatient.name} (${selectedPatient.allergyStatus || "UNKNOWN"})`}
          >
            <div className="inline-actions">
              {canManageAllergies &&
                patientAllergies.length === 0 &&
                selectedPatient.allergyStatus !== "NONE_CONFIRMED" && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={confirmingNone}
                    onClick={handleConfirmNoneKnown}
                  >
                    {confirmingNone ? "Confirming..." : "Confirm No Known Allergies"}
                  </button>
                )}
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => {
                  setSelectedPatient(null);
                  setPatientAllergies([]);
                }}
              >
                Close
              </button>
            </div>
          </ActionCardHeader>

          {canManageAllergies && (
            <>
              <p className="muted" style={{ marginTop: 0 }}>
                Free-text allergies do not trigger automatic allergy matching; doctors see them manually during prescribing.
              </p>
              <form className="patient-form-grid" onSubmit={handleAddAllergy} style={{ marginBottom: "1rem" }}>
                <SearchableSelect
                  label="Allergy Class (optional with free-text)"
                  value={selectedClassId}
                  onChange={setSelectedClassId}
                  options={allergyClassOptions}
                  placeholder="Select allergy class..."
                  emptyMessage="No allergy classes found"
                />

                <label>
                  Other / Free-text Allergy
                  <input
                    type="text"
                    maxLength={255}
                    value={otherAllergyText}
                    onChange={(e) => setOtherAllergyText(e.target.value)}
                    placeholder="e.g. Latex, Shellfish (no auto-match)"
                  />
                </label>

                <label>
                  Clinical Note
                  <input
                    type="text"
                    value={allergyNote}
                    onChange={(e) => setAllergyNote(e.target.value)}
                    placeholder="e.g. Severe urticaria"
                  />
                </label>

                <div className="form-actions" style={{ alignSelf: "end" }}>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={savingAllergy || (!selectedClassId && !otherAllergyText.trim())}
                  >
                    {savingAllergy ? "Saving..." : "Add Allergy"}
                  </button>
                </div>
              </form>
            </>
          )}

          {loadingAllergies ? (
            <SkeletonLoader variant="table-rows" rows={3} columns={3} />
          ) : patientAllergies.length === 0 ? (
            <p className="empty-state">No allergies recorded for {selectedPatient.name}.</p>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Allergy Class / Free-text</th>
                    <th>Note</th>
                    <th>Status</th>
                    {canManageAllergies && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {patientAllergies.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <strong>{a.allergyClassName || a.otherText || `Class #${a.allergyClassId}`}</strong>
                        {a.freeText && (
                          <div className="muted" style={{ fontSize: "0.78rem" }}>
                            Free-text (no automatic drug match)
                          </div>
                        )}
                      </td>
                      <td>{a.note || "—"}</td>
                      <td>
                        <StatusBadge status="WARNING" label="Flagged" />
                      </td>
                      {canManageAllergies && (
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => handleRemoveAllergy(a.id)}
                          >
                            Remove
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
