import { useEffect, useMemo, useState } from "react";
import { getPatientAllergyHistory } from "../api/allergiesApi";
import { getConsultations } from "../api/consultationsApi";
import { getPatientById, getPatientHistory } from "../api/patientsApi";
import { getMedicines } from "../api/pharmacyApi";
import {
  amendPrescription,
  cancelPrescription,
  checkPrescriptionAllergy,
  createPrescription,
  downloadPrescriptionPdf,
  getPrescriptionById,
} from "../api/prescriptionsApi";
import ActionCardHeader from "../components/ActionCardHeader";
import SearchableSelect from "../components/SearchableSelect";
import SkeletonLoader from "../components/SkeletonLoader";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../components/ToastProvider";

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

const DOSE_PATTERN_REGEX = /^\d+(\.\d+|\/\d+)?(-\d+(\.\d+|\/\d+)?){2,3}$/;
const CUSTOM_TEMPLATES_STORAGE_KEY = "mediflow_rx_templates";

const PRESET_TEMPLATES = [
  {
    id: "preset-fever",
    name: "Viral Fever & Analgesic",
    items: [
      { dosePattern: "1-0-1", durationDays: "3", instructions: "After food for fever or body ache" },
      { dosePattern: "1-1-1", durationDays: "5", instructions: "Warm saline gargles & hydration" },
    ],
  },
  {
    id: "preset-antibiotic",
    name: "Standard 5-Day Course",
    items: [
      { dosePattern: "1-0-1", durationDays: "5", instructions: "Complete full 5-day course after meals" },
    ],
  },
];

function createEmptyItem() {
  return {
    medicineId: "",
    dosePattern: "1-0-1",
    durationDays: "5",
    instructions: "After food",
    overrideReason: "",
    allergyCheck: null,
  };
}

