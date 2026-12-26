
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

  const changed = activeId !== id;

  activeId = id;

  if(changed){
    window.dispatchEvent(new Event("nuurmart:meta-ready"));
  }
}

export function stopPixel() {

  setConsentCookie(false);

  if (activeId && window.fbq) {
    window.fbq("consent", "revoke");
  }

  activeId = "";
  lastPage = "";
}

function sendServerEvent(eventName, eventId, details) {

  if (!activeId) return;

  const body = {

    eventName,
    eventId,

    pixelId: activeId,

    path: window.location.pathname,

    ...details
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
  details = {}
) {

  if (!activeId) return false;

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

  sendServerEvent(event, eventId, details);

  return true;
}

export function trackPageView(path) {

  if (!activeId || lastPage === path) return;

  lastPage = path;

  trackMeta("PageView");
}


function validProductId(value){

  return /^[a-f0-9]{24}$/i.test(String(value || ""));

}

export function trackProduct(
  event,
  product,
  quantity=1,
  variantId=""
){

  if(
    !activeId ||
    !product ||
    product.demo ||
    !validProductId(product._id)
  ){
    return false;
  }

  if(
    !Number.isInteger(quantity) ||
    quantity<1 ||
    quantity>100
  ){
    return false;
  }

  const variant=variantId
    ? product.variants?.find(
        item=>String(item._id)===String(variantId)
      )
    : null;

  if(variantId && !variant) return false;

  if(
    event==="AddToCart" &&
    product.variants?.length &&
    !variant
  ){
    return false;
  }

  const selected=variant || product;

  const price=Number(
    selected.salePrice ?? selected.regularPrice
  );

  if(!Number.isFinite(price) || price<0){
    return false;
  }

  const minor=Math.round(price*100);

  if(!Number.isSafeInteger(minor*quantity)){
    return false;
  }

  const id=String(product._id);

  return trackMeta(event,{

    content_ids:[id],
    content_name:product.name,
    content_type:"product",

    contents:[{
      id,
      quantity,
      item_price:minor/100
    }],

    num_items:quantity,
    currency:"BDT",
    value:minor*quantity/100

  },{
    productId:id,
    quantity,
    ...(variantId
      ? {variantId:String(variantId)}
      : {})
  });

}

export function trackCheckout(quote){

  if(
    !activeId ||
    !Array.isArray(quote?.items) ||
    !quote.items.length
  ){
    return false;
  }

  const items=[];
  const contents=[];

  let totalMinor=0;
  let totalQuantity=0;

  for(const item of quote.items){

    const id=String(item.productId || "");
    const quantity=item.quantity;
    const priceMinor=item.unitPriceMinor;

    if(
      !validProductId(id) ||
      !Number.isInteger(quantity) ||
      quantity<1 ||
      !Number.isSafeInteger(priceMinor) ||
      priceMinor<0
    ){
      return false;
    }

    const variantId=item.variantId
      ? String(item.variantId)
      : "";

    if(variantId && !validProductId(variantId)){
      return false;
    }

    items.push({
      productId:id,
      quantity,
      ...(variantId?{variantId}:{})
    });

    contents.push({
      id,
      quantity,
      item_price:priceMinor/100
    });

    totalMinor+=priceMinor*quantity;
    totalQuantity+=quantity;

  }

  if(
    !Number.isSafeInteger(totalMinor) ||
    totalMinor!==quote.subtotalMinor ||
    totalQuantity>100
  ){
    return false;
  }

  return trackMeta("InitiateCheckout",{

    content_type:"product",
    content_ids:[...new Set(contents.map(item=>item.id))],
    contents,
    num_items:totalQuantity,
    value:totalMinor/100,
    currency:"BDT"

  },{items});

}


const observedPurchases=new Set();

export function trackPurchase(order){

  const tracking=order?.purchaseTracking;

  if(
    !activeId ||
    !window.fbq ||
    !tracking ||
    tracking.pixelId!==activeId ||
    !/^nm-[a-f0-9]{64}$/.test(tracking.eventId || "") ||
    tracking.customData?.currency!=="BDT" ||
    !Number.isFinite(tracking.customData?.value) ||
    tracking.customData.value<0 ||
    !Array.isArray(tracking.customData.contents) ||
    !tracking.customData.contents.length ||
    !Number.isFinite(tracking.eventTime) ||
    Date.now()/1000-tracking.eventTime>86400
  ){
    return false;
  }

  const id=tracking.eventId;

  const key="nuurmart_purchase_"+id;

  if(observedPurchases.has(id)){
    return true;
  }

  try{

    if(localStorage.getItem(key)){
      observedPurchases.add(id);
      return true;
    }

  }catch{
    // In-memory protection remains available.
  }

  observedPurchases.add(id);

  try{

    window.fbq(
      "trackSingle",
      activeId,
      "Purchase",
      tracking.customData,
      {eventID:id}
    );

  }catch{

    observedPurchases.delete(id);

    return false;

  }

  try{

    localStorage.setItem(key,String(Date.now()));

    // Remove expired deduplication markers.

    for(let i=localStorage.length-1;i>=0;i--){

      const stored=localStorage.key(i);

      if(
        stored?.startsWith("nuurmart_purchase_") &&
        Date.now()-Number(localStorage.getItem(stored))
          >7*86400000
      ){

        localStorage.removeItem(stored);

      }

    }

  }catch{
    // Purchase tracking must not block the checkout interface.
  }

  // Server Purchase is sent by the confirmed order API.
  // Never send a second server event through the browser endpoint.

  return true;

}
