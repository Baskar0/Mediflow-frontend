import { useCallback, useEffect, useState } from "react";
import { exportMyPatientData, getMyPatientProfile, getPatientHistory } from "../api/patientsApi";
import { downloadPrescriptionPdf } from "../api/prescriptionsApi";
import { Alert, Badge, Button, Card, DataTable } from "../components/ui";
import { useToast } from "../components/ToastProvider";

function triggerFileDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function MyHistoryPage() {
  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [downloadingRxId, setDownloadingRxId] = useState(null);
  const [error, setError] = useState("");

  const refreshHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const me = await getMyPatientProfile();
      setProfile(me);
      const hist = await getPatientHistory(me.id);
      setHistory(hist);
    } catch (err) {
      setError(err.message || "Failed to load your medical history");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getMyPatientProfile()
      .then(async (me) => {
        if (!active) return;
        setProfile(me);
        const hist = await getPatientHistory(me.id);
        if (active) setHistory(hist);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load your medical history");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleExportMyData() {
    setExporting(true);
    setError("");
    try {
      const data = await exportMyPatientData();
      const jsonBlob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      triggerFileDownload(jsonBlob, `mediflow-my-data-${profile?.id || "export"}.json`);
      showToast({
        variant: "success",
        title: "Data exported",
        message: "Downloaded your complete patient data JSON.",
      });
    } catch (err) {
      const msg = err.message || "Failed to export patient data";
      setError(msg);
      showToast({ variant: "error", title: "Export failed", message: msg });
    } finally {
      setExporting(false);
    }
  }

  async function handleDownloadRx(rxId) {
    setDownloadingRxId(rxId);
    setError("");
    try {
      const blob = await downloadPrescriptionPdf(rxId);
      triggerFileDownload(blob, `prescription-${rxId}.pdf`);
      showToast({
        variant: "success",
        title: "PDF downloaded",
        message: `Downloaded prescription-${rxId}.pdf`,
      });
    } catch (err) {
      const msg = err.message || "Failed to download prescription PDF";
      setError(msg);
      showToast({ variant: "error", title: "Download failed", message: msg });
    } finally {
      setDownloadingRxId(null);
    }
  }

  const appointments = history?.appointments || [];
  const consultations = history?.consultations || [];
  const prescriptions = history?.prescriptions || [];

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>My Clinical History</h1>
          <p className="muted">
            {profile
              ? `${profile.name} • Blood Group: ${profile.bloodGroup || "—"}`
              : "Your visits, consultations, and prescriptions."}
          </p>
        </div>
        <div className="inline-actions">
          <Button variant="secondary" onClick={refreshHistory} disabled={loading}>
            Refresh
          </Button>
          <Button
            variant="primary"
            loading={exporting}
            loadingText="Exporting..."
            disabled={loading}
            onClick={handleExportMyData}
          >
            Export My Data (JSON)
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="error" onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}

      <Card title={`Appointments (${appointments.length})`} icon="calendar">
        <DataTable
          loading={loading}
          rows={appointments}
          emptyTitle="No appointments found."
          columns={[
            {
              key: "date",
              label: "Date",
              render: (item) => item.slotDate || item.tokenDate || "—",
            },
            {
              key: "time",
              label: "Time",
              render: (item) =>
                item.startTime ? `${item.startTime} - ${item.endTime || ""}` : "Walk-in",
            },
            {
              key: "doctorName",
              label: "Doctor",
              render: (item) => item.doctorName || "—",
            },
            {
              key: "type",
              label: "Type",
              render: (item) => item.type || "BOOKED",
            },
            {
              key: "tokenNo",
              label: "Token",
              render: (item) => (item.tokenNo != null ? `#${item.tokenNo}` : "—"),
            },
            {
              key: "status",
              label: "Status",
              render: (item) => <Badge status={item.status} />,
            },
          ]}
        />
      </Card>

      <Card title={`Consultations (${consultations.length})`} icon="consultation">
        <DataTable
          loading={loading}
          rows={consultations}
          emptyTitle="No consultations recorded yet."
          columns={[
            { key: "doctorName", label: "Doctor", render: (c) => c.doctorName || "—" },
            { key: "complaint", label: "Chief Complaint", render: (c) => c.complaint || "—" },
            { key: "diagnosis", label: "Diagnosis", render: (c) => c.diagnosis || "—" },
            { key: "notes", label: "Notes", render: (c) => c.notes || "—" },
          ]}
        />
      </Card>

      <Card title={`Prescriptions (${prescriptions.length})`} icon="prescription">
        <DataTable
          loading={loading}
          rows={prescriptions}
          emptyTitle="No prescriptions issued yet."
          columns={[
            { key: "id", label: "Prescription", render: (rx) => `#${rx.id}` },
            { key: "consultationId", label: "Consultation", render: (rx) => `#${rx.consultationId}` },
            {
              key: "items",
              label: "Items",
              render: (rx) =>
                (rx.items || [])
                  .map((i) => `${i.dosePattern || ""} (${i.durationDays || 0}d)`)
                  .join(", ") || "—",
            },
            {
              key: "warnings",
              label: "Allergy Alerts",
              render: (rx) =>
                (rx.allergyWarnings || []).length > 0 ? (
                  <Badge status="WARNING" label={`${rx.allergyWarnings.length} override(s)`} />
                ) : (
                  "None"
                ),
            },
            {
              key: "pdf",
              label: "PDF",
              render: (rx) => (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={downloadingRxId === rx.id}
                  loadingText="Downloading..."
                  onClick={() => handleDownloadRx(rx.id)}
                >
                  Download PDF
                </Button>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
