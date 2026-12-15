import { normalizeApiBaseUrl } from './urlHelper';

export function getApiBaseUrl() {
  const runtimeApiBase =
    typeof window !== 'undefined' && window.__MEDIFLOW_CONFIG__?.API_BASE_URL
      ? String(window.__MEDIFLOW_CONFIG__.API_BASE_URL).trim()
      : '';
  return normalizeApiBaseUrl(runtimeApiBase || import.meta.env.VITE_API_BASE_URL);
}
const AUTH_STORAGE_KEY = 'mediflow_auth';
const AUTH_NOTICE_KEY = 'mediflow_auth_notice';

let activeRequestCount = 0;
const loadingListeners = new Set();

function notifyLoadingListeners() {
  for (const listener of loadingListeners) {
    listener(activeRequestCount > 0);
  }
}

export function subscribeLoading(listener) {
  loadingListeners.add(listener);
  return () => {
    loadingListeners.delete(listener);
  };
}

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.token !== 'string' || !parsed.token.trim()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setStoredAuth(authData) {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData));
}

export function clearStoredAuth() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

export function setAuthNotice(message) {
  try {
    if (message) {
      sessionStorage.setItem(AUTH_NOTICE_KEY, message);
    }
  } catch {
    // Ignore storage failures
  }
}

export function consumeAuthNotice() {
  try {
    const msg = sessionStorage.getItem(AUTH_NOTICE_KEY) || '';
    if (msg) {
      sessionStorage.removeItem(AUTH_NOTICE_KEY);
    }
    return msg;
  } catch {
    return '';
  }
}

export class ApiError extends Error {
  constructor({ message, status, details = [], path = '', raw = null }) {
    super(message || `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.details = Array.isArray(details) ? details : [];
    this.path = path;
    this.raw = raw;
  }
}

function sanitizePlainErrorText(text) {
  if (!text || typeof text !== 'string') return '';
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('<') || /<\/?[a-z][\s\S]*>/i.test(trimmed)) {
    return '';
  }
  return trimmed.length > 240 ? `${trimmed.slice(0, 240)}...` : trimmed;
}

async function parseErrorBody(response) {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json().catch(() => null);
  }
  const text = await response.text().catch(() => '');
  const safeMessage = sanitizePlainErrorText(text);
  return safeMessage ? { message: safeMessage } : null;
}

function handleErrorResponse(response, data, endpoint, skipAuth) {
  const serverMessage =
    typeof data?.message === 'string' && data.message.trim() ? data.message.trim() : '';

  if (response.status === 401 && !skipAuth) {
    clearStoredAuth();
    setAuthNotice('Session expired. Please log in again.');
    if (window.location.pathname !== '/login') {
      window.location.assign('/login');
    }
    throw new ApiError({
      message: serverMessage || 'Session expired. Please log in again.',
      status: response.status,
      details: data?.details || [],
      path: data?.path || endpoint,
      raw: data,
    });
  }

  if (response.status === 403) {
    const message =
      serverMessage && serverMessage !== 'Access Denied'
        ? serverMessage
        : 'You do not have permission to perform this action.';
    throw new ApiError({
      message,
      status: response.status,
      details: data?.details || [],
      path: data?.path || endpoint,
      raw: data,
    });
  }

  throw new ApiError({
    message: serverMessage || data?.error || `Request failed (HTTP ${response.status})`,
    status: response.status,
    details: data?.details || [],
    path: data?.path || endpoint,
    raw: data,
  });
}

export async function apiRequest(endpoint, { method = 'GET', body, headers = {}, skipAuth = false } = {}) {
  const auth = getStoredAuth();
  const finalHeaders = { ...headers };

  if (!(body instanceof FormData) && body !== undefined && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  if (!skipAuth && auth?.token) {
    finalHeaders.Authorization = `Bearer ${auth.token}`;
  }

  activeRequestCount += 1;
  notifyLoadingListeners();
  try {
    const response = await fetch(`${getApiBaseUrl()}${endpoint}`, {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });

    if (!response.ok) {
      const data = await parseErrorBody(response);
      handleErrorResponse(response, data, endpoint, skipAuth);
    }

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return response.json().catch(() => null);
    }
    const text = await response.text().catch(() => '');
    return text ? { message: text } : null;
  } finally {
    activeRequestCount = Math.max(0, activeRequestCount - 1);
    notifyLoadingListeners();
  }
}

export async function downloadBlob(endpoint, { headers = {}, skipAuth = false } = {}) {
  const auth = getStoredAuth();
  const finalHeaders = { ...headers };

  if (!skipAuth && auth?.token) {
    finalHeaders.Authorization = `Bearer ${auth.token}`;
  }

  activeRequestCount += 1;
  notifyLoadingListeners();
  try {
    const response = await fetch(`${getApiBaseUrl()}${endpoint}`, {
      method: 'GET',
      headers: finalHeaders,
    });

    if (!response.ok) {
      const data = await parseErrorBody(response);
      handleErrorResponse(response, data, endpoint, skipAuth);
    }

    return response.blob();
  } finally {
    activeRequestCount = Math.max(0, activeRequestCount - 1);
    notifyLoadingListeners();
  }
}