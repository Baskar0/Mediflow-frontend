import { useState } from "react";

const FAQ_ITEMS = [
  {
    id: "booking-queue",
    question: "How do I book an appointment or get a queue token?",
    answer:
      "Sign in or register a patient account, choose your doctor and preferred date under Appointments & Queue, and confirm an available clinic slot (protected by transaction-level double-booking prevention). When you arrive, front-desk reception checks you in and issues your sequential queue token for that doctor's daily schedule.",
  },
  {
    id: "allergy-checks",
    question: "How do allergy checks and patient-reported allergies work?",
    answer:
      "Patients can add and manage their allergies under My Allergies, and clinicians can record allergies as well. Whenever a doctor prescribes a medication, MediFlow checks the patient's active allergies and flags any drug-class match before saving—requiring an explicit override reason if prescribed. Removed allergies are soft-archived with audit visibility.",
  },
  {
    id: "medical-records",
    question: "Who can access my uploaded medical records?",
    answer:
      "Your uploaded PDF, JPEG, and PNG diagnostic reports are owned by your patient account. Doctors can only view or download files when you grant an explicit, time-limited share, and you can revoke any share immediately. Every upload, share, revocation, view, and download is tracked in your personal access audit log.",
  },
  {
    id: "downloads-history",
    question: "How do I download my prescriptions and visit history?",
    answer:
      "Signed-in patients can download A4 prescription PDFs and itemized payment receipt PDFs directly from Prescriptions and Billing. From My History, you can also review past appointments, consultations, and export your clinical record history as JSON anytime.",
  },
  {
    id: "decision-support",
    question: "Is MediFlow a medical decision-support tool?",
    answer:
      "Yes. Decision support only. The doctor remains responsible. MediFlow assists outpatient workflows with allergy-class alerts, dosage format validation, and queue wait-time estimates, but licensed clinicians make all final medical decisions.",
  },
];

export default function FaqSection() {
  const [openId, setOpenId] = useState(FAQ_ITEMS[0].id);

  function handleToggle(id) {
    setOpenId((current) => (current === id ? null : id));
  }

  return (
    <section id="faq" className="landing-section faq-section" aria-labelledby="faq-heading">
      <div className="landing-container faq-container">
        <div className="landing-section__head faq-head">
          <span className="pill pill-teal">Questions &amp; Answers</span>
          <h2 id="faq-heading">Frequently Asked Questions</h2>
          <p className="muted">
            Key details on outpatient booking, clinical allergy safeguards, record ownership, and
            patient exports.
          </p>
        </div>

        <div className="faq-list">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            const triggerId = `faq-trigger-${item.id}`;
            const panelId = `faq-panel-${item.id}`;

            return (
              <div className={`faq-item ${isOpen ? "faq-item--open" : ""}`} key={item.id}>
                <h3 className="faq-item__heading">
                  <button
                    type="button"
                    id={triggerId}
                    className="faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => handleToggle(item.id)}
                  >
                    <span className="faq-trigger__text">{item.question}</span>
                    <span className="faq-trigger__icon" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M6 9l6 6 6-6"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  className="faq-panel"
                  hidden={!isOpen}
                >
                  <p className="faq-panel__text">{item.answer}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
