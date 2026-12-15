import { useId } from "react";

export default function FormField({
  id: idProp,
  label,
  required = false,
  hint = "",
  error = "",
  children,
  className = "",
}) {
  const autoId = useId();
  const fieldId = idProp || `field-${autoId}`;
  const errorId = error ? `${fieldId}-error` : undefined;

  return (
    <div className={["field", error ? "field--error" : "", className].filter(Boolean).join(" ")}>
      {label && (
        <label htmlFor={fieldId}>
          <span>{label}</span>
          {required && (
            <span className="field-required" aria-hidden="true">
              {" "}*
            </span>
          )}
        </label>
      )}
      {typeof children === "function"
        ? children({ id: fieldId, "aria-invalid": Boolean(error) || undefined, "aria-describedby": errorId })
        : children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
