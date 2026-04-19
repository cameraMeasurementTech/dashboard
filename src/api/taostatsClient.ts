import type { TaostatsSubnetLatestResponse, TaostatsSubnetRow } from "./taostatsTypes";
import {
  TAOSTATS_API_ORIGIN,
  TAOSTATS_DEFAULT_NETUID,
  TAOSTATS_SUBNET_LATEST_PATH,
  TAOSTATS_VITE_PROXY_PATH,
} from "./affineApiConstants";
import { useRelativeApiProxyPaths } from "./viteProxyMode";

function taostatsBaseUrl(): string {
  return useRelativeApiProxyPaths() ? TAOSTATS_VITE_PROXY_PATH : TAOSTATS_API_ORIGIN;
}

/** Browser direct calls only — prefer dev proxy + `TAOSTATS_API_KEY` in `.env`. */
function authHeaders(): HeadersInit {
  const key = import.meta.env.VITE_TAOSTATS_API_KEY as string | undefined;
  if (!key) return {};
  return {
    Authorization: key.startsWith("Bearer ") ? key : key,
  };
}

export function getSubnetNetuid(): number {
  return TAOSTATS_DEFAULT_NETUID;
}

export async function fetchSubnetLatest(netuid = getSubnetNetuid()): Promise<TaostatsSubnetRow> {
  const base = taostatsBaseUrl();
  const url = `${base}${TAOSTATS_SUBNET_LATEST_PATH}?netuid=${netuid}`;
  const res = await fetch(url, { headers: { Accept: "application/json", ...authHeaders() } });
  const text = await res.text();
  if (!res.ok) {
    let detail = text.slice(0, 300);
    try {
      const j = JSON.parse(text) as { message?: string; error?: { reason?: string } };
      detail = j.message ?? j.error?.reason ?? detail;
    } catch {
      /* keep text */
    }
    throw new Error(`${res.status}: ${detail}`);
  }

  const json = JSON.parse(text) as TaostatsSubnetLatestResponse | TaostatsSubnetRow[] | TaostatsSubnetRow;

  if (json && typeof json === "object" && "netuid" in json && !Array.isArray(json) && !("data" in json)) {
    return json as TaostatsSubnetRow;
  }

  const rows: TaostatsSubnetRow[] = Array.isArray(json)
    ? json
    : Array.isArray((json as TaostatsSubnetLatestResponse).data)
      ? (json as TaostatsSubnetLatestResponse).data!
      : [];

  const row = rows.find((r) => r.netuid === netuid) ?? rows[0];
  if (!row) {
    throw new Error(`No subnet data returned for netuid ${netuid}`);
  }
  return row;
}

/** Convert rao string to TAO number (9 decimals). */
export function raoToTao(rao: string | undefined | null): number | null {
  if (rao == null || rao === "") return null;
  try {
    const n = Number(rao);
    if (Number.isFinite(n)) return n / 1e9;
  } catch {
    /* fall through */
  }
  return null;
}

/** ~12s block time on Bittensor. */
const BLOCKS_PER_DAY = (24 * 60 * 60) / 12;

/**
 * Heuristic: assumes `emission` is subnet emission (rao) **per block**, split evenly across active miners,
 * scaled by blocks per day. Taostats may use a different definition — compare to their subnet page.
 */
export function estimateMinerEmissionTaoPerDay(
  emissionRao: string | undefined,
  activeMiners: number | undefined
): number | null {
  const e = raoToTao(emissionRao);
  if (e == null || !activeMiners || activeMiners < 1) return null;
  return (e / activeMiners) * BLOCKS_PER_DAY;
}
