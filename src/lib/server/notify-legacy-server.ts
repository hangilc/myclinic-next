import https from "https";
import http from "http";

const legacyServerUrl = process.env.MYCLINIC_LEGACY_SERVER;
const skipAuth = process.env.MYCLINIC_LEGACY_SERVER_SKIP_AUTH === "true";

function legacyGet(url: string): Promise<number> {
  const client = url.startsWith("https") ? https : http;
  const options = url.startsWith("https") ? { rejectUnauthorized: !skipAuth } : {};
  return new Promise((resolve, reject) => {
    client.get(url, options, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode ?? 0));
    }).on("error", reject);
  });
}

export async function notifyLegacyServer(): Promise<void> {
  // Notify this server to broadcast new app events via SSE
  fetch("http://localhost:3200/api/check-app-event").catch((e) => {
    console.error("Failed to check app event:", e);
  });
  // Notify legacy server to broadcast new app events via WebSocket
  if (!legacyServerUrl) return;
  try {
    const status = await legacyGet(`${legacyServerUrl}/api/check-app-event`);
    console.log("Notified legacy server: check-app-event status=%d", status);
  } catch (e) {
    console.error("Failed to notify legacy server:", e);
  }
}

export async function forwardHotlineBeepToLegacy(recipient: string): Promise<void> {
  if (!legacyServerUrl) return;
  try {
    const status = await legacyGet(
      `${legacyServerUrl}/api/hotline-beep?recipient=${encodeURIComponent(recipient)}`
    );
    console.log("Forwarded hotline-beep to legacy server: status=%d", status);
  } catch (e) {
    console.error("Failed to forward hotline-beep to legacy server:", e);
  }
}
