import { useState } from "react";
import {
  generateAttendancePin,
  overrideDoctorAttendance,
  updateAttendancePolicy,
  updateDoctorAbsenceReason,
} from "../../api/adminOverviewApi";
import { useToast } from "../ToastProvider";
import { Alert, Badge, Button, Card, DataTable } from "../ui";

const ABSENCE_CATEGORIES = [
  { value: "NO_PUNCH_IN", label: "No Punch-In Recorded", markOnLeave: false },
  { value: "APPROVED_LEAVE", label: "Approved Leave", markOnLeave: true },
  { value: "SICK_LEAVE", label: "Sick Leave", markOnLeave: true },
  { value: "EMERGENCY_OFF_DUTY", label: "Emergency Off-Duty", markOnLeave: true },
  { value: "ACADEMIC_CONFERENCE", label: "Conference / Academic Duty", markOnLeave: true },
  { value: "OTHER", label: "Custom Owner Note", markOnLeave: false },
];

function formatUtcTimestamp(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatDuration(minutes) {
  if (minutes === null || minutes === undefined) return "—";
  const mins = Number(minutes);
  if (!Number.isFinite(mins) || mins < 0) return "—";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

function statusBadgeKey(status) {
  switch (String(status || "").toUpperCase()) {
    case "PRESENT":
      return "ACTIVE";
    case "LATE":
      return "PARTIAL";
    case "CHECKED_OUT":
      return "TEAL";
    case "ON_LEAVE":
      return "INFO";
    default:
      return "CANCELLED";
  }
}

function AttendanceDonutChart({ present, late, checkedOut, absent }) {
  const total = present + late + checkedOut + absent;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { label: "Present (On Duty)", value: present, color: "#0f766e" },
    { label: "Late (On Duty)", value: late, color: "#d97706" },
    { label: "Duty Completed", value: checkedOut, color: "#2563eb" },
    { label: "Absent / On Leave", value: absent, color: "#cbd5e1" },
  ];

  let cumulativeOffset = 0;
  const arcs = segments.map((seg) => {
    const fraction = total > 0 ? seg.value / total : 0;
    const strokeLen = fraction * circumference;
    const offset = cumulativeOffset;
    cumulativeOffset += strokeLen;
    return { ...seg, strokeLen, offset };
  });

  const checkedInTotal = present + late + checkedOut;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "24px",
        flexWrap: "wrap",
        padding: "12px",
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
      }}
    >
      <svg
        width="136"
        height="136"
        viewBox="0 0 136 136"
        role="img"
        aria-label="Doctor attendance status breakdown"
      >
        <circle cx="68" cy="68" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="14" />
        {total > 0 &&
          arcs.map((seg) =>
            seg.strokeLen > 0 ? (
              <circle
                key={seg.label}
                cx="68"
                cy="68"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="14"
                strokeDasharray={`${seg.strokeLen} ${circumference}`}
                strokeDashoffset={-seg.offset}
                transform="rotate(-90 68 68)"
              />
            ) : null
          )}
        <text x="68" y="64" textAnchor="middle" fontSize="20" fontWeight="700" fill="#0f172a">
          {checkedInTotal}/{total}
        </text>
        <text x="68" y="82" textAnchor="middle" fontSize="10" fill="#64748b">
          Punched In
        </text>
      </svg>

      <div style={{ display: "grid", gap: "8px", flex: 1, minWidth: "180px" }}>
        {segments.map((seg) => (
          <div
            key={seg.label}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "0.86rem",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "999px",
                  background: seg.color,
                  display: "inline-block",
                }}
              />
              {seg.label}
            </span>
            <strong>{seg.value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DoctorAttendancePanel({
  data,
  selectedDate,
  onDateChange,
  onRefresh,
  onInspectMonthly,
  loading,
}) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState("split");
  const [generatedPin, setGeneratedPin] = useState("");
  const [pinBusy, setPinBusy] = useState(false);

  const [overrideTarget, setOverrideTarget] = useState(null);
  const [overrideStatus, setOverrideStatus] = useState("PRESENT");
  const [overrideReason, setOverrideReason] = useState("");
  const [overrideSubmitting, setOverrideSubmitting] = useState(false);

  const [absenceTarget, setAbsenceTarget] = useState(null);
  const [absenceCategory, setAbsenceCategory] = useState("APPROVED_LEAVE");
  const [absenceNote, setAbsenceNote] = useState("");
  const [absenceSubmitting, setAbsenceSubmitting] = useState(false);

  const [showPolicyForm, setShowPolicyForm] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    shiftStart: data?.policy?.shiftStart || "09:00",
    shiftEnd: data?.policy?.shiftEnd || "18:00",
    lateGraceMinutes: data?.policy?.lateGraceMinutes ?? 15,
    earlyCheckinWindowMinutes: data?.policy?.earlyCheckinWindowMinutes ?? 60,
    allowedOfficeIps: data?.policy?.allowedOfficeIps || "",
    geofenceRadiusMeters: data?.policy?.geofenceRadiusMeters ?? 250,
    enforceCheckinPin: Boolean(data?.policy?.enforceCheckinPin),
  });
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [error, setError] = useState("");

  const doctors = Array.isArray(data?.doctors) ? data.doctors : [];
  const presentDoctors = Array.isArray(data?.presentDoctors)
    ? data.presentDoctors
    : doctors.filter((d) => ["PRESENT", "LATE", "CHECKED_OUT"].includes(d.status));
  const absentDoctors = Array.isArray(data?.absentDoctors)
    ? data.absentDoctors
    : doctors.filter((d) => d.status === "ABSENT" || d.status === "ON_LEAVE");
  const auditLogs = Array.isArray(data?.auditLogs) ? data.auditLogs : [];

  async function handleGeneratePin() {
    setError("");
    setPinBusy(true);
    try {
      const resp = await generateAttendancePin();
      setGeneratedPin(resp?.pin || "");
      showToast({
        variant: "success",
        title: "Check-In PIN Rotated",
        message: "Clinic check-in PIN generated and PIN verification enabled.",
      });
      await onRefresh();
    } catch (err) {
      setError(err.message || "Failed to generate check-in PIN");
    } finally {
      setPinBusy(false);
    }
  }

  async function handleDisablePin() {
    setError("");
    setPinBusy(true);
    try {
      await updateAttendancePolicy({ enforceCheckinPin: false }, selectedDate);
      setGeneratedPin("");
      showToast({
        variant: "info",
        title: "PIN Disabled",
        message: "Shift + IP/geofence verification remains active without PIN.",
      });
      await onRefresh();
    } catch (err) {
      setError(err.message || "Failed to disable check-in PIN");
    } finally {
      setPinBusy(false);
    }
  }

  async function handleOverrideSubmit(e) {
    e.preventDefault();
    if (!overrideTarget || !overrideReason.trim()) return;
    setError("");
    setOverrideSubmitting(true);
    try {
      await overrideDoctorAttendance({
        doctorId: overrideTarget.doctorId,
        date: selectedDate,
        status: overrideStatus,
        reason: overrideReason.trim(),
      });
      showToast({
        variant: "success",
        title: "Attendance Overridden",
        message: `Updated ${overrideTarget.doctorName} to ${overrideStatus}.`,
      });
      setOverrideTarget(null);
      setOverrideReason("");
      await onRefresh();
    } catch (err) {
      setError(err.message || "Failed to override attendance");
    } finally {
      setOverrideSubmitting(false);
    }
  }

  async function handleAbsenceReasonSubmit(e) {
    e.preventDefault();
    if (!absenceTarget) return;
    setError("");
    setAbsenceSubmitting(true);
    try {
      const preset = ABSENCE_CATEGORIES.find((c) => c.value === absenceCategory);
      await updateDoctorAbsenceReason(absenceTarget.doctorId, {
        date: selectedDate,
        absenceCategory,
        absenceReason: absenceNote.trim() || preset?.label || "No Punch-In Recorded",
        markOnLeave: preset ? preset.markOnLeave : false,
      });
      showToast({
        variant: "success",
        title: "Absence Reason Saved",
        message: `Updated absence reason for ${absenceTarget.doctorName}.`,
      });
      setAbsenceTarget(null);
      setAbsenceNote("");
      await onRefresh();
    } catch (err) {
      setError(err.message || "Failed to update absence reason");
    } finally {
      setAbsenceSubmitting(false);
    }
  }

  async function handlePolicySubmit(e) {
    e.preventDefault();
    setError("");
    setSavingPolicy(true);
    try {
      await updateAttendancePolicy(
        {
          shiftStart: policyForm.shiftStart,
          shiftEnd: policyForm.shiftEnd,
          lateGraceMinutes: Number(policyForm.lateGraceMinutes),
          earlyCheckinWindowMinutes: Number(policyForm.earlyCheckinWindowMinutes),
          allowedOfficeIps: policyForm.allowedOfficeIps.trim(),
          geofenceRadiusMeters: Number(policyForm.geofenceRadiusMeters),
          enforceCheckinPin: Boolean(policyForm.enforceCheckinPin),
        },
        selectedDate
      );
      showToast({
        variant: "success",
        title: "Policy Updated",
        message: "Shift & anti-spoofing rules saved.",
      });
      setShowPolicyForm(false);
      await onRefresh();
    } catch (err) {
      setError(err.message || "Failed to save attendance policy");
    } finally {
      setSavingPolicy(false);
    }
  }

  const presentColumns = [
    {
      key: "doctorName",
      label: "Doctor",
      render: (r) => (
        <div>
          <strong>{r.doctorName}</strong>
          <div className="muted small">{r.specialization || "General"}</div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Duty Status",
      render: (r) => <Badge status={statusBadgeKey(r.status)} label={r.status} />,
    },
    {
      key: "checkInAt",
      label: "Punch In",
      render: (r) => formatUtcTimestamp(r.checkInAt),
    },
    {
      key: "checkOutAt",
      label: "Punch Out",
      render: (r) =>
        r.checkOutAt ? (
          formatUtcTimestamp(r.checkOutAt)
        ) : (
          <Badge status="ACTIVE" label="Currently On Duty" />
        ),
    },
    {
      key: "dutyDurationMinutes",
      label: "Duty Hours",
      render: (r) => <strong>{formatDuration(r.dutyDurationMinutes)}</strong>,
    },
    {
      key: "verificationBadge",
      label: "Verification",
      render: (r) =>
        r.flagged ? (
          <Badge status="UNPAID" label="FLAGGED" />
        ) : r.overrideReason ? (
          <Badge status="INFO" label="ADMIN OVERRIDE" />
        ) : (
          <Badge status="ACTIVE" label="VERIFIED" />
        ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="inline-actions">
          {typeof onInspectMonthly === "function" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onInspectMonthly(r.doctorId)}
            >
              Monthly
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setOverrideTarget(r);
              setOverrideStatus(r.status === "ABSENT" ? "PRESENT" : r.status);
              setOverrideReason("");
            }}
          >
            Override
          </Button>
        </div>
      ),
    },
  ];

  const absentColumns = [
    {
      key: "doctorName",
      label: "Doctor",
      render: (r) => (
        <div>
          <strong>{r.doctorName}</strong>
          <div className="muted small">{r.specialization || "General"}</div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <Badge status={statusBadgeKey(r.status)} label={r.status} />,
    },
    {
      key: "absenceReason",
      label: "Absence Reason",
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>
            {r.absenceReason || "No Punch-In Recorded"}
          </div>
          {r.absenceCategory && (
            <div className="muted small">{r.absenceCategory.replace(/_/g, " ")}</div>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="inline-actions" style={{ flexWrap: "wrap" }}>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setAbsenceTarget(r);
              setAbsenceCategory(r.absenceCategory || "APPROVED_LEAVE");
              setAbsenceNote(
                r.absenceReason && r.absenceReason !== "No Punch-In Recorded"
                  ? r.absenceReason
                  : ""
              );
            }}
          >
            Set Reason
          </Button>
          {typeof onInspectMonthly === "function" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onInspectMonthly(r.doctorId)}
            >
              Monthly
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setOverrideTarget(r);
              setOverrideStatus("PRESENT");
              setOverrideReason("");
            }}
          >
            Override
          </Button>
        </div>
      ),
    },
  ];

  const auditColumns = [
    {
      key: "serverTimestamp",
      label: "Server Time",
      render: (l) => formatUtcTimestamp(l.serverTimestamp),
    },
    {
      key: "doctorName",
      label: "Doctor",
      render: (l) => <strong>{l.doctorName}</strong>,
    },
    {
      key: "action",
      label: "Action",
      render: (l) => l.action,
    },
    {
      key: "outcome",
      label: "Outcome",
      render: (l) => (
        <Badge
          status={
            l.outcome === "ACCEPTED"
              ? "ACTIVE"
              : l.outcome === "FLAGGED"
              ? "PARTIAL"
              : "CANCELLED"
          }
          label={l.outcome}
        />
      ),
    },
    {
      key: "clientIp",
      label: "Client IP",
      render: (l) => l.clientIp || "—",
    },
    {
      key: "reason",
      label: "Verification Details",
      render: (l) => l.reason || "—",
    },
  ];

  return (
    <Card
      title="Doctor Attendance: Present, Absent & Anti-Spoofing"
      icon="audit"
      actions={
        <div className="inline-actions" style={{ flexWrap: "wrap" }}>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            aria-label="Attendance date"
          />
          <Button variant="secondary" size="sm" loading={pinBusy} onClick={handleGeneratePin}>
            {data?.policy?.enforceCheckinPin ? "Rotate Desk PIN" : "Enable Desk PIN"}
          </Button>
          {data?.policy?.enforceCheckinPin && (
            <Button variant="secondary" size="sm" disabled={pinBusy} onClick={handleDisablePin}>
              Disable PIN
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setPolicyForm({
                shiftStart: data?.policy?.shiftStart || "09:00",
                shiftEnd: data?.policy?.shiftEnd || "18:00",
                lateGraceMinutes: data?.policy?.lateGraceMinutes ?? 15,
                earlyCheckinWindowMinutes: data?.policy?.earlyCheckinWindowMinutes ?? 60,
                allowedOfficeIps: data?.policy?.allowedOfficeIps || "",
                geofenceRadiusMeters: data?.policy?.geofenceRadiusMeters ?? 250,
                enforceCheckinPin: Boolean(data?.policy?.enforceCheckinPin),
              });
              setShowPolicyForm((prev) => !prev);
            }}
          >
            {showPolicyForm ? "Close Policy" : "Shift Policy"}
          </Button>
        </div>
      }
    >
      <div style={{ display: "grid", gap: "16px" }}>
        {error && (
          <Alert variant="error" onDismiss={() => setError("")}>
            {error}
          </Alert>
        )}

        {generatedPin && (
          <Alert variant="success" onDismiss={() => setGeneratedPin("")}>
            <strong>Active Clinic Desk Check-In PIN:</strong>{" "}
            <span style={{ fontFamily: "monospace", fontSize: "1.1rem", letterSpacing: "0.14em" }}>
              {generatedPin}
            </span>{" "}
            — Share this desk PIN only with doctors physically reporting at the clinic.
          </Alert>
        )}

        {showPolicyForm && (
          <form
            onSubmit={handlePolicySubmit}
            style={{
              padding: "14px",
              background: "#f8fafc",
              border: "1px solid #cbd5e1",
              borderRadius: "12px",
              display: "grid",
              gap: "12px",
            }}
          >
            <strong>Shift &amp; Anti-Spoofing Policy Settings</strong>
            <div className="patient-form-grid">
              <label>
                Shift Start
                <input
                  type="time"
                  value={policyForm.shiftStart}
                  onChange={(e) => setPolicyForm({ ...policyForm, shiftStart: e.target.value })}
                />
              </label>
              <label>
                Shift End
                <input
                  type="time"
                  value={policyForm.shiftEnd}
                  onChange={(e) => setPolicyForm({ ...policyForm, shiftEnd: e.target.value })}
                />
              </label>
              <label>
                Late Grace (Minutes)
                <input
                  type="number"
                  min="0"
                  max="180"
                  value={policyForm.lateGraceMinutes}
                  onChange={(e) => setPolicyForm({ ...policyForm, lateGraceMinutes: e.target.value })}
                />
              </label>
              <label>
                Early Window (Minutes)
                <input
                  type="number"
                  min="0"
                  max="240"
                  value={policyForm.earlyCheckinWindowMinutes}
                  onChange={(e) =>
                    setPolicyForm({ ...policyForm, earlyCheckinWindowMinutes: e.target.value })
                  }
                />
              </label>
              <label>
                Allowed Office IPs / CIDR / Prefixes (CSV)
                <input
                  type="text"
                  value={policyForm.allowedOfficeIps}
                  onChange={(e) => setPolicyForm({ ...policyForm, allowedOfficeIps: e.target.value })}
                  placeholder="e.g. 192.168.1.0/24, 10.0.0.5"
                />
              </label>
              <label>
                Geofence Radius (Meters)
                <input
                  type="number"
                  min="10"
                  max="50000"
                  value={policyForm.geofenceRadiusMeters}
                  onChange={(e) =>
                    setPolicyForm({ ...policyForm, geofenceRadiusMeters: e.target.value })
                  }
                />
              </label>
            </div>
            <div className="form-actions">
              <Button type="submit" loading={savingPolicy} loadingText="Saving...">
                Save Policy
              </Button>
            </div>
          </form>
        )}

        <div className="two-col-grid" style={{ alignItems: "stretch" }}>
          <AttendanceDonutChart
            present={data?.presentCount ?? 0}
            late={data?.lateCount ?? 0}
            checkedOut={data?.checkedOutCount ?? 0}
            absent={data?.absentCount ?? 0}
          />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
              gap: "10px",
            }}
          >
            <div
              style={{
                padding: "12px",
                background: "#f0fdfa",
                border: "1px solid #ccfbf1",
                borderRadius: "10px",
              }}
            >
              <div className="muted small">Present Doctors</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#0f766e" }}>
                {data?.checkedInTodayCount ?? 0} / {data?.totalActiveDoctors ?? 0}
              </div>
              <div className="muted small">On duty now: {data?.onDutyCount ?? 0}</div>
            </div>
            <div
              style={{
                padding: "12px",
                background: "#fffbeb",
                border: "1px solid #fde68a",
                borderRadius: "10px",
              }}
            >
              <div className="muted small">Late Arrivals</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#92400e" }}>
                {data?.lateCount ?? 0}
              </div>
              <div className="muted small">Grace: {data?.policy?.lateGraceMinutes ?? 15}m</div>
            </div>
            <div
              style={{
                padding: "12px",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
              }}
            >
              <div className="muted small">Absent / Leave</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#0f172a" }}>
                {data?.absentCount ?? 0}
              </div>
              <div className="muted small">On leave: {data?.onLeaveCount ?? 0}</div>
            </div>
            <div
              style={{
                padding: "12px",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: "10px",
              }}
            >
              <div className="muted small">Flagged</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#991b1b" }}>
                {data?.flaggedCount ?? 0}
              </div>
              <div className="muted small">PIN: {data?.policy?.enforceCheckinPin ? "ON" : "OFF"}</div>
            </div>
          </div>
        </div>

        {absenceTarget && (
          <form
            onSubmit={handleAbsenceReasonSubmit}
            style={{
              padding: "14px",
              background: "#f8fafc",
              border: "1px solid #0f766e",
              borderRadius: "12px",
              display: "grid",
              gap: "10px",
            }}
          >
            <strong>Record Absence Reason — {absenceTarget.doctorName} ({selectedDate})</strong>
            <div className="patient-form-grid">
              <label>
                Absence Category
                <select
                  value={absenceCategory}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setAbsenceCategory(nextVal);
                    const preset = ABSENCE_CATEGORIES.find((c) => c.value === nextVal);
                    if (preset && nextVal !== "OTHER") {
                      setAbsenceNote(preset.label);
                    }
                  }}
                >
                  {ABSENCE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Owner Note / Details
                <input
                  type="text"
                  maxLength={500}
                  value={absenceNote}
                  onChange={(e) => setAbsenceNote(e.target.value)}
                  placeholder="Optional custom note (logged in audit trail)"
                />
              </label>
              <div className="inline-actions" style={{ alignSelf: "end" }}>
                <Button type="submit" loading={absenceSubmitting} loadingText="Saving...">
                  Save Reason
                </Button>
                <Button variant="secondary" type="button" onClick={() => setAbsenceTarget(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        )}

        {overrideTarget && (
          <form
            onSubmit={handleOverrideSubmit}
            style={{
              padding: "14px",
              background: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: "12px",
              display: "grid",
              gap: "10px",
            }}
          >
            <strong>Admin Attendance Override — {overrideTarget.doctorName} ({selectedDate})</strong>
            <div className="patient-form-grid">
              <label>
                Target Status
                <select value={overrideStatus} onChange={(e) => setOverrideStatus(e.target.value)}>
                  <option value="PRESENT">PRESENT</option>
                  <option value="LATE">LATE</option>
                  <option value="CHECKED_OUT">CHECKED_OUT</option>
                  <option value="ON_LEAVE">ON_LEAVE</option>
                  <option value="ABSENT">ABSENT</option>
                </select>
              </label>
              <label>
                Mandatory Override Reason *
                <input
                  type="text"
                  required
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Reason logged in immutable audit trail..."
                />
              </label>
              <div className="inline-actions" style={{ alignSelf: "end" }}>
                <Button type="submit" loading={overrideSubmitting} loadingText="Saving...">
                  Save Override
                </Button>
                <Button variant="secondary" type="button" onClick={() => setOverrideTarget(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        )}

        <div
          role="tablist"
          aria-label="Attendance roster view selector"
          style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}
        >
          {[
            { id: "split", label: "Present & Absent Split" },
            { id: "present", label: `Present Doctors (${presentDoctors.length})` },
            { id: "absent", label: `Absent Doctors (${absentDoctors.length})` },
            { id: "audit", label: `Attempt Audit (${auditLogs.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "7px 12px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontWeight: 600,
                fontSize: "0.84rem",
                cursor: "pointer",
                background: activeTab === tab.id ? "#0f766e" : "#ffffff",
                color: activeTab === tab.id ? "#ffffff" : "#334155",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(activeTab === "split" || activeTab === "present") && (
          <div>
            <h3 style={{ margin: "0 0 8px", fontSize: "0.96rem", color: "#0f172a" }}>
              Present Doctors List ({presentDoctors.length}) — {selectedDate}
            </h3>
            <DataTable
              loading={loading}
              rows={presentDoctors}
              rowKey={(r) => r.doctorId}
              columns={presentColumns}
              emptyTitle="No doctors have punched in yet for this date."
            />
            {presentDoctors.some((d) => d.flagReason) && (
              <div style={{ marginTop: "10px", display: "grid", gap: "6px" }}>
                {presentDoctors
                  .filter((d) => d.flagReason)
                  .map((d) => (
                    <Alert key={d.doctorId} variant="warning">
                      <strong>{d.doctorName} Flag:</strong> {d.flagReason}
                    </Alert>
                  ))}
              </div>
            )}
          </div>
        )}

        {(activeTab === "split" || activeTab === "absent") && (
          <div>
            <h3 style={{ margin: "0 0 8px", fontSize: "0.96rem", color: "#0f172a" }}>
              Absent Doctors List with Reasons ({absentDoctors.length}) — {selectedDate}
            </h3>
            <DataTable
              loading={loading}
              rows={absentDoctors}
              rowKey={(r) => r.doctorId}
              columns={absentColumns}
              emptyTitle="All active doctors have punched in for this date."
            />
          </div>
        )}

        {(activeTab === "split" || activeTab === "audit") && (
          <div>
            <h3 style={{ margin: "0 0 8px", fontSize: "0.96rem", color: "#0f172a" }}>
              Immutable Attendance Attempt Log ({auditLogs.length})
            </h3>
            <DataTable
              loading={loading}
              rows={auditLogs}
              rowKey={(l) => l.id}
              columns={auditColumns}
              emptyTitle="No punch-in or punch-out attempts logged on this date."
            />
          </div>
        )}
      </div>
    </Card>
  );
}
