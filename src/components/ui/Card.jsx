import ActionCardHeader from "../ActionCardHeader";

export default function Card({
  title,
  icon = "calendar",
  actions,
  children,
  className = "",
  style,
}) {
  const classes = ["card", className].filter(Boolean).join(" ");

  return (
    <section className={classes} style={style}>
      {title && (
        <ActionCardHeader icon={icon} title={title}>
          {actions}
        </ActionCardHeader>
      )}
      {children}
    </section>
  );
}
