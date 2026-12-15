import { useState } from "react";
import { Card } from "../ui";

const INR_FMT = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default function IncomeAnalyticsChart({ data, period, loading }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const series = Array.isArray(data?.series) ? data.series : [];
  const methods = Array.isArray(data?.methodBreakdown) ? data.methodBreakdown : [];
  const totalIncome = Number(data?.totalIncome || 0);
  const focusIncome = Number(data?.selectedDayIncome || 0);

  const width = 680;
  const height = 240;
  const padLeft = 56;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = series.map((pt) => Number(pt.amount || 0));
  const rawMax = values.length > 0 ? Math.max(...values) : 0;
  const maxVal = rawMax > 0 ? rawMax * 1.15 : 1000;

  const points = series.map((pt, idx) => {
    const step = series.length > 1 ? plotW / (series.length - 1) : plotW / 2;
    const x = series.length === 1 ? padLeft + plotW / 2 : padLeft + idx * step;
    const y = padTop + plotH - (Number(pt.amount || 0) / maxVal) * plotH;
    return { ...pt, x, y, numericAmount: Number(pt.amount || 0) };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : "";

  const activePoint = hoveredIdx !== null && points[hoveredIdx] ? points[hoveredIdx] : null;
  const focusLabel =
    period === "yearly" ? "Selected Year" : period === "monthly" ? "Selected Month" : "Selected Date";

  return (
    <Card
      title="Income Analytics"
      icon="billing"
      actions={
        <span className="muted small" style={{ textTransform: "capitalize" }}>
          {period} view &middot; {data?.totalPayments ?? 0} payments
        </span>
      }
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: "12px",
          marginBottom: "14px",
        }}
      >
        <div
          style={{
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "10px",
            padding: "10px 12px",
          }}
        >
          <div className="muted small">Period Total Income</div>
          <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a" }}>
            {INR_FMT.format(totalIncome)}
          </div>
        </div>
        <div
          style={{
            background: "#f0fdfa",
            border: "1px solid #ccfbf1",
            borderRadius: "10px",
            padding: "10px 12px",
          }}
        >
          <div className="muted small">{focusLabel} Income</div>
          <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f766e" }}>
            {INR_FMT.format(focusIncome)}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="muted" style={{ padding: "2rem 0", textAlign: "center" }}>
          Loading income chart...
        </div>
      ) : series.length === 0 ? (
        <div className="empty-state">No payment data recorded in this period.</div>
      ) : (
        <div style={{ position: "relative", width: "100%", overflowX: "auto" }}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: "100%", height: "auto", minWidth: "460px", display: "block" }}
            role="img"
            aria-label={`Income trend chart (${period})`}
          >
            <defs>
              <linearGradient id="incomeAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0f766e" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#0f766e" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padTop + plotH - ratio * plotH;
              const labelVal = Math.round(maxVal * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748b"
                  >
                    {labelVal >= 1000 ? `${(labelVal / 1000).toFixed(1)}k` : labelVal}
                  </text>
                </g>
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#incomeAreaFill)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#0f766e"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {points.map((pt, idx) => {
              const barW = Math.min(26, Math.max(10, plotW / Math.max(series.length * 1.8, 4)));
              const barH = Math.max(0, padTop + plotH - pt.y);
              const isHovered = hoveredIdx === idx;
              const showTick =
                series.length <= 12 || idx % 2 === 0 || idx === series.length - 1;
              return (
                <g
                  key={pt.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  style={{ cursor: "pointer" }}
                >
                  <rect
                    x={pt.x - barW / 2}
                    y={pt.y}
                    width={barW}
                    height={barH}
                    rx="3"
                    fill={isHovered ? "rgba(15, 118, 110, 0.35)" : "rgba(15, 118, 110, 0.14)"}
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 5 : 3.5}
                    fill={isHovered ? "#0d9488" : "#0f766e"}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                  {showTick && (
                    <text
                      x={pt.x}
                      y={height - 12}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#475569"
                    >
                      {pt.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {activePoint && (
            <div
              style={{
                marginTop: "6px",
                padding: "6px 10px",
                background: "#f8fafc",
                border: "1px solid #cbd5e1",
                borderRadius: "8px",
                fontSize: "0.82rem",
                color: "#0f172a",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <strong>{activePoint.label}</strong>
              <span>
                {INR_FMT.format(activePoint.numericAmount)} ({activePoint.count} payment
                {activePoint.count === 1 ? "" : "s"})
              </span>
            </div>
          )}
        </div>
      )}

      {methods.length > 0 && (
        <div style={{ marginTop: "14px", borderTop: "1px solid #e2e8f0", paddingTop: "12px" }}>
          <div className="muted small" style={{ marginBottom: "8px", fontWeight: 600 }}>
            Payment Method Breakdown
          </div>
          <div style={{ display: "grid", gap: "8px" }}>
            {methods.map((m) => {
              const amt = Number(m.amount || 0);
              const pct = totalIncome > 0 ? Math.min(100, (amt / totalIncome) * 100) : 0;
              return (
                <div key={m.method} style={{ display: "grid", gap: "4px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "0.82rem",
                    }}
                  >
                    <span>
                      <strong>{m.method}</strong> ({m.count})
                    </span>
                    <span>{INR_FMT.format(amt)}</span>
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
                        width: `${pct}%`,
                        height: "100%",
                        background: "#0f766e",
                        borderRadius: "999px",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
