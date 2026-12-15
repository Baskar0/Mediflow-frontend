import { useEffect, useMemo, useState } from "react";
import {
  bookAppointment,
  cancelAppointment,
  checkInAppointment,
  completeAppointment,
  getAppointments,
  getMyAppointments,
  noShowAppointment,
  registerWalkIn,
  startAppointment,
} from "../api/appointmentsApi";
import { getClinicSettings } from "../api/clinicSettingsApi";
import { getDoctors, getMyDoctorProfile } from "../api/doctorsApi";
import { getMyPatientProfile, getPatients } from "../api/patientsApi";
import { getTodayQueue } from "../api/queueApi";
import { generateSlots, getSlots } from "../api/slotsApi";
import SearchableSelect from "../components/SearchableSelect";
import { Alert, Badge, Button, Card, DataTable, FormField } from "../components/ui";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

function formatVerifiedTime(instantValue) {
  if (!instantValue) return "—";
  const parsed = new Date(instantValue);
  if (Number.isNaN(parsed.getTime())) return String(instantValue);
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export default function AppointmentsQueuePage() {
  const { role } = useAuth();
  const { showToast } = useToast();
  const upperRole = String(role || "").toUpperCase();
  const isDoctor = upperRole === "DOCTOR";
  const isPatient = upperRole === "PATIENT";
  const isReceptionist = upperRole === "RECEPTIONIST";
  const isAdmin = upperRole === "ADMIN";
  const isStaff = isAdmin || isReceptionist;

  const [clinicSettings, setClinicSettings] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [myPatient, setMyPatient] = useState(null);
  const [myDoctor, setMyDoctor] = useState(null);

  const [appointments, setAppointments] = useState([]);
  const [queueData, setQueueData] = useState(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Booking form (Admin, Receptionist, Patient)
  const [bookDoctorId, setBookDoctorId] = useState("");
  const [bookPatientId, setBookPatientId] = useState("");
  const [bookDate, setBookDate] = useState(getTodayIso());
  const [availableSlots, setAvailableSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookSlotId, setBookSlotId] = useState("");
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [generatingSlots, setGeneratingSlots] = useState(false);

  // Doctor own slot management on /queue
  const [docSlotDate, setDocSlotDate] = useState(getTodayIso());
  const [docSlots, setDocSlots] = useState([]);

  // Walk-in form (Admin, Receptionist)
  const [walkInDoctorId, setWalkInDoctorId] = useState("");
  const [walkInPatientId, setWalkInPatientId] = useState("");
  const [walkInSubmitting, setWalkInSubmitting] = useState(false);

  // Live queue doctor selector
  const [queueDoctorId, setQueueDoctorId] = useState("");
  const [actingId, setActingId] = useState(null);

  // Printable Token Slip / OPD Card state
  const [printSlip, setPrintSlip] = useState(null);

  async function refreshAppointmentsList(doctorOverride = myDoctor) {
    if (isPatient) {
      const myList = await getMyAppointments();
      setAppointments(Array.isArray(myList) ? myList : []);
      return;
    }
    if (isDoctor && doctorOverride?.id) {
      const list = await getAppointments({ doctorId: doctorOverride.id });
      setAppointments(Array.isArray(list) ? list : []);
      return;
    }
    const list = await getAppointments();
    setAppointments(Array.isArray(list) ? list : []);
  }

  async function refreshQueueBoard(doctorId = queueDoctorId) {
    if (!doctorId) {
      setQueueData(null);
      return;
    }
    setLoadingQueue(true);
    try {
      const q = await getTodayQueue(doctorId);
      setQueueData(q);
    } catch (err) {
      setError(err.message || "Failed to load today's queue");
    } finally {
      setLoadingQueue(false);
    }
  }

  async function refreshSlotsForBooking(docId = bookDoctorId, date = bookDate) {
    if (!docId || !date) {
      setAvailableSlots([]);
      return;
    }
    setLoadingSlots(true);
    try {
      const list = await getSlots(docId, date);
      const open = (Array.isArray(list) ? list : []).filter((s) => s.status === "AVAILABLE");
      setAvailableSlots(open);
    } catch (err) {
      setError(err.message || "Failed to load slots");
      setAvailableSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const [docs, settings] = await Promise.all([
        getDoctors(),
        getClinicSettings().catch(() => null),
      ]);
      const doctorList = Array.isArray(docs) ? docs : [];
      if (!active) return;
      setDoctors(doctorList);
      setClinicSettings(settings);

      const defaultDocId = doctorList[0] ? String(doctorList[0].id) : "";

      if (isDoctor) {
        const meDoc = await getMyDoctorProfile();
        if (!active) return;
        setMyDoctor(meDoc);
        const ownDocId = String(meDoc.id);
        setQueueDoctorId(ownDocId);
        const [appts, queue] = await Promise.all([
          getAppointments({ doctorId: meDoc.id }),
          getTodayQueue(meDoc.id),
        ]);
        if (!active) return;
        setAppointments(Array.isArray(appts) ? appts : []);
        setQueueData(queue);
        return;
      }

      if (isPatient) {
        const [mePat, myAppts] = await Promise.all([getMyPatientProfile(), getMyAppointments()]);
        if (!active) return;
        setMyPatient(mePat);
        setAppointments(Array.isArray(myAppts) ? myAppts : []);
        if (defaultDocId) {
          setBookDoctorId(defaultDocId);
          setQueueDoctorId(defaultDocId);
          const q = await getTodayQueue(defaultDocId).catch(() => null);
          if (active) setQueueData(q);
        }
        return;
      }

      const [patList, appts] = await Promise.all([getPatients(), getAppointments()]);
      if (!active) return;
      const normalizedPatients = Array.isArray(patList) ? patList : [];
      setPatients(normalizedPatients);
      setAppointments(Array.isArray(appts) ? appts : []);
      if (defaultDocId) {
        setBookDoctorId(defaultDocId);
        setWalkInDoctorId(defaultDocId);
        setQueueDoctorId(defaultDocId);
        const q = await getTodayQueue(defaultDocId).catch(() => null);
        if (active) setQueueData(q);
      }
    }

    bootstrap()
      .catch((err) => {
        if (active) setError(err.message || "Failed to load queue workspace");
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });

    return () => {
      active = false;
    };
  }, [isDoctor, isPatient]);

  useEffect(() => {
    if (isDoctor || !bookDoctorId || !bookDate) return undefined;
    let active = true;
    getSlots(bookDoctorId, bookDate)
      .then((list) => {
        if (!active) return;
        const open = (Array.isArray(list) ? list : []).filter((s) => s.status === "AVAILABLE");
        setAvailableSlots(open);
        setBookSlotId("");
      })
      .catch((err) => {
        if (active) {
          setError(err.message || "Failed to load available slots");
          setAvailableSlots([]);
        }
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [bookDoctorId, bookDate, isDoctor]);

  useEffect(() => {
    if (!isDoctor || !myDoctor?.id || !docSlotDate) return undefined;
    let active = true;
    getSlots(myDoctor.id, docSlotDate)
      .then((list) => {
        if (active) setDocSlots(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        if (active) {
          setError(err.message || "Failed to load doctor slots");
          setDocSlots([]);
        }
      });
    return () => {
      active = false;
    };
  }, [isDoctor, myDoctor?.id, docSlotDate]);

  async function handleGenerateSlotsForDate(targetDoctorId, targetDate, forDoctorPanel = false) {
    if (!targetDoctorId || !targetDate) return;
    setError("");
    setSuccess("");
    setGeneratingSlots(true);
    try {
      const created = await generateSlots({
        doctorId: Number(targetDoctorId),
        date: targetDate,
        slotDate: targetDate,
      });
      const count = Array.isArray(created) ? created.length : 0;
      const msg = `Generated ${count} appointment slots for ${targetDate}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Slots generated", message: msg });
      if (forDoctorPanel) {
        const list = await getSlots(targetDoctorId, targetDate);
        setDocSlots(Array.isArray(list) ? list : []);
      } else {
        await refreshSlotsForBooking(targetDoctorId, targetDate);
      }
    } catch (err) {
      const msg = err.message || "Failed to generate slots";
      setError(msg);
      showToast({ variant: "error", title: "Generate slots failed", message: msg });
    } finally {
      setGeneratingSlots(false);
    }
  }

  const doctorOptions = useMemo(
    () =>
      doctors.map((d) => ({
        value: String(d.id),
        label: `${d.name || "Doctor"} (${d.specialization || "General"})`,
      })),
    [doctors]
  );

  const patientOptions = useMemo(
    () =>
      patients.map((p) => ({
        value: String(p.id),
        label: `${p.name} (${p.phone || "No phone"})`,
      })),
    [patients]
  );

  async function handleBookAppointment(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    const effectivePatientId = isPatient ? myPatient?.id : Number(bookPatientId);
    if (!effectivePatientId || !bookDoctorId || !bookSlotId) {
      setError("Please select doctor, date, slot, and patient.");
      return;
    }

    setBookingSubmitting(true);
    try {
      const created = await bookAppointment({
        patientId: Number(effectivePatientId),
        doctorId: Number(bookDoctorId),
        slotId: Number(bookSlotId),
      });
      const msg = `Booked appointment for ${created.patientName || "patient"} with ${created.doctorName || "doctor"}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Slot booked", message: msg });
      setBookSlotId("");
      await Promise.all([
        refreshSlotsForBooking(bookDoctorId, bookDate),
        refreshAppointmentsList(),
      ]);
    } catch (err) {
      if (err.status === 409) {
        const msg =
          err.message && !err.message.toLowerCase().includes("request failed")
            ? `${err.message} Refreshing available slots...`
            : "This slot was just taken. Refreshing available slots...";
        setError(msg);
        showToast({ variant: "warning", title: "Slot unavailable", message: msg });
        setBookSlotId("");
        await refreshSlotsForBooking(bookDoctorId, bookDate);
      } else {
        const msg = err.message || "Booking failed";
        setError(msg);
        showToast({ variant: "error", title: "Booking failed", message: msg });
      }
    } finally {
      setBookingSubmitting(false);
    }
  }

  async function handleWalkIn(e) {
    e.preventDefault();
    if (!walkInDoctorId || !walkInPatientId) return;
    setError("");
    setSuccess("");
    setWalkInSubmitting(true);
    try {
      const created = await registerWalkIn({
        patientId: Number(walkInPatientId),
        doctorId: Number(walkInDoctorId),
      });
      const msg = `Walk-in checked in — Token #${created.tokenNo ?? "assigned"}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Walk-in registered", message: msg });
      setWalkInPatientId("");
      await Promise.all([refreshAppointmentsList(), refreshQueueBoard(walkInDoctorId)]);
    } catch (err) {
      const msg = err.message || "Walk-in registration failed";
      setError(msg);
      showToast({ variant: "error", title: "Walk-in failed", message: msg });
    } finally {
      setWalkInSubmitting(false);
    }
  }

  async function runAppointmentAction(id, actionFn, label) {
    setError("");
    setSuccess("");
    setActingId(id);
    try {
      const updated = await actionFn(id);
      const tokenNote = updated?.tokenNo ? ` (Token #${updated.tokenNo})` : "";
      const msg = `${label} completed${tokenNote}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: label, message: msg });
      await Promise.all([refreshAppointmentsList(), refreshQueueBoard()]);
    } catch (err) {
      const msg = err.message || `${label} failed`;
      setError(msg);
      showToast({ variant: "error", title: `${label} failed`, message: msg });
    } finally {
      setActingId(null);
    }
  }

  function triggerPrint(kind, appt) {
    setPrintSlip({ kind, appt });
    window.setTimeout(() => {
      window.print();
    }, 60);
  }

  const queueItems = queueData?.queue || [];

  const queueColumns = [
    { key: "token", label: "Token", render: (item) => <strong>#{item.tokenNo}</strong> },
    ...(!isPatient
      ? [{ key: "patientName", label: "Patient", render: (item) => item.patientName || "—" }]
      : [
          {
            key: "entry",
            label: "Entry",
            render: (item) =>
              item.own ? (
                <Badge status="ACTIVE" label="Your Token" />
              ) : (
                `Patient #${item.position ?? item.tokenNo}`
              ),
          },
        ]),
    { key: "status", label: "Status", render: (item) => <Badge status={item.status} /> },
    {
      key: "estimatedWaitMinutes",
      label: "Est. Wait",
      render: (item) =>
        item.estimatedWaitMinutes != null ? `${item.estimatedWaitMinutes} min` : "—",
    },
    ...(isDoctor || isAdmin
      ? [
          {
            key: "actions",
            label: "Actions",
            render: (item) => (
              <div className="inline-actions">
                {item.status === "CHECKED_IN" && item.appointmentId && (
                  <>
                    <Button
                      size="sm"
                      disabled={actingId === item.appointmentId}
                      onClick={() =>
                        runAppointmentAction(item.appointmentId, startAppointment, "Start")
                      }
                    >
                      Start
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={actingId === item.appointmentId}
                      onClick={() =>
                        runAppointmentAction(item.appointmentId, noShowAppointment, "No-show")
                      }
                    >
                      No-show
                    </Button>
                  </>
                )}
                {item.status === "IN_CONSULTATION" && item.appointmentId && (
                  <Button
                    size="sm"
                    disabled={actingId === item.appointmentId}
                    onClick={() =>
                      runAppointmentAction(item.appointmentId, completeAppointment, "Complete")
                    }
                  >
                    Complete
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  const appointmentColumns = [
    {
      key: "date",
      label: "Date & Time",
      render: (appt) =>
        `${appt.slotDate || appt.tokenDate || "—"} ${appt.startTime ? `(${appt.startTime})` : ""}`,
    },
    { key: "patientName", label: "Patient", render: (appt) => appt.patientName || "—" },
    { key: "doctorName", label: "Doctor", render: (appt) => appt.doctorName || "—" },
    { key: "type", label: "Type", render: (appt) => appt.type || "BOOKED" },
    {
      key: "tokenNo",
      label: "Token",
      render: (appt) => (appt.tokenNo != null ? `#${appt.tokenNo}` : "—"),
    },
    { key: "status", label: "Status", render: (appt) => <Badge status={appt.status} /> },
    {
      key: "actions",
      label: "Actions",
      render: (appt) => {
        const busy = actingId === appt.id;
        const canCheckIn = isStaff && (appt.status === "SCHEDULED" || appt.status === "BOOKED");
        const canCancel =
          (isStaff || isPatient) &&
          (appt.status === "SCHEDULED" ||
            appt.status === "BOOKED" ||
            appt.status === "CHECKED_IN");
        const canStart = (isDoctor || isAdmin) && appt.status === "CHECKED_IN";
        const canComplete = (isDoctor || isAdmin) && appt.status === "IN_CONSULTATION";
        const canNoShow = (isDoctor || isAdmin) && appt.status === "CHECKED_IN";
        const canPrint = appt.tokenNo != null || isStaff || isDoctor;

        return (
          <div className="inline-actions">
            {canCheckIn && (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => runAppointmentAction(appt.id, checkInAppointment, "Check-in")}
              >
                Check-in
              </Button>
            )}
            {canStart && (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => runAppointmentAction(appt.id, startAppointment, "Start")}
              >
                Start
              </Button>
            )}
            {canComplete && (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => runAppointmentAction(appt.id, completeAppointment, "Complete")}
              >
                Complete
              </Button>
            )}
            {canNoShow && (
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => runAppointmentAction(appt.id, noShowAppointment, "No-show")}
              >
                No-show
              </Button>
            )}
            {canPrint && (
              <>
                {appt.tokenNo != null && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => triggerPrint("token", appt)}
                  >
                    Token Slip
                  </Button>
                )}
                {(isStaff || isDoctor) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => triggerPrint("opd", appt)}
                  >
                    OPD Card
                  </Button>
                )}
              </>
            )}
            {canCancel && (
              <Button
                variant="danger"
                size="sm"
                disabled={busy}
                onClick={() => runAppointmentAction(appt.id, cancelAppointment, "Cancel")}
              >
                Cancel
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <>
      <div className="page-stack no-print">
        <div className="page-header">
          <div>
            <h1>Appointments &amp; Live Queue</h1>
            <p className="muted">
              {isDoctor
                ? `Live consultation queue for ${myDoctor?.name || "your clinic schedule"}.`
                : isPatient
                ? "Book an available slot, manage your visits, and track the anonymized live queue."
                : "Manage slot bookings, walk-in tokens, patient check-ins, live queues, and printable slips."}
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => Promise.all([refreshAppointmentsList(), refreshQueueBoard()])}
            disabled={loadingInit}
          >
            Refresh All
          </Button>
        </div>

        {error && (
          <Alert variant="error" onDismiss={() => setError("")}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert variant="success" onDismiss={() => setSuccess("")}>
            {success}
          </Alert>
        )}

        {!isDoctor && (
          <div className={isStaff ? "two-col-grid" : "page-stack"}>
            <Card title={isPatient ? "Book My Appointment" : "Book Slot"} icon="calendar">
              <form className="patient-form-grid" onSubmit={handleBookAppointment}>
                <SearchableSelect
                  label="Doctor *"
                  value={bookDoctorId}
                  onChange={(val) => {
                    setBookDoctorId(val);
                    setBookSlotId("");
                    setLoadingSlots(Boolean(val && bookDate));
                  }}
                  options={doctorOptions}
                  placeholder="Select doctor..."
                  emptyMessage="No doctors available"
                  required
                />

                <FormField label="Date" required>
                  {(props) => (
                    <input
                      {...props}
                      type="date"
                      required
                      value={bookDate}
                      onChange={(e) => {
                        setBookDate(e.target.value);
                        setBookSlotId("");
                        setLoadingSlots(Boolean(bookDoctorId && e.target.value));
                      }}
                    />
                  )}
                </FormField>

                <FormField label="Time Slot" required>
                  {(props) => (
                    <select
                      {...props}
                      required
                      disabled={loadingSlots || !bookDoctorId || !bookDate}
                      value={bookSlotId}
                      onChange={(e) => setBookSlotId(e.target.value)}
                    >
                      <option value="">
                        {loadingSlots
                          ? "Loading slots..."
                          : availableSlots.length === 0
                          ? "No slots available"
                          : "Select time slot..."}
                      </option>
                      {availableSlots.map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {slot.startTime} - {slot.endTime}
                        </option>
                      ))}
                    </select>
                  )}
                </FormField>

                {isStaff && !loadingSlots && bookDoctorId && bookDate && availableSlots.length === 0 && (
                  <div className="inline-actions" style={{ alignItems: "center", gridColumn: "1 / -1" }}>
                    <span className="muted">No slots available</span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={generatingSlots}
                      loadingText="Generating..."
                      onClick={() => handleGenerateSlotsForDate(bookDoctorId, bookDate, false)}
                    >
                      Generate slots
                    </Button>
                  </div>
                )}

                {isStaff && (
                  <SearchableSelect
                    label="Patient *"
                    value={bookPatientId}
                    onChange={setBookPatientId}
                    options={patientOptions}
                    placeholder="Select patient..."
                    emptyMessage="No patients found"
                    required
                  />
                )}

                <div className="form-actions">
                  <Button
                    type="submit"
                    loading={bookingSubmitting}
                    loadingText="Saving..."
                    disabled={
                      !bookSlotId ||
                      !bookDoctorId ||
                      (isStaff ? !bookPatientId : !myPatient?.id)
                    }
                  >
                    Book Appointment
                  </Button>
                </div>
              </form>
            </Card>

            {isStaff && (
              <Card title="Register Walk-In" icon="patient">
                <form className="patient-form-grid" onSubmit={handleWalkIn}>
                  <SearchableSelect
                    label="Doctor *"
                    value={walkInDoctorId}
                    onChange={setWalkInDoctorId}
                    options={doctorOptions}
                    placeholder="Select doctor..."
                    emptyMessage="No doctors available"
                    required
                  />

                  <SearchableSelect
                    label="Patient *"
                    value={walkInPatientId}
                    onChange={setWalkInPatientId}
                    options={patientOptions}
                    placeholder="Select patient..."
                    emptyMessage="No patients found"
                    required
                  />

                  <div className="form-actions">
                    <Button
                      type="submit"
                      loading={walkInSubmitting}
                      loadingText="Saving..."
                      disabled={!walkInDoctorId || !walkInPatientId}
                    >
                      Register &amp; Check-In Walk-In
                    </Button>
                  </div>
                </form>
              </Card>
            )}
          </div>
        )}

        {isDoctor && (
          <Card
            title="My Appointment Slots"
            icon="calendar"
            actions={
              <div className="inline-actions" style={{ flexWrap: "wrap" }}>
                <input
                  type="date"
                  aria-label="Doctor slot date"
                  value={docSlotDate}
                  onChange={(e) => setDocSlotDate(e.target.value)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={generatingSlots}
                  loadingText="Generating..."
                  disabled={!myDoctor?.id || !docSlotDate}
                  onClick={() => handleGenerateSlotsForDate(myDoctor?.id, docSlotDate, true)}
                >
                  Generate slots
                </Button>
              </div>
            }
          >
            {docSlots.length === 0 ? (
              <p className="empty-state">No slots available</p>
            ) : (
              <div className="inline-actions" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
                {docSlots.map((slot) => (
                  <Badge
                    key={slot.id}
                    status={slot.status}
                    label={`${slot.startTime}–${slot.endTime} (${slot.status})`}
                  />
                ))}
              </div>
            )}
          </Card>
        )}

        <Card
          title="Live Queue"
          icon="doctor"
          actions={
            <div className="inline-actions">
              {!isDoctor && (
                <div style={{ minWidth: "240px" }}>
                  <SearchableSelect
                    label="Filter Doctor"
                    value={queueDoctorId}
                    onChange={(val) => {
                      setQueueDoctorId(val);
                      refreshQueueBoard(val);
                    }}
                    options={doctorOptions}
                    placeholder="Select doctor..."
                    emptyMessage="No doctors available"
                  />
                </div>
              )}
              <Button
                variant="secondary"
                size="sm"
                disabled={!queueDoctorId || loadingQueue}
                onClick={() => refreshQueueBoard()}
              >
                {loadingQueue ? "Refreshing..." : "Refresh Queue"}
              </Button>
            </div>
          }
        >
          {queueData && (
            <div className="inline-actions" style={{ marginBottom: "0.75rem", flexWrap: "wrap", gap: "1rem" }}>
              <span className="muted">
                <strong>Doctor:</strong> {queueData.doctorName || "—"}
              </span>
              <span className="muted">
                <strong>Last Verified:</strong> {formatVerifiedTime(queueData.lastVerifiedAt)}
              </span>
              <span className="muted">
                <strong>Avg Consult:</strong> {queueData.avgConsultationMinutes ?? 10} min
              </span>
              {isPatient && queueData.yourTokenNo != null && (
                <Badge
                  status="TEAL"
                  label={`Your Token #${queueData.yourTokenNo} (Pos ${queueData.yourPosition ?? "-"})`}
                />
              )}
            </div>
          )}

          <DataTable
            loading={loadingInit || loadingQueue}
            rows={queueItems}
            rowKey={(item) => `${item.tokenNo}-${item.position}`}
            columns={queueColumns}
            emptyTitle="No checked-in patients in the live queue right now."
          />
        </Card>

        <Card
          title={
            isPatient
              ? `My Appointments (${appointments.length})`
              : isDoctor
              ? `My Appointments (${appointments.length})`
              : `Appointments (${appointments.length})`
          }
          icon="calendar"
        >
          <DataTable
            loading={loadingInit}
            rows={appointments}
            columns={appointmentColumns}
            emptyTitle="No appointments found."
          />
        </Card>
      </div>

      {printSlip && (
        <section className="print-sheet" aria-label="Printable Clinical Slip">
          <h2>{clinicSettings?.name || "MediFlow Outpatient Clinic"}</h2>
          <div style={{ fontSize: "0.85rem", color: "#475569" }}>
            {clinicSettings?.address || ""} {clinicSettings?.phone ? `• ${clinicSettings.phone}` : ""}
          </div>
          <hr style={{ margin: "10px 0", borderColor: "#cbd5e1" }} />
          <div style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            {printSlip.kind === "opd" ? "Outpatient OPD Consultation Card" : "Queue Token Slip"}
          </div>
          {printSlip.appt?.tokenNo != null && (
            <div className="print-sheet__token">Token #{printSlip.appt.tokenNo}</div>
          )}
          <div className="print-sheet__meta">
            <div>
              <strong>Patient:</strong> {printSlip.appt?.patientName || "—"}
            </div>
            <div>
              <strong>Doctor:</strong> {printSlip.appt?.doctorName || "—"}
            </div>
            <div>
              <strong>Date:</strong>{" "}
              {printSlip.appt?.tokenDate || printSlip.appt?.slotDate || getTodayIso()}
            </div>
            <div>
              <strong>Visit Type:</strong> {printSlip.appt?.type || "BOOKED"}
            </div>
            <div>
              <strong>Status:</strong> {printSlip.appt?.status || "—"}
            </div>
            <div>
              <strong>Time:</strong> {printSlip.appt?.startTime || "Walk-in"}
            </div>
          </div>
          {printSlip.kind === "opd" && (
            <div className="print-sheet__notes">
              <strong>Vitals / Clinical Notes / Diagnosis:</strong>
              <p style={{ marginTop: "8px", color: "#64748b" }}>
                BP: ____________ &nbsp; Temp: ________ &nbsp; Weight: ________
              </p>
            </div>
          )}
          <div style={{ marginTop: "12px", fontSize: "0.75rem", color: "#64748b" }}>
            Decision support only. The doctor remains responsible.
          </div>
        </section>
      )}
    </>
  );
}
