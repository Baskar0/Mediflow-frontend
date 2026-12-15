import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getDoctors } from "../api/doctorsApi";
import { getQueueBoard } from "../api/queueApi";
import SearchableSelect from "../components/SearchableSelect";
import { Alert, Badge, Button, Card, EmptyState } from "../components/ui";

function formatVerifiedTime(instantValue) {
  if (!instantValue) return "—";
  const d = new Date(instantValue);
  return Number.isNaN(d.getTime()) ? String(instantValue) : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export default function WaitingBoardPage() {
  const boardRef = useRef(null);
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [error, setError] = useState("");

  const refreshBoard = useCallback(async (doctorId = selectedDoctorId) => {
    if (!doctorId) return;
    setError("");
    try {
      const data = await getQueueBoard(doctorId);
      setBoard(data);
    } catch (err) {
      setError(err.message || "Failed to refresh waiting room board");
    }
  }, [selectedDoctorId]);

  useEffect(() => {
    let active = true;
    getDoctors()
      .then(async (list) => {
        if (!active) return;
        const normalized = Array.isArray(list) ? list : [];
        setDoctors(normalized);
        if (normalized[0]) {
          const firstId = String(normalized[0].id);
          setSelectedDoctorId(firstId);
          const data = await getQueueBoard(firstId);
          if (active) setBoard(data);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load doctors");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedDoctorId) return undefined;
    const timer = window.setInterval(() => {
      refreshBoard(selectedDoctorId);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [selectedDoctorId, refreshBoard]);

  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  async function toggleFullscreen() {
    if (!boardRef.current) return;
    if (!document.fullscreenElement) {
      await boardRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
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

  const nextTokens = Array.isArray(board?.nextTokens) ? board.nextTokens.slice(0, 5) : [];

  return (
    <div
      ref={boardRef}
      className={`board-screen ${isFullscreen ? "board-screen--fullscreen" : ""}`}
    >
      <div className="page-header no-print">
        <div>
          <h1>Waiting Room Display Board</h1>
          <p className="muted">
            Privacy-safe live token display (no patient names). Auto-refreshes every 15 seconds.
          </p>
        </div>
        <div className="inline-actions">
          <div style={{ minWidth: "230px" }}>
            <SearchableSelect
              label="Doctor Board"
              value={selectedDoctorId}
              onChange={(val) => {
                setSelectedDoctorId(val);
                if (val) refreshBoard(val);
              }}
              options={doctorOptions}
              placeholder="Select doctor..."
              emptyMessage="No doctors found"
            />
          </div>
          <Button variant="secondary" size="sm" onClick={() => refreshBoard()} disabled={!selectedDoctorId}>
            Refresh
          </Button>
          <Button variant="primary" size="sm" onClick={toggleFullscreen}>
            {isFullscreen ? "Exit Full Screen" : "Full Screen"}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="error" onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Card title="Loading Waiting Room Board..." icon="doctor" />
      ) : (
        <>
          <div className="board-hero" aria-live="polite">
            <div className="board-hero__label">
              Now Serving — {board?.doctorName || "Clinic Doctor"}
            </div>
            <div className="board-hero__token">
              {board?.nowServingToken != null ? `#${board.nowServingToken}` : "Waiting"}
            </div>
            <div style={{ marginTop: "14px", display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
              <Badge
                status={board?.nowServingToken != null ? "ACTIVE" : "WAITING"}
                label={board?.nowServingToken != null ? "IN CONSULTATION" : "NO ACTIVE TOKEN"}
              />
              <span style={{ color: "#ccfbf1", fontSize: "0.9rem" }}>
                Last Verified: {formatVerifiedTime(board?.lastVerifiedAt)}
              </span>
            </div>
          </div>

          <Card title="Next 5 Tokens in Queue" icon="calendar">
            {nextTokens.length === 0 ? (
              <EmptyState
                title="No waiting tokens ahead"
                description="Patients checked in at the reception desk will appear here automatically by token number."
              />
            ) : (
              <div className="board-next-grid">
                {nextTokens.map((token, idx) => (
                  <div key={`${token}-${idx}`} className="board-next-pill">
                    <div className="muted" style={{ fontSize: "0.78rem", marginBottom: "6px" }}>
                      Up Next #{idx + 1}
                    </div>
                    <div className="board-next-pill__token">#{token}</div>
                    <div style={{ marginTop: "8px" }}>
                      <Badge status="CHECKED_IN" label="WAITING" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
