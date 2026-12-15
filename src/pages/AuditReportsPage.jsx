import { useCallback, useEffect, useState } from "react";
import { exportAuditReport, getAccessLogs, getAuditDashboard } from "../api/auditApi";
import ActionCardHeader from "../components/ActionCardHeader";
import SkeletonLoader from "../components/SkeletonLoader";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../components/ToastProvider";

export default function AuditReportsPage() {
  const { showToast } = useToast();
  const [summary, setSummary] = useState(null);
  const [logs, setLogs] = useState([]);
  const [reportType, setReportType] = useState("appointments");
  const [reportFormat, setReportFormat] = useState("csv");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAuditData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dash, accessLogs] = await Promise.all([getAuditDashboard(), getAccessLogs()]);
      setSummary(dash);
      setLogs(Array.isArray(accessLogs) ? accessLogs : []);
    } catch (err) {
      setError(err.message || "Failed to load audit & reporting data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getAuditDashboard(), getAccessLogs()])
      .then(([dash, accessLogs]) => {
        if (!active) return;
        setSummary(dash);
        setLogs(Array.isArray(accessLogs) ? accessLogs : []);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Failed to load audit & reporting data");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleExport(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setExporting(true);
    try {
      const blob = await exportAuditReport(reportType, reportFormat);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const filename = `mediflow-${reportType}-report.${reportFormat}`;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setSuccess(`Exported ${filename}`);
      showToast({ variant: "success", title: "Report exported", message: filename });
    } catch (err) {
      const msg = err.message || "Could not export report";
      setError(msg);
      showToast({ variant: "error", title: "Export failed", message: msg });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Audit Logs &amp; Reports</h1>
          <p className="muted">Clinic operational metrics, access audit logs, and CSV / XLSX / PDF exports.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={loadAuditData} disabled={loading}>
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <section className="card">
        <ActionCardHeader icon="billing" title="Dashboard Summary" />

        {loading ? (
          <SkeletonLoader variant="card" count={4} />
        ) : summary ? (
          <div className="stats-grid">
            <div className="card stat-card">
              <div className="stat-label">Total Patients</div>
              <div className="stat-value">{summary.totalPatients ?? 0}</div>
            </div>
            <div className="card stat-card">
              <div className="stat-label">Active Queue Count</div>
              <div className="stat-value">{summary.activeQueueCount ?? 0}</div>
            </div>
            <div className="card stat-card">
              <div className="stat-label">Pending Billing Amount</div>
              <div className="stat-value">₹{summary.pendingBillingAmount ?? 0}</div>
            </div>
            <div className="card stat-card">
              <div className="stat-label">Low Stock Medicines</div>
              <div className="stat-value">{summary.lowStockMedicineCount ?? 0}</div>
            </div>
          </div>
        ) : (
          <p className="empty-state">No dashboard summary available.</p>
        )}
      </section>

      <section className="card">
        <ActionCardHeader icon="consultation" title="Export Report" />
        <form className="patient-form-grid" onSubmit={handleExport}>
          <label>
            Report Type
            <select value={reportType} onChange={(e) => setReportType(e.target.value)}>
              <option value="appointments">appointments</option>
              <option value="payments">payments</option>
              <option value="stock">stock</option>
              <option value="access-logs">access-logs</option>
            </select>
          </label>
          <label>
            Format
            <select value={reportFormat} onChange={(e) => setReportFormat(e.target.value)}>
              <option value="csv">csv</option>
              <option value="xlsx">xlsx</option>
              <option value="pdf">pdf</option>
            </select>
          </label>
          <div className="form-actions" style={{ alignSelf: "end" }}>
            <button type="submit" className="btn btn-primary" disabled={exporting}>
              {exporting ? "Exporting..." : "Download Export"}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <ActionCardHeader icon="patient" title={`Access & Audit Logs (${logs.length})`} />
        {loading ? (
          <SkeletonLoader variant="table-rows" rows={5} columns={5} />
        ) : logs.length === 0 ? (
          <p className="empty-state">No access logs recorded.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Actor User ID</th>
                  <th>Record ID</th>
                  <th>Action</th>
                  <th>Created At</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>#{log.id}</td>
                    <td>{log.actorUserId ?? "—"}</td>
                    <td>{log.recordId ?? "—"}</td>
                    <td>
                      <StatusBadge status={log.action} />
                    </td>
                    <td>{log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}</td>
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
