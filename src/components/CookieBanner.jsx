import { useState } from "react";

const COOKIE_CONSENT_KEY = "mediflow_cookie_consent";

function hasStoredConsent() {
  try {
    return Boolean(localStorage.getItem(COOKIE_CONSENT_KEY));
  } catch {
    return false;
  }
}

export default function CookieBanner() {
  const [dismissed, setDismissed] = useState(() => hasStoredConsent());

  if (dismissed) {
    return null;
  }

  function handleConsent(choice) {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, choice);
    } catch {
      // Ignore storage errors and still hide for this session
    }
    setDismissed(true);
  }

  return (
    <aside className="cookie-banner" role="dialog" aria-label="Storage Notice">
      <p className="cookie-banner-text">
        MediFlow uses essential storage to keep your clinical session secure.
      </p>
      <div className="cookie-banner-actions">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => handleConsent("essential")}
        >
          Essential Only
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => handleConsent("accepted")}
        >
          Accept
        </button>
      </div>
    </aside>
  );
}
