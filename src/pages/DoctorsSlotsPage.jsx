import { useEffect, useMemo, useState } from "react";
import { createStaffUser } from "../api/adminApi";
import {
  createDoctor,
  deleteDoctor,
  getDoctors,
  updateDoctor,
} from "../api/doctorsApi";
import {
  addDoctorSlot,
  generateSlots,
  getSlots,
  updateDoctorSlot,
} from "../api/slotsApi";
import ActionCardHeader from "../components/ActionCardHeader";
import SearchableSelect from "../components/SearchableSelect";
import SkeletonLoader from "../components/SkeletonLoader";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getScheduleMeta(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return {
      isWeekend: false,
      label: "Mon-Fri Weekday Schedule (09:00-13:00, 16:00-19:00)",
    };
  }
  const [y, m, d] = isoDate.split("-").map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  const isWeekend = dow === 0 || dow === 6;
  return {
    isWeekend,
    label: isWeekend
      ? "Sat-Sun Weekend Schedule (10:00-13:00)"
      : "Mon-Fri Weekday Schedule (09:00-13:00, 16:00-19:00)",
  };
}

function slotDisplayLabel(status) {
  switch (String(status || "").toUpperCase()) {
    case "AVAILABLE":
      return "Available";
    case "BOOKED":
      return "Booked";
    case "BLOCKED":
    case "CANCELLED":
      return "Disabled / Cancelled";
    default:
      return String(status || "—");
  }
}

function toTimeInputValue(timeStr) {
  if (!timeStr) return "";
  return String(timeStr).slice(0, 5);
}

const INITIAL_STAFF_FORM = {
  role: "DOCTOR",
  name: "",
  email: "",
  password: "",
  phone: "",
  specialization: "",
  consultationFee: "500",
  qualification: "",
  registrationNo: "",
};

const INITIAL_DOCTOR_FORM = {
  userId: "",
  specialization: "",
  consultationFee: "",
  qualification: "",
  registrationNo: "",
};

