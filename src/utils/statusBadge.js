export function getStatusPillClass(status) {
  const value = String(status || "").trim().toUpperCase();
  switch (value) {
    case "AVAILABLE":
    case "PAID":
    case "COMPLETED":
    case "ACTIVE":
    case "UPLOAD":
      return "pill pill-success";
    case "CHECKED_IN":
    case "IN_CONSULTATION":
    case "WEEKDAY":
    case "SHARE_GRANTED":
      return "pill pill-teal";
    case "BOOKED":
    case "PARTIAL":
    case "WEEKEND":
    case "DOWNLOAD":
      return "pill pill-info";
    case "UNPAID":
    case "SHARE_REVOKED":
      return "pill pill-warning";
    case "CANCELLED":
    case "REVOKED":
    case "DOWNLOAD_DENIED":
      return "pill pill-danger";
    default:
      return "pill";
  }
}
