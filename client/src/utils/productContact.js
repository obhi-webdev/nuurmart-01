export function normalizeContactNumber(value) {

  if (typeof value !== "string") return "";

  const raw = value.trim();

  if (!/^\+?[0-9\s().-]+$/.test(raw)) {
    return "";
  }

  let number = raw.replace(/[\s().-]/g, "");

  if (number.startsWith("+")) {
    number = number.slice(1);
  } else if (number.startsWith("00")) {
    number = number.slice(2);
  }

  if (/^01[3-9][0-9]{8}$/.test(number)) {
    number = "88" + number;
  }

  return /^[1-9][0-9]{7,14}$/.test(number)
    ? number
    : "";

}

export function normalizeWhatsApp(value) {

  const direct = normalizeContactNumber(value);

  if (direct) return direct;

  if (typeof value !== "string") return "";

  try {

    const url = new URL(value.trim());

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port
    ) return "";

    if (
      url.hostname === "wa.me" ||
      url.hostname === "www.wa.me"
    ) {

      const parts = url.pathname.split("/");

      if (
        parts.length === 3 &&
        parts[2] === ""
      ) parts.pop();

      if (
        parts.length !== 2 ||
        parts[0] !== "" ||
        !/^[0-9]+$/.test(parts[1])
      ) return "";

      return normalizeContactNumber(parts[1]);

    }

    if (
      [
        "api.whatsapp.com",
        "web.whatsapp.com"
      ].includes(url.hostname) &&
      ["/send", "/send/"].includes(url.pathname)
    ) {

      return normalizeContactNumber(
        url.searchParams.get("phone") || ""
      );

    }

  } catch {}

  return "";

}

export function getProductContact(settings, product) {

  const phone = normalizeContactNumber(settings?.phone);

  const whatsappProvided =
    typeof settings?.whatsapp === "string" &&
    Boolean(settings.whatsapp.trim());

  const whatsapp = whatsappProvided
    ? normalizeWhatsApp(settings.whatsapp)
    : phone;

  const message = [

    "Hello Nuurmart,",

    "I am interested in this product.",

    "Product: " + product.name,

    product.variant
      ? "Variation: " + product.variant
      : "",

    "Quantity: " + product.quantity,

    "Product Link: " + product.url

  ].filter(Boolean).join("\n");

  return {

    phone: phone
      ? "tel:+" + phone
      : "",

    whatsapp: whatsapp
      ? "https://wa.me/" + whatsapp
        + "?text=" + encodeURIComponent(message)
      : ""

  };

}
