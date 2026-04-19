/**
 * Express: proxies `AFFINE_BACKEND_PROXY_PATH/*` → Affine JSON API (`AFFINE_JSON_API_BASE_URL`).
 * `npm run dev` runs this with Vite; `npm start` serves `dist/` + proxy after `npm run build`.
 */
import express from "express";
import path from "path";
import { existsSync } from "fs";
import { fileURLToPath } from "url";
import {
  AFFINE_BACKEND_PROXY_PATH,
  AFFINE_JSON_API_BASE_URL,
  AFFINE_PROXY_SERVER_PORT,
} from "../src/api/affineApiConstants.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const UPSTREAM = AFFINE_JSON_API_BASE_URL.replace(/\/$/, "");
const PREFIX = AFFINE_BACKEND_PROXY_PATH.replace(/\/$/, "") || "/api/affine-v1";

const BROWSER_HEADERS = {
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

const app = express();

app.use(PREFIX, (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.status(405).type("text/plain").send("Method Not Allowed");
    return;
  }

  const pathPart = req.path === "/" ? "" : req.path;
  const q = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
  const targetUrl = `${UPSTREAM}${pathPart}${q}`;

  void (async () => {
    try {
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers: { ...BROWSER_HEADERS },
      });
      const ct = upstream.headers.get("content-type");
      if (ct) res.setHeader("Content-Type", ct);
      res.status(upstream.status);
      res.send(await upstream.text());
    } catch (e) {
      console.error("[affine-proxy]", targetUrl, e);
      res.status(502).type("application/json").send(JSON.stringify({ message: String(e) }));
    }
  })();
});

const distDir = path.join(__dirname, "../dist");
const serveStatic = process.env.NODE_ENV === "production" && existsSync(path.join(distDir, "index.html"));

if (serveStatic) {
  app.use(express.static(distDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith(PREFIX)) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, "index.html"));
  });
}

const port = Number(process.env.AFFINE_PROXY_PORT || process.env.PORT || AFFINE_PROXY_SERVER_PORT);
const host = serveStatic ? (process.env.BIND_ADDRESS ?? "0.0.0.0") : "127.0.0.1";

app.listen(port, host, () => {
  console.log(
    `[affine-dashboard] API proxy: http://${host}:${port}${PREFIX}/* → ${UPSTREAM}/*` +
      (serveStatic ? ` | static: ${distDir}` : "")
  );
});
