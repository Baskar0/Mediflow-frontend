import { useCallback, useEffect, useState } from "react";
import {
  doctorPunchIn,
  doctorPunchOut,
  getMyAttendanceStatus,
  getOrCreateDeviceFingerprint,
} from "../api/doctorAttendanceApi";
import { useToast } from "./ToastProvider";
import { Badge, Button } from "./ui";

const ATTENDANCE_SYNC_EVENT = "mediflow:attendance-updated";

function dutyBadgeVariant(status) {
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

function defaultDutyLabel(status) {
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

export default function DoctorDutyToolbarControl() {
  const { showToast } = useToast();
  const [statusData, setStatusData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinValue, setPinValue] = useState("");
  const [pinError, setPinError] = useState("");

  const refreshStatus = useCallback(async () => {
    try {
      const res = await getMyAttendanceStatus();
      setStatusData(res);
    } catch {
      // Leave toolbar compact if doctor profile is absent
    }
  }, []);

  useEffect(() => {
    let active = true;
    getMyAttendanceStatus()
      .then((res) => {
        if (active) setStatusData(res);
      })
      .catch(() => {});

    const handleSync = (event) => {
      if (event?.detail) {
        setStatusData(event.detail);
      } else {
        refreshStatus();
      }
    };
    window.addEventListener(ATTENDANCE_SYNC_EVENT, handleSync);
    return () => {
      active = false;
      window.removeEventListener(ATTENDANCE_SYNC_EVENT, handleSync);
    };
  }, [refreshStatus]);

  function broadcastUpdate(updated) {
    window.dispatchEvent(new CustomEvent(ATTENDANCE_SYNC_EVENT, { detail: updated }));
  }

  function readOptionalCoords() {
    return new Promise((resolve) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        resolve({ latitude: null, longitude: null });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
          }),
        () => resolve({ latitude: null, longitude: null }),
        { timeout: 2500, maximumAge: 60000 }
      );
    });
  }

  async function executePunchIn(submittedPin) {
    setBusy(true);
    setPinError("");
    try {
      const coords = await readOptionalCoords();
      const updated = await doctorPunchIn({
        latitude: coords.latitude,
        longitude: coords.longitude,
        deviceFingerprint: getOrCreateDeviceFingerprint(),
        checkinPin: submittedPin || null,
      });
      setStatusData(updated);
      broadcastUpdate(updated);
      setPinModalOpen(false);
      setPinValue("");
      showToast({
        variant: updated.flagged ? "warning" : "success",
        title: `Punch In Recorded (${updated.dutyStatusLabel || updated.status})`,
        message: updated.flagged
          ? `Flagged for owner review: ${updated.flagReason}`
          : "Server-verified clinical duty started.",
      });
    } catch (err) {
      const msg = err.message || "Punch-in rejected by clinic attendance policy";
      if (pinModalOpen) {
        setPinError(msg);
      }
      showToast({ variant: "error", title: "Punch In Rejected", message: msg });
    } finally {
      setBusy(false);
    }
  }

  function handlePunchInClick() {
    if (statusData?.pinRequired) {
      setPinError("");
      setPinModalOpen(true);
      return;
    }
    executePunchIn(null);
  }

  async function handlePunchOut() {
    setBusy(true);
    try {
      const coords = await readOptionalCoords();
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
        message: "Clinical duty completed and duration logged on server.",
      });
    } catch (err) {
      showToast({
        variant: "error",
        title: "Punch Out Rejected",
        message: err.message || "Could not complete duty punch-out",
      });
    } finally {
      setBusy(false);
    }
  }

  if (!statusData) {
    return null;
  }

  const currentStatus = String(statusData.status || "ABSENT").toUpperCase();
  const canPunchIn = currentStatus === "ABSENT" || currentStatus === "ON_LEAVE";
  const canPunchOut = currentStatus === "PRESENT" || currentStatus === "LATE";
  const statusLabel = statusData.dutyStatusLabel || defaultDutyLabel(currentStatus);

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap", position: "relative" }}>
      <Badge status={dutyBadgeVariant(currentStatus)} label={statusLabel} />

      {canPunchIn && (
        <Button
          type="button"
          size="sm"
          variant="primary"
          loading={busy}
          loadingText="Punching In..."
          onClick={handlePunchInClick}
        >
          Punch In
        </Button>
      )}

      {canPunchOut && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={busy}
          loadingText="Punching Out..."
          onClick={handlePunchOut}
        >
          Punch Out
        </Button>
      )}

      {pinModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enter Clinic Desk PIN for Punch In"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 1200,
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executePunchIn(pinValue.trim());
            }}
            style={{
              width: "100%",
              maxWidth: "360px",
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "14px",
              padding: "18px",
              display: "grid",
              gap: "12px",
              boxShadow: "0 16px 40px rgba(15, 23, 42, 0.14)",
            }}
          >
            <div style={{ fontWeight: 700, color: "#0f172a" }}>Clinic Desk PIN Verification</div>
            <p className="muted small" style={{ margin: 0 }}>
              Enter the active clinic desk PIN displayed by administration to verify on-site Punch In.
            </p>
            {pinError && (
              <div
                style={{
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#991b1b",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  fontSize: "0.82rem",
                }}
              >
                {pinError}
              </div>
            )}
            <label>
              Desk PIN *
              <input
                type="text"
                inputMode="numeric"
                maxLength={16}
                required
                autoFocus
                value={pinValue}
                onChange={(e) => setPinValue(e.target.value)}
                placeholder="6-digit clinic PIN"
              />
            </label>
            <div className="inline-actions" style={{ justifyContent: "flex-end" }}>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setPinModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary" loading={busy} loadingText="Verifying...">
                Confirm Punch In
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
