import { useEffect, useState } from "react";

import {
  isMetaTrackingAllowed,
  initializePixel,
  stopPixel,
  trackPageView
} from "../utils/metaPixel";

const consentKey = "nuurmart_marketing_consent_v1";

function getConsent() {
  try {
    return localStorage.getItem(consentKey) || "";
  } catch {
    return "";
  }
}

export default function MetaTracking({
  settings,
  route
}) {
  const [consent, setConsent] =
    useState(getConsent);

  const [preferences, setPreferences] =
    useState(false);

  const id = String(
    settings?.metaPixelId || ""
  ).trim();

  const enabled =
    isMetaTrackingAllowed() &&
    settings?.metaPixelEnabled === true &&
    /^[0-9]{5,25}$/.test(id);

  useEffect(() => {
    if (!enabled || consent !== "accepted") {
      stopPixel();
      return;
    }

    initializePixel(id);
    trackPageView(window.location.pathname);

  }, [enabled, id, consent, route]);

  function updateConsent(value) {
    try {
      localStorage.setItem(consentKey, value);
    } catch {
      // Allow in-memory preference.
    }

    if (value === "rejected") {
      stopPixel();
    }

    setConsent(value);
    setPreferences(false);
  }

  if (!enabled) return null;

  return (
    <>
      {(!consent || preferences) && (
        <section className="nm-cookie-banner"
          aria-label="Marketing cookie preferences">

          <strong>Cookie Preferences</strong>

          <p>
            Allow marketing tracking to help us measure
            advertisements and improve relevant offers.
            You can decline without affecting shopping.
          </p>

          <div>
            <button onClick={() =>
              updateConsent("rejected")
            }>
              Decline
            </button>

            <button className="nm-cookie-accept"
              onClick={() =>
                updateConsent("accepted")
              }>
              Accept Marketing
            </button>
          </div>

        </section>
      )}

      {consent && (
        <div className="nm-cookie-settings">
          <button onClick={() =>
            setPreferences(value => !value)
          }>
            Cookie Preferences
          </button>
        </div>
      )}
    </>
  );
}
