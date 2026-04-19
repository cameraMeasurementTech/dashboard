/**
 * Build-time / dev `.env` overrides for Affine upstream (see `.env.example`).
 * Vite only exposes `VITE_*` to the client.
 */
import {
  AFFINE_PREFER_PUBLIC_BFF_THROUGH_PROXY,
  AFFINE_USE_NODE_BACKEND_PROXY,
} from "./affineApiConstants";

function parseEnvBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === "") return fallback;
  const v = raw.trim().toLowerCase();
  if (v === "1" || v === "true" || v === "yes" || v === "on") return true;
  if (v === "0" || v === "false" || v === "no" || v === "off") return false;
  return fallback;
}

/** Same-origin `/api/affine-v1` → still reaches `api.affine.io` (often 403 from cloud/VPS IPs). */
export function useBackendProxyPath(): boolean {
  return parseEnvBool(import.meta.env.VITE_AFFINE_BACKEND_PROXY_PATH, AFFINE_USE_NODE_BACKEND_PROXY);
}

/** Same-origin `/affine-api` → `www.affine.io` public leaderboard (usually works from datacenters). */
export function preferPublicLeaderboardBff(): boolean {
  return parseEnvBool(import.meta.env.VITE_AFFINE_PUBLIC_BFF, AFFINE_PREFER_PUBLIC_BFF_THROUGH_PROXY);
}
