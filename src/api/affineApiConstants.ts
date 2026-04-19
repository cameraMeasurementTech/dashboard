/**
 * Affine + Taostats HTTP endpoints and Vite proxy paths.
 *
 * Edit values here instead of scattering origins across `.env`.
 * **Taostats API key** is still read from `.env` (`TAOSTATS_API_KEY`) for the dev/preview proxy only
 * (never bundled into the client).
 *
 * ### 403 on `api.affine.io`
 *
 * A **403** with body like `{"message":"Forbidden"}` comes from **Affine’s edge** (WAF/CDN), not from this repo.
 * Changing React or Vite cannot “unlock” the host if your IP or traffic pattern is denied. **Workaround:** use the
 * public leaderboard (**`/affine-api`** → `www.affine.io`); that is the **default** here, or set **`VITE_AFFINE_PUBLIC_BFF=true`** in **`.env`**.
 * **Full JSON API:** set **`VITE_AFFINE_PUBLIC_BFF=false`** and **`VITE_AFFINE_BACKEND_PROXY_PATH=false`**, or use **`/affine-full-api`**, from a network where **`curl https://api.affine.io/api/v1/...`** returns 200.
 */

// ── Affine: full JSON API (same host/path family as `af get-rank` / `api.affine.io`) ─────────

export const AFFINE_FULL_API_ORIGIN = "https://api.affine.io";

/** Path on `AFFINE_FULL_API_ORIGIN` where the JSON API lives. */
export const AFFINE_FULL_API_JSON_PREFIX = "/api/v1";

/**
 * Full JSON API base — same as `API_URL` default in `affine/utils/api_client.py` (`af get-rank`).
 * Scores: `GET /scores/latest?top=256` → `challenge_info` on each row (`status`, `is_champion`,
 * `checkpoints_passed`, `total_losses`, `consecutive_wins`, …), displayed like `print_rank_table` in `rank.py`.
 */
export const AFFINE_JSON_API_BASE_URL = `${AFFINE_FULL_API_ORIGIN}${AFFINE_FULL_API_JSON_PREFIX}`;

/**
 * When `/config/environments` has no `display_name`, map raw env keys to CLI-style short headers
 * (matches `af get-rank` table when the API uses names like `SWE-INFINITE`).
 */
export const AFFINE_ENV_DISPLAY_NAME_FALLBACKS: Record<string, string> = {
  "SWE-INFINITE": "SWE",
};

// ── Affine: public site leaderboard BFF (no `challenge_info` on scores) ─────────────────────

export const AFFINE_PUBLIC_SITE_ORIGIN = "https://www.affine.io";

/** Path on `AFFINE_PUBLIC_SITE_ORIGIN` for the public leaderboard API. */
export const AFFINE_PUBLIC_BFF_PATH = "/api/affine";

/** Direct browser/production base URL (no Vite proxy). */
export const AFFINE_PUBLIC_BFF_BASE_URL = `${AFFINE_PUBLIC_SITE_ORIGIN}${AFFINE_PUBLIC_BFF_PATH}`;

// ── Node backend proxy (browser → same origin → server → api.affine.io) ─────────────────────

/**
 * Same-origin path handled by **`server/index.ts`**. The server forwards to **`AFFINE_JSON_API_BASE_URL`**
 * with browser-like headers so the UI avoids browser-side 403 / CORS issues.
 */
export const AFFINE_BACKEND_PROXY_PATH = "/api/affine-v1";

/**
 * Default for **`useBackendProxyPath()`** when **`VITE_AFFINE_BACKEND_PROXY_PATH`** is unset.
 * **`true`** → same-origin **`AFFINE_BACKEND_PROXY_PATH`** (still **`api.affine.io`**; often **403** from VPS/cloud).
 */
export const AFFINE_USE_NODE_BACKEND_PROXY = false;

/** Production (`npm start`): Express listens here for `AFFINE_BACKEND_PROXY_PATH`. Dev/preview: Vite proxies that path straight to `api.affine.io`. */
export const AFFINE_PROXY_SERVER_PORT = 8787;

// ── Vite dev/preview: same-origin path prefixes → proxies in `vite.config.ts` ───────────────

/** Proxied to `AFFINE_FULL_API_ORIGIN` + `AFFINE_FULL_API_JSON_PREFIX`. */
export const AFFINE_VITE_PROXY_PATH_FULL_API = "/affine-full-api";

/** Proxied to `AFFINE_PUBLIC_SITE_ORIGIN` + `AFFINE_PUBLIC_BFF_PATH`. */
export const AFFINE_VITE_PROXY_PATH_PUBLIC_BFF = "/affine-api";

/**
 * Default for **`preferPublicLeaderboardBff()`** when **`VITE_AFFINE_PUBLIC_BFF`** is unset.
 *
 * - **`true`** (default) → **`/affine-api`** → `www.affine.io/api/affine` (works from most server IPs; no **`challenge_info`**).
 * - **`false`** → **`/affine-full-api`** → `api.affine.io/api/v1` (same as **`af get-rank`** when your IP is allowed).
 */
export const AFFINE_PREFER_PUBLIC_BFF_THROUGH_PROXY = true;

// ── Taostats (subnet status page) ───────────────────────────────────────────────────────────

export const TAOSTATS_API_ORIGIN = "https://api.taostats.io";

/** Proxied to `TAOSTATS_API_ORIGIN` (see `vite.config.ts`). */
export const TAOSTATS_VITE_PROXY_PATH = "/taostats-api";

/** Documented route on api.taostats.io. */
export const TAOSTATS_SUBNET_LATEST_PATH = "/api/subnet/latest/v1";

/** Bittensor subnet id (Affine default). */
export const TAOSTATS_DEFAULT_NETUID = 120;
