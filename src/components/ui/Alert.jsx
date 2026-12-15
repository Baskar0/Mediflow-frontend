import { useState } from "react";

export default function Alert({
  variant = "error",
  children,
  dismissible = true,
  onDismiss,
  className = "",
}) {
  const [dismissed, setDismissed] = useState(false);

  if (!children || dismissed) {
    return null;
  }

  const toneClass = `alert-${variant}`;
  const classes = ["alert", toneClass, dismissible ? "alert--dismissible" : "", className]
    .filter(Boolean)
    .join(" ");

  function handleDismiss() {
    setDismissed(true);
    if (onDismiss) onDismiss();
  }

  return (
    <div className={classes} role={variant === "error" || variant === "warning" ? "alert" : "status"}>
      <div className="alert__content">{children}</div>
      {dismissible && (
        <button
          type="button"
          className="alert__close"
          aria-label="Dismiss alert"
          onClick={handleDismiss}
        >
          ×
        </button>
      )}
    </div>
  );
}
