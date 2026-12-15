import SkeletonLoader from "../SkeletonLoader";
import EmptyState from "./EmptyState";

export default function DataTable({
  columns = [],
  rows = [],
  rowKey = (row) => row.id,
  loading = false,
  emptyTitle = "No records found.",
  emptyDescription = "",
  emptyAction = null,
  skeletonRows = 4,
}) {
  if (loading) {
    return <SkeletonLoader variant="table-rows" rows={skeletonRows} columns={columns.length || 4} />;
  }

  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className="table-responsive" tabIndex={0}>
      <table className="data-table data-table--sticky">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} style={col.align ? { textAlign: col.align } : undefined}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const key = typeof rowKey === "function" ? rowKey(row, idx) : row[rowKey];
            return (
              <tr key={key}>
                {columns.map((col) => (
                  <td key={col.key} style={col.align ? { textAlign: col.align } : undefined}>
                    {col.render ? col.render(row) : row[col.key] ?? "—"}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
