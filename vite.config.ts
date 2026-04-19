/// <reference types="node" />
import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import {
  AFFINE_BACKEND_PROXY_PATH,
  AFFINE_FULL_API_JSON_PREFIX,
  AFFINE_FULL_API_ORIGIN,
  AFFINE_PUBLIC_BFF_PATH,
  AFFINE_PUBLIC_SITE_ORIGIN,
  AFFINE_VITE_PROXY_PATH_FULL_API,
  AFFINE_VITE_PROXY_PATH_PUBLIC_BFF,
  TAOSTATS_API_ORIGIN,
  TAOSTATS_VITE_PROXY_PATH,
} from "./src/api/affineApiConstants";

/** Browser-like UA — some CDNs return 403 for non-browser or custom User-Agents. */
const PROXY_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
};

function affineFullApiProxy() {
  return {
    target: AFFINE_FULL_API_ORIGIN,
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => {
      if (path.startsWith(AFFINE_VITE_PROXY_PATH_FULL_API)) {
        return AFFINE_FULL_API_JSON_PREFIX + path.slice(AFFINE_VITE_PROXY_PATH_FULL_API.length);
      }
      return path;
    },
    configure: (proxy) => {
      proxy.on("proxyReq", (proxyReq) => {
        for (const [k, v] of Object.entries(PROXY_HEADERS)) {
          proxyReq.setHeader(k, v);
        }
      });
    },
  };
}

function affinePublicBffProxy() {
  return {
    target: AFFINE_PUBLIC_SITE_ORIGIN,
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => {
      if (path.startsWith(AFFINE_VITE_PROXY_PATH_PUBLIC_BFF)) {
        return AFFINE_PUBLIC_BFF_PATH + path.slice(AFFINE_VITE_PROXY_PATH_PUBLIC_BFF.length);
      }
      return path;
    },
    configure: (proxy) => {
      proxy.on("proxyReq", (proxyReq) => {
        for (const [k, v] of Object.entries(PROXY_HEADERS)) {
          proxyReq.setHeader(k, v);
        }
      });
    },
  };
}

/** Taostats — key from `.env` `TAOSTATS_API_KEY` (server-side proxy only). */
function taostatsApiProxy(taostatsAuth: string) {
  return {
    target: TAOSTATS_API_ORIGIN,
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) =>
      path.startsWith(TAOSTATS_VITE_PROXY_PATH)
        ? path.slice(TAOSTATS_VITE_PROXY_PATH.length) || "/"
        : path,
    configure: (proxy) => {
      proxy.on("proxyReq", (proxyReq) => {
        for (const [k, v] of Object.entries(PROXY_HEADERS)) {
          proxyReq.setHeader(k, v);
        }
        if (taostatsAuth) {
          proxyReq.setHeader("Authorization", taostatsAuth);
        }
      });
    },
  };
}

/**
 * Same JSON API as `/affine-full-api`, but under `AFFINE_BACKEND_PROXY_PATH` so the client can use
 * one base URL in dev and in production (`npm start`). Vite proxies here directly to `api.affine.io`
 * (no second process on 8787), avoiding ECONNREFUSED when only `vite` is running.
 */
function affineBackendPathProxy() {
  const prefix = AFFINE_BACKEND_PROXY_PATH.replace(/\/$/, "");
  return {
    target: AFFINE_FULL_API_ORIGIN,
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => {
      if (path === prefix || path.startsWith(`${prefix}/`)) {
        const rest = path.slice(prefix.length);
        return `${AFFINE_FULL_API_JSON_PREFIX}${rest || "/"}`;
      }
      return path;
    },
    configure: (proxy) => {
      proxy.on("proxyReq", (proxyReq) => {
        for (const [k, v] of Object.entries(PROXY_HEADERS)) {
          proxyReq.setHeader(k, v);
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const taostatsKey =
    env.TAOSTATS_API_KEY || env.VITE_TAOSTATS_API_KEY || "";

  const proxy: Record<string, ProxyOptions> = {
    [AFFINE_VITE_PROXY_PATH_FULL_API]: affineFullApiProxy(),
    [AFFINE_VITE_PROXY_PATH_PUBLIC_BFF]: affinePublicBffProxy(),
    [TAOSTATS_VITE_PROXY_PATH]: taostatsApiProxy(taostatsKey),
  };
  /** Always register so `.env` / client can enable `VITE_AFFINE_BACKEND_PROXY_PATH` without editing this file. */
  proxy[AFFINE_BACKEND_PROXY_PATH] = affineBackendPathProxy();

  return {
    plugins: [react()],
    server: {
      host: true,
      proxy,
    },
    preview: {
      host: true,
      proxy: { ...proxy },
    },
  };
});
