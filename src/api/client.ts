import type {
  ChampionConfigValue,
  ConfigParam,
  MinerDetail,
  MinerStatsResponse,
  ScoresLatestResponse,
  WeightsLatestResponse,
} from "./types";
import { minerDetailFromScore, minerStatsFromScore } from "./leaderboardCompat";
import {
  AFFINE_BACKEND_PROXY_PATH,
  AFFINE_JSON_API_BASE_URL,
  AFFINE_PUBLIC_BFF_BASE_URL,
  AFFINE_PUBLIC_BFF_PATH,
  AFFINE_VITE_PROXY_PATH_FULL_API,
  AFFINE_VITE_PROXY_PATH_PUBLIC_BFF,
} from "./affineApiConstants";
import { preferPublicLeaderboardBff, useBackendProxyPath } from "./affineRoutingEnv";
import { useRelativeApiProxyPaths } from "./viteProxyMode";

/**
 * Same cap as `RANK_FETCH_LIMIT` in `affine/src/miner/rank.py` and `GET /scores/latest` (le=256).
 */
export const RANK_FETCH_LIMIT = 256;

/** @deprecated use RANK_FETCH_LIMIT */
export const SCORES_LATEST_MAX_TOP = RANK_FETCH_LIMIT;

/**
 * True when the client targets the public leaderboard BFF (no `challenge_info` on scores).
 * Hosts/paths are defined in `affineApiConstants.ts`.
 */
export function isLeaderboardSnapshotBase(url: string): boolean {
  const u = url.replace(/\/$/, "");
  const publicBase = AFFINE_PUBLIC_BFF_BASE_URL.replace(/\/$/, "");
  const jsonBase = AFFINE_JSON_API_BASE_URL.replace(/\/$/, "");
  if (u === jsonBase || u.startsWith(`${jsonBase}/`)) {
    return false;
  }
  const backend = AFFINE_BACKEND_PROXY_PATH.replace(/\/$/, "");
  if (u === backend || u.startsWith(`${backend}/`)) {
    return false;
  }
  return (
    u === AFFINE_VITE_PROXY_PATH_PUBLIC_BFF ||
    u === publicBase ||
    u.endsWith(AFFINE_PUBLIC_BFF_PATH)
  );
}

/**
 * Base URL for Affine HTTP API (same family as `affine.utils.api_client` / `af get-rank`).
 *
 * Defaults and **`VITE_*`** overrides: **`affineRoutingEnv.ts`** + **`affineApiConstants.ts`**.
 * **`/api/affine-v1`** still hits **`api.affine.io`** (often 403 from cloud/VPS). Prefer **`/affine-api`**
 * (public BFF) there unless your network gets 200 from the full API.
 */
function baseUrl(): string {
  if (useBackendProxyPath()) {
    return AFFINE_BACKEND_PROXY_PATH;
  }
  if (useRelativeApiProxyPaths()) {
    return preferPublicLeaderboardBff()
      ? AFFINE_VITE_PROXY_PATH_PUBLIC_BFF
      : AFFINE_VITE_PROXY_PATH_FULL_API;
  }
  return AFFINE_JSON_API_BASE_URL;
}

async function getJson<T>(path: string): Promise<T> {
  const url = `${baseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${text.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

/**
 * GET /scores/latest?top=N — same endpoint as `af get-rank` (`fetch_latest_scores` in `affine/src/miner/rank.py`).
 *
 * Each `scores[]` element may include **`challenge_info`**: `status` (`sampling` | `terminated`),
 * `is_champion`, `checkpoints_passed`, `total_losses`, `consecutive_wins`, … — written when scores
 * are saved (`affine/src/scorer/scorer.py`). The dashboard maps that to the Status / CP / Challenge
 * columns the same way as `print_rank_table` in `rank.py`.
 */
export function fetchScoresLatest(top = RANK_FETCH_LIMIT): Promise<ScoresLatestResponse> {
  const t = Math.min(Math.max(1, top), RANK_FETCH_LIMIT);
  return getJson<ScoresLatestResponse>(`/scores/latest?top=${t}`);
}

/** GET /config/environments — same as `fetch_environments` in rank.py */
export function fetchEnvironmentsConfig() {
  return getJson<ConfigParam<Record<string, Record<string, unknown>>>>(`/config/environments`);
}

/** GET /scores/weights/latest — same as `fetch_scorer_config` in rank.py */
export function fetchWeightsLatest() {
  return getJson<WeightsLatestResponse>(`/scores/weights/latest`);
}

/** GET /config/champion — same as `fetch_champion_state` in rank.py */
export async function fetchChampionConfig(): Promise<ChampionConfigValue | null> {
  try {
    const data = await getJson<ConfigParam<Record<string, unknown>>>(`/config/champion`);
    const v = data.param_value;
    if (v && typeof v === "object") return v as ChampionConfigValue;
  } catch {
    /* 404 or network */
  }
  return null;
}

/**
 * Miner detail: full API uses `GET /miners/uid/...` like `af get-miner`.
 * On public BFF only, derives from `scores/latest` (limited).
 */
export async function fetchMinerBundle(uid: number): Promise<{
  miner: MinerDetail;
  stats: MinerStatsResponse;
}> {
  const b = baseUrl();
  if (!isLeaderboardSnapshotBase(b)) {
    const [miner, stats] = await Promise.all([
      getJson<MinerDetail>(`/miners/uid/${uid}`),
      getJson<MinerStatsResponse>(`/miners/uid/${uid}/stats`),
    ]);
    return { miner, stats };
  }

  const data = await fetchScoresLatest(RANK_FETCH_LIMIT);
  const row = data.scores?.find((s) => s.uid === uid);
  if (!row) {
    throw new Error(
      `UID ${uid} not in top ${RANK_FETCH_LIMIT} — use full API or a visible UID`
    );
  }
  return {
    miner: minerDetailFromScore(row, data.block_number),
    stats: minerStatsFromScore(row),
  };
}

export { baseUrl };
