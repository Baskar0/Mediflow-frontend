import Badge from "./ui/Badge";

export default function StatusBadge({ status, label, tone, style }) {
  return <Badge status={status} label={label} tone={tone} style={style} />;
}
