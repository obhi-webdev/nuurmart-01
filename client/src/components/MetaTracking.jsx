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

    const value = localStorage.getItem(consentKey);

    return ["accepted", "rejected"].includes(value)
      ? value
      : "";

  } catch {
    return "";
  }
}

export default function MetaTracking({
  settings,
  route,
  privacyPage = false
}) {

  const [consent, setConsent] = useState(getConsent);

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

  }, [enabled, id, consent, route, privacyPage]);

  useEffect(() => {

    function syncConsent(event) {

      if (
        event.key === consentKey ||
        event.key === null
      ) {

        const value = getConsent();

        if (value !== "accepted") {
          stopPixel();
        }

        setConsent(value);
      }
    }

    window.addEventListener("storage", syncConsent);

    return () => {
      window.removeEventListener("storage", syncConsent);
    };

  }, []);

  function updateConsent(value) {

    try {

      localStorage.setItem(
        consentKey,
        value
      );

    } catch {
      // Continue using the current tab preference.
    }

    if (value !== "accepted") {
      stopPixel();
    }

    setConsent(value);
  }

  if (!privacyPage && (!enabled || consent)) {
    return null;
  }

  return (
    <section
      id="marketing-preferences"
      className="nm-inline-marketing"
      aria-label="Marketing preferences"
    >

      <div>

        <strong>Marketing Preferences</strong>

        <p>
          Allow Meta Pixel and server-side tracking
          to help measure our advertisements.{" "}
          <a href="/privacy-policy">
            Privacy Policy
          </a>
        </p>

        {privacyPage && (
          <p role="status">

            Current preference:{" "}

            {consent === "accepted"
              ? "Marketing allowed"
              : consent === "rejected"
                ? "Marketing declined"
                : "Not selected"}

          </p>
        )}

      </div>

      <div className="nm-inline-marketing-actions">

        <button
          type="button"
          onClick={() => updateConsent("rejected")}
        >
          Decline
        </button>

        <button
          type="button"
          onClick={() => updateConsent("accepted")}
        >
          Allow Marketing
        </button>

      </div>

    </section>
  );
}
