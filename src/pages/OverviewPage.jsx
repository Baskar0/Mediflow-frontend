import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  getAttendanceOverview,
  getDiseaseAnalytics,
  getDoctorBookingsAnalytics,
  getIncomeAnalytics,
} from "../api/adminOverviewApi";
import { getAppointments, getMyAppointments } from "../api/appointmentsApi";
import { getDoctors } from "../api/doctorsApi";
import { getPatients } from "../api/patientsApi";
import { getMyRecords, getSharedRecords } from "../api/recordsApi";
import DoctorAttendanceCard from "../components/DoctorAttendanceCard";
import SkeletonLoader from "../components/SkeletonLoader";
import AdminAuditLogsPanel from "../components/charts/AdminAuditLogsPanel";
import DiseasesFrequencyChart from "../components/charts/DiseasesFrequencyChart";
import DoctorAttendancePanel from "../components/charts/DoctorAttendancePanel";
import DoctorBookingsChart from "../components/charts/DoctorBookingsChart";
import DoctorMonthlyAnalyticsPanel from "../components/charts/DoctorMonthlyAnalyticsPanel";
import IncomeAnalyticsChart from "../components/charts/IncomeAnalyticsChart";
import { Alert, Button, Card } from "../components/ui";
import { getAllowedRoutes } from "../config/roleAccess";
import { useAuth } from "../context/AuthContext";

function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const INR_FMT = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function KpiIcon({ kind }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  switch (kind) {
    case "calendar":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case "clock":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "users":
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20" />
        </svg>
      );
  }
}

const ADMIN_VIEWS = [
  { id: "summary", path: "/overview", label: "Summary" },
  { id: "analytics", path: "/overview/analytics", label: "Analytics" },
  { id: "bookings", path: "/overview/bookings", label: "Bookings" },
  { id: "attendance", path: "/overview/attendance", label: "Attendance" },
  { id: "audit-logs", path: "/overview/audit-logs", label: "Audit Logs" },
];

function resolveAdminViewFromPath(pathname) {
  if (pathname === "/overview/analytics") return "analytics";
  if (pathname === "/overview/bookings") return "bookings";
  if (pathname === "/overview/attendance") return "attendance";
  if (pathname === "/overview/audit-logs") return "audit-logs";
  return "summary";
}

