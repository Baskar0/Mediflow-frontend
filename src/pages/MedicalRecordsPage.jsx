import { useEffect, useMemo, useState } from "react";
import { getDoctors } from "../api/doctorsApi";
import {
  createRecordShare,
  deleteMedicalRecord,
  downloadMedicalRecord,
  getMyAccessLogs,
  getMyRecords,
  getMyShares,
  getSharedRecords,
  revokeRecordShare,
  uploadMedicalRecord,
} from "../api/recordsApi";
import SearchableSelect from "../components/SearchableSelect";
import { Alert, Badge, Button, Card, DataTable, FormField } from "../components/ui";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";

function defaultTomorrowLocalInput() {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T${pad(
    tomorrow.getHours()
  )}:${pad(tomorrow.getMinutes())}`;
}

export default function MedicalRecordsPage() {
  const { role } = useAuth();
  const { showToast } = useToast();
  const upperRole = String(role || "").toUpperCase();
  const isPatient = upperRole === "PATIENT";
  const isDoctor = upperRole === "DOCTOR";

  const [records, setRecords] = useState([]);
  const [shares, setShares] = useState([]);
  const [accessLogs, setAccessLogs] = useState([]);
  const [sharedRecords, setSharedRecords] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);

  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [shareDoctorId, setShareDoctorId] = useState("");
  const [selectedRecordIds, setSelectedRecordIds] = useState([]);
  const [expiresAtLocal, setExpiresAtLocal] = useState(defaultTomorrowLocalInput);
  const [shareError, setShareError] = useState("");
  const [creatingShare, setCreatingShare] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function refreshAll() {
    setLoading(true);
    setError("");
    try {
      if (isPatient) {
        const [myRecs, mySh, docs, myLogs] = await Promise.all([
          getMyRecords(),
          getMyShares(),
          getDoctors(),
          getMyAccessLogs().catch(() => []),
        ]);
        setRecords(Array.isArray(myRecs) ? myRecs : []);
        setShares(Array.isArray(mySh) ? mySh : []);
        setDoctors(Array.isArray(docs) ? docs : []);
        setAccessLogs(Array.isArray(myLogs) ? myLogs : []);
      } else if (isDoctor) {
        const shared = await getSharedRecords();
        setSharedRecords(Array.isArray(shared) ? shared : []);
      }
    } catch (err) {
      setError(err.message || "Failed to load medical records");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      if (isPatient) {
        const [myRecs, mySh, docs, myLogs] = await Promise.all([
          getMyRecords(),
          getMyShares(),
          getDoctors(),
          getMyAccessLogs().catch(() => []),
        ]);
        if (!active) return;
        setRecords(Array.isArray(myRecs) ? myRecs : []);
        setShares(Array.isArray(mySh) ? mySh : []);
        setDoctors(Array.isArray(docs) ? docs : []);
        setAccessLogs(Array.isArray(myLogs) ? myLogs : []);
      } else if (isDoctor) {
        const shared = await getSharedRecords();
        if (!active) return;
        setSharedRecords(Array.isArray(shared) ? shared : []);
      }
    }

    loadInitial()
      .catch((err) => {
        if (active) setError(err.message || "Failed to load medical records");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isPatient, isDoctor]);

  const doctorOptions = useMemo(
    () =>
      doctors.map((d) => ({
        value: String(d.id),
        label: `${d.name || "Doctor"} (${d.specialization || "General"})`,
      })),
    [doctors]
  );

  function toggleRecordSelection(recordId) {
    setSelectedRecordIds((prev) =>
      prev.includes(recordId) ? prev.filter((id) => id !== recordId) : [...prev, recordId]
    );
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!uploadFile) return;
    setError("");
    setSuccess("");
    setUploading(true);
    try {
      const created = await uploadMedicalRecord(uploadFile);
      setUploadFile(null);
      const msg = `Uploaded ${created.fileName || "record"} securely.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Record uploaded", message: msg });
      await refreshAll();
    } catch (err) {
      const msg = err.message || "Failed to upload record";
      setError(msg);
      showToast({ variant: "error", title: "Upload failed", message: msg });
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateShare(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setShareError("");

    if (!shareDoctorId || selectedRecordIds.length === 0 || !expiresAtLocal) {
      setError("Select a doctor, at least one record, and an expiration date/time.");
      return;
    }

    const expiryDate = new Date(expiresAtLocal);
    if (Number.isNaN(expiryDate.getTime()) || expiryDate <= new Date()) {
      setShareError("Expiration date and time must be in the future.");
      return;
    }

    setCreatingShare(true);
    try {
      await createRecordShare({
        doctorId: Number(shareDoctorId),
        recordIds: selectedRecordIds,
        expiresAt: expiryDate.toISOString(),
      });
      setSelectedRecordIds([]);
      const msg = "Expiring record share granted to doctor.";
      setSuccess(msg);
      showToast({ variant: "success", title: "Share granted", message: msg });
      await refreshAll();
    } catch (err) {
      const msg = err.message || "Failed to create share";
      setError(msg);
      showToast({ variant: "error", title: "Share failed", message: msg });
    } finally {
      setCreatingShare(false);
    }
  }

  async function handleRevokeShare(shareId) {
    setRevokingId(shareId);
    setError("");
    try {
      await revokeRecordShare(shareId);
      showToast({ variant: "success", title: "Share revoked", message: `Share #${shareId} revoked.` });
      await refreshAll();
    } catch (err) {
      const msg = err.message || "Failed to revoke share";
      setError(msg);
      showToast({ variant: "error", title: "Revoke failed", message: msg });
    } finally {
      setRevokingId(null);
    }
  }

  async function handleDownloadRecord(rec) {
    setDownloadingId(rec.id);
    setError("");
    try {
      const blob = await downloadMedicalRecord(rec.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = rec.fileName || `record-${rec.id}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast({ variant: "success", title: "Downloaded", message: rec.fileName || `record-${rec.id}` });
      if (isPatient) {
        await refreshAll();
      }
    } catch (err) {
      const msg = err.message || "Failed to download medical record";
      setError(msg);
      showToast({ variant: "error", title: "Download failed", message: msg });
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDeleteRecord(rec) {
    setDeletingId(rec.id);
    setError("");
    setSuccess("");
    try {
      await deleteMedicalRecord(rec.id);
      const msg = `"${rec.fileName}" marked as deleted. Underlying file will be purged after 30 days.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Record deleted", message: msg });
      await refreshAll();
    } catch (err) {
      const msg = err.message || "Failed to delete medical record";
      setError(msg);
      showToast({ variant: "error", title: "Delete failed", message: msg });
    } finally {
      setDeletingId(null);
    }
  }

  if (!isPatient && !isDoctor) {
    return (
      <div className="page-stack">
        <div className="page-header">
          <div>
            <h1>Medical Records</h1>
            <p className="muted">Patient-owned clinical document vault.</p>
          </div>
        </div>
        <Card title="Privacy & Access Policy" icon="patient">
          <p className="muted" style={{ margin: 0 }}>
            Medical records are strictly patient-owned. Patients control uploads and expiring doctor shares, while
            administrators monitor access audit logs from Audit Logs &amp; Reports without opening patient files.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Medical Records</h1>
          <p className="muted">
            {isPatient
              ? "Upload diagnostic reports, grant expiring doctor shares, and inspect who accessed your records."
              : "Review and download clinical files actively shared with you before their expiry."}
          </p>
        </div>
        <Button variant="secondary" onClick={refreshAll} disabled={loading}>
          Refresh
        </Button>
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

      {isPatient && (
        <>
          <div className="two-col-grid">
            <Card title="Upload Medical Record" icon="patient">
              <form className="patient-form-grid" onSubmit={handleUpload}>
                <FormField label="PDF / Image File" required>
                  {(props) => (
                    <input
                      {...props}
                      type="file"
                      required
                      accept=".pdf,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    />
                  )}
                </FormField>

                <div className="form-actions" style={{ alignSelf: "end" }}>
                  <Button
                    type="submit"
                    loading={uploading}
                    loadingText="Saving..."
                    disabled={!uploadFile}
                  >
                    Upload File
                  </Button>
                </div>
              </form>
            </Card>

            <Card title="Share Records with Doctor" icon="doctor">
              <form className="patient-form-grid" onSubmit={handleCreateShare}>
                <SearchableSelect
                  label="Doctor *"
                  value={shareDoctorId}
                  onChange={setShareDoctorId}
                  options={doctorOptions}
                  placeholder="Select doctor..."
                  emptyMessage="No doctors found"
                  required
                />

                <FormField label="Share Expires At" required error={shareError}>
                  {(props) => (
                    <input
                      {...props}
                      type="datetime-local"
                      required
                      value={expiresAtLocal}
                      onChange={(e) => {
                        setExpiresAtLocal(e.target.value);
                        setShareError("");
                      }}
                    />
                  )}
                </FormField>

                <div style={{ gridColumn: "1 / -1" }}>
                  <span style={{ display: "block", fontWeight: 600, marginBottom: "0.4rem" }}>
                    Select Records to Share *
                  </span>
                  {records.length === 0 ? (
                    <p className="muted">Upload a record first to share it.</p>
                  ) : (
                    <div style={{ display: "grid", gap: "0.4rem" }}>
                      {records.map((rec) => (
                        <label
                          key={rec.id}
                          style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: 400 }}
                        >
                          <input
                            type="checkbox"
                            checked={selectedRecordIds.includes(rec.id)}
                            onChange={() => toggleRecordSelection(rec.id)}
                            style={{ width: "auto" }}
                          />
                          <span>{rec.fileName}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <div className="form-actions">
                  <Button
                    type="submit"
                    loading={creatingShare}
                    loadingText="Saving..."
                    disabled={!shareDoctorId || selectedRecordIds.length === 0}
                  >
                    Grant Expiring Share
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <Card title={`My Records (${records.length})`} icon="consultation">
            <DataTable
              loading={loading}
              rows={records}
              emptyTitle="No medical records uploaded yet."
              columns={[
                { key: "fileName", label: "File Name", render: (rec) => <strong>{rec.fileName}</strong> },
                { key: "contentType", label: "Type", render: (rec) => rec.contentType || "—" },
                {
                  key: "uploadedAt",
                  label: "Uploaded",
                  render: (rec) => (rec.uploadedAt ? new Date(rec.uploadedAt).toLocaleString() : "—"),
                },
                {
                  key: "actions",
                  label: "Actions",
                  render: (rec) => (
                    <div className="inline-actions">
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={downloadingId === rec.id}
                        loadingText="Downloading..."
                        onClick={() => handleDownloadRecord(rec)}
                      >
                        Download
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={deletingId === rec.id}
                        loadingText="Deleting..."
                        onClick={() => handleDeleteRecord(rec)}
                      >
                        Delete
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </Card>

          <Card title={`Shares (${shares.length})`} icon="doctor">
            <DataTable
              loading={loading}
              rows={shares}
              emptyTitle="No record shares created yet."
              columns={[
                {
                  key: "doctorId",
                  label: "Doctor",
                  render: (sh) => {
                    const doc = doctors.find((d) => String(d.id) === String(sh.doctorId));
                    return doc ? doc.name : `Doctor #${sh.doctorId}`;
                  },
                },
                {
                  key: "recordIds",
                  label: "Shared Files",
                  render: (sh) => (sh.recordIds || []).map((id) => `#${id}`).join(", "),
                },
                {
                  key: "expiresAt",
                  label: "Expires At",
                  render: (sh) => (sh.expiresAt ? new Date(sh.expiresAt).toLocaleString() : "—"),
                },
                {
                  key: "status",
                  label: "Status",
                  render: (sh) => {
                    const isExpired = sh.expiresAt && new Date(sh.expiresAt) <= new Date();
                    const status = sh.revoked ? "REVOKED" : isExpired ? "EXPIRED" : "ACTIVE";
                    return <Badge status={status} />;
                  },
                },
                {
                  key: "actions",
                  label: "Actions",
                  render: (sh) =>
                    !sh.revoked ? (
                      <Button
                        variant="danger"
                        size="sm"
                        loading={revokingId === sh.id}
                        loadingText="Revoking..."
                        onClick={() => handleRevokeShare(sh.id)}
                      >
                        Revoke
                      </Button>
                    ) : (
                      "—"
                    ),
                },
              ]}
            />
          </Card>

          <Card title={`Who Accessed My Records (${accessLogs.length})`} icon="audit">
            <DataTable
              loading={loading}
              rows={accessLogs}
              emptyTitle="No record access events recorded yet."
              columns={[
                { key: "actorUserId", label: "Actor User ID", render: (l) => (l.actorUserId != null ? `User #${l.actorUserId}` : "—") },
                { key: "recordId", label: "Record ID", render: (l) => (l.recordId != null ? `#${l.recordId}` : "—") },
                { key: "action", label: "Action", render: (l) => <Badge status={l.action} /> },
                {
                  key: "createdAt",
                  label: "Timestamp",
                  render: (l) => (l.createdAt ? new Date(l.createdAt).toLocaleString() : "—"),
                },
              ]}
            />
          </Card>
        </>
      )}

      {isDoctor && (
        <Card title={`Actively Shared Records (${sharedRecords.length})`} icon="consultation">
          <DataTable
            loading={loading}
            rows={sharedRecords}
            emptyTitle="No active patient record shares right now."
            emptyDescription="Records shared by patients appear here until they expire or are revoked."
            columns={[
              {
                key: "patient",
                label: "Patient",
                render: (rec) => rec.patientName || `Patient #${rec.patientId}`,
              },
              { key: "fileName", label: "File Name", render: (rec) => <strong>{rec.fileName}</strong> },
              { key: "contentType", label: "Type", render: (rec) => rec.contentType || "—" },
              {
                key: "expiresAt",
                label: "Share Expires",
                render: (rec) =>
                  rec.expiresAt ? (
                    <div className="inline-actions">
                      <span>{new Date(rec.expiresAt).toLocaleString()}</span>
                      <Badge status="ACTIVE" label="Active Share" />
                    </div>
                  ) : (
                    <Badge status="ACTIVE" />
                  ),
              },
              {
                key: "download",
                label: "Download",
                render: (rec) => (
                  <Button
                    variant="primary"
                    size="sm"
                    loading={downloadingId === rec.id}
                    loadingText="Downloading..."
                    onClick={() => handleDownloadRecord(rec)}
                  >
                    Download
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      )}
    </div>
  );
}
