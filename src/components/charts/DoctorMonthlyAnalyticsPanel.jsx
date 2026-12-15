import { useEffect, useState } from "react";
import { getDoctorMonthlyAttendance } from "../../api/adminOverviewApi";
import { Alert, Badge, Card, DataTable } from "../ui";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function formatTimeShort(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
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

function badgeForDailyStatus(status) {
  switch (String(status || "").toUpperCase()) {
    case "PRESENT":
      return "ACTIVE";
    case "LATE":
      return "PARTIAL";
    case "ON_LEAVE":
      return "INFO";
    case "ABSENT":
      return "CANCELLED";
    default:
      return "TEAL";
  }
}

export default function DoctorMonthlyAnalyticsPanel({
  doctors = [],
  selectedDoctorId,
  onSelectDoctorId,
}) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [monthlyData, setMonthlyData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filterMode, setFilterMode] = useState("ALL");

  const activeDoctorId =
    selectedDoctorId || (doctors.length > 0 ? String(doctors[0].doctorId) : "");

  useEffect(() => {
    if (!activeDoctorId) {
      return;
    }
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) {
          setLoading(true);
          setError("");
        }
        return getDoctorMonthlyAttendance(activeDoctorId, { year, month });
      })
      .then((res) => {
        if (active) setMonthlyData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load monthly duty analytics");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeDoctorId, year, month]);

  const allDays = Array.isArray(monthlyData?.days) ? monthlyData.days : [];
  const filteredDays = allDays.filter((d) => {
    if (filterMode === "WORKED") {
      return d.status === "PRESENT" || d.status === "LATE";
    }
    if (filterMode === "ABSENT") {
      return d.status === "ABSENT" || d.status === "ON_LEAVE";
    }
    return true;
  });

  const weekly = Array.isArray(monthlyData?.weeklySummary) ? monthlyData.weeklySummary : [];
  const maxDayHours = Math.max(
    8,
    ...allDays.map((d) => Number(d.dutyHours || 0))
  );

  const summaryCards = [
    { label: "Total Working Days", value: monthlyData?.totalWorkingDays ?? 0, tone: "#0f172a" },
    { label: "Days Present (On-Time)", value: monthlyData?.daysPresentOnTime ?? 0, tone: "#0f766e" },
    { label: "Days Late", value: monthlyData?.daysLate ?? 0, tone: "#b45309" },
    { label: "Days Absent / Leave", value: monthlyData?.daysAbsent ?? 0, tone: "#b91c1c" },
    { label: "Complete Punch Pairs", value: monthlyData?.completePunchPairs ?? 0, tone: "#0f766e" },
    { label: "Missing Punch-Outs", value: monthlyData?.missingPunchOutCount ?? 0, tone: "#991b1b" },
    { label: "Total Duty Hours", value: `${monthlyData?.totalDutyHours ?? 0}h`, tone: "#0f172a" },
    { label: "Attendance Rate", value: `${monthlyData?.attendanceRatePercent ?? 0}%`, tone: "#0f766e" },
  ];

  const dayColumns = [
    {
      key: "date",
      label: "Date",
      render: (d) => (
        <div>
          <strong>{d.date}</strong>{" "}
          <span className="muted small">({d.dayOfWeek})</span>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (d) => <Badge status={badgeForDailyStatus(d.status)} label={d.status} />,
    },
    {
      key: "checkInAt",
      label: "Punch In",
      render: (d) => formatTimeShort(d.checkInAt),
    },
    {
      key: "checkOutAt",
      label: "Punch Out",
      render: (d) =>
        d.checkOutAt
          ? formatTimeShort(d.checkOutAt)
          : d.checkInAt
          ? "Missing / Open"
          : "—",
    },
    {
      key: "dutyDurationMinutes",
      label: "Duty Hours",
      render: (d) => formatDuration(d.dutyDurationMinutes),
    },
    {
      key: "absenceReason",
      label: "Absence / Notes",
      render: (d) =>
        d.absenceReason || (d.flagged ? "Flagged verification" : d.workingDay ? "Verified" : "Off day"),
    },
  ];

  return (
    <Card
      title="Individual Doctor Monthly Duty Analytics"
      icon="overview"
      actions={
        <div className="inline-actions" style={{ flexWrap: "wrap" }}>
          <select
            aria-label="Select doctor for monthly analytics"
            value={activeDoctorId}
            onChange={(e) => onSelectDoctorId(e.target.value)}
            style={{ minWidth: "180px" }}
          >
            {doctors.length === 0 ? (
              <option value="">No active doctors</option>
            ) : (
              doctors.map((d) => (
                <option key={d.doctorId} value={String(d.doctorId)}>
                  {d.doctorName} ({d.specialization || "General"})
                </option>
              ))
            )}
          </select>

          <select
            aria-label="Monthly analytics month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>

          <input
            type="number"
            aria-label="Monthly analytics year"
            min="2020"
            max="2100"
            value={year}
            onChange={(e) => setYear(Number(e.target.value || now.getFullYear()))}
            style={{ width: "86px" }}
          />
        </div>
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
            gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
            gap: "10px",
          }}
        >
          {summaryCards.map((card) => (
            <div
              key={card.label}
              style={{
                padding: "11px 12px",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
              }}
            >
              <div className="muted small">{card.label}</div>
              <div style={{ fontSize: "1.28rem", fontWeight: 700, color: card.tone }}>
                {loading ? "..." : card.value}
              </div>
            </div>
          ))}
        </div>

        {allDays.length > 0 && (
          <div className="two-col-grid" style={{ alignItems: "start" }}>
            <div
              style={{
                padding: "12px",
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "8px",
                  marginBottom: "8px",
                }}
              >
                <strong style={{ fontSize: "0.9rem", color: "#0f172a" }}>
                  Daily Duty Hours &amp; Status ({monthlyData?.monthLabel})
                </strong>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", fontSize: "0.74rem" }}>
                  <span style={{ color: "#0f766e", fontWeight: 600 }}>Teal: Present</span>
                  <span style={{ color: "#d97706", fontWeight: 600 }}>Amber: Late</span>
                  <span style={{ color: "#dc2626", fontWeight: 600 }}>Red: Absent</span>
                </div>
              </div>

              <div style={{ overflowX: "auto" }}>
                <svg
                  viewBox={`0 0 ${Math.max(420, allDays.length * 16 + 24)} 150`}
                  style={{ width: "100%", minWidth: "340px", height: "150px", display: "block" }}
                  role="img"
                  aria-label="Daily duty hours chart across the month"
                >
                  <line x1="12" y1="120" x2={allDays.length * 16 + 12} y2="120" stroke="#cbd5e1" strokeWidth="1" />
                  {allDays.map((day, idx) => {
                    const x = 14 + idx * 16;
                    const hours = Number(day.dutyHours || 0);
                    const workedHeight = Math.max(
                      day.status === "PRESENT" || day.status === "LATE" ? 18 : 8,
                      Math.round((hours / maxDayHours) * 96)
                    );
                    let fill = "#e2e8f0";
                    let barHeight = 6;
                    if (day.status === "PRESENT") {
                      fill = "#0f766e";
                      barHeight = workedHeight;
                    } else if (day.status === "LATE") {
                      fill = "#d97706";
                      barHeight = workedHeight;
                    } else if (day.status === "ABSENT" || day.status === "ON_LEAVE") {
                      fill = "#dc2626";
                      barHeight = 14;
                    }
                    const y = 120 - barHeight;
                    return (
                      <g key={day.date}>
                        <title>
                          {`${day.date} (${day.status}): ${formatDuration(day.dutyDurationMinutes)}`}
                        </title>
                        <rect x={x} y={y} width="10" height={barHeight} rx="2" fill={fill} />
                        {day.checkInAt && !day.checkOutAt && (
                          <circle cx={x + 5} cy={y - 5} r="2.5" fill="#991b1b" />
                        )}
                        {(day.dayOfMonth === 1 || day.dayOfMonth % 5 === 0) && (
                          <text
                            x={x + 5}
                            y="136"
                            textAnchor="middle"
                            fontSize="8.5"
                            fill="#64748b"
                          >
                            {day.dayOfMonth}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <div
              style={{
                padding: "12px",
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                display: "grid",
                gap: "10px",
              }}
            >
              <strong style={{ fontSize: "0.9rem", color: "#0f172a" }}>
                Weekly Punch Adherence Breakdown
              </strong>
              {weekly.map((w) => {
                const denom = Math.max(1, w.workingDays || 1);
                const onTimePct = Math.round((w.presentOnTime / denom) * 100);
                const latePct = Math.round((w.late / denom) * 100);
                const absentPct = Math.max(0, 100 - onTimePct - latePct);
                return (
                  <div key={w.weekLabel} style={{ display: "grid", gap: "4px" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.82rem",
                      }}
                    >
                      <strong>{w.weekLabel}</strong>
                      <span className="muted">
                        {w.presentOnTime} On-Time &middot; {w.late} Late &middot; {w.absent} Absent ({w.totalDutyHours}h)
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        height: "10px",
                        borderRadius: "999px",
                        overflow: "hidden",
                        background: "#f1f5f9",
                      }}
                    >
                      {onTimePct > 0 && (
                        <div style={{ width: `${onTimePct}%`, background: "#0f766e" }} />
                      )}
                      {latePct > 0 && (
                        <div style={{ width: `${latePct}%`, background: "#d97706" }} />
                      )}
                      {absentPct > 0 && (
                        <div style={{ width: `${absentPct}%`, background: "#ef4444" }} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
              marginBottom: "8px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "0.95rem", color: "#0f172a" }}>
              Day-by-Day Duty Log ({filteredDays.length} days)
            </h3>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {[
                { key: "ALL", label: "All Days" },
                { key: "WORKED", label: "Present / Late" },
                { key: "ABSENT", label: "Absent / Leave" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFilterMode(opt.key)}
                  style={{
                    padding: "5px 10px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    cursor: "pointer",
                    background: filterMode === opt.key ? "#0f766e" : "#ffffff",
                    color: filterMode === opt.key ? "#ffffff" : "#475569",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <DataTable
            loading={loading}
            rows={filteredDays}
            rowKey={(d) => d.date}
            columns={dayColumns}
            emptyTitle="No attendance entries match this filter."
          />
        </div>
      </div>
    </Card>
  );
}
