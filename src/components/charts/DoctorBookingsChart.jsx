import { Badge, Card, DataTable } from "../ui";

export default function DoctorBookingsChart({ data, selectedDate, onDateChange, loading }) {
  const doctors = Array.isArray(data?.doctors) ? data.doctors : [];
  const maxBookings =
    doctors.length > 0 ? Math.max(...doctors.map((d) => Number(d.totalBookings || 0)), 1) : 1;

  const columns = [
    {
      key: "doctorName",
      label: "Doctor",
      render: (d) => (
        <div>
          <strong>{d.doctorName}</strong>
          <div className="muted small">{d.specialization || "General"}</div>
        </div>
      ),
    },
    {
      key: "totalBookings",
      label: "Total Bookings",
      render: (d) => <strong>{d.totalBookings}</strong>,
    },
    {
      key: "completedCount",
      label: "Completed",
      render: (d) => d.completedCount ?? 0,
    },
    {
      key: "activeCount",
      label: "Active",
      render: (d) => d.activeCount ?? 0,
    },
    {
      key: "cancelledCount",
      label: "Cancelled",
      render: (d) =>
        d.cancelledCount > 0 ? (
          <Badge status="CANCELLED" label={`${d.cancelledCount}`} />
        ) : (
          <span className="muted">0</span>
        ),
    },
    {
      key: "cancellationRatePercent",
      label: "Cancel Rate",
      render: (d) => `${d.cancellationRatePercent ?? 0}%`,
    },
  ];

  return (
    <Card
      title="Bookings & Cancellations per Doctor"
      icon="doctor"
      actions={
        <div className="inline-actions" style={{ flexWrap: "wrap" }}>
          <label className="muted small" htmlFor="doctor-bookings-date">
            Date:
          </label>
          <input
            id="doctor-bookings-date"
            type="date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            aria-label="Doctor bookings date"
          />
          <Badge
            status="TEAL"
            label={`Total: ${data?.totalBookings ?? 0} | Cancelled: ${data?.totalCancelled ?? 0}`}
          />
        </div>
      }
    >
      {loading ? (
        <div className="muted" style={{ padding: "1.5rem 0", textAlign: "center" }}>
          Loading doctor booking metrics...
        </div>
      ) : doctors.length === 0 ? (
        <div className="empty-state">No active doctors found.</div>
      ) : (
        <div style={{ display: "grid", gap: "18px" }}>
          <div style={{ display: "grid", gap: "10px" }}>
            <div style={{ display: "flex", gap: "16px", fontSize: "0.8rem", color: "#475569" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <span
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "2px",
                    background: "#0f766e",
                    display: "inline-block",
                  }}
                />
                Total Bookings
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <span
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "2px",
                    background: "#dc2626",
                    display: "inline-block",
                  }}
                />
                Cancelled
              </span>
            </div>

            {doctors.map((d) => {
              const totalPct = (Number(d.totalBookings || 0) / maxBookings) * 100;
              const cancelPct = (Number(d.cancelledCount || 0) / maxBookings) * 100;
              return (
                <div key={d.doctorId} style={{ display: "grid", gap: "4px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "0.84rem",
                    }}
                  >
                    <strong>{d.doctorName}</strong>
                    <span className="muted small">
                      {d.totalBookings} total &middot; {d.cancelledCount} cancelled
                    </span>
                  </div>
                  <div style={{ display: "grid", gap: "3px" }}>
                    <div
                      style={{
                        height: "8px",
                        background: "#f1f5f9",
                        borderRadius: "999px",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.max(d.totalBookings > 0 ? 4 : 0, totalPct)}%`,
                          height: "100%",
                          background: "#0f766e",
                          borderRadius: "999px",
                        }}
                      />
                    </div>
                    <div
                      style={{
                        height: "6px",
                        background: "#f1f5f9",
                        borderRadius: "999px",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.max(d.cancelledCount > 0 ? 4 : 0, cancelPct)}%`,
                          height: "100%",
                          background: "#dc2626",
                          borderRadius: "999px",
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <DataTable
            rows={doctors}
            columns={columns}
            rowKey={(d) => d.doctorId}
            emptyTitle="No bookings for selected date."
          />
        </div>
      )}
    </Card>
  );
}
