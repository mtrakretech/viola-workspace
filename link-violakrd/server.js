/**
 * Custom server for shared hosting.
 *
 * Hostinger (and other shared hosts) start the application from a single
 * entry file rather than a shell command, and they assign the listening port
 * through `process.env.PORT`. `next start` reads PORT too, but it cannot be
 * pointed at directly as an entry file, so this thin wrapper does exactly the
 * same job through Next's programmatic server.
 *
 * Keeping this file in the repo means the command that runs in production is
 * the one that can be run and verified locally: `npm start`.
 */
const { createServer } = require("node:http");
const { timingSafeEqual } = require("node:crypto");
const next = require("next");

const port = Number(process.env.PORT) || 3000;
const hostname = process.env.HOSTNAME || "0.0.0.0";
const dev = process.env.NODE_ENV !== "production";

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
const gatewayKey = process.env.VIOLA_GATEWAY_KEY;
if (gatewayKey && !/^[a-f0-9]{64}$/i.test(gatewayKey)) throw new Error("Invalid Workspace gateway key");

app.prepare().then(() => {
  createServer((req, res) => {
    const supplied = req.headers["x-viola-workspace-key"];
    if (gatewayKey && (typeof supplied !== "string" || !/^[a-f0-9]{64}$/i.test(supplied) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(gatewayKey)))) {
      res.writeHead(404).end();
      return;
    }
    return handle(req, res);
  }).listen(port, hostname, () => {
    console.log(`> bio-shex ready on http://${hostname}:${port} (dev=${dev})`);
  });
}).catch(error => {
  console.error("Failed to start bio-shex:", error);
  process.exit(1);
});
