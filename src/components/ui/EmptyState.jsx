export default function EmptyState({
  title = "No records found",
  description = "",
  action = null,
}) {
  return (
    <div className="empty-state-box" role="status">
      <div className="empty-state-box__icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M9 12h6M12 9v6" strokeLinecap="round" />
        </svg>
      </div>
      <div className="empty-state-box__title">{title}</div>
      {description && <p className="empty-state-box__desc">{description}</p>}
      {action && <div className="empty-state-box__action">{action}</div>}
    </div>
  );
}
