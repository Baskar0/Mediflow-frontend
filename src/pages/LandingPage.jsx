import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import CookieConsentBanner from "../components/CookieConsentBanner";
import FaqSection from "../components/FaqSection";
import HeroPulseCanvas from "../components/HeroPulseCanvas";

const HERO_PILLARS = [
  {
    title: "Real-Time Queue",
    detail: "Token check-ins, live board visibility, and rolling wait estimates.",
    tag: "Live OPD",
  },
  {
    title: "Verified Prescriptions",
    detail: "Automatic drug-class allergy checks and printable A4 Rx PDFs.",
    tag: "Safety Check",
  },
  {
    title: "Patient-Owned Records",
    detail: "Encrypted uploads with revocable doctor shares and audit logs.",
    tag: "Access Control",
  },
];

const CLINIC_SERVICES = [
  {
    title: "Outpatient Slot Booking",
    description:
      "Browse doctors by specialty, pick available clinic slots with double-booking protection, and receive instant confirmation.",
    icon: "calendar",
  },
  {
    title: "Checked-In Queue & Board",
    description:
      "Front-desk token issuance per doctor per day with anonymized live waiting-room boards and average consultation estimates.",
    icon: "clock",
  },
  {
    title: "Allergy-Safe Prescribing",
    description:
      "Clinical screening against recorded drug classes, override audit logging, and printable PDF prescriptions.",
    icon: "shield",
  },
  {
    title: "Diagnostic Records & Billing",
    description:
      "Upload PDF or image reports, share with your doctor for limited time windows, and download itemized payment receipts.",
    icon: "folder",
  },
];

const CARE_PORTAL_ROLES = [
  {
    role: "Patients",
    summary:
      "Book appointments, monitor your queue position, manage allergies, share diagnostic records, and download receipts.",
    linkText: "Patient Sign In",
    to: "/login",
  },
  {
    role: "Doctors",
    summary:
      "Manage consultations, verify active patient allergies before prescribing, and review time-limited shared reports.",
    linkText: "Doctor Portal",
    to: "/login",
  },
  {
    role: "Reception & Admin",
    summary:
      "Issue check-in tokens, run the waiting-room board, process CASH/UPI/CARD payments, and oversee clinic schedules.",
    linkText: "Staff Portal",
    to: "/login",
  },
];

