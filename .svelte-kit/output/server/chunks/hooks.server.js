import { createHash } from "node:crypto";
function generateFingerprint(ip, userAgent) {
  const data = `${ip}:${userAgent}`;
  return createHash("sha256").update(data).digest("hex");
}
function getClientIP(event) {
  const request = event.request;
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  try {
    const platformIP = event.getClientAddress();
    if (platformIP) {
      return platformIP;
    }
  } catch {
  }
  const realIP = request.headers.get("x-real-ip");
  if (realIP) {
    return realIP.trim();
  }
  const cfConnectingIP = request.headers.get("cf-connecting-ip");
  if (cfConnectingIP) {
    return cfConnectingIP.trim();
  }
  return "unknown-ip";
}
const handle = async ({ event, resolve }) => {
  event.locals.user = null;
  event.locals.fingerprint = null;
  event.locals.ip = "unknown-ip";
  const ip = getClientIP(event);
  event.locals.ip = ip;
  const userAgent = event.request.headers.get("user-agent") || "unknown";
  event.locals.fingerprint = generateFingerprint(ip, userAgent);
  const response = await resolve(event);
  return response;
};
export {
  handle
};
