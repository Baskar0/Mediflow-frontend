import { useEffect, useMemo, useState } from "react";
import { getAppointments } from "../api/appointmentsApi";
import {
  createInvoice,
  downloadReceiptPdf,
  getInvoicePayments,
  getInvoices,
  recordPayment,
} from "../api/billingApi";
import { getDoctors } from "../api/doctorsApi";
import { getMyPatientProfile, getPatients } from "../api/patientsApi";
import ActionCardHeader from "../components/ActionCardHeader";
import SearchableSelect from "../components/SearchableSelect";
import SkeletonLoader from "../components/SkeletonLoader";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";

function generateRequestId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `pay-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export default function BillingPage() {
  const { role } = useAuth();
  const { showToast } = useToast();
  const upperRole = String(role || "").toUpperCase();
  const isPatient = upperRole === "PATIENT";
  const canManageBilling = upperRole === "ADMIN" || upperRole === "RECEPTIONIST";

  const [invoices, setInvoices] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [myPatientId, setMyPatientId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Create invoice state
  const [invoiceApptId, setInvoiceApptId] = useState("");
  const [invoicePatientId, setInvoicePatientId] = useState("");
  const [invoiceTotal, setInvoiceTotal] = useState("500");
  const [invoiceDiscount, setInvoiceDiscount] = useState("0");
  const [creatingInvoice, setCreatingInvoice] = useState(false);

  // Record payment state
  const [payInvoiceId, setPayInvoiceId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("UPI");
  const [clientRequestId, setClientRequestId] = useState(generateRequestId);
  const [recordingPayment, setRecordingPayment] = useState(false);

  // Selected invoice payments list
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [downloadingPaymentId, setDownloadingPaymentId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function refreshInvoices(patientIdOverride = myPatientId) {
    setLoading(true);
    setError("");
    try {
      const list = isPatient
        ? await getInvoices({ patientId: patientIdOverride })
        : await getInvoices();
      setInvoices(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (isPatient) {
        const me = await getMyPatientProfile();
        if (!active) return;
        setMyPatientId(me.id);
        const list = await getInvoices({ patientId: me.id });
        if (active) setInvoices(Array.isArray(list) ? list : []);
        return;
      }

      const [invList, apptList, patList, docList] = await Promise.all([
        getInvoices(),
        getAppointments(),
        getPatients(),
        getDoctors(),
      ]);
      if (!active) return;
      setInvoices(Array.isArray(invList) ? invList : []);
      setAppointments(Array.isArray(apptList) ? apptList : []);
      setPatients(Array.isArray(patList) ? patList : []);
      setDoctors(Array.isArray(docList) ? docList : []);
    }

    bootstrap()
      .catch((err) => {
        if (active) setError(err.message || "Failed to load billing data");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isPatient]);

  const appointmentOptions = useMemo(
    () =>
      appointments
        .filter((a) => a.status !== "CANCELLED")
        .map((a) => ({
          value: String(a.id),
          label: `${a.patientName || "Patient"} — ${a.doctorName || "Doctor"} (${a.slotDate || a.tokenDate || "Visit"} • ${a.status})`,
        })),
    [appointments]
  );

  const patientOptions = useMemo(
    () =>
      patients.map((p) => ({
        value: String(p.id),
        label: `${p.name} (${p.phone || "No phone"})`,
      })),
    [patients]
  );

  const payableInvoiceOptions = useMemo(
    () =>
      invoices
        .filter((inv) => inv.status !== "PAID" && inv.status !== "CANCELLED")
        .map((inv) => ({
          value: String(inv.id),
          label: `${inv.invoiceNo || `INV-${inv.id}`} • ${inv.patientName || `Patient #${inv.patientId}`} — ₹${inv.total} (${inv.status})`,
        })),
    [invoices]
  );

  function handleAppointmentSelect(apptId) {
    setInvoiceApptId(apptId);
    const appt = appointments.find((a) => String(a.id) === String(apptId));
    if (appt) {
      if (appt.patientId) setInvoicePatientId(String(appt.patientId));
      const doc = doctors.find((d) => String(d.id) === String(appt.doctorId));
      if (doc && (doc.consultationFee ?? doc.fee) != null) {
        setInvoiceTotal(String(doc.consultationFee ?? doc.fee));
      }
    }
  }

  async function loadPaymentsForInvoice(invoice) {
    setSelectedInvoice(invoice);
    setLoadingPayments(true);
    setError("");
    try {
      const list = await getInvoicePayments(invoice.id);
      setPayments(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || "Failed to load invoice payments");
      setPayments([]);
    } finally {
      setLoadingPayments(false);
    }
  }

  async function handleCreateInvoice(e) {
    e.preventDefault();
    if (!invoiceApptId || !invoicePatientId) {
      setError("Please select an appointment and patient.");
      return;
    }
    setError("");
    setSuccess("");
    setCreatingInvoice(true);
    try {
      const created = await createInvoice({
        appointmentId: Number(invoiceApptId),
        patientId: Number(invoicePatientId),
        total: Number(invoiceTotal || 0),
        discount: Number(invoiceDiscount || 0),
      });
      const msg = `Created invoice ${created.invoiceNo || `#${created.id}`} for ₹${created.total}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Invoice created", message: msg });
      setPayInvoiceId(String(created.id));
      const net = Math.max(0, Number(created.total || 0) - Number(created.discount || 0));
      setPayAmount(String(net));
      setInvoiceApptId("");
      setInvoicePatientId("");
      await refreshInvoices();
    } catch (err) {
      const msg = err.message || "Failed to create invoice";
      setError(msg);
      showToast({ variant: "error", title: "Invoice failed", message: msg });
    } finally {
      setCreatingInvoice(false);
    }
  }

  async function handleRecordPayment(e) {
    e.preventDefault();
    if (!payInvoiceId || !payAmount) {
      setError("Select an invoice and enter a valid payment amount.");
      return;
    }
    setError("");
    setSuccess("");
    setRecordingPayment(true);
    try {
      const created = await recordPayment(payInvoiceId, {
        amount: Number(payAmount),
        method: payMethod,
        clientRequestId,
      });
      setClientRequestId(generateRequestId());
      const msg = `Payment recorded (${created.receiptNo || `Receipt #${created.id}`}) — ₹${created.amount} via ${created.method}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Payment recorded", message: msg });
      setPayAmount("");
      const targetInvoiceId = payInvoiceId;
      await refreshInvoices();
      const matched = invoices.find((i) => String(i.id) === String(targetInvoiceId));
      if (matched) {
        await loadPaymentsForInvoice(matched);
      } else {
        await loadPaymentsForInvoice({ id: Number(targetInvoiceId), invoiceNo: `Invoice #${targetInvoiceId}` });
      }
    } catch (err) {
      const msg = err.message || "Failed to record payment";
      setError(msg);
      showToast({ variant: "error", title: "Payment failed", message: msg });
    } finally {
      setRecordingPayment(false);
    }
  }

  async function handleDownloadReceipt(paymentId) {
    setDownloadingPaymentId(paymentId);
    setError("");
    try {
      const blob = await downloadReceiptPdf(paymentId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `receipt-${paymentId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast({ variant: "success", title: "Receipt downloaded", message: `receipt-${paymentId}.pdf` });
    } catch (err) {
      const msg = err.message || "Failed to download receipt PDF";
      setError(msg);
      showToast({ variant: "error", title: "Download failed", message: msg });
    } finally {
      setDownloadingPaymentId(null);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Billing & Receipts</h1>
          <p className="muted">
            {canManageBilling
              ? "Generate clinic invoices, record CASH/UPI/CARD payments, and download official receipts."
              : "Review your clinic invoices, payment history, and download PDF receipts."}
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => refreshInvoices()} disabled={loading}>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {canManageBilling && (
        <div className="two-col-grid">
          <section className="card">
            <ActionCardHeader icon="billing" title="Create Invoice" />
            <form className="patient-form-grid" onSubmit={handleCreateInvoice}>
              <SearchableSelect
                label="Appointment *"
                value={invoiceApptId}
                onChange={handleAppointmentSelect}
                options={appointmentOptions}
                placeholder="Select appointment..."
                emptyMessage="No appointments found"
                required
              />

              <SearchableSelect
                label="Patient *"
                value={invoicePatientId}
                onChange={setInvoicePatientId}
                options={patientOptions}
                placeholder="Select patient..."
                emptyMessage="No patients found"
                required
              />

              <label>
                Total Amount (₹) *
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={invoiceTotal}
                  onChange={(e) => setInvoiceTotal(e.target.value)}
                />
              </label>

              <label>
                Discount (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={invoiceDiscount}
                  onChange={(e) => setInvoiceDiscount(e.target.value)}
                />
              </label>

              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={creatingInvoice || !invoiceApptId || !invoicePatientId}
                >
                  {creatingInvoice ? "Creating..." : "Create Invoice"}
                </button>
              </div>
            </form>
          </section>

          <section className="card">
            <ActionCardHeader icon="billing" title="Record Payment" />
            <form className="patient-form-grid" onSubmit={handleRecordPayment}>
              <SearchableSelect
                label="Unpaid / Partial Invoice *"
                value={payInvoiceId}
                onChange={(val) => {
                  setPayInvoiceId(val);
                  setClientRequestId(generateRequestId());
                  const inv = invoices.find((i) => String(i.id) === String(val));
                  if (inv) {
                    const net = Math.max(0, Number(inv.total || 0) - Number(inv.discount || 0));
                    setPayAmount(String(net));
                  }
                }}
                options={payableInvoiceOptions}
                placeholder="Select invoice..."
                emptyMessage="No unpaid or partial invoices"
                required
              />

              <label>
                Amount (₹) *
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="500.00"
                />
              </label>

              <label>
                Payment Method *
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                  <option value="CASH">CASH</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">CARD</option>
                </select>
              </label>

              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={recordingPayment || !payInvoiceId || !payAmount}
                >
                  {recordingPayment ? "Recording..." : "Record Payment"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      <section className="card">
        <ActionCardHeader icon="billing" title={`Invoices (${invoices.length})`} />
        {loading ? (
          <SkeletonLoader variant="table-rows" rows={5} columns={6} />
        ) : invoices.length === 0 ? (
          <p className="empty-state">No invoices found.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice No</th>
                  <th>Patient</th>
                  <th>Total</th>
                  <th>Discount</th>
                  <th>Status</th>
                  <th>Receipts</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <strong>{inv.invoiceNo || `INV-${inv.id}`}</strong>
                    </td>
                    <td>{inv.patientName || `Patient #${inv.patientId}`}</td>
                    <td>₹{inv.total}</td>
                    <td>₹{inv.discount ?? 0}</td>
                    <td>
                      <StatusBadge status={inv.status} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => loadPaymentsForInvoice(inv)}
                      >
                        View Payments
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedInvoice && (
        <section className="card">
          <ActionCardHeader
            icon="billing"
            title={`Payments for ${selectedInvoice.invoiceNo || `Invoice #${selectedInvoice.id}`}`}
          >
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => {
                setSelectedInvoice(null);
                setPayments([]);
              }}
            >
              Close
            </button>
          </ActionCardHeader>

          {loadingPayments ? (
            <SkeletonLoader variant="table-rows" rows={3} columns={5} />
          ) : payments.length === 0 ? (
            <p className="empty-state">No payments recorded for this invoice yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Receipt No</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Paid At</th>
                    <th>Receipt PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((pay) => (
                    <tr key={pay.id}>
                      <td>
                        <strong>{pay.receiptNo || `RCPT-${pay.id}`}</strong>
                      </td>
                      <td>₹{pay.amount}</td>
                      <td>{pay.method}</td>
                      <td>{pay.paidAt ? new Date(pay.paidAt).toLocaleString() : "—"}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={downloadingPaymentId === pay.id}
                          onClick={() => handleDownloadReceipt(pay.id)}
                        >
                          {downloadingPaymentId === pay.id ? "Downloading..." : "Download Receipt"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
