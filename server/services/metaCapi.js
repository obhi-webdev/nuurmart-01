import { decryptToken } from "./metaEncryption.js";

export async function sendMetaEvent(
  config,
  event,
  testEventCode = ""
) {
  if (!/^[0-9]{5,25}$/.test(config.pixelId)) {
    throw new Error("Invalid Pixel ID");
  }

  const accessToken = decryptToken(
    config.encryptedToken
  );

  const apiVersion = "v25.0";

  const endpoint =
    `https://graph.facebook.com/${apiVersion}/${config.pixelId}/events`;

  const body = {
    access_token: accessToken,
    data: [event]
  };

  if (testEventCode) {
    body.test_event_code = testEventCode;
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000)
  });

  const result = await response.json();

  return {
    success:
      response.ok &&
      Number(result.events_received) > 0,

    eventsReceived:
      Number(result.events_received || 0),

    errorCode:
      result.error?.code || null,

    errorSubcode:
      result.error?.error_subcode || null
  };
}
