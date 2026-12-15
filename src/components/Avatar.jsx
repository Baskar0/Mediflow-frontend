function extractInitials(name) {
  const cleaned = String(name || "")
    .replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?)\s+/i, "")
    .trim();
  if (!cleaned) return "?";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

export default function Avatar({ name = "", tone = "auto", size = "sm" }) {
  const initials = extractInitials(name);
  let resolvedTone = tone;
  if (tone === "auto") {
    const code = initials.charCodeAt(0) || 0;
    resolvedTone = code % 2 === 0 ? "teal" : "slate";
  }

  return (
    <span
      className={`avatar avatar--${size} avatar--${resolvedTone}`}
      aria-hidden="true"
      title={name || undefined}
    >
      {initials}
    </span>
  );
}