export default function DoctorsSlotsPage() {
  const { role } = useAuth();
  const { showToast } = useToast();
  const upperRole = String(role || "").toUpperCase();
  const isAdmin = upperRole === "ADMIN";
  const isDoctor = upperRole === "DOCTOR";
  const isReceptionist = upperRole === "RECEPTIONIST";
  const canEditSlots = isReceptionist || isDoctor;
  const canGenerateSlots = isAdmin || isDoctor || isReceptionist;

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Admin: Create Staff User (Doctor / Receptionist / Admin)
  const [staffForm, setStaffForm] = useState(INITIAL_STAFF_FORM);
  const [creatingStaff, setCreatingStaff] = useState(false);

  // Admin: Add / Edit Doctor Profile
  const [doctorForm, setDoctorForm] = useState(INITIAL_DOCTOR_FORM);
  const [editingDoctorId, setEditingDoctorId] = useState(null);
  const [savingDoctor, setSavingDoctor] = useState(false);

  // Slots viewer & manager
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [selectedDate, setSelectedDate] = useState(getTodayIso());
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Receptionist / Doctor custom slot addition & editing
  const [slotStartTime, setSlotStartTime] = useState("13:00");
  const [slotEndTime, setSlotEndTime] = useState("13:30");
  const [creatingSlot, setCreatingSlot] = useState(false);
  const [generatingSlots, setGeneratingSlots] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState(null);
  const [editStartTime, setEditStartTime] = useState("");
  const [editEndTime, setEditEndTime] = useState("");
  const [updatingSlotId, setUpdatingSlotId] = useState(null);

  async function refreshDoctors() {
    setLoadingDoctors(true);
    setError("");
    try {
      const list = await getDoctors();
      const normalized = Array.isArray(list) ? list : [];
      setDoctors(normalized);
      if (normalized.length > 0 && !selectedDoctorId) {
        setSelectedDoctorId(String(normalized[0].id));
      }
    } catch (err) {
      setError(err.message || "Failed to load doctors");
    } finally {
      setLoadingDoctors(false);
    }
  }

  useEffect(() => {
    let active = true;
    getDoctors()
      .then((list) => {
        if (!active) return;
        const normalized = Array.isArray(list) ? list : [];
        setDoctors(normalized);
        if (normalized.length > 0) {
          setSelectedDoctorId(String(normalized[0].id));
        }
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load doctors");
      })
      .finally(() => {
        if (active) setLoadingDoctors(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function refreshSlots(doctorId = selectedDoctorId, date = selectedDate) {
    if (!doctorId || !date) {
      setSlots([]);
      return;
    }
    setLoadingSlots(true);
    setError("");
    try {
      const list = await getSlots(doctorId, date);
      setSlots(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || "Failed to load slots");
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }

  useEffect(() => {
    if (!selectedDoctorId || !selectedDate) return undefined;
    let active = true;
    getSlots(selectedDoctorId, selectedDate)
      .then((list) => {
        if (active) setSlots(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        if (active) {
          setError(err.message || "Failed to load slots");
          setSlots([]);
        }
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDoctorId, selectedDate]);

  const scheduleMeta = useMemo(() => getScheduleMeta(selectedDate), [selectedDate]);

  const doctorOptions = useMemo(
    () =>
      doctors.map((d) => ({
        value: String(d.id),
        label: `${d.name || "Doctor"} (${d.specialization || "General"})`,
        sublabel: d.qualification || "",
      })),
    [doctors]
  );

  async function handleCreateStaff(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setCreatingStaff(true);
    try {
      const payload = {
        role: staffForm.role,
        name: staffForm.name.trim(),
        email: staffForm.email.trim(),
        password: staffForm.password,
        phone: staffForm.phone.trim(),
      };
      if (staffForm.role === "DOCTOR") {
        payload.specialization = staffForm.specialization.trim();
        payload.consultationFee = Number(staffForm.consultationFee || 0);
        payload.qualification = staffForm.qualification.trim() || null;
        payload.registrationNo = staffForm.registrationNo.trim() || null;
      }
      await createStaffUser(payload);
      const msg = `${staffForm.role} account created for ${payload.name}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Staff account created", message: msg });
      setStaffForm(INITIAL_STAFF_FORM);
      await refreshDoctors();
    } catch (err) {
      const msg = err.message || "Failed to create staff user";
      setError(msg);
      showToast({ variant: "error", title: "Creation failed", message: msg });
    } finally {
      setCreatingStaff(false);
    }
  }

  async function handleSaveDoctorProfile(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSavingDoctor(true);
    try {
      const payload = {
        userId: doctorForm.userId ? Number(doctorForm.userId) : null,
        specialization: doctorForm.specialization.trim(),
        consultationFee: Number(doctorForm.consultationFee || 0),
        qualification: doctorForm.qualification.trim() || null,
        registrationNo: doctorForm.registrationNo.trim() || null,
      };
      if (editingDoctorId) {
        await updateDoctor(editingDoctorId, payload);
        showToast({ variant: "success", title: "Doctor updated", message: "Doctor profile saved." });
        setSuccess("Doctor profile updated.");
      } else {
        await createDoctor(payload);
        showToast({ variant: "success", title: "Doctor created", message: "Doctor profile added." });
        setSuccess("Doctor profile created.");
      }
      setDoctorForm(INITIAL_DOCTOR_FORM);
      setEditingDoctorId(null);
      await refreshDoctors();
    } catch (err) {
      const msg = err.message || "Failed to save doctor profile";
      setError(msg);
      showToast({ variant: "error", title: "Save failed", message: msg });
    } finally {
      setSavingDoctor(false);
    }
  }

  function handleEditDoctor(doc) {
    setEditingDoctorId(doc.id);
    setDoctorForm({
      userId: doc.userId ? String(doc.userId) : "",
      specialization: doc.specialization || "",
      consultationFee: doc.consultationFee ?? doc.fee ?? "",
      qualification: doc.qualification || "",
      registrationNo: doc.registrationNo || "",
    });
  }

  async function handleDeleteDoctor(doc) {
    setError("");
    setSuccess("");
    try {
      await deleteDoctor(doc.id);
      showToast({
        variant: "success",
        title: "Doctor removed",
        message: `${doc.name || "Doctor"} profile removed.`,
      });
      if (editingDoctorId === doc.id) {
        setEditingDoctorId(null);
        setDoctorForm(INITIAL_DOCTOR_FORM);
      }
      await refreshDoctors();
    } catch (err) {
      const msg = err.message || "Failed to delete doctor";
      setError(msg);
      showToast({ variant: "error", title: "Delete failed", message: msg });
    }
  }

  async function handleCreateSingleSlot(e) {
    e.preventDefault();
    if (!selectedDoctorId || !selectedDate) {
      setError("Please select a doctor and date first.");
      return;
    }
    if (!slotStartTime || !slotEndTime || slotEndTime <= slotStartTime) {
      setError("End time must be after start time.");
      return;
    }
    setError("");
    setSuccess("");
    setCreatingSlot(true);
    try {
      await addDoctorSlot(selectedDoctorId, {
        slotDate: selectedDate,
        startTime: slotStartTime,
        endTime: slotEndTime,
      });
      const msg = `Added custom slot ${slotStartTime}-${slotEndTime} on ${selectedDate}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Slot added", message: msg });
      await refreshSlots(selectedDoctorId, selectedDate);
    } catch (err) {
      const msg = err.message || "Failed to add slot";
      setError(msg);
      showToast({ variant: "error", title: "Slot error", message: msg });
    } finally {
      setCreatingSlot(false);
    }
  }

  async function handleGenerateDaySlots() {
    if (!selectedDoctorId || !selectedDate) {
      setError("Please select a doctor and date first.");
      return;
    }
    setError("");
    setSuccess("");
    setGeneratingSlots(true);
    try {
      const created = await generateSlots({
        doctorId: Number(selectedDoctorId),
        date: selectedDate,
        slotDate: selectedDate,
      });
      const count = Array.isArray(created) ? created.length : 0;
      const msg = `Provisioned ${count} appointment slots for ${selectedDate}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Slots ready", message: msg });
      await refreshSlots(selectedDoctorId, selectedDate);
    } catch (err) {
      const msg = err.message || "Failed to generate slots";
      setError(msg);
      showToast({ variant: "error", title: "Generate failed", message: msg });
    } finally {
      setGeneratingSlots(false);
    }
  }

  function startEditingSlot(slot) {
    setError("");
    setSuccess("");
    setEditingSlotId(slot.id);
    setEditStartTime(toTimeInputValue(slot.startTime));
    setEditEndTime(toTimeInputValue(slot.endTime));
  }

  async function handleSaveSlotEdit(slotId) {
    if (!editStartTime || !editEndTime || editEndTime <= editStartTime) {
      setError("End time must be after start time.");
      return;
    }
    setError("");
    setSuccess("");
    setUpdatingSlotId(slotId);
    try {
      await updateDoctorSlot(selectedDoctorId, slotId, {
        startTime: editStartTime,
        endTime: editEndTime,
      });
      const msg = `Updated slot #${slotId} to ${editStartTime}-${editEndTime}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Slot updated", message: msg });
      setEditingSlotId(null);
      await refreshSlots(selectedDoctorId, selectedDate);
    } catch (err) {
      const msg = err.message || "Failed to update slot";
      setError(msg);
      showToast({ variant: "error", title: "Update failed", message: msg });
    } finally {
      setUpdatingSlotId(null);
    }
  }

  async function handleToggleSlotAvailability(slot) {
    const nextStatus = slot.status === "AVAILABLE" ? "CANCELLED" : "AVAILABLE";
    setError("");
    setSuccess("");
    setUpdatingSlotId(slot.id);
    try {
      await updateDoctorSlot(selectedDoctorId, slot.id, { status: nextStatus });
      const actionLabel = nextStatus === "AVAILABLE" ? "enabled" : "disabled";
      const msg = `Slot ${toTimeInputValue(slot.startTime)}-${toTimeInputValue(slot.endTime)} ${actionLabel}.`;
      setSuccess(msg);
      showToast({ variant: "success", title: "Slot updated", message: msg });
      await refreshSlots(selectedDoctorId, selectedDate);
    } catch (err) {
      const msg = err.message || "Failed to update slot status";
      setError(msg);
      showToast({ variant: "error", title: "Status update failed", message: msg });
    } finally {
      setUpdatingSlotId(null);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Doctors & Appointment Slots</h1>
          <p className="muted">
            {isAdmin
              ? "Manage clinic staff, doctor profiles, and consultation slot schedules."
              : canGenerateSlots
              ? "View clinic doctors, specializations, fees, and generate daily consultation slot schedules."
              : "View clinic doctors, specializations, fees, and available slots."}
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={refreshDoctors} disabled={loadingDoctors}>
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {isAdmin && (
        <div className="two-col-grid">
          <section className="card">
            <ActionCardHeader icon="doctor" title="Create Staff User (Admin)" />
            <form className="patient-form-grid" onSubmit={handleCreateStaff}>
              <label>
                Role *
                <select
                  value={staffForm.role}
                  onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                >
                  <option value="DOCTOR">DOCTOR</option>
                  <option value="RECEPTIONIST">RECEPTIONIST</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </label>

              <label>
                Full Name *
                <input
                  type="text"
                  required
                  value={staffForm.name}
                  onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                  placeholder="Dr. Meera Nair"
                />
              </label>

              <label>
                Email *
                <input
                  type="email"
                  required
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  placeholder="meera@clinic.com"
                />
              </label>

              <label>
                Password (min 8 chars) *
                <input
                  type="password"
                  required
                  minLength={8}
                  value={staffForm.password}
                  onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                  placeholder="At least 8 characters"
                />
              </label>

              <label>
                Phone *
                <input
                  type="tel"
                  required
                  value={staffForm.phone}
                  onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                  placeholder="9876543210"
                />
              </label>

              {staffForm.role === "DOCTOR" && (
                <>
                  <label>
                    Specialization *
                    <input
                      type="text"
                      required
                      value={staffForm.specialization}
                      onChange={(e) => setStaffForm({ ...staffForm, specialization: e.target.value })}
                      placeholder="General Medicine"
                    />
                  </label>

                  <label>
                    Consultation Fee (₹) *
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={staffForm.consultationFee}
                      onChange={(e) => setStaffForm({ ...staffForm, consultationFee: e.target.value })}
                    />
                  </label>

                  <label>
                    Qualification
                    <input
                      type="text"
                      value={staffForm.qualification}
                      onChange={(e) => setStaffForm({ ...staffForm, qualification: e.target.value })}
                      placeholder="MBBS, MD"
                    />
                  </label>

                  <label>
                    Registration No
                    <input
                      type="text"
                      value={staffForm.registrationNo}
                      onChange={(e) => setStaffForm({ ...staffForm, registrationNo: e.target.value })}
                      placeholder="TNMC-45821"
                    />
                  </label>
                </>
              )}

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={creatingStaff}>
                  {creatingStaff ? "Creating..." : "Create Staff Account"}
                </button>
              </div>
            </form>
          </section>

          <section className="card">
            <ActionCardHeader
              icon="doctor"
              title={editingDoctorId ? `Edit Doctor Profile #${editingDoctorId}` : "Add Doctor Profile"}
            />
            <form className="patient-form-grid" onSubmit={handleSaveDoctorProfile}>
              <label>
                Linked User ID *
                <input
                  type="number"
                  min="1"
                  required
                  disabled={Boolean(editingDoctorId)}
                  value={doctorForm.userId}
                  onChange={(e) => setDoctorForm({ ...doctorForm, userId: e.target.value })}
                  placeholder="Existing user ID"
                />
              </label>

              <label>
                Specialization *
                <input
                  type="text"
                  required
                  value={doctorForm.specialization}
                  onChange={(e) => setDoctorForm({ ...doctorForm, specialization: e.target.value })}
                  placeholder="Pediatrics"
                />
              </label>

              <label>
                Consultation Fee (₹) *
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={doctorForm.consultationFee}
                  onChange={(e) => setDoctorForm({ ...doctorForm, consultationFee: e.target.value })}
                  placeholder="500"
                />
              </label>

              <label>
                Qualification
                <input
                  type="text"
                  value={doctorForm.qualification}
                  onChange={(e) => setDoctorForm({ ...doctorForm, qualification: e.target.value })}
                  placeholder="MBBS, MD"
                />
              </label>

              <label>
                Registration No
                <input
                  type="text"
                  value={doctorForm.registrationNo}
                  onChange={(e) => setDoctorForm({ ...doctorForm, registrationNo: e.target.value })}
                  placeholder="KMC-10234"
                />
              </label>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={savingDoctor}>
                  {savingDoctor
                    ? "Saving..."
                    : editingDoctorId
                    ? "Update Doctor"
                    : "Save Doctor Profile"}
                </button>
                {editingDoctorId && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setEditingDoctorId(null);
                      setDoctorForm(INITIAL_DOCTOR_FORM);
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </section>
        </div>
      )}

      <section className="card">
        <ActionCardHeader icon="doctor" title={`Doctor Directory (${doctors.length})`} />
        {loadingDoctors ? (
          <SkeletonLoader variant="table-rows" rows={4} columns={isAdmin ? 6 : 5} />
        ) : doctors.length === 0 ? (
          <p className="empty-state">No doctors found.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Specialization</th>
                  <th>Qualification</th>
                  <th>Reg. No</th>
                  <th>Fee</th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <strong>{doc.name || `Doctor #${doc.id}`}</strong>
                    </td>
                    <td>{doc.specialization || "—"}</td>
                    <td>{doc.qualification || "—"}</td>
                    <td>{doc.registrationNo || "—"}</td>
                    <td>₹{doc.consultationFee ?? doc.fee ?? "—"}</td>
                    {isAdmin && (
                      <td>
                        <div className="inline-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => handleEditDoctor(doc)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => handleDeleteDoctor(doc)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <ActionCardHeader icon="calendar" title="Slot Schedule & Availability">
          <StatusBadge
            status={scheduleMeta.isWeekend ? "INFO" : "TEAL"}
            label={scheduleMeta.label}
          />
        </ActionCardHeader>

        <div className="patient-form-grid">
          <SearchableSelect
            label="Doctor *"
            value={selectedDoctorId}
            onChange={(val) => {
              setSelectedDoctorId(val);
              setEditingSlotId(null);
              setLoadingSlots(Boolean(val && selectedDate));
            }}
            options={doctorOptions}
            placeholder="Select doctor..."
            emptyMessage="No doctors found"
          />

          <label>
            Date *
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setEditingSlotId(null);
                setLoadingSlots(Boolean(selectedDoctorId && e.target.value));
              }}
            />
          </label>

          <div className="form-actions" style={{ alignSelf: "end" }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={loadingSlots || !selectedDoctorId || !selectedDate}
              onClick={() => refreshSlots(selectedDoctorId, selectedDate)}
            >
              {loadingSlots ? "Loading..." : "Refresh Slots"}
            </button>
          </div>
        </div>

        {canEditSlots && (
          <form
            className="patient-form-grid"
            onSubmit={handleCreateSingleSlot}
            style={{
              marginTop: "1rem",
              padding: "12px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
            }}
          >
            <label>
              Start Time *
              <input
                type="time"
                required
                value={slotStartTime}
                onChange={(e) => setSlotStartTime(e.target.value)}
              />
            </label>
            <label>
              End Time *
              <input
                type="time"
                required
                value={slotEndTime}
                onChange={(e) => setSlotEndTime(e.target.value)}
              />
            </label>
            <div className="form-actions" style={{ alignSelf: "end" }}>
              <button type="submit" className="btn btn-primary" disabled={creatingSlot || !selectedDoctorId}>
                {creatingSlot ? "Adding..." : "Add Slot"}
              </button>
            </div>
          </form>
        )}

        <div style={{ marginTop: "1rem" }}>
          {loadingSlots ? (
            <SkeletonLoader variant="table-rows" rows={4} columns={canEditSlots ? 5 : 4} />
          ) : slots.length === 0 ? (
            <div className="empty-state" style={{ display: "grid", gap: "10px", justifyItems: "center" }}>
              <span>No slots available for {selectedDate}.</span>
              {canGenerateSlots && selectedDoctorId && selectedDate && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={generatingSlots}
                  onClick={handleGenerateDaySlots}
                >
                  {generatingSlots ? "Provisioning..." : `Provision Standard Slots for ${selectedDate}`}
                </button>
              )}
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Status</th>
                    {canEditSlots && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {slots.map((slot) => {
                    const isEditingThis = editingSlotId === slot.id;
                    const isBooked = slot.status === "BOOKED";
                    const isBusy = updatingSlotId === slot.id;
                    return (
                      <tr key={slot.id}>
                        <td>{slot.slotDate}</td>
                        <td>
                          {isEditingThis ? (
                            <input
                              type="time"
                              aria-label="Edit start time"
                              value={editStartTime}
                              onChange={(e) => setEditStartTime(e.target.value)}
                            />
                          ) : (
                            toTimeInputValue(slot.startTime)
                          )}
                        </td>
                        <td>
                          {isEditingThis ? (
                            <input
                              type="time"
                              aria-label="Edit end time"
                              value={editEndTime}
                              onChange={(e) => setEditEndTime(e.target.value)}
                            />
                          ) : (
                            toTimeInputValue(slot.endTime)
                          )}
                        </td>
                        <td>
                          <StatusBadge
                            status={slot.status}
                            label={slotDisplayLabel(slot.status)}
                          />
                        </td>
                        {canEditSlots && (
                          <td>
                            {isBooked ? (
                              <span className="muted small">Booked (locked)</span>
                            ) : isEditingThis ? (
                              <div className="inline-actions" style={{ flexWrap: "wrap" }}>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  disabled={isBusy}
                                  onClick={() => handleSaveSlotEdit(slot.id)}
                                >
                                  {isBusy ? "Saving..." : "Save"}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-secondary"
                                  disabled={isBusy}
                                  onClick={() => setEditingSlotId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-actions" style={{ flexWrap: "wrap" }}>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-secondary"
                                  disabled={isBusy}
                                  onClick={() => startEditingSlot(slot)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className={
                                    slot.status === "AVAILABLE"
                                      ? "btn btn-sm btn-danger"
                                      : "btn btn-sm btn-primary"
                                  }
                                  disabled={isBusy}
                                  onClick={() => handleToggleSlotAvailability(slot)}
                                >
                                  {isBusy
                                    ? "Updating..."
                                    : slot.status === "AVAILABLE"
                                    ? "Disable"
                                    : "Enable"}
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
