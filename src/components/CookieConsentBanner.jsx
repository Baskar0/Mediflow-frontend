import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const COOKIE_CONSENT_KEY = "mediflow_cookie_consent";
const OPEN_COOKIE_EVENT = "mediflow:open-cookie-settings";

function readStoredPreferences() {
  try {
    const raw = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    if (raw === "essential") {
      return { essential: true, preferences: false };
    }
    if (raw === "accepted") {
      return { essential: true, preferences: true };
    }
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return {
        essential: true,
        preferences: Boolean(parsed.preferences),
      };
    }
    return { essential: true, preferences: false };
  } catch {
    return null;
  }
}

export default function CookieConsentBanner() {
  const [storedPrefs, setStoredPrefs] = useState(() => readStoredPreferences());
  const [isOpen, setIsOpen] = useState(() => !readStoredPreferences());
  const [customizing, setCustomizing] = useState(false);
  const [optionalPrefs, setOptionalPrefs] = useState(() => Boolean(storedPrefs?.preferences));

  useEffect(() => {
    function handleOpenRequest() {
      const latest = readStoredPreferences();
      setStoredPrefs(latest);
      setOptionalPrefs(Boolean(latest?.preferences));
      setCustomizing(true);
      setIsOpen(true);
    }

    window.addEventListener(OPEN_COOKIE_EVENT, handleOpenRequest);
    return () => window.removeEventListener(OPEN_COOKIE_EVENT, handleOpenRequest);
  }, []);

  function saveConsent(preferencesEnabled) {
    const payload = {
      essential: true,
      preferences: Boolean(preferencesEnabled),
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage failures in restricted browsing contexts
    }
    setStoredPrefs(payload);
    setOptionalPrefs(payload.preferences);
    setCustomizing(false);
    setIsOpen(false);
  }

  if (!isOpen) {
    return null;
  }

  return (
    <aside
      className="cookie-consent-card"
      role="dialog"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-desc"
    >
      <div className="cookie-consent-card__header">
        <div>
          <h2 id="cookie-consent-title" className="cookie-consent-card__title">
            We value your privacy
          </h2>
          <p id="cookie-consent-desc" className="cookie-consent-card__desc">
            MediFlow uses essential storage to keep your clinical session secure and remember
            interface preferences. Read our{" "}
            <Link to="/privacy" className="cookie-consent-card__link">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
        {storedPrefs && (
          <button
            type="button"
            className="cookie-consent-card__close"
            aria-label="Close cookie preferences"
            onClick={() => {
              setCustomizing(false);
              setIsOpen(false);
            }}
          >
            &times;
          </button>
        )}
      </div>

      {customizing && (
        <div className="cookie-consent-prefs">
          <div className="cookie-pref-row">
            <div className="cookie-pref-row__info">
              <div className="cookie-pref-row__title-row">
                <span className="cookie-pref-row__title">Essential session storage</span>
                <span className="pill pill-teal">Always Active</span>
              </div>
              <p className="cookie-pref-row__desc">
                Required for authentication tokens, role verification, and clinic workflow state.
              </p>
            </div>
            <input
              type="checkbox"
              checked
              disabled
              aria-label="Essential session storage always active"
              className="cookie-pref-checkbox"
            />
          </div>

          <label className="cookie-pref-row cookie-pref-row--interactive" htmlFor="cookie-pref-ui">
            <div className="cookie-pref-row__info">
              <div className="cookie-pref-row__title">Optional UI preferences</div>
              <p className="cookie-pref-row__desc">
                Remembers interface layout hints and convenience preferences in this browser.
              </p>
            </div>
            <input
              id="cookie-pref-ui"
              type="checkbox"
              checked={optionalPrefs}
              onChange={(e) => setOptionalPrefs(e.target.checked)}
              className="cookie-pref-checkbox"
            />
          </label>
        </div>
      )}

      <div className="cookie-consent-actions">
        {!customizing ? (
          <>
            <button
              type="button"
              className="btn btn-ghost btn-sm cookie-btn-customize"
              onClick={() => setCustomizing(true)}
            >
              Customize
            </button>
            <div className="cookie-consent-actions__right">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => saveConsent(false)}
              >
                Reject All
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => saveConsent(true)}
              >
                Accept All
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-ghost btn-sm cookie-btn-customize"
              onClick={() => setCustomizing(false)}
            >
              Back
            </button>
            <div className="cookie-consent-actions__right">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => saveConsent(false)}
              >
                Reject All
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => saveConsent(optionalPrefs)}
              >
                Save Preferences
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
