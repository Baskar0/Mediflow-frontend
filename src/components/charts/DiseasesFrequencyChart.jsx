import { Card } from "../ui";

export default function DiseasesFrequencyChart({ data, period, loading }) {
  const items = Array.isArray(data?.items) ? data.items : [];
  const totalConsultations = data?.totalConsultations ?? 0;
  const maxCount = items.length > 0 ? Math.max(...items.map((it) => Number(it.count || 0)), 1) : 1;

  return (
    <Card
      title="Frequently Booked Diseases & Conditions"
      icon="consultation"
      actions={
        <span className="muted small" style={{ textTransform: "capitalize" }}>
          {period} &middot; {totalConsultations} consultations
        </span>
      }
    >
      {loading ? (
        <div className="muted" style={{ padding: "2rem 0", textAlign: "center" }}>
          Loading disease frequency chart...
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">No consultations recorded for this period.</div>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          {items.map((item, idx) => {
            const widthPct = Math.max(4, (Number(item.count || 0) / maxCount) * 100);
            return (
              <div key={`${item.disease}-${idx}`} style={{ display: "grid", gap: "5px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: "10px",
                    fontSize: "0.86rem",
                  }}
                >
                  <span style={{ fontWeight: 600, color: "#0f172a" }}>
                    {idx + 1}. {item.disease}
                  </span>
                  <span className="muted small" style={{ whiteSpace: "nowrap" }}>
                    <strong>{item.count}</strong> ({item.percentage}%)
                  </span>
                </div>
                <div
                  style={{
                    height: "10px",
                    background: "#f1f5f9",
                    borderRadius: "999px",
                    overflow: "hidden",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <div
                    style={{
                      width: `${widthPct}%`,
                      height: "100%",
                      background:
                        idx === 0 ? "#0f766e" : idx < 3 ? "#0d9488" : "#14b8a6",
                      borderRadius: "999px",
                      transition: "width 0.25s ease",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
