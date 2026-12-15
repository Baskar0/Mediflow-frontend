import { useEffect, useMemo, useState } from "react";
import {
  addPatientAllergy,
  deletePatientAllergy,
  getAllergyClasses,
  getPatientAllergies,
  getPatientAllergyHistory,
  updatePatientAllergyStatus,
} from "../api/allergiesApi";
import { getMyPatientProfile } from "../api/patientsApi";
import SearchableSelect from "../components/SearchableSelect";
import { Alert, Badge, Button, Card, DataTable, FormField } from "../components/ui";
import { useToast } from "../components/ToastProvider";

function formatShortDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString();
}

export default function MyAllergiesPage() {
  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [allergies, setAllergies] = useState([]);
  const [history, setHistory] = useState([]);
  const [allergyClasses, setAllergyClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [otherText, setOtherText] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmingNone, setConfirmingNone] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [success, setSuccess] = useState("");

  async function refreshAllergies(patientId = profile?.id) {
    if (!patientId) return;
    setLoading(true);
    setError("");
    try {
      const [meProfile, activeList, histList] = await Promise.all([
        getMyPatientProfile(),
        getPatientAllergies(patientId),
        getPatientAllergyHistory(patientId).catch(() => []),
      ]);
      setProfile(meProfile);
      setAllergies(Array.isArray(activeList) ? activeList : []);
      setHistory(Array.isArray(histList) ? histList : []);
    } catch (err) {
      setError(err.message || "Failed to load your allergies");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([getMyPatientProfile(), getAllergyClasses().catch(() => [])])
      .then(async ([me, classes]) => {
        if (!active) return;
        setProfile(me);
        setAllergyClasses(Array.isArray(classes) ? classes : []);
        const [activeList, histList] = await Promise.all([
          getPatientAllergies(me.id),
          getPatientAllergyHistory(me.id).catch(() => []),
        ]);
        if (!active) return;
        setAllergies(Array.isArray(activeList) ? activeList : []);
        setHistory(Array.isArray(histList) ? histList : []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load your allergies");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const classOptions = useMemo(
    () =>
      allergyClasses.map((cls) => ({
        value: String(cls.id),
        label: cls.name,
        sublabel: cls.description || "",
      })),
    [allergyClasses]
  );

  async function handleAddAllergy(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!selectedClassId && !otherText.trim()) {
      setFieldError("Select an allergy class or enter a free-text allergy description.");
      return;
    }
    setFieldError("");
    if (!profile?.id) return;

    setSaving(true);
    try {
      const added = await addPatientAllergy(profile.id, {
        allergyClassId: selectedClassId ? Number(selectedClassId) : null,
        otherText: otherText.trim() || null,
        note: note.trim() || null,
      });
      setSelectedClassId("");
      setOtherText("");
      setNote("");
      const label = added.allergyClassName || added.otherText || "allergy";
      const msg = `Added ${label} to your safety profile.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Allergy added", message: msg });
      await refreshAllergies(profile.id);
    } catch (err) {
      const msg = err.message || "Failed to add allergy";
      setError(msg);
      showToast({ variant: "error", title: "Save failed", message: msg });
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveAllergy(allergyId) {
    if (!profile?.id) return;
    setError("");
    setSuccess("");
    setRemovingId(allergyId);
    try {
      await deletePatientAllergy(profile.id, allergyId);
      setSuccess("Allergy marked as removed and recorded in your clinical audit trail.");
      showToast({ variant: "success", title: "Allergy removed", message: "Updated allergy profile." });
      await refreshAllergies(profile.id);
    } catch (err) {
      const msg = err.message || "Failed to remove allergy";
      setError(msg);
      showToast({ variant: "error", title: "Remove failed", message: msg });
    } finally {
      setRemovingId(null);
    }
  }

  async function handleConfirmNone() {
    if (!profile?.id) return;
    setError("");
    setSuccess("");
    setConfirmingNone(true);
    try {
      const updated = await updatePatientAllergyStatus(profile.id, "NONE_CONFIRMED");
      setProfile(updated);
      setSuccess("Confirmed no known drug allergies.");
      showToast({ variant: "success", title: "Allergy status updated", message: "No known allergies confirmed." });
      await refreshAllergies(profile.id);
    } catch (err) {
      const msg = err.message || "Failed to confirm no known allergies";
      setError(msg);
      showToast({ variant: "error", title: "Update failed", message: msg });
    } finally {
      setConfirmingNone(false);
    }
  }

  const columns = [
    {
      key: "allergyClassName",
      label: "Allergy Class / Free-text",
      render: (item) => (
        <div style={{ display: "grid", gap: "2px" }}>
          <strong>
            {item.allergyClassName || item.otherText || `Class #${item.allergyClassId}`}
          </strong>
          {item.freeText && (
            <small className="muted">Free-text entry (manual review only — no automatic drug match)</small>
          )}
        </div>
      ),
    },
    {
      key: "source",
      label: "Source",
      render: (item) =>
        item.source === "PATIENT" ? (
          <Badge status="TEAL" label="patient-reported" />
        ) : (
          <Badge status="INFO" label={item.source || "DOCTOR"} />
        ),
    },
    {
      key: "note",
      label: "Reaction / Note",
      render: (item) => item.note || "—",
    },
    {
      key: "guard",
      label: "Safety Guard",
      render: () => <Badge status="ACTIVE" label="Active Guard" />,
    },
    {
      key: "actions",
      label: "Actions",
      render: (item) => (
        <Button
          variant="danger"
          size="sm"
          loading={removingId === item.id}
          loadingText="Removing..."
          onClick={() => handleRemoveAllergy(item.id)}
        >
          Remove
        </Button>
      ),
    },
  ];

  const historyColumns = [
    {
      key: "allergyClassName",
      label: "Allergy Class / Free-text",
      render: (item) => (
        <strong>
          {item.allergyClassName || item.otherText || `Class #${item.allergyClassId}`}
        </strong>
      ),
    },
    {
      key: "source",
      label: "Reported By",
      render: (item) =>
        item.source === "PATIENT" ? (
          <Badge status="TEAL" label="patient-reported" />
        ) : (
          <Badge status="INFO" label={item.source || "DOCTOR"} />
        ),
    },
    {
      key: "status",
      label: "Status",
      render: (item) =>
        item.removedAt ? (
          <Badge status="CANCELLED" label={`Removed on ${formatShortDate(item.removedAt)}`} />
        ) : (
          <Badge status="ACTIVE" />
        ),
    },
    {
      key: "createdAt",
      label: "Added Date",
      render: (item) => formatShortDate(item.createdAt),
    },
    {
      key: "note",
      label: "Note",
      render: (item) => item.note || "—",
    },
  ];

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>My Drug Allergies</h1>
          <p className="muted">
            {profile
              ? `${profile.name} — checked automatically whenever a doctor prescribes medicines.`
              : "Manage recorded drug allergies checked automatically during prescribing."}
          </p>
        </div>
        <div className="inline-actions" style={{ flexWrap: "wrap" }}>
          {profile?.allergyStatus && (
            <Badge
              status={
                profile.allergyStatus === "NONE_CONFIRMED"
                  ? "ACTIVE"
                  : profile.allergyStatus === "HAS_ALLERGIES"
                  ? "WARNING"
                  : "PARTIAL"
              }
              label={`Status: ${profile.allergyStatus}`}
            />
          )}
          {profile?.id && allergies.length === 0 && profile?.allergyStatus !== "NONE_CONFIRMED" && (
            <Button
              variant="primary"
              loading={confirmingNone}
              loadingText="Confirming..."
              onClick={handleConfirmNone}
            >
              Confirm No Known Allergies
            </Button>
          )}
          <Button variant="secondary" onClick={() => refreshAllergies()} disabled={loading}>
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="error" onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" onDismiss={() => setSuccess("")}>
          {success}
        </Alert>
      )}

      <Card title="Add Drug Allergy" icon="prescription">
        <p className="muted" style={{ marginTop: 0 }}>
          Choose a drug class for automatic prescribing alerts, or enter a free-text allergy below.{" "}
          <strong>Free-text allergies do not trigger automatic allergy matching</strong> and are shown directly to your doctor.
        </p>
        <form className="patient-form-grid" onSubmit={handleAddAllergy} noValidate>
          <FormField label="Allergy Class (optional if free-text entered)" error={fieldError}>
            {() => (
              <SearchableSelect
                label=""
                value={selectedClassId}
                onChange={(val) => {
                  setSelectedClassId(val);
                  if (val) setFieldError("");
                }}
                options={classOptions}
                placeholder="Select allergy class..."
                emptyMessage="No allergy classes available"
              />
            )}
          </FormField>

          <FormField label="Other / Free-text Allergy (no auto-match)">
            {(props) => (
              <input
                {...props}
                type="text"
                maxLength={255}
                value={otherText}
                onChange={(e) => {
                  setOtherText(e.target.value);
                  if (e.target.value.trim()) setFieldError("");
                }}
                placeholder="e.g. Latex, shellfish, contrast dye"
              />
            )}
          </FormField>

          <FormField label="Reaction / Clinical Note">
            {(props) => (
              <input
                {...props}
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Rash / Anaphylaxis"
              />
            )}
          </FormField>

          <div className="form-actions" style={{ alignSelf: "end" }}>
            <Button type="submit" loading={saving} loadingText="Saving..." disabled={!profile?.id}>
              Save Allergy
            </Button>
          </div>
        </form>
      </Card>

      <Card title={`Active Allergies (${allergies.length})`} icon="patient">
        <DataTable
          columns={columns}
          rows={allergies}
          loading={loading}
          emptyTitle="No active allergies recorded."
          emptyDescription="Add known drug or class allergies above so doctors see automatic prescribing alerts."
        />
      </Card>

      <Card title={`Allergy History (${history.length})`} icon="consultation">
        <DataTable
          columns={historyColumns}
          rows={history}
          loading={loading}
          emptyTitle="No allergy history recorded yet."
        />
      </Card>
    </div>
  );
}
