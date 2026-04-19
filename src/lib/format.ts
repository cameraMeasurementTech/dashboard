export function formatRelativeTime(epochSeconds: number | undefined): string {
  if (epochSeconds == null) return "unknown";
  const delta = Math.floor(Date.now() / 1000) - epochSeconds;
  if (delta < 0) return "just now";
  if (delta < 60) return `${delta}s ago`;
  if (delta < 3600) return `${Math.floor(delta / 60)}m ago`;
  if (delta < 86400) {
    const h = Math.floor(delta / 3600);
    const m = Math.floor((delta % 3600) / 60);
    return `${h}h ${m}m ago`;
  }
  return `${Math.floor(delta / 86400)}d ago`;
}

export function formatIsoUtc(epochSeconds: number | undefined): string {
  if (epochSeconds == null) return "unknown";
  return new Date(epochSeconds * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

import { AFFINE_ENV_DISPLAY_NAME_FALLBACKS } from "../api/affineApiConstants";

export function envDisplayName(
  env: string,
  envConfigs: Record<string, Record<string, unknown>>
): string {
  const cfg = envConfigs[env];
  if (cfg && typeof cfg.display_name === "string" && cfg.display_name) {
    return cfg.display_name;
  }
  const fallback = AFFINE_ENV_DISPLAY_NAME_FALLBACKS[env];
  if (fallback) return fallback;
  if (env.includes(":")) return env.split(":", 2)[1] ?? env;
  return env;
}
