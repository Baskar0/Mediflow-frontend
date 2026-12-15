function resolveBadgeTone(status) {
  const normalized = String(status || "").trim().toUpperCase();
  switch (normalized) {
    case "PAID":
    case "ACTIVE":
    case "COMPLETED":
    case "AVAILABLE":
    case "UPLOAD":
      return "success";
    case "PARTIAL":
    case "WAITING":
    case "CHECKED_IN":
    case "IN_CONSULTATION":
    case "PENDING":
    case "WARNING":
    case "SHARE_REVOKED":
      return "warning";
    case "UNPAID":
    case "CANCELLED":
    case "BLOCKED":
    case "NO_SHOW":
    case "LOW STOCK":
    case "LOW_STOCK":
    case "REVOKED":
    case "EXPIRED":
    case "DOWNLOAD_DENIED":
      return "danger";
    case "SCHEDULED":
    case "BOOKED":
    case "SHARE_GRANTED":
    case "TEAL":
      return "teal";
    case "DOWNLOAD":
    case "INFO":
      return "info";
    default:
      return "neutral";
  }
}

export default function Badge({ status, label, tone: toneOverride, style, className = "" }) {
  const displayLabel = label ?? status ?? "—";
  const tone = toneOverride || resolveBadgeTone(status ?? label);
  const classes = ["status-badge", `status-badge--${tone}`, className].filter(Boolean).join(" ");

  return (
    <span className={classes} style={style}>
      <span className="status-badge__dot" aria-hidden="true" />
      <span>{displayLabel}</span>
    </span>
  );
}
