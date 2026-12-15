export default function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  loadingText = "Saving...",
  disabled = false,
  type = "button",
  className = "",
  ...rest
}) {
  const variantClass = `btn-${variant}`;
  const sizeClass = size === "sm" ? "btn-sm" : "";
  const classes = ["btn", variantClass, sizeClass, className].filter(Boolean).join(" ");

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? loadingText : children}
    </button>
  );
}
