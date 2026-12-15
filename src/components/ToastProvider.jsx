import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const ToastContext = createContext(null);

const VALID_VARIANTS = new Set(["success", "info", "warning", "error"]);
const MAX_VISIBLE_TOASTS = 5;

function ToastIcon({ variant }) {
  if (variant === "success") {
    return (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M6 10.3l2.6 2.7L14.5 7"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (variant === "warning") {
    return (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M10 6.2v4.6M10 13.8h.01"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (variant === "error") {
    return (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M7 7l6 6M13 7l-6 6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 9.2v4.6M10 6.2h.01"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idCounterRef = useRef(0);
  const timersRef = useRef(new Map());

  const clearTimer = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id) => {
      clearTimer(id);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    },
    [clearTimer]
  );

  const showToast = useCallback(
    ({ title, message = "", variant = "success", duration = 3800 } = {}) => {
      if (!title && !message) return null;

      const normalizedVariant = VALID_VARIANTS.has(variant) ? variant : "info";
      idCounterRef.current += 1;
      const id = `toast-${Date.now()}-${idCounterRef.current}`;

      setToasts((prev) => {
        const next = [
          ...prev,
          {
            id,
            title: title || "",
            message: message || "",
            variant: normalizedVariant,
          },
        ];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const evicted = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          evicted.forEach((item) => clearTimer(item.id));
          return next.slice(-MAX_VISIBLE_TOASTS);
        }
        return next;
      });

      const ms = Number(duration);
      if (Number.isFinite(ms) && ms > 0) {
        const timer = window.setTimeout(() => {
          dismissToast(id);
        }, ms);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [clearTimer, dismissToast]
  );

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      activeTimers.forEach((timer) => window.clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-viewport" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast--${toast.variant}`}
            role={toast.variant === "error" || toast.variant === "warning" ? "alert" : "status"}
          >
            <span className="toast__accent" aria-hidden="true" />
            <span className="toast__icon" aria-hidden="true">
              <ToastIcon variant={toast.variant} />
            </span>
            <div className="toast__body">
              {toast.title && <div className="toast__title">{toast.title}</div>}
              {toast.message && <div className="toast__message">{toast.message}</div>}
            </div>
            <button
              type="button"
              className="toast__close"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(toast.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return ctx;
}