function AdminOwnerOverview() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeView = resolveAdminViewFromPath(location.pathname);

  const today = todayIsoDate();
  const [period, setPeriod] = useState("daily");
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedYear, setSelectedYear] = useState(Number(today.slice(0, 4)));
  const [selectedMonth, setSelectedMonth] = useState(Number(today.slice(5, 7)));
  const [doctorDate, setDoctorDate] = useState(today);
  const [attendanceDate, setAttendanceDate] = useState(today);
  const [monthlyDoctorId, setMonthlyDoctorId] = useState("");
  const [attendanceSubView, setAttendanceSubView] = useState("daily");

  const [incomeData, setIncomeData] = useState(null);
  const [diseaseData, setDiseaseData] = useState(null);
  const [bookingsData, setBookingsData] = useState(null);
  const [attendanceData, setAttendanceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchAnalytics = useCallback(async () => {
    const [inc, dis, bks, att] = await Promise.all([
      getIncomeAnalytics({
        period,
        date: selectedDate,
        year: selectedYear,
        month: selectedMonth,
      }),
      getDiseaseAnalytics({
        period,
        date: selectedDate,
        year: selectedYear,
        month: selectedMonth,
        limit: 8,
      }),
      getDoctorBookingsAnalytics(doctorDate),
      getAttendanceOverview(attendanceDate),
    ]);
    return { inc, dis, bks, att };
  }, [period, selectedDate, selectedYear, selectedMonth, doctorDate, attendanceDate]);

  const loadAnalytics = useCallback(async () => {
    setError("");
    try {
      const { inc, dis, bks, att } = await fetchAnalytics();
      setIncomeData(inc);
      setDiseaseData(dis);
      setBookingsData(bks);
      setAttendanceData(att);
    } catch (err) {
      setError(err.message || "Failed to load owner analytics");
    } finally {
      setLoading(false);
    }
  }, [fetchAnalytics]);

  useEffect(() => {
    let active = true;
    fetchAnalytics()
      .then(({ inc, dis, bks, att }) => {
        if (!active) return;
        setError("");
        setIncomeData(inc);
        setDiseaseData(dis);
        setBookingsData(bks);
        setAttendanceData(att);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Failed to load owner analytics");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAnalytics]);

  const kpiCards = [
    {
      label: period === "yearly" ? "5-Year Income" : period === "monthly" ? `${selectedYear} Income` : "14-Day Income",
      value: INR_FMT.format(Number(incomeData?.totalIncome || 0)),
      note: `${incomeData?.totalPayments ?? 0} verified payments`,
      tone: "teal",
      icon: "billing",
    },
    {
      label: "Top Condition",
      value: diseaseData?.items?.[0]?.disease || "No data",
      note: diseaseData?.items?.[0]
        ? `${diseaseData.items[0].count} consultations (${diseaseData.items[0].percentage}%)`
        : "0 consultations in period",
      tone: "blue",
      icon: "calendar",
    },
    {
      label: `Bookings (${doctorDate})`,
      value: `${bookingsData?.totalBookings ?? 0} (${bookingsData?.totalCancelled ?? 0} cancelled)`,
      note: "Total scheduled & walk-in visits",
      tone: "amber",
      icon: "clock",
    },
    {
      label: `Doctors Present (${attendanceDate})`,
      value: `${attendanceData?.checkedInTodayCount ?? 0} / ${attendanceData?.totalActiveDoctors ?? 0}`,
      note: `On duty: ${attendanceData?.onDutyCount ?? 0} | Flagged: ${attendanceData?.flaggedCount ?? 0}`,
      tone: "rose",
      icon: "users",
    },
  ];

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Clinic Owner Overview</h1>
          <p className="muted">
            Focused workspace for revenue analytics, condition trends, doctor bookings, and verified attendance.
          </p>
        </div>

        <div className="inline-actions" style={{ flexWrap: "wrap" }}>
          {(activeView === "summary" || activeView === "analytics") && (
            <>
              <div
                role="group"
                aria-label="Analytics time period"
                style={{
                  display: "inline-flex",
                  background: "#ffffff",
                  border: "1px solid #cbd5e1",
                  borderRadius: "10px",
                  padding: "3px",
                  gap: "4px",
                }}
              >
                {["daily", "monthly", "yearly"].map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setPeriod(option)}
                    style={{
                      border: "none",
                      borderRadius: "7px",
                      padding: "6px 12px",
                      fontWeight: 600,
                      fontSize: "0.84rem",
                      textTransform: "capitalize",
                      cursor: "pointer",
                      background: period === option ? "#0f766e" : "transparent",
                      color: period === option ? "#ffffff" : "#475569",
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>

              {period === "daily" && (
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  aria-label="Analytics reference date"
                />
              )}

              {period === "monthly" && (
                <>
                  <select
                    aria-label="Analytics month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  >
                    {[
                      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
                      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
                    ].map((name, idx) => (
                      <option key={name} value={idx + 1}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label="Analytics year"
                    min="2020"
                    max="2100"
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value || today.slice(0, 4)))}
                    style={{ width: "92px" }}
                  />
                </>
              )}

              {period === "yearly" && (
                <input
                  type="number"
                  aria-label="Analytics end year"
                  min="2020"
                  max="2100"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value || today.slice(0, 4)))}
                  style={{ width: "92px" }}
                />
              )}
            </>
          )}

          <Button variant="secondary" size="sm" onClick={loadAnalytics} disabled={loading}>
            Refresh
          </Button>
        </div>
      </div>

      <nav
        aria-label="Owner overview views"
        style={{
          display: "flex",
          gap: "8px",
          flexWrap: "wrap",
          padding: "6px",
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
        }}
      >
        {ADMIN_VIEWS.map((view) => {
          const isActive = activeView === view.id;
          return (
            <button
              key={view.id}
              type="button"
              onClick={() => navigate(view.path)}
              style={{
                flex: "1 1 115px",
                minHeight: "40px",
                padding: "8px 14px",
                borderRadius: "8px",
                border: isActive ? "1px solid #0f766e" : "1px solid transparent",
                background: isActive ? "#0f766e" : "#f8fafc",
                color: isActive ? "#ffffff" : "#334155",
                fontWeight: 600,
                fontSize: "0.88rem",
                cursor: "pointer",
              }}
            >
              {view.label}
            </button>
          );
        })}
      </nav>

      {error && (
        <Alert variant="error" onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}

      {activeView === "summary" && (
        <>
          {loading ? (
            <SkeletonLoader variant="card" count={4} />
          ) : (
            <div className="kpi-grid">
              {kpiCards.map((item) => (
                <div className="card kpi-card" key={item.label}>
                  <div className="kpi-card__top">
                    <span className="stat-label">{item.label}</span>
                    <span className={`kpi-icon kpi-icon--${item.tone}`} aria-hidden="true">
                      <KpiIcon kind={item.icon} />
                    </span>
                  </div>
                  <div className="stat-value" style={{ fontSize: "1.35rem" }}>
                    {item.value}
                  </div>
                  <div className="muted small">{item.note}</div>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "16px",
            }}
          >
            <Card title="Income & Condition Analytics" icon="billing">
              <div style={{ display: "grid", gap: "12px" }}>
                <p className="muted" style={{ margin: 0 }}>
                  Explore Daily, Monthly, and Yearly clinic income trends, payment method split, and top booked diagnoses.
                </p>
                <div
                  style={{
                    padding: "10px 12px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    display: "grid",
                    gap: "4px",
                    fontSize: "0.86rem",
                  }}
                >
                  <div>
                    Selected Period Income:{" "}
                    <strong>{INR_FMT.format(Number(incomeData?.totalIncome || 0))}</strong>
                  </div>
                  <div>
                    Leading Condition:{" "}
                    <strong>{diseaseData?.items?.[0]?.disease || "No consultations yet"}</strong>
                  </div>
                </div>
                <div>
                  <Button variant="primary" onClick={() => navigate("/overview/analytics")}>
                    Open Analytics
                  </Button>
                </div>
              </div>
            </Card>

            <Card title="Doctor Bookings & Cancellations" icon="calendar">
              <div style={{ display: "grid", gap: "12px" }}>
                <p className="muted" style={{ margin: 0 }}>
                  Review appointment volume, completed consultations, and cancellation rates per active doctor.
                </p>
                <div
                  style={{
                    padding: "10px 12px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    display: "grid",
                    gap: "4px",
                    fontSize: "0.86rem",
                  }}
                >
                  <div>
                    Bookings ({doctorDate}):{" "}
                    <strong>{bookingsData?.totalBookings ?? 0} total</strong>
                  </div>
                  <div>
                    Cancellations:{" "}
                    <strong>{bookingsData?.totalCancelled ?? 0} cancelled</strong>
                  </div>
                </div>
                <div>
                  <Button variant="primary" onClick={() => navigate("/overview/bookings")}>
                    Open Doctor Bookings
                  </Button>
                </div>
              </div>
            </Card>

            <Card title="Attendance & Monthly Duty" icon="users">
              <div style={{ display: "grid", gap: "12px" }}>
                <p className="muted" style={{ margin: 0 }}>
                  Monitor Present vs. Absent doctors, record leave reasons, configure clinic PIN/IP checks, and inspect monthly duty logs.
                </p>
                <div
                  style={{
                    padding: "10px 12px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    display: "grid",
                    gap: "4px",
                    fontSize: "0.86rem",
                  }}
                >
                  <div>
                    Punched In ({attendanceDate}):{" "}
                    <strong>
                      {attendanceData?.checkedInTodayCount ?? 0} /{" "}
                      {attendanceData?.totalActiveDoctors ?? 0} doctors
                    </strong>
                  </div>
                  <div>
                    Absent / Leave: <strong>{attendanceData?.absentCount ?? 0} doctors</strong>{" "}
                    (On Duty: {attendanceData?.onDutyCount ?? 0})
                  </div>
                </div>
                <div>
                  <Button variant="primary" onClick={() => navigate("/overview/attendance")}>
                    Open Attendance &amp; Monthly Duty
                  </Button>
                </div>
              </div>
            </Card>

            <Card title="Security & Clinical Audit Logs" icon="audit">
              <div style={{ display: "grid", gap: "12px" }}>
                <p className="muted" style={{ margin: 0 }}>
                  Inspect read-only access logs, record download denials (403), staff actions, and doctor check-in attempts.
                </p>
                <div
                  style={{
                    padding: "10px 12px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    display: "grid",
                    gap: "4px",
                    fontSize: "0.86rem",
                  }}
                >
                  <div>
                    Attendance Attempts ({attendanceDate}):{" "}
                    <strong>{attendanceData?.auditLogs?.length ?? 0} logged</strong>
                  </div>
                  <div>
                    Flagged Verifications:{" "}
                    <strong>{attendanceData?.flaggedCount ?? 0} flagged</strong>
                  </div>
                </div>
                <div>
                  <Button variant="primary" onClick={() => navigate("/overview/audit-logs")}>
                    Open Audit Logs
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </>
      )}

      {activeView === "analytics" && (
        <div className="two-col-grid" style={{ alignItems: "start" }}>
          <IncomeAnalyticsChart data={incomeData} period={period} loading={loading} />
          <DiseasesFrequencyChart data={diseaseData} period={period} loading={loading} />
        </div>
      )}

      {activeView === "bookings" && (
        <DoctorBookingsChart
          data={bookingsData}
          selectedDate={doctorDate}
          onDateChange={setDoctorDate}
          loading={loading}
        />
      )}

      {activeView === "attendance" && (
        <div style={{ display: "grid", gap: "16px" }}>
          <div
            role="tablist"
            aria-label="Attendance workspace sub-views"
            style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={attendanceSubView === "daily"}
              onClick={() => setAttendanceSubView("daily")}
              style={{
                padding: "8px 14px",
                minHeight: "38px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontWeight: 600,
                fontSize: "0.85rem",
                cursor: "pointer",
                background: attendanceSubView === "daily" ? "#0f766e" : "#ffffff",
                color: attendanceSubView === "daily" ? "#ffffff" : "#334155",
              }}
            >
              Present &amp; Absent Doctors ({attendanceDate})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={attendanceSubView === "monthly"}
              onClick={() => setAttendanceSubView("monthly")}
              style={{
                padding: "8px 14px",
                minHeight: "38px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontWeight: 600,
                fontSize: "0.85rem",
                cursor: "pointer",
                background: attendanceSubView === "monthly" ? "#0f766e" : "#ffffff",
                color: attendanceSubView === "monthly" ? "#ffffff" : "#334155",
              }}
            >
              Individual Doctor Monthly Duty Analytics
            </button>
          </div>

          {attendanceSubView === "daily" ? (
            <DoctorAttendancePanel
              data={attendanceData}
              selectedDate={attendanceDate}
              onDateChange={setAttendanceDate}
              onRefresh={loadAnalytics}
              onInspectMonthly={(docId) => {
                setMonthlyDoctorId(String(docId));
                setAttendanceSubView("monthly");
              }}
              loading={loading}
            />
          ) : (
            <DoctorMonthlyAnalyticsPanel
              doctors={attendanceData?.doctors || bookingsData?.doctors || []}
              selectedDoctorId={monthlyDoctorId}
              onSelectDoctorId={setMonthlyDoctorId}
            />
          )}
        </div>
      )}

      {activeView === "audit-logs" && <AdminAuditLogsPanel />}
    </div>
  );
}

export default function OverviewPage() {
  const { email, role, userId } = useAuth();
  const normalizedRole = String(role || "").toUpperCase();
  const allowedRoutes = getAllowedRoutes(role);

  const [kpis, setKpis] = useState([]);
  const [loading, setLoading] = useState(normalizedRole !== "ADMIN");
  const [statusNote, setStatusNote] = useState("Connected to MediFlow API & PostgreSQL");

  const primaryRoute = allowedRoutes.includes("/queue")
    ? { to: "/queue", label: "Appointments & Queue" }
    : allowedRoutes.includes("/records")
    ? { to: "/records", label: "Medical Records" }
    : { to: "/overview", label: "Overview" };

  useEffect(() => {
    if (normalizedRole === "ADMIN") {
      return undefined;
    }
    let active = true;

    async function loadNonAdminOverview() {
      try {
        if (normalizedRole === "RECEPTIONIST") {
          const [patients, doctors, appointments] = await Promise.all([
            getPatients(),
            getDoctors(),
            getAppointments(),
          ]);
          if (!active) return;
          const pList = Array.isArray(patients) ? patients : [];
          const dList = Array.isArray(doctors) ? doctors : [];
          const aList = Array.isArray(appointments) ? appointments : [];
          const waitingCount = aList.filter(
            (a) => a.status === "CHECKED_IN" || a.status === "IN_CONSULTATION"
          ).length;
          setKpis([
            {
              label: "Appointments",
              value: aList.length,
              note: "Total scheduled & walk-in",
              tone: "teal",
              icon: "calendar",
            },
            {
              label: "Waiting Queue",
              value: waitingCount,
              note: "Verified arrivals in queue",
              tone: "blue",
              icon: "clock",
            },
            {
              label: "Active Doctors",
              value: dList.length,
              note: "Available for scheduling",
              tone: "amber",
              icon: "users",
            },
            {
              label: "Registered Patients",
              value: pList.length,
              note: "Clinic patient directory",
              tone: "rose",
              icon: "billing",
            },
          ]);
        } else if (normalizedRole === "DOCTOR") {
          const [myAppts, sharedRecords, patients] = await Promise.all([
            getMyAppointments().catch(() => []),
            getSharedRecords().catch(() => []),
            getPatients().catch(() => []),
          ]);
          if (!active) return;
          const aList = Array.isArray(myAppts) ? myAppts : [];
          const sList = Array.isArray(sharedRecords) ? sharedRecords : [];
          const pList = Array.isArray(patients) ? patients : [];
          const waitingCount = aList.filter(
            (a) => a.status === "CHECKED_IN" || a.status === "IN_CONSULTATION"
          ).length;
          setKpis([
            {
              label: "My Appointments",
              value: aList.length,
              note: "Assigned visits",
              tone: "teal",
              icon: "calendar",
            },
            {
              label: "Waiting Queue",
              value: waitingCount,
              note: "Checked-in patients",
              tone: "blue",
              icon: "clock",
            },
            {
              label: "Shared Records",
              value: sList.length,
              note: "Active patient shares",
              tone: "amber",
              icon: "users",
            },
            {
              label: "Patient Directory",
              value: pList.length,
              note: "Registered clinic patients",
              tone: "rose",
              icon: "billing",
            },
          ]);
        } else {
          const [myAppts, doctors, myRecords] = await Promise.all([
            getMyAppointments().catch(() => []),
            getDoctors().catch(() => []),
            getMyRecords().catch(() => []),
          ]);
          if (!active) return;
          const aList = Array.isArray(myAppts) ? myAppts : [];
          const dList = Array.isArray(doctors) ? doctors : [];
          const rList = Array.isArray(myRecords) ? myRecords : [];
          const upcomingCount = aList.filter(
            (a) => a.status === "SCHEDULED" || a.status === "BOOKED" || a.status === "CHECKED_IN"
          ).length;
          setKpis([
            {
              label: "Upcoming Visits",
              value: upcomingCount,
              note: "Booked or checked-in",
              tone: "teal",
              icon: "calendar",
            },
            {
              label: "Total Appointments",
              value: aList.length,
              note: "All clinic visits",
              tone: "blue",
              icon: "clock",
            },
            {
              label: "Active Doctors",
              value: dList.length,
              note: "Specialists available",
              tone: "amber",
              icon: "users",
            },
            {
              label: "My Medical Records",
              value: rList.length,
              note: "Uploaded patient files",
              tone: "rose",
              icon: "billing",
            },
          ]);
        }
        setStatusNote("Connected to MediFlow API & PostgreSQL");
      } catch (err) {
        if (!active) return;
        setStatusNote(err.message || "Unable to load overview metrics");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadNonAdminOverview();
    return () => {
      active = false;
    };
  }, [normalizedRole]);

  if (normalizedRole === "ADMIN") {
    return <AdminOwnerOverview />;
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>MediFlow Overview</h1>
          <p className="muted">Clinic operations, patient safety, and verified workflows.</p>
        </div>
        {primaryRoute.to !== "/" && primaryRoute.to !== "/overview" && (
          <Link to={primaryRoute.to} className="btn btn-primary">
            {primaryRoute.label}
          </Link>
        )}
      </div>

      {normalizedRole === "DOCTOR" && <DoctorAttendanceCard />}

      {loading ? (
        <SkeletonLoader variant="card" count={4} />
      ) : (
        <div className="kpi-grid">
          {kpis.map((item) => (
            <div className="card kpi-card" key={item.label}>
              <div className="kpi-card__top">
                <span className="stat-label">{item.label}</span>
                <span className={`kpi-icon kpi-icon--${item.tone}`} aria-hidden="true">
                  <KpiIcon kind={item.icon} />
                </span>
              </div>
              <div className="stat-value">{item.value}</div>
              <div className="muted small">{item.note}</div>
            </div>
          ))}
        </div>
      )}

      <div className="stats-grid">
        <div className="card stat-card">
          <div className="stat-label">Active Session</div>
          <div className="stat-value stat-sm">{role || "USER"}</div>
          <div className="muted small tabular-nums">
            {email} (User ID: {userId ?? "—"})
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">System Status</div>
          <div className="stat-value stat-sm">Online</div>
          <div className="muted small">{statusNote}</div>
        </div>
      </div>
    </div>
  );
}
