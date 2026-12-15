import { useMemo, useState } from "react";

/**
 * Accessible searchable dropdown that replaces typed numeric ID inputs across clinical forms.
 */
export default function SearchableSelect({
  label,
  value,
  onChange,
  options = [],
  placeholder = "Select an option...",
  searchPlaceholder = "Type to filter...",
  emptyMessage = "No matching options",
  required = false,
  disabled = false,
  id,
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const text = `${opt.label || ""} ${opt.sublabel || ""} ${opt.value || ""}`.toLowerCase();
      return text.includes(q);
    });
  }, [options, query]);

  return (
    <label htmlFor={id}>
      {label}
      <div style={{ display: "grid", gap: "0.35rem" }}>
        {options.length > 5 && (
          <input
            type="text"
            value={query}
            disabled={disabled}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={`${label} search`}
            style={{ fontSize: "0.85rem", padding: "0.4rem 0.65rem" }}
          />
        )}
        <select
          id={id}
          required={required}
          disabled={disabled}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">
            {options.length === 0
              ? emptyMessage
              : filtered.length === 0
              ? emptyMessage
              : placeholder}
          </option>
          {filtered.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </label>
  );
}
