export function normalizeApiBaseUrl(rawValue) {
  const rawApiBase = String(rawValue || 'http://localhost:8080')
    .trim()
    .replace(/\/+$/, '');
  if (!rawApiBase) {
    return 'http://localhost:8080';
  }
  return rawApiBase.endsWith('/api')
    ? rawApiBase.slice(0, -4)
    : rawApiBase;
}
