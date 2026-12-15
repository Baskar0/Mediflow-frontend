export function normalizeApiBaseUrl(rawValue) {
  const rawApiBase = String(rawValue || '')
    .trim()
    .replace(/\/+$/, '');
  if (!rawApiBase) {
    return '';
  }
  return rawApiBase.endsWith('/api')
    ? rawApiBase.slice(0, -4)
    : rawApiBase;
}