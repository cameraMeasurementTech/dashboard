/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * "true" = use same-origin `/affine-*` and Taostats proxy paths (needed for `npm run preview`).
   * API hostnames are in `src/api/affineApiConstants.ts`.
   */
  readonly VITE_USE_API_PROXY?: string;
  /** Optional: Taostats key in browser (no proxy); prefer `TAOSTATS_API_KEY` + Vite proxy. */
  readonly VITE_TAOSTATS_API_KEY?: string;
  /**
   * `true` | `false` — public leaderboard (`/affine-api` → www.affine.io). Default in code avoids 403 from `api.affine.io` on VPS.
   */
  readonly VITE_AFFINE_PUBLIC_BFF?: string;
  /** `true` | `false` — use `/api/affine-v1` (still proxies to api.affine.io). */
  readonly VITE_AFFINE_BACKEND_PROXY_PATH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
