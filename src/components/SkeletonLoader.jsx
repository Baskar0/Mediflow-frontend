export default function SkeletonLoader({
  variant = "card",
  count = 1,
  rows = 4,
  columns = 5,
  fields = 4,
}) {
  if (variant === "table-rows") {
    return (
      <div className="table-responsive" aria-busy="true" aria-label="Loading table data">
        <table className="data-table">
          <thead>
            <tr>
              {Array.from({ length: columns }).map((_, colIdx) => (
                <th key={colIdx}>
                  <span className="skeleton skeleton-th" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, rowIdx) => (
              <tr key={rowIdx}>
                {Array.from({ length: columns }).map((__, colIdx) => (
                  <td key={colIdx}>
                    <span
                      className={
                        colIdx === 0
                          ? "skeleton skeleton-cell skeleton-cell-short"
                          : "skeleton skeleton-cell"
                      }
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (variant === "form") {
    return (
      <div className="patient-form-grid" aria-busy="true" aria-label="Loading form">
        {Array.from({ length: fields }).map((_, idx) => (
          <div className="skeleton-field" key={idx}>
            <span className="skeleton skeleton-label" />
            <span className="skeleton skeleton-input" />
          </div>
        ))}
        <div className="form-actions">
          <span className="skeleton skeleton-button" />
        </div>
      </div>
    );
  }

  return (
    <div className="skeleton-card-grid" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, idx) => (
        <div className="card skeleton-card" key={idx}>
          <span className="skeleton skeleton-title" />
          <span className="skeleton skeleton-line" />
          <span className="skeleton skeleton-line skeleton-line-short" />
        </div>
      ))}
    </div>
  );
}
