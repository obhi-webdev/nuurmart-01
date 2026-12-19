import { isIP } from "node:net";

function clientIP(req) {

  let ip = process.env.VERCEL === "1"
    ? req.get("x-vercel-forwarded-for")
    : req.ip;

  if (!ip) return "";

  ip = ip.trim().replace(/^::ffff:/i, "");

  if (!isIP(ip)) return "";

  if (
    ip === "::1" ||
    ip === "::" ||
    /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(ip) ||
    /^(fc|fd|fe80)/i.test(ip)
  ) {
    return "";
  }

  return ip;
}

export function buildMetaUserData(req) {

  const userData = {
    client_user_agent:
      String(req.get("user-agent") || "").slice(0, 1024)
  };

  const ip = clientIP(req);

  if (ip) {
    userData.client_ip_address = ip;
  }

  const fbp = req.cookies?._fbp;
  const fbc = req.cookies?._fbc;

  if (
    typeof fbp === "string" &&
    /^fb\.\d+\.\d{10,16}\.\d+$/.test(fbp) &&
    fbp.length <= 200
  ) {
    userData.fbp = fbp;
  }

  if (
    typeof fbc === "string" &&
    /^fb\.\d+\.\d{10,16}\.[A-Za-z0-9_-]+$/.test(fbc) &&
    fbc.length <= 500
  ) {
    userData.fbc = fbc;
  }

  return userData;
}

export function buildEventURL(origin, path) {

  if (
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    /[\\?#]/.test(path)
  ) {
    return null;
  }

  try {

    const url = new URL(path, origin);

    if (url.origin !== origin) return null;

    if (
      /^\/(?:admin|api)(?:\/|$)/i.test(url.pathname)
    ) {
      return null;
    }

    return url.origin + url.pathname;

  } catch {
    return null;
  }
}
