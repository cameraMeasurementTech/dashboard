/**
 * Footer / summary counts aligned with `affine/src/miner/rank.py` (`af get-rank`).
 *
 * `sampling` / `terminated` are only counted for rows that include `challenge_info`
 * (same object the CLI reads). If no row has that payload (e.g. public BFF), both
 * are `null` — we must not treat missing `challenge_info` as `sampling` (that inflated
 * counts and hid terminated miners).
 */
import type { ChampionConfigValue, MinerScore } from "../api/types";
import { hasChallengeSnapshot } from "./challengeDisplay";

export interface RankFooterStats {
  total: number;
  /** Same as CLI footer when challenge rows exist; otherwise `null` (unknown). */
  sampling: number | null;
  terminated: number | null;
  /** True when at least one score row includes usable `challenge_info`. */
  challengeAggregatesAvailable: boolean;
  /** UID of the champion row in this snapshot, if any. */
  championInSnapshotUid: number | null;
  /** Compact text line (same semantics as the CLI footer when aggregates exist). */
  summaryLine: string;
}

function fmtCount(n: number | null): string {
  return n == null ? "—" : String(n);
}

export function computeRankFooterStats(
  miners: MinerScore[],
  championState: ChampionConfigValue | null
): RankFooterStats {
  const championInSnapshotUid =
    miners.find((m) => hasChallengeSnapshot(m.challenge_info) && m.challenge_info?.is_champion)
      ?.uid ?? null;

  let championSummary: string;
  if (championInSnapshotUid != null) {
    championSummary = `Champion: 1 (UID ${championInSnapshotUid})`;
  } else if (championState) {
    const lastUid = championState.uid;
    championSummary =
      lastUid != null
        ? `Champion: 0 (last: UID ${lastUid}, offline)`
        : "Champion: 0 (last: unknown UID, offline)";
  } else {
    championSummary = "Champion: 0 (cold start)";
  }

  const withChallenge = miners.filter((m) => hasChallengeSnapshot(m.challenge_info));
  const challengeAggregatesAvailable = withChallenge.length > 0;

  const sampling = challengeAggregatesAvailable
    ? withChallenge.filter((m) => {
        const ci = m.challenge_info!;
        if (ci.is_champion) return false;
        return (ci.status ?? "sampling") === "sampling";
      }).length
    : null;

  const terminated = challengeAggregatesAvailable
    ? withChallenge.filter((m) => m.challenge_info!.status === "terminated").length
    : null;

  const summaryLine = challengeAggregatesAvailable
    ? `Total: ${miners.length} · ${championSummary} · Sampling: ${sampling} · Terminated: ${terminated}`
    : `Total: ${miners.length} · ${championSummary} · Sampling: ${fmtCount(sampling)} · Terminated: ${fmtCount(terminated)} (challenge_info not in this feed — use full Affine API like af get-rank)`;

  return {
    total: miners.length,
    sampling,
    terminated,
    challengeAggregatesAvailable,
    championInSnapshotUid,
    summaryLine,
  };
}