function generateRequestId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `rx-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function readCustomTemplates() {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function PrescriptionsPage() {
  const { showToast } = useToast();

  const [consultations, setConsultations] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);

  const [consultationId, setConsultationId] = useState("");
  const [clientRequestId, setClientRequestId] = useState(generateRequestId);
  const [items, setItems] = useState([createEmptyItem()]);
  const [submitting, setSubmitting] = useState(false);

  const [recentPrescriptions, setRecentPrescriptions] = useState([]);
  const [selectedPdfRxId, setSelectedPdfRxId] = useState("");
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [repeatingLast, setRepeatingLast] = useState(false);

  const [customTemplates, setCustomTemplates] = useState(readCustomTemplates);
  const [templateName, setTemplateName] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [allergyHistory, setAllergyHistory] = useState([]);
  const [historyCutoffMs, setHistoryCutoffMs] = useState(0);
  const [patientAllergyStatus, setPatientAllergyStatus] = useState("");
  const [unknownAllergyConfirmed, setUnknownAllergyConfirmed] = useState(false);

  // Amendment & cancellation UI
  const [managingRx, setManagingRx] = useState(null);
  const [amendReason, setAmendReason] = useState("");
  const [amendItems, setAmendItems] = useState([]);
  const [amendSubmitting, setAmendSubmitting] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancellingRxId, setCancellingRxId] = useState(null);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getConsultations(), getMedicines()])
      .then(([consultList, medList]) => {
        if (!active) return;
        setConsultations(Array.isArray(consultList) ? consultList : []);
        setMedicines(Array.isArray(medList) ? medList : []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load consultations or medicines");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedConsultation = useMemo(
    () => consultations.find((c) => String(c.id) === String(consultationId)) || null,
    [consultations, consultationId]
  );

  const consultationOptions = useMemo(
    () =>
      consultations.map((c) => ({
        value: String(c.id),
        label: `${c.patientName || "Patient"} — ${c.diagnosis || c.complaint || "Consultation"} (${c.doctorName || "Doctor"})`,
      })),
    [consultations]
  );

  const medicineOptions = useMemo(
    () =>
      medicines.map((m) => ({
        value: String(m.id),
        label: `${m.name}${m.strength ? ` ${m.strength}` : ""}${m.form ? ` (${m.form})` : ""} — Stock: ${m.stockQty ?? 0}`,
      })),
    [medicines]
  );

  const pdfPrescriptionOptions = useMemo(
    () =>
      recentPrescriptions.map((rx) => ({
        value: String(rx.id),
        label: `Rx #${rx.id} • ${rx.patientName || `Consultation #${rx.consultationId}`} (${(rx.items || []).length} item(s))`,
      })),
    [recentPrescriptions]
  );

  async function runAllergyCheckForRow(index, medicineIdValue, consultIdValue = consultationId) {
    if (!medicineIdValue || !consultIdValue) return;
    const consult = consultations.find((c) => String(c.id) === String(consultIdValue));
    try {
      const check = await checkPrescriptionAllergy({
        patientId: consult?.patientId,
        consultationId: Number(consultIdValue),
        medicineId: Number(medicineIdValue),
      });
      if (check?.allergyStatus) {
        setPatientAllergyStatus(check.allergyStatus);
      }
      setItems((prev) =>
        prev.map((row, idx) => (idx === index ? { ...row, allergyCheck: check } : row))
      );
    } catch {
      // Clear stale check on lookup failure
    }
  }

  async function runAllergyCheckForAmendRow(index, medicineIdValue) {
    if (!medicineIdValue || !managingRx?.consultationId) return;
    try {
      const check = await checkPrescriptionAllergy({
        patientId: selectedConsultation?.patientId,
        consultationId: Number(managingRx.consultationId),
        medicineId: Number(medicineIdValue),
      });
      if (check?.allergyStatus) {
        setPatientAllergyStatus(check.allergyStatus);
      }
      setAmendItems((prev) =>
        prev.map((row, idx) => (idx === index ? { ...row, allergyCheck: check } : row))
      );
    } catch {
      // ignore check error
    }
  }

  function handleConsultationChange(val) {
    setConsultationId(val);
    setClientRequestId(generateRequestId());
    setUnknownAllergyConfirmed(false);
    setPatientAllergyStatus("");
    setManagingRx(null);
    setCancellingRxId(null);
    if (val) {
      const consult = consultations.find((c) => String(c.id) === String(val));
      if (consult?.patientId) {
        Promise.all([
          getPatientAllergyHistory(consult.patientId).catch(() => []),
          getPatientById(consult.patientId).catch(() => null),
          getPatientHistory(consult.patientId).catch(() => null),
        ]).then(([list, patProfile, patHistory]) => {
          setHistoryCutoffMs(Date.now() - NINETY_DAYS_MS);
          setAllergyHistory(Array.isArray(list) ? list : []);
          if (patProfile?.allergyStatus) {
            setPatientAllergyStatus(patProfile.allergyStatus);
          }
          if (Array.isArray(patHistory?.prescriptions) && patHistory.prescriptions.length > 0) {
            setRecentPrescriptions((prev) => {
              const merged = [...prev];
              patHistory.prescriptions.forEach((rx) => {
                if (!merged.some((m) => m.id === rx.id)) {
                  merged.push({ ...rx, patientName: consult.patientName });
                }
              });
              return merged;
            });
          }
        });
      } else {
        setAllergyHistory([]);
      }
      items.forEach((row, idx) => {
        if (row.medicineId) {
          runAllergyCheckForRow(idx, row.medicineId, val);
        }
      });
    } else {
      setAllergyHistory([]);
    }
  }

  const activePatientAllergies = useMemo(
    () => allergyHistory.filter((item) => !item.removedAt),
    [allergyHistory]
  );

  const activeClassAllergies = useMemo(
    () => activePatientAllergies.filter((item) => !item.freeText && item.allergyClassId),
    [activePatientAllergies]
  );

  const activeFreeTextAllergies = useMemo(
    () => activePatientAllergies.filter((item) => item.freeText || item.otherText),
    [activePatientAllergies]
  );

  const recentPatientRemovedAllergies = useMemo(() => {
    return allergyHistory.filter((item) => {
      if (!item.removedAt) return false;
      const removedMs = new Date(item.removedAt).getTime();
      if (Number.isNaN(removedMs) || removedMs < historyCutoffMs) return false;
      return String(item.removedByRole || "").toUpperCase() === "PATIENT";
    });
  }, [allergyHistory, historyCutoffMs]);

  function updateItem(index, patch) {
    setItems((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  }

  function handleMedicineSelect(index, medId) {
    updateItem(index, { medicineId: medId, allergyCheck: null, overrideReason: "" });
    if (medId && consultationId) {
      runAllergyCheckForRow(index, medId, consultationId);
    }
  }

  function addItemRow() {
    setItems((prev) => [...prev, createEmptyItem()]);
  }

  function removeItemRow(index) {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)));
  }

  function applyTemplate(tplId) {
    setSelectedTemplateId(tplId);
    if (!tplId) return;
    const allTemplates = [...PRESET_TEMPLATES, ...customTemplates];
    const tpl = allTemplates.find((t) => t.id === tplId);
    if (!tpl) return;
    const mapped = tpl.items.map((entry, idx) => ({
      medicineId: entry.medicineId || (medicines[idx] ? String(medicines[idx].id) : ""),
      dosePattern: entry.dosePattern || "1-0-1",
      durationDays: String(entry.durationDays || "5"),
      instructions: entry.instructions || "After food",
      overrideReason: "",
      allergyCheck: null,
    }));
    setItems(mapped);
    if (consultationId) {
      mapped.forEach((row, idx) => {
        if (row.medicineId) runAllergyCheckForRow(idx, row.medicineId, consultationId);
      });
    }
  }

  function handleSaveTemplate() {
    const trimmed = templateName.trim();
    if (!trimmed) {
      setError("Enter a template name to save current prescription items.");
      return;
    }
    const next = [
      ...customTemplates,
      {
        id: `custom-${Date.now()}`,
        name: trimmed,
        items: items.map((i) => ({
          medicineId: i.medicineId,
          dosePattern: i.dosePattern,
          durationDays: i.durationDays,
          instructions: i.instructions,
        })),
      },
    ];
    setCustomTemplates(next);
    localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(next));
    setTemplateName("");
    showToast({ variant: "success", title: "Template saved", message: `Saved "${trimmed}".` });
  }

  async function handleRepeatLastPrescription() {
    if (!selectedConsultation?.patientId) {
      setError("Select a consultation first so we know which patient's last prescription to load.");
      return;
    }
    setError("");
    setRepeatingLast(true);
    try {
      const history = await getPatientHistory(selectedConsultation.patientId);
      const list = Array.isArray(history?.prescriptions) ? history.prescriptions : [];
      if (list.length === 0) {
        showToast({ variant: "info", title: "No prior Rx", message: "No previous prescription found for this patient." });
        return;
      }
      const lastRx = list[list.length - 1];
      const nextItems = (lastRx.items || []).map((it) => ({
        medicineId: it.medicineId ? String(it.medicineId) : "",
        dosePattern: it.dosePattern || "1-0-1",
        durationDays: String(it.durationDays || 5),
        instructions: it.instructions || "After food",
        overrideReason: "",
        allergyCheck: null,
      }));
      if (nextItems.length > 0) {
        setItems(nextItems);
        setClientRequestId(generateRequestId());
        nextItems.forEach((row, idx) => {
          if (row.medicineId) runAllergyCheckForRow(idx, row.medicineId, consultationId);
        });
        showToast({
          variant: "success",
          title: "Repeated last Rx",
          message: `Loaded ${nextItems.length} item(s) from Rx #${lastRx.id}.`,
        });
      }
    } catch (err) {
      setError(err.message || "Failed to load patient's last prescription");
    } finally {
      setRepeatingLast(false);
    }
  }

  async function handleCreatePrescription(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!consultationId) {
      setError("Please select a consultation.");
      return;
    }

    if (patientAllergyStatus === "UNKNOWN" && !unknownAllergyConfirmed) {
      setError('Patient allergy status is UNKNOWN. Confirm "I asked the patient" before saving.');
      return;
    }

    for (let i = 0; i < items.length; i += 1) {
      const row = items[i];
      if (!row.medicineId) {
        setError(`Row ${i + 1}: Please select a medicine.`);
        return;
      }
      if (!DOSE_PATTERN_REGEX.test(row.dosePattern.trim())) {
        setError(`Row ${i + 1}: Invalid dose pattern "${row.dosePattern}". Use formats like 1-0-1, 1-1-1, or 1-0-1-0.`);
        return;
      }
      const isConflict = Boolean(row.allergyCheck?.match || row.allergyCheck?.conflict);
      if (isConflict && !row.overrideReason.trim()) {
        setError(`Row ${i + 1}: Allergy conflict detected (${row.allergyCheck.allergyClass || row.allergyCheck.allergyClassName}). Enter an override reason.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const created = await createPrescription({
        consultationId: Number(consultationId),
        clientRequestId,
        unknownAllergyConfirmed,
        items: items.map((row) => ({
          medicineId: Number(row.medicineId),
          dosePattern: row.dosePattern.trim(),
          durationDays: Number(row.durationDays || 1),
          instructions: row.instructions.trim() || null,
          overrideReason: row.overrideReason.trim() || null,
        })),
      });

      const entry = {
        ...created,
        patientName: selectedConsultation?.patientName,
      };
      setRecentPrescriptions((prev) => [entry, ...prev.filter((p) => p.id !== created.id)]);
      setSelectedPdfRxId(String(created.id));
      setClientRequestId(generateRequestId());
      const msg = `Prescription #${created.id} saved (${(created.allergyWarnings || []).length} allergy warning(s)).`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Prescription created", message: msg });
    } catch (err) {
      const msg = err.message || "Failed to create prescription";
      setError(msg);
      showToast({ variant: "error", title: "Save failed", message: msg });
    } finally {
      setSubmitting(false);
    }
  }

  async function openManagePrescription(rx) {
    setError("");
    setSuccess("");
    setCancellingRxId(null);
    try {
      const full = await getPrescriptionById(rx.id);
      setManagingRx({ ...full, patientName: rx.patientName });
      const baseItems = (full.latestItems && full.latestItems.length > 0 ? full.latestItems : full.items) || [];
      setAmendItems(
        baseItems.map((it) => ({
          medicineId: it.medicineId ? String(it.medicineId) : "",
          dosePattern: it.dosePattern || "1-0-1",
          durationDays: String(it.durationDays || 5),
          instructions: it.instructions || "After food",
          overrideReason: it.overrideReason || "",
          allergyCheck: null,
        }))
      );
      setAmendReason("");
    } catch (err) {
      setError(err.message || "Failed to load prescription details");
    }
  }

  async function handleAmendSubmit(e) {
    e.preventDefault();
    if (!managingRx) return;
    setError("");
    setSuccess("");
    if (!amendReason.trim()) {
      setError("Amendment reason is required.");
      return;
    }
    if (patientAllergyStatus === "UNKNOWN" && !unknownAllergyConfirmed) {
      setError('Patient allergy status is UNKNOWN. Confirm "I asked the patient" before amending.');
      return;
    }
    setAmendSubmitting(true);
    try {
      const updated = await amendPrescription(managingRx.id, {
        reason: amendReason.trim(),
        unknownAllergyConfirmed,
        items: amendItems.map((row) => ({
          medicineId: Number(row.medicineId),
          dosePattern: row.dosePattern.trim(),
          durationDays: Number(row.durationDays || 1),
          instructions: row.instructions.trim() || null,
          overrideReason: row.overrideReason.trim() || null,
        })),
      });
      setManagingRx({ ...updated, patientName: managingRx.patientName });
      setRecentPrescriptions((prev) =>
        prev.map((p) => (p.id === updated.id ? { ...updated, patientName: p.patientName } : p))
      );
      setAmendReason("");
      setSuccess(`Amended Rx #${updated.id}. Original prescription preserved immutably.`);
      showToast({ variant: "success", title: "Prescription amended", message: `Rx #${updated.id} amended.` });
    } catch (err) {
      const msg = err.message || "Failed to amend prescription";
      setError(msg);
      showToast({ variant: "error", title: "Amend failed", message: msg });
    } finally {
      setAmendSubmitting(false);
    }
  }

  async function handleCancelPrescriptionSubmit(e) {
    e.preventDefault();
    if (!cancellingRxId) return;
    if (!cancelReason.trim()) {
      setError("Cancellation reason is required.");
      return;
    }
    setError("");
    setCancelSubmitting(true);
    try {
      const cancelled = await cancelPrescription(cancellingRxId, cancelReason.trim());
      setRecentPrescriptions((prev) =>
        prev.map((p) => (p.id === cancelled.id ? { ...cancelled, patientName: p.patientName } : p))
      );
      if (managingRx?.id === cancelled.id) {
        setManagingRx({ ...cancelled, patientName: managingRx.patientName });
      }
      setCancellingRxId(null);
      setCancelReason("");
      setSuccess(`Cancelled Rx #${cancelled.id} with reason recorded.`);
      showToast({ variant: "success", title: "Prescription cancelled", message: `Rx #${cancelled.id}` });
    } catch (err) {
      const msg = err.message || "Failed to cancel prescription";
      setError(msg);
      showToast({ variant: "error", title: "Cancel failed", message: msg });
    } finally {
      setCancelSubmitting(false);
    }
  }

  async function handleDownloadPdf(rxId = selectedPdfRxId) {
    if (!rxId) return;
    setError("");
    setDownloadingPdf(true);
    try {
      const blob = await downloadPrescriptionPdf(rxId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `prescription-${rxId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast({ variant: "success", title: "PDF downloaded", message: `prescription-${rxId}.pdf` });
    } catch (err) {
      const msg = err.message || "Failed to download prescription PDF";
      setError(msg);
      showToast({ variant: "error", title: "PDF failed", message: msg });
    } finally {
      setDownloadingPdf(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Prescriptions & Allergy Safety</h1>
          <p className="muted">
            Issue clinical prescriptions with real-time drug allergy checks, dose validation, templates, and PDF export.
          </p>
        </div>
        <div className="inline-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!consultationId || repeatingLast}
            onClick={handleRepeatLastPrescription}
          >
            {repeatingLast ? "Loading..." : "Repeat Last Prescription"}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <section className="card">
        <ActionCardHeader icon="prescription" title="Create Prescription" />
        {loading ? (
          <SkeletonLoader variant="form" fields={5} />
        ) : (
          <form onSubmit={handleCreatePrescription} className="page-stack">
            <div className="patient-form-grid">
              <SearchableSelect
                label="Consultation *"
                value={consultationId}
                onChange={handleConsultationChange}
                options={consultationOptions}
                placeholder="Select consultation..."
                emptyMessage="No consultations available"
                required
              />

              <label>
                Apply Template (optional)
                <select value={selectedTemplateId} onChange={(e) => applyTemplate(e.target.value)}>
                  <option value="">Choose saved template...</option>
                  {[...PRESET_TEMPLATES, ...customTemplates].map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="inline-actions" style={{ alignSelf: "end" }}>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="Template name..."
                  aria-label="Template name"
                />
                <button type="button" className="btn btn-sm btn-secondary" onClick={handleSaveTemplate}>
                  Save Template
                </button>
              </div>
            </div>

            {consultationId &&
              (patientAllergyStatus === "UNKNOWN" ||
                activePatientAllergies.length > 0 ||
                recentPatientRemovedAllergies.length > 0) && (
                <div className="page-stack" style={{ gap: "10px" }}>
                  {patientAllergyStatus === "UNKNOWN" && (
                    <div className="alert alert-warning">
                      <div style={{ display: "grid", gap: "8px" }}>
                        <strong>Allergy status unknown: ask the patient</strong>
                        <label
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={unknownAllergyConfirmed}
                            onChange={(e) => setUnknownAllergyConfirmed(e.target.checked)}
                            style={{ width: "auto" }}
                          />
                          <span>I asked the patient</span>
                        </label>
                      </div>
                    </div>
                  )}

                  {activeClassAllergies.length > 0 && (
                    <div className="alert alert-warning">
                      <strong>Active Class Allergies:</strong>{" "}
                      <span className="inline-actions" style={{ marginTop: "6px" }}>
                        {activeClassAllergies.map((a) => (
                          <span key={a.id} className="inline-actions" style={{ gap: "4px" }}>
                            <StatusBadge
                              status="WARNING"
                              label={`${a.allergyClassName || `Class #${a.allergyClassId}`}${a.note ? ` (${a.note})` : ""}`}
                            />
                            {a.source === "PATIENT" && (
                              <StatusBadge status="TEAL" label="patient-reported" />
                            )}
                          </span>
                        ))}
                      </span>
                    </div>
                  )}

                  {activeFreeTextAllergies.length > 0 && (
                    <div className="alert alert-warning">
                      <strong>Free-Text Allergies (No automatic drug matching — review manually):</strong>{" "}
                      <div className="inline-actions" style={{ marginTop: "6px", flexWrap: "wrap" }}>
                        {activeFreeTextAllergies.map((a) => (
                          <span key={a.id} className="inline-actions" style={{ gap: "4px" }}>
                            <StatusBadge
                              status="WARNING"
                              label={`${a.otherText}${a.note ? ` (${a.note})` : ""}`}
                            />
                            {a.source === "PATIENT" && (
                              <StatusBadge status="TEAL" label="patient-reported" />
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {recentPatientRemovedAllergies.map((removed) => (
                    <div key={removed.id} className="alert alert-warning">
                      <strong>Clinical Safety Notice:</strong>{" "}
                      {`Allergy removed by patient on ${new Date(removed.removedAt).toLocaleDateString()} — ${
                        removed.allergyClassName || removed.otherText || `Class #${removed.allergyClassId}`
                      }${removed.note ? ` (${removed.note})` : ""}. Confirm tolerance before prescribing.`}
                    </div>
                  ))}
                </div>
              )}

            {items.map((row, idx) => {
              const hasConflict = Boolean(row.allergyCheck?.match || row.allergyCheck?.conflict);
              const validDose = DOSE_PATTERN_REGEX.test(row.dosePattern.trim());

              return (
                <div
                  key={idx}
                  className="card"
                  style={{
                    borderColor: hasConflict ? "#dc2626" : "rgba(15, 118, 110, 0.16)",
                    background: hasConflict ? "#fef2f2" : "#f8fafc",
                  }}
                >
                  <div className="inline-actions" style={{ justifyContent: "space-between", marginBottom: "0.75rem" }}>
                    <strong>Medication Item #{idx + 1}</strong>
                    {items.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => removeItemRow(idx)}
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {hasConflict && (
                    <div className="alert alert-error" style={{ marginBottom: "0.75rem" }}>
                      <strong>Allergy Conflict:</strong>{" "}
                      {row.allergyCheck.message ||
                        row.allergyCheck.warning ||
                        `Patient allergic to ${row.allergyCheck.allergyClass || row.allergyCheck.allergyClassName}`}
                    </div>
                  )}

                  <div className="patient-form-grid">
                    <SearchableSelect
                      label="Medicine *"
                      value={row.medicineId}
                      onChange={(val) => handleMedicineSelect(idx, val)}
                      options={medicineOptions}
                      placeholder="Select medicine..."
                      emptyMessage="No medicines available"
                      required
                    />

                    <label>
                      Dose Pattern * (e.g. 1-0-1)
                      <input
                        type="text"
                        required
                        value={row.dosePattern}
                        onChange={(e) => updateItem(idx, { dosePattern: e.target.value })}
                        placeholder="1-0-1"
                      />
                      {!validDose && row.dosePattern.trim() && (
                        <small style={{ color: "#b91c1c" }}>Use format like 1-0-1, 1-1-1, or 1-0-1-0</small>
                      )}
                    </label>

                    <label>
                      Duration (Days) *
                      <input
                        type="number"
                        min="1"
                        required
                        value={row.durationDays}
                        onChange={(e) => updateItem(idx, { durationDays: e.target.value })}
                      />
                    </label>

                    <label>
                      Instructions
                      <input
                        type="text"
                        value={row.instructions}
                        onChange={(e) => updateItem(idx, { instructions: e.target.value })}
                        placeholder="After food"
                      />
                    </label>

                    {hasConflict && (
                      <label>
                        Override Reason *
                        <input
                          type="text"
                          required
                          value={row.overrideReason}
                          onChange={(e) => updateItem(idx, { overrideReason: e.target.value })}
                          placeholder="Clinical justification for allergy override..."
                        />
                      </label>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="inline-actions" style={{ justifyContent: "space-between" }}>
              <button type="button" className="btn btn-secondary" onClick={addItemRow}>
                + Add Medication
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={
                  submitting ||
                  !consultationId ||
                  (patientAllergyStatus === "UNKNOWN" && !unknownAllergyConfirmed)
                }
              >
                {submitting ? "Issuing Prescription..." : "Save Prescription"}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="card">
        <ActionCardHeader icon="prescription" title="Download Prescription PDF" />
        <div className="patient-form-grid">
          <SearchableSelect
            label="Recent Session Prescriptions"
            value={selectedPdfRxId}
            onChange={setSelectedPdfRxId}
            options={pdfPrescriptionOptions}
            placeholder="Select prescription..."
            emptyMessage="Create a prescription above or view patient history"
          />

          <div className="form-actions" style={{ alignSelf: "end" }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!selectedPdfRxId || downloadingPdf}
              onClick={() => handleDownloadPdf(selectedPdfRxId)}
            >
              {downloadingPdf ? "Downloading..." : "Download PDF"}
            </button>
          </div>
        </div>

        {recentPrescriptions.length > 0 && (
          <div className="table-responsive" style={{ marginTop: "1rem" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rx ID</th>
                  <th>Status</th>
                  <th>Patient</th>
                  <th>Items</th>
                  <th>Allergy Alerts</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentPrescriptions.map((rx) => (
                  <tr key={rx.id}>
                    <td>#{rx.id}</td>
                    <td>
                      <StatusBadge
                        status={
                          rx.status === "CANCELLED"
                            ? "CANCELLED"
                            : rx.amended || rx.status === "AMENDED"
                            ? "WARNING"
                            : "ACTIVE"
                        }
                        label={rx.status || (rx.amended ? "AMENDED" : "ACTIVE")}
                      />
                    </td>
                    <td>{rx.patientName || `Consultation #${rx.consultationId}`}</td>
                    <td>{((rx.latestItems && rx.latestItems.length > 0 ? rx.latestItems : rx.items) || []).map((it) => `${it.dosePattern} (${it.durationDays}d)`).join(", ")}</td>
                    <td>
                      {(rx.allergyWarnings || []).length > 0 ? (
                        <StatusBadge status="WARNING" label={`${rx.allergyWarnings.length} override`} />
                      ) : (
                        "None"
                      )}
                    </td>
                    <td>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          disabled={downloadingPdf}
                          onClick={() => handleDownloadPdf(rx.id)}
                        >
                          Download PDF
                        </button>
                        {rx.status !== "CANCELLED" && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              onClick={() => openManagePrescription(rx)}
                            >
                              Amend
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => {
                                setCancellingRxId(rx.id);
                                setCancelReason("");
                              }}
                            >
                              Cancel Rx
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {cancellingRxId && (
          <form
            onSubmit={handleCancelPrescriptionSubmit}
            className="card"
            style={{ marginTop: "1rem", borderColor: "#dc2626", background: "#fef2f2" }}
          >
            <strong>Cancel Prescription #{cancellingRxId}</strong>
            <div className="patient-form-grid" style={{ marginTop: "0.75rem" }}>
              <label>
                Cancellation Reason *
                <input
                  type="text"
                  required
                  maxLength={500}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Reason for cancelling (original record stays preserved)"
                />
              </label>
              <div className="inline-actions" style={{ alignSelf: "end" }}>
                <button type="submit" className="btn btn-danger" disabled={cancelSubmitting}>
                  {cancelSubmitting ? "Cancelling..." : "Confirm Cancel Rx"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setCancellingRxId(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </form>
        )}

        {managingRx && (
          <form
            onSubmit={handleAmendSubmit}
            className="card"
            style={{ marginTop: "1rem", borderColor: "#0f766e", background: "#f8fafc" }}
          >
            <div className="inline-actions" style={{ justifyContent: "space-between", marginBottom: "0.75rem" }}>
              <strong>
                Amend Prescription #{managingRx.id} (Original #{managingRx.id} stays immutable)
              </strong>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => setManagingRx(null)}
              >
                Close
              </button>
            </div>

            {Array.isArray(managingRx.amendments) && managingRx.amendments.length > 0 && (
              <div className="alert alert-info" style={{ marginBottom: "0.75rem" }}>
                <strong>Previous Amendments ({managingRx.amendments.length}):</strong>
                <ul style={{ margin: "6px 0 0 18px" }}>
                  {managingRx.amendments.map((am) => (
                    <li key={am.id}>
                      {new Date(am.createdAt).toLocaleString()} — {am.amendedByName || "Clinician"}:{" "}
                      <em>{am.reason}</em>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <label style={{ marginBottom: "0.75rem", display: "block" }}>
              Amendment Reason *
              <input
                type="text"
                required
                maxLength={500}
                value={amendReason}
                onChange={(e) => setAmendReason(e.target.value)}
                placeholder="Clinical reason for amending prescription..."
              />
            </label>

            {amendItems.map((row, idx) => {
              const hasConflict = Boolean(row.allergyCheck?.match || row.allergyCheck?.conflict);
              return (
                <div key={idx} className="patient-form-grid" style={{ marginBottom: "0.75rem" }}>
                  <SearchableSelect
                    label={`Medicine #${idx + 1} *`}
                    value={row.medicineId}
                    onChange={(val) => {
                      setAmendItems((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, medicineId: val, allergyCheck: null, overrideReason: "" } : it
                        )
                      );
                      if (val) runAllergyCheckForAmendRow(idx, val);
                    }}
                    options={medicineOptions}
                    placeholder="Select medicine..."
                    required
                  />
                  <label>
                    Dose Pattern *
                    <input
                      type="text"
                      required
                      value={row.dosePattern}
                      onChange={(e) =>
                        setAmendItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, dosePattern: e.target.value } : it))
                        )
                      }
                    />
                  </label>
                  <label>
                    Duration (Days) *
                    <input
                      type="number"
                      min="1"
                      required
                      value={row.durationDays}
                      onChange={(e) =>
                        setAmendItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, durationDays: e.target.value } : it))
                        )
                      }
                    />
                  </label>
                  {hasConflict && (
                    <label>
                      Override Reason * (Allergy conflict: {row.allergyCheck?.allergyClass})
                      <input
                        type="text"
                        required
                        value={row.overrideReason}
                        onChange={(e) =>
                          setAmendItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, overrideReason: e.target.value } : it
                            )
                          )
                        }
                      />
                    </label>
                  )}
                </div>
              );
            })}

            <div className="inline-actions" style={{ justifyContent: "space-between" }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAmendItems((prev) => [...prev, createEmptyItem()])}
              >
                + Add Amended Item
              </button>
              <button type="submit" className="btn btn-primary" disabled={amendSubmitting}>
                {amendSubmitting ? "Saving Amendment..." : "Save Amendment"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