function ServiceIcon({ name }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };

  switch (name) {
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
    case "shield":
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      );
  }
}

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pageRef = useRef(null);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    const ctx = gsap.context(() => {
      gsap.from(".js-hero-enter", {
        y: 16,
        opacity: 0,
        duration: 0.45,
        stagger: 0.08,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  return (
    <div className="landing-page" ref={pageRef}>
      <header className="landing-header">
        <div className="landing-container landing-nav">
          <Link to="/" className="landing-brand" aria-label="MediFlow Home">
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
              <div className="brand-sub">Outpatient Care Portal</div>
            </div>
          </Link>

          <button
            type="button"
            className="btn btn-secondary btn-sm landing-menu-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>

          <nav
            className={`landing-nav__links ${menuOpen ? "landing-nav__links--open" : ""}`}
            aria-label="Primary"
          >
            <a href="#home" onClick={() => setMenuOpen(false)}>
              Home
            </a>
            <a href="#doctors" onClick={() => setMenuOpen(false)}>
              Doctors
            </a>
            <a href="#services" onClick={() => setMenuOpen(false)}>
              Services
            </a>
            <a href="#faq" onClick={() => setMenuOpen(false)}>
              FAQ
            </a>
            <Link to="/privacy" onClick={() => setMenuOpen(false)}>
              Privacy Policy
            </Link>
          </nav>

          <div className={`landing-nav__actions ${menuOpen ? "landing-nav__actions--open" : ""}`}>
            <Link to="/login" className="btn btn-secondary btn-sm">
              Book Appointment
            </Link>
            <Link to="/login" className="btn btn-primary btn-sm">
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section id="home" className="landing-hero">
          <div className="landing-container landing-hero__grid">
            <div className="landing-hero__copy">
              <span className="landing-eyebrow js-hero-enter">
                <span className="landing-eyebrow__dot" aria-hidden="true" />
                Outpatient Care &amp; Clinic Management
              </span>

              <h1 className="landing-hero__title js-hero-enter">
                Modern Outpatient Care, Built Around You
              </h1>

              <p className="landing-hero__subtitle js-hero-enter">
                Book verified clinic appointment slots, follow your live waiting-room token,
                receive allergy-checked digital prescriptions, and store encrypted medical records in
                one patient-first portal.
              </p>

              <div className="landing-hero__ctas js-hero-enter">
                <Link to="/login" className="btn btn-primary landing-cta-primary">
                  Book an Appointment &rarr;
                </Link>
                <Link to="/login" className="btn btn-secondary landing-cta-secondary">
                  Sign In to Portal
                </Link>
              </div>

              <div className="landing-hero__meta">
                <Link to="/register" className="landing-text-link">
                  New patient? Create an account
                </Link>
                <span aria-hidden="true">&middot;</span>
                <Link to="/privacy" className="landing-text-link">
                  Privacy &amp; Clinical Safety Policy
                </Link>
              </div>
            </div>

            <div className="landing-hero__visual js-hero-enter" aria-label="MediFlow Clinical Capabilities">
              <div className="landing-visual-card">
                <div className="landing-visual-card__backdrop">
                  <div className="landing-visual-badge-top">
                    <span className="status-badge status-badge--teal">
                      <span className="status-badge__dot" aria-hidden="true" />
                      <span>Clinic Portal Active</span>
                    </span>
                    <span className="landing-visual-meta">OPD &bull; Pharmacy &bull; Records</span>
                  </div>

                  <HeroPulseCanvas />
                </div>

                <div className="landing-trust-stack">
                  {HERO_PILLARS.map((item) => (
                    <div className="landing-trust-row" key={item.title}>
                      <div className="landing-trust-row__icon" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M20 6 9 17l-5-5"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                      <div className="landing-trust-row__body">
                        <div className="landing-trust-row__head">
                          <span className="landing-trust-row__title">{item.title}</span>
                          <span className="pill pill-teal">{item.tag}</span>
                        </div>
                        <p className="landing-trust-row__desc">{item.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="landing-visual-cta-strip">
                  <div>
                    <div className="landing-visual-cta-title">Ready to schedule your visit?</div>
                    <div className="landing-visual-cta-sub">
                      Sign in with email or Google to pick a doctor slot.
                    </div>
                  </div>
                  <Link to="/login" className="btn btn-primary btn-sm">
                    Continue &rarr;
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="services" className="landing-section">
          <div className="landing-container">
            <div className="landing-section__head">
              <span className="pill pill-teal">Clinical Workflows</span>
              <h2>Everything needed for safe outpatient care</h2>
              <p className="muted">
                Designed for fast clinic check-ins, allergy-checked prescribing, and clear patient
                record ownership.
              </p>
            </div>

            <div className="landing-services-grid">
              {CLINIC_SERVICES.map((service) => (
                <article className="card landing-feature-card" key={service.title}>
                  <div className="landing-feature-card__icon">
                    <ServiceIcon name={service.icon} />
                  </div>
                  <h3>{service.title}</h3>
                  <p className="muted">{service.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="doctors" className="landing-section landing-section--subtle">
          <div className="landing-container">
            <div className="landing-section__head">
              <span className="pill">Role-Scoped Portal</span>
              <h2>Dedicated views for doctors, staff, and patients</h2>
              <p className="muted">
                Sign in with your clinic or patient account to access the tools scoped to your role.
              </p>
            </div>

            <div className="landing-roles-grid">
              {CARE_PORTAL_ROLES.map((item) => (
                <article className="card landing-role-card" key={item.role}>
                  <h3>{item.role}</h3>
                  <p className="muted">{item.summary}</p>
                  <Link to={item.to} className="landing-text-link">
                    {item.linkText} &rarr;
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <FaqSection />
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer__inner">
          <div className="landing-footer__brand">
            <strong>MediFlow Outpatient Care Portal</strong>
            <span>Decision support only. The doctor remains responsible.</span>
          </div>
          <div className="landing-footer__links">
            <button
              type="button"
              className="landing-footer-link-btn"
              onClick={() => window.dispatchEvent(new CustomEvent("mediflow:open-cookie-settings"))}
            >
              Cookie Settings
            </button>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/login">Sign In</Link>
            <Link to="/register">Create Patient Account</Link>
          </div>
        </div>
      </footer>

      <CookieConsentBanner />
    </div>
  );
}
