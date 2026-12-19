
export function isMetaTrackingAllowed() {

  const localhost = [
    "localhost",
    "127.0.0.1",
    "[::1]"
  ].includes(window.location.hostname);

  return import.meta.env.PROD || (
    localhost &&
    import.meta.env.DEV &&
    import.meta.env.VITE_META_TRACKING_DEV === "true"
  );
}

let activeId = "";
let lastPage = "";

const initializedIds = new Set();

function setConsentCookie(accepted) {

  const secure =
    window.location.protocol === "https:"
      ? "; Secure"
      : "";

  document.cookie =
    `nuurmart_marketing_consent=${accepted ? "accepted" : ""}` +
    `; Path=/; Max-Age=${accepted ? 15552000 : 0}` +
    `; SameSite=Lax${secure}`;
}

function createEventId() {

  if (typeof crypto.randomUUID === "function") {
    return `nm-${crypto.randomUUID()}`;
  }

  const bytes = crypto.getRandomValues(
    new Uint8Array(16)
  );

  return "nm-" + Array.from(bytes)
    .map(value => value.toString(16).padStart(2, "0"))
    .join("");
}

function loadPixel() {

  if (window.fbq) return;

  const fbq = function() {

    fbq.callMethod
      ? fbq.callMethod.apply(fbq, arguments)
      : fbq.queue.push(arguments);

  };

  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];

  window.fbq = fbq;
  window._fbq = fbq;

  const script = document.createElement("script");

  script.async = true;
  script.src =
    "https://connect.facebook.net/en_US/fbevents.js";

  document.head.appendChild(script);
}

export function initializePixel(id) {

  if (!isMetaTrackingAllowed()) return;

  if (!/^[0-9]{5,25}$/.test(id)) return;

  setConsentCookie(true);

  loadPixel();

  if (activeId !== id) {
    lastPage = "";
  }

  if (!initializedIds.has(id)) {

    window.fbq("set", "autoConfig", false, id);
    window.fbq("init", id);

    initializedIds.add(id);
  }

  window.fbq("consent", "grant");

  activeId = id;
}

export function stopPixel() {

  setConsentCookie(false);

  if (activeId && window.fbq) {
    window.fbq("consent", "revoke");
  }

  activeId = "";
  lastPage = "";
}

function sendServerEvent(eventName, eventId, productId) {

  if (!activeId) return;

  const body = {

    eventName,
    eventId,

    pixelId: activeId,

    path: window.location.pathname,

    ...(productId ? { productId } : {})
  };

  // Tracking interruptions must never block shopping.

  fetch("/api/store/marketing/meta/events", {

    method: "POST",

    credentials: "same-origin",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify(body),

    keepalive: true

  }).then(response => {

    if (import.meta.env.DEV) {

      console.info(
        "[Nuurmart CAPI]",
        eventName,
        "HTTP:",
        response.status
      );

    }

  }).catch(() => {

    if (import.meta.env.DEV) {
      console.warn(
        "[Nuurmart CAPI] Network request failed"
      );
    }

  });
}

export function trackMeta(
  event,
  params = {},
  productId
) {

  if (!activeId) return;

  const eventId = createEventId();

  try {

    if (window.fbq) {

      window.fbq(
        "trackSingle",
        activeId,
        event,
        params,
        { eventID: eventId }
      );
    }

  } catch {
    // Server tracking remains available.
  }

  sendServerEvent(event, eventId, productId);
}

export function trackPageView(path) {

  if (!activeId || lastPage === path) return;

  lastPage = path;

  trackMeta("PageView");
}

export function trackProduct(event, product) {

  if (!product || product.demo) return;

  const id = String(product._id || "");

  if (!/^[a-f0-9]{24}$/i.test(id)) return;

  const price = Number(
    product.salePrice ?? product.regularPrice
  );

  if (!Number.isFinite(price) || price < 0) {
    return;
  }

  trackMeta(event, {

    content_ids: [id],
    content_name: product.name,
    content_type: "product",

    contents: [{
      id,
      quantity: 1,
      item_price: price
    }],

    value: price,
    currency: "BDT"

  }, id);
}
