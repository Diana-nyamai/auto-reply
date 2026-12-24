import "dotenv/config";
import { createServer, request } from "node:http";
import { pipeline } from "node:stream";

const localApp = new URL(process.env.NEXTAUTH_URL);
if (localApp.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(localApp.hostname)) {
  throw new Error("The development relay requires a loopback NEXTAUTH_URL.");
}

const webhook = "/api/webhooks/instagram";
const callback = "/api/instagram/connect/callback";

const relay = createServer((incoming, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Referrer-Policy", "no-referrer");
  const url = new URL(incoming.url, localApp);
  if (url.pathname === callback && incoming.method === "GET") {
    // Return to the local origin so the browser can send its session and OAuth state cookies.
    const target = new URL(callback, localApp);
    for (const key of ["code", "state", "error"]) {
      const value = url.searchParams.get(key);
      if (value) target.searchParams.set(key, value);
    }
    response.writeHead(303, { Location: target.toString() }).end();
    return;
  }
  if (url.pathname !== webhook || !["GET", "POST"].includes(incoming.method)) {
    response.writeHead(404).end();
    return;
  }

  const headers = {};
  for (const key of ["content-type", "x-hub-signature-256"]) {
    if (incoming.headers[key]) headers[key] = incoming.headers[key];
  }
  const upstream = request({
    hostname: "127.0.0.1", port: localApp.port, method: incoming.method,
    path: webhook + url.search, headers, timeout: 20_000,
  }, (result) => {
    response.writeHead(result.statusCode, { "Content-Type": "text/plain" });
    pipeline(result, response, () => {});
  });
  upstream.on("timeout", () => upstream.destroy());
  upstream.on("error", () => {
    if (!response.headersSent) response.writeHead(502);
    response.end();
  });
  pipeline(incoming, upstream, () => {});
});

relay.listen(3108, "127.0.0.1", () => console.log("Instagram development relay listening on loopback port 3108."));
