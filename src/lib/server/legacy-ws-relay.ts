import WebSocket from "ws";
import { eventBroadcaster } from "@/lib/server/event-broadcaster";

const legacyServerUrl = process.env.MYCLINIC_LEGACY_SERVER;
const skipAuth = process.env.MYCLINIC_LEGACY_SERVER_SKIP_AUTH === "true";

let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function getWsUrl(): string | null {
  if (!legacyServerUrl) return null;
  return legacyServerUrl.replace(/^http/, "ws") + "/ws/events";
}

function checkAppEvent() {
  fetch("http://localhost:3200/api/check-app-event").catch((e) => {
    console.error("check-app-event call failed:", e);
  });
}

function connect() {
  const url = getWsUrl();
  if (!url) return;

  if (ws) {
    try { ws.close(); } catch { /* ignore */ }
    ws = null;
  }

  const socket = new WebSocket(url, {
    headers: { Origin: legacyServerUrl! },
    rejectUnauthorized: !skipAuth,
  });

  socket.on("open", () => {
    console.log("Legacy WS connected:", url);
  });

  socket.on("message", (data) => {
    try {
      const msg = JSON.parse(String(data));
      if (msg.format === "heart-beat") return;
      if (msg.format === "hotline-beep" && msg.data) {
        eventBroadcaster.broadcast({
          format: "hotline-beep",
          data: { recipient: msg.data.recipient },
        });
      } else if (msg.format === "appevent") {
        checkAppEvent();
      }
    } catch (e) {
      console.error("Legacy WS message parse error:", e);
    }
  });

  socket.on("close", () => {
    ws = null;
    scheduleReconnect();
  });

  socket.on("error", (e) => {
    console.error("Legacy WS error:", e.message);
    try { socket.close(); } catch { /* ignore */ }
  });

  ws = socket;
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, 5000);
}

// Singleton — survives across hot reloads in dev via globalThis
const globalKey = "__legacyWsRelay";

export function initLegacyWsRelay() {
  if (!legacyServerUrl) return;
  const g = globalThis as unknown as Record<string, boolean>;
  if (g[globalKey]) return;
  g[globalKey] = true;
  connect();
}
