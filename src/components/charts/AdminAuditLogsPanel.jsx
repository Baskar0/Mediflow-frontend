import { useCallback, useEffect, useState } from "react";
import { getAdminAuditLogs } from "../../api/adminOverviewApi";
import { Alert, Badge, Button, Card, DataTable } from "../ui";

function formatAuditTimestamp(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString([], {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function attendanceOutcomeBadge(outcome) {
  switch (String(outcome || "").toUpperCase()) {
    case "ACCEPTED":
      return "ACTIVE";
    case "FLAGGED":
      return "PARTIAL";
    default:
      return "CANCELLED";
  }
}

export default function AdminAuditLogsPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeLogTab, setActiveLogTab] = useState("access");
  const [outcomeFilter, setOutcomeFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const loadLogs = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const res = await getAdminAuditLogs({ limit: 150 });
      setData(res);
    } catch (err) {
      setError(err.message || "Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAdminAuditLogs({ limit: 150 })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load audit logs");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const query = searchQuery.trim().toLowerCase();

  const accessRows = (Array.isArray(data?.accessLogs) ? data.accessLogs : []).filter((row) => {
    if (outcomeFilter !== "ALL" && row.outcome !== outcomeFilter) {
      return false;
    }
    if (!query) return true;
    return [
      row.actorName,
      row.actorEmail,
      row.actorRole,
      row.action,
      row.targetResource,
      row.metadata,
    ]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(query));
  });

  const attendanceRows = (
    Array.isArray(data?.attendanceAuditLogs) ? data.attendanceAuditLogs : []
  ).filter((row) => {
    if (outcomeFilter !== "ALL" && row.outcome !== outcomeFilter) {
      return false;
    }
    if (!query) return true;
    return [
      row.doctorName,
      row.actorName,
      row.actorRole,
      row.action,
      row.clientIp,
      row.reason,
    ]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(query));
  });

  const accessColumns = [
    {
      key: "timestamp",
      label: "Timestamp",
      render: (r) => <span className="small">{formatAuditTimestamp(r.timestamp)}</span>,
    },
    {
      key: "actorName",
      label: "Actor & Role",
      render: (r) => (
        <div>
          <strong>{r.actorName || "System"}</strong>
          <div className="muted small">
            {r.actorRole}
            {r.actorEmail ? ` · ${r.actorEmail}` : ""}
          </div>
        </div>
      ),
    },
    {
      key: "action",
      label: "Action",
      render: (r) => <code>{r.action}</code>,
    },
    {
      key: "targetResource",
      label: "Target Resource",
      render: (r) => <strong>{r.targetResource || "—"}</strong>,
    },
    {
      key: "outcome",
      label: "Outcome",
      render: (r) => (
        <Badge
          status={r.outcome === "DENIED_403" ? "CANCELLED" : "ACTIVE"}
          label={r.outcome || "ALLOWED"}
        />
      ),
    },
    {
      key: "metadata",
      label: "Details",
      render: (r) => <span className="small muted">{r.metadata || "—"}</span>,
    },
  ];

  const attendanceColumns = [
    {
      key: "serverTimestamp",
      label: "Server Time",
      render: (r) => <span className="small">{formatAuditTimestamp(r.serverTimestamp)}</span>,
    },
    {
      key: "doctorName",
      label: "Doctor",
      render: (r) => <strong>{r.doctorName || "—"}</strong>,
    },
    {
      key: "actorName",
      label: "Actor & Role",
      render: (r) => (
        <div>
          <span>{r.actorName || "—"}</span>
          <div className="muted small">{r.actorRole}</div>
        </div>
      ),
    },
    {
      key: "action",
      label: "Action",
      render: (r) => <code>{r.action}</code>,
    },
    {
      key: "outcome",
      label: "Outcome",
      render: (r) => (
        <Badge status={attendanceOutcomeBadge(r.outcome)} label={r.outcome || "—"} />
      ),
    },
    {
      key: "clientIp",
      label: "Client IP & Details",
      render: (r) => (
        <div className="small">
          <div>{r.clientIp || "—"}</div>
          <div className="muted">{r.reason || "—"}</div>
        </div>
      ),
    },
  ];

  return (
    <Card
      title="Read-Only Security & Clinical Audit Logs"
      icon="audit"
      actions={
        <Button variant="secondary" size="sm" onClick={loadLogs} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh Logs"}
        </Button>
      }
    >
      <div style={{ display: "grid", gap: "16px" }}>
        {error && (
          <Alert variant="error" onDismiss={() => setError("")}>
            {error}
          </Alert>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
            gap: "10px",
          }}
        >
          <div
            style={{
              padding: "11px 12px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
            }}
          >
            <div className="muted small">Access Audit Events</div>
            <div style={{ fontSize: "1.35rem", fontWeight: 700, color: "#0f172a" }}>
              {data?.totalAccessLogs ?? 0}
            </div>
          </div>
          <div
            style={{
              padding: "11px 12px",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: "10px",
            }}
          >
            <div className="muted small">Denied (403) Events</div>
            <div style={{ fontSize: "1.35rem", fontWeight: 700, color: "#991b1b" }}>
              {data?.deniedCount ?? 0}
            </div>
          </div>
          <div
            style={{
              padding: "11px 12px",
              background: "#f0fdfa",
              border: "1px solid #ccfbf1",
              borderRadius: "10px",
            }}
          >
            <div className="muted small">Attendance Attempts</div>
            <div style={{ fontSize: "1.35rem", fontWeight: 700, color: "#0f766e" }}>
              {data?.totalAttendanceLogs ?? 0}
            </div>
          </div>
          <div
            style={{
              padding: "11px 12px",
              background: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: "10px",
            }}
          >
            <div className="muted small">Flagged / Rejected</div>
            <div style={{ fontSize: "1.35rem", fontWeight: 700, color: "#92400e" }}>
              {data?.flaggedAttendanceCount ?? 0}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div role="tablist" aria-label="Audit log source" style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              role="tab"
              aria-selected={activeLogTab === "access"}
              onClick={() => {
                setActiveLogTab("access");
                setOutcomeFilter("ALL");
              }}
              style={{
                padding: "7px 12px",
                minHeight: "38px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontWeight: 600,
                fontSize: "0.84rem",
                cursor: "pointer",
                background: activeLogTab === "access" ? "#0f766e" : "#ffffff",
                color: activeLogTab === "access" ? "#ffffff" : "#334155",
              }}
            >
              Access &amp; Record Logs ({accessRows.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeLogTab === "attendance"}
              onClick={() => {
                setActiveLogTab("attendance");
                setOutcomeFilter("ALL");
              }}
              style={{
                padding: "7px 12px",
                minHeight: "38px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontWeight: 600,
                fontSize: "0.84rem",
                cursor: "pointer",
                background: activeLogTab === "attendance" ? "#0f766e" : "#ffffff",
                color: activeLogTab === "attendance" ? "#ffffff" : "#334155",
              }}
            >
              Doctor Attendance Audit ({attendanceRows.length})
            </button>
          </div>

          <div className="inline-actions" style={{ flexWrap: "wrap" }}>
            <input
              type="search"
              aria-label="Filter audit logs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search actor, action, target, IP..."
              style={{ minWidth: "200px" }}
            />
            <select
              aria-label="Filter by outcome"
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value)}
            >
              <option value="ALL">All Outcomes</option>
              {activeLogTab === "access" ? (
                <>
                  <option value="ALLOWED">ALLOWED</option>
                  <option value="DENIED_403">DENIED_403</option>
                </>
              ) : (
                <>
                  <option value="ACCEPTED">ACCEPTED</option>
                  <option value="FLAGGED">FLAGGED</option>
                  <option value="REJECTED">REJECTED</option>
                </>
              )}
            </select>
          </div>
        </div>

        {activeLogTab === "access" ? (
          <DataTable
            loading={loading}
            rows={accessRows}
            rowKey={(r) => r.id}
            columns={accessColumns}
            emptyTitle="No access or clinical audit records match the current filter."
          />
        ) : (
          <DataTable
            loading={loading}
            rows={attendanceRows}
            rowKey={(r) => r.id}
            columns={attendanceColumns}
            emptyTitle="No doctor attendance audit records match the current filter."
          />
        )}
      </div>
    </Card>
  );
}
