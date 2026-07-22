import { dictGet } from "@/lib/api";

// Subscribe to the onshi server's face-confirmation WebSocket stream.
// Each incoming message is a plain filename string pointing at a newly
// confirmed onshi result; pass it to `onFaceFile` for processing.
// Returns a stop function that closes the connection.
//
// Ported from myclinic-ts faceStart() in packages/frontend/src/reception/face.ts.
export async function startOnshiFaceWatch(
  onFaceFile: (fileName: string) => void,
): Promise<() => void> {
  const server = await dictGet("onshi-server");
  const secret = await dictGet("onshi-secret");
  const base = server.replace(/^http/, "ws");
  const url = `${base}/ws?secret=${encodeURIComponent(secret)}`;
  const ws = new WebSocket(url);

  ws.addEventListener("open", () => {
    console.log("onshi websocket opened");
  });

  ws.addEventListener("message", (event) => {
    const fileName =
      typeof event.data === "string" ? event.data : String(event.data);
    onFaceFile(fileName);
  });

  ws.addEventListener("error", () => {
    // Expected outside the clinic: the appliance's TLS cert is signed by the
    // private "Myclinic CA". Real clinic PCs (and the WSL host, via the system
    // CA store) trust it, but Playwright's bundled Chromium does not, so the
    // wss handshake fails under `npm run test:e2e`; the appliance is also just
    // absent in dev / off-site. Either way the socket errors then closes — an
    // operational condition, not an app fault, so warn quietly. The WebSocket
    // `error` event is always a bare, detail-free Event; logging it at error
    // level only produced an alarming, information-free stack trace (which
    // Next's dev server forwards to the terminal).
    console.warn(
      `onshi face-watch: could not connect to ${server} (face confirmation disabled)`,
    );
  });

  ws.addEventListener("close", () => {
    console.log("onshi websocket closed");
  });

  return () => {
    if (
      ws.readyState === WebSocket.OPEN ||
      ws.readyState === WebSocket.CONNECTING
    ) {
      ws.close();
    }
  };
}
