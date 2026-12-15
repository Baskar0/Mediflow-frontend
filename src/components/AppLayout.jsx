import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { getAllowedRoutes } from "../config/roleAccess";
import { useAuth } from "../context/AuthContext";
import DoctorDutyToolbarControl from "./DoctorDutyToolbarControl";

function NavIcon({ name }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  switch (name) {
    case "overview":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "patients":
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "doctors":
      return (
        <svg {...common}>
          <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
          <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
          <circle cx="20" cy="10" r="2" />
        </svg>
      );
    case "queue":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case "consultations":
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M9 13h6M9 17h4" />
        </svg>
      );
    case "prescriptions":
      return (
        <svg {...common}>
          <path d="M9 3h6v4H9z" />
          <path d="M7 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
          <path d="M12 11v6M9 14h6" />
        </svg>
      );
    case "pharmacy":
      return (
        <svg {...common}>
          <path d="M10.5 20.5L20.5 10.5a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7z" />
          <path d="M8.5 8.5l7 7" />
        </svg>
      );
    case "billing":
      return (
        <svg {...common}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20" />
        </svg>
      );
    case "records":
      return (
        <svg {...common}>
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
  }
}

const navItems = [
  { to: "/overview", label: "Overview", icon: "overview" },
  { to: "/overview/analytics", label: "Analytics", icon: "billing" },
  { to: "/overview/bookings", label: "Bookings", icon: "queue" },
  { to: "/overview/attendance", label: "Attendance", icon: "doctors" },
  { to: "/overview/audit-logs", label: "Audit Logs", icon: "audit" },
  { to: "/patients", label: "Patients", icon: "patients" },
  { to: "/doctors", label: "Doctors & Slots", icon: "doctors" },
  { to: "/queue", label: "Appointments & Queue", icon: "queue" },
  { to: "/board", label: "Waiting Board", icon: "overview" },
  { to: "/consultations", label: "Consultations", icon: "consultations" },
  { to: "/prescriptions", label: "Prescriptions", icon: "prescriptions" },
  { to: "/pharmacy", label: "Pharmacy", icon: "pharmacy" },
  { to: "/billing", label: "Billing", icon: "billing" },
  { to: "/records", label: "Medical Records", icon: "records" },
  { to: "/my-history", label: "My History", icon: "consultations" },
  { to: "/my-allergies", label: "My Allergies", icon: "prescriptions" },
  { to: "/audit", label: "Audit & Reports", icon: "audit" },
  { to: "/clinic-settings", label: "Clinic Settings", icon: "audit" },
];

const ROUTE_TITLES = {
  "/": "Overview",
  "/overview": "Overview",
  "/overview/analytics": "Income & Condition Analytics",
  "/overview/bookings": "Doctor Bookings & Cancellations",
  "/overview/attendance": "Doctor Attendance & Monthly Duty",
  "/overview/audit-logs": "Security & Clinical Audit Logs",
  "/patients": "Patients Directory",
  "/doctors": "Doctors & Appointment Slots",
  "/queue": "Appointments & Live Queue",
  "/board": "Waiting Room Board",
  "/consultations": "Consultations",
  "/prescriptions": "Prescriptions & Allergy Safety",
  "/clinical": "Pharmacy & Inventory",
  "/pharmacy": "Pharmacy & Inventory",
  "/billing": "Billing & Receipts",
  "/records": "Medical Records",
  "/my-history": "My Clinical History",
  "/my-allergies": "My Allergies",
  "/complete-profile": "Complete Your Profile",
  "/billing-records": "Audit Logs & Reports",
  "/audit": "Audit Logs & Reports",
  "/clinic-settings": "Clinic Settings",
};

const formattedToday = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
}).format(new Date());

export default function AppLayout({ children }) {
  const { email, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const normalizedRole = String(role || "").toUpperCase();
  const allowedRoutes = getAllowedRoutes(role);
  const visibleNavItems = navItems.filter((item) => allowedRoutes.includes(item.to));
  const canQuickBook =
    allowedRoutes.includes("/queue") &&
    (normalizedRole === "ADMIN" ||
      normalizedRole === "RECEPTIONIST" ||
      normalizedRole === "PATIENT");
  const currentTitle = ROUTE_TITLES[location.pathname] || "MediFlow";
  const roleBadgeModifier = normalizedRole
    ? `role-badge role-badge-${normalizedRole.toLowerCase()}`
    : "role-badge";

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? "sidebar--open" : ""}`}>
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 4v16M4 12h16"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div>
            <div className="brand-title">MediFlow</div>
            <div className="brand-sub">Clinic Operations</div>
          </div>
        </div>

        <nav className="nav-list" aria-label="Primary Navigation">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/" || item.to === "/overview"}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
            >
              <span className="nav-link__icon" aria-hidden="true">
                <NavIcon name={item.icon} />
              </span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="session-box">
          <div className="user-meta">
            <div className="session-label">Signed In As</div>
            <div className="session-email">{email || "User"}</div>
            <span className={roleBadgeModifier}>{normalizedRole || "MEMBER"}</span>
          </div>
          <button type="button" className="btn btn-secondary logout-btn" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </aside>

      <div className="app-main-area">
        <header className="topbar">
          <div className="topbar-left" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm mobile-nav-toggle"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? "Close Menu" : "Menu"}
            </button>
            <div>
              <div className="topbar-title">{currentTitle}</div>
              <div className="topbar-subtitle">MediFlow Outpatient Clinic Workspace</div>
            </div>
          </div>

          <div className="topbar-right">
            <span className="topbar-date">{formattedToday}</span>
            {normalizedRole === "DOCTOR" && <DoctorDutyToolbarControl />}
            {canQuickBook && (
              <Link to="/queue" className="btn btn-primary btn-sm">
                + Book Appointment
              </Link>
            )}
          </div>
        </header>

        <main className="main-content">{children}</main>

        <footer className="app-footer">
          Decision support only. The doctor remains responsible. &middot;{" "}
          <Link to="/privacy">Privacy Policy</Link>
        </footer>
      </div>
    </div>
  );
}
