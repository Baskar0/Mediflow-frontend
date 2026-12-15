import { useCallback, useEffect, useState } from "react";
import {
  doctorPunchIn,
  doctorPunchOut,
  getMyAttendanceStatus,
  getOrCreateDeviceFingerprint,
} from "../api/doctorAttendanceApi";
import { useToast } from "./ToastProvider";
import { Alert, Badge, Button, Card } from "./ui";

const ATTENDANCE_SYNC_EVENT = "mediflow:attendance-updated";

function formatServerTime(iso) {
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

function dutyBadgeStatus(status) {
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

function dutyLabelForStatus(status) {
  switch (String(status || "").toUpperCase()) {
    case "PRESENT":
      return "On Duty";
    case "LATE":
      return "Late - On Duty";
    case "CHECKED_OUT":
      return "Duty Completed";
    case "ON_LEAVE":
      return "On Leave";
    default:
      return "Off Duty";
  }
}

export default function DoctorAttendanceCard() {
  const { showToast } = useToast();
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkinPin, setCheckinPin] = useState("");
  const [coords, setCoords] = useState({ latitude: null, longitude: null });
  const [geoStatus, setGeoStatus] = useState("");
  const [error, setError] = useState("");

  const loadStatus = useCallback(async () => {
    try {
      const res = await getMyAttendanceStatus();
      setStatusData(res);
    } catch (err) {
      setError(err.message || "Could not load duty attendance status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getMyAttendanceStatus()
      .then((res) => {
        if (active) setStatusData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load duty attendance status");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const handleSync = (event) => {
      if (event?.detail) {
        setStatusData(event.detail);
      } else {
        loadStatus();
      }
    };
    window.addEventListener(ATTENDANCE_SYNC_EVENT, handleSync);
    return () => {
      active = false;
      window.removeEventListener(ATTENDANCE_SYNC_EVENT, handleSync);
    };
  }, [loadStatus]);

  function broadcastUpdate(updated) {
    window.dispatchEvent(new CustomEvent(ATTENDANCE_SYNC_EVENT, { detail: updated }));
  }

  function captureLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("Browser geolocation is not available.");
      return;
    }
    setGeoStatus("Capturing clinic coordinates...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        setGeoStatus(
          `Captured (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        );
      },
      () => {
        setGeoStatus("Location access denied or unavailable.");
      },
      { timeout: 6000, maximumAge: 60000 }
    );
  }

  async function handlePunchIn() {
    setError("");
    setSubmitting(true);
    try {
      const updated = await doctorPunchIn({
        latitude: coords.latitude,
        longitude: coords.longitude,
        deviceFingerprint: getOrCreateDeviceFingerprint(),
        checkinPin: checkinPin.trim() || null,
      });
      setStatusData(updated);
      broadcastUpdate(updated);
      setCheckinPin("");
      showToast({
        variant: updated.flagged ? "warning" : "success",
        title: `Punch In Recorded (${updated.dutyStatusLabel || updated.status})`,
        message: updated.flagged
          ? `Recorded with integrity flag: ${updated.flagReason}`
          : "Server-verified clinical duty Punch In completed.",
      });
    } catch (err) {
      const msg = err.message || "Punch In rejected by clinic attendance policy";
      setError(msg);
      showToast({ variant: "error", title: "Punch In Rejected", message: msg });
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePunchOut() {
    setError("");
    setSubmitting(true);
    try {
      const updated = await doctorPunchOut({
        latitude: coords.latitude,
        longitude: coords.longitude,
        deviceFingerprint: getOrCreateDeviceFingerprint(),
      });
      setStatusData(updated);
      broadcastUpdate(updated);
      showToast({
        variant: "success",
        title: "Punch Out Recorded",
        message: `Duty completed (${formatDuration(updated.dutyDurationMinutes)} logged).`,
      });
    } catch (err) {
      const msg = err.message || "Punch Out failed";
      setError(msg);
      showToast({ variant: "error", title: "Punch Out Rejected", message: msg });
    } finally {
      setSubmitting(false);
    }
  }

  const currentStatus = String(statusData?.status || "ABSENT").toUpperCase();
  const canPunchIn = currentStatus === "ABSENT" || currentStatus === "ON_LEAVE";
  const canPunchOut = currentStatus === "PRESENT" || currentStatus === "LATE";
  const badgeText = statusData?.dutyStatusLabel || dutyLabelForStatus(currentStatus);

  return (
    <Card
      title="Clinical Duty Attendance (Punch In / Punch Out)"
      icon="doctor"
      actions={<Badge status={dutyBadgeStatus(currentStatus)} label={badgeText} />}
    >
      {loading ? (
        <div className="muted">Loading clinical duty status...</div>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          <p className="muted" style={{ margin: 0 }}>
            Signing into MediFlow does not start duty attendance. Use <strong>Punch In</strong> at
            shift start ({statusData?.shiftStart || "09:00"} – {statusData?.shiftEnd || "18:00"},{" "}
            {statusData?.lateGraceMinutes ?? 15}m grace) and <strong>Punch Out</strong> when leaving
            duty. All timestamps, IP, and device metadata are server-verified.
          </p>

          {error && (
            <Alert variant="error" onDismiss={() => setError("")}>
              {error}
            </Alert>
          )}

          {statusData?.flagged && statusData?.flagReason && (
            <Alert variant="warning">
              <strong>Attendance Flagged:</strong> {statusData.flagReason}
            </Alert>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
              gap: "10px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "10px 12px",
            }}
          >
            <div>
              <div className="muted small">Punch In Time</div>
              <strong>{formatServerTime(statusData?.checkInAt)}</strong>
            </div>
            <div>
              <div className="muted small">Punch Out Time</div>
              <strong>{formatServerTime(statusData?.checkOutAt)}</strong>
            </div>
            <div>
              <div className="muted small">Duty Duration</div>
              <strong>{formatDuration(statusData?.dutyDurationMinutes)}</strong>
            </div>
            <div>
              <div className="muted small">Verification</div>
              <strong>{statusData?.verificationMethod || "Pending"}</strong>
            </div>
          </div>

          <div className="inline-actions" style={{ flexWrap: "wrap", alignItems: "flex-end" }}>
            {statusData?.pinRequired && canPunchIn && (
              <label style={{ minWidth: "170px" }}>
                Clinic Desk Check-In PIN *
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={checkinPin}
                  onChange={(e) => setCheckinPin(e.target.value)}
                  placeholder="6-digit clinic PIN"
                />
              </label>
            )}

            <Button type="button" variant="secondary" size="sm" onClick={captureLocation}>
              Capture Location
            </Button>

            {canPunchIn && (
              <Button
                type="button"
                variant="primary"
                loading={submitting}
                loadingText="Punching In..."
                onClick={handlePunchIn}
              >
                Punch In
              </Button>
            )}

            {canPunchOut && (
              <Button
                type="button"
                variant="secondary"
                loading={submitting}
                loadingText="Punching Out..."
                onClick={handlePunchOut}
              >
                Punch Out
              </Button>
            )}

            {currentStatus === "CHECKED_OUT" && (
              <Button type="button" variant="secondary" disabled>
                Duty Completed Today
              </Button>
            )}
          </div>

          {geoStatus && <div className="muted small">{geoStatus}</div>}

          {Array.isArray(statusData?.recentHistory) && statusData.recentHistory.length > 0 && (
            <div style={{ marginTop: "4px" }}>
              <div className="muted small" style={{ fontWeight: 600, marginBottom: "6px" }}>
                Recent 7-Day Duty Log
              </div>
              <div style={{ display: "grid", gap: "6px" }}>
                {statusData.recentHistory.map((item) => (
                  <div
                    key={item.attendanceDate}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "8px",
                      padding: "8px 10px",
                      background: "#ffffff",
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      fontSize: "0.84rem",
                    }}
                  >
                    <strong>{item.attendanceDate}</strong>
                    <span className="muted">
                      In: {formatServerTime(item.checkInAt)} &middot; Out:{" "}
                      {formatServerTime(item.checkOutAt)} &middot;{" "}
                      {formatDuration(item.dutyDurationMinutes)}
                    </span>
                    <Badge
                      status={dutyBadgeStatus(item.status)}
                      label={dutyLabelForStatus(item.status)}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
