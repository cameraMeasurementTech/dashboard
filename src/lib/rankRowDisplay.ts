import { hasChallengeSnapshot } from "./challengeDisplay";
import type { MinerScore } from "../api/types";

/**
 * Row status matches `print_rank_table` in `affine/src/miner/rank.py`, which reads
 * `GET /scores/latest` → each `scores[]` item’s `challenge_info` (same fields as
 * `affine/src/scorer/scorer.py` when persisting scores: `status`, `is_champion`,
 * `checkpoints_passed`, `total_losses`, `consecutive_wins`, …).
 */
export type RankStatusKind = "unknown" | "champion" | "sampling" | "terminated";

export interface RankRowDisplayModel {
  challengeDetailAvailable: boolean;
  /** Exact CLI strings: `★ CHAMPION`, `sampling`, `TERMINATED`, or `—` when data absent. */
  statusStr: string;
  cpStr: string;
  challengeStr: string;
  isChamp: boolean;
  terminated: boolean;
  statusKind: RankStatusKind;
}

/** Mirrors `RankRow` / `print_rank_table` cell logic — single place for display + sort keys. */
export function computeRankRowDisplay(
  m: MinerScore,
  dethroneCp: number,
  maxLosses: number
): RankRowDisplayModel {
  const challengeDetailAvailable = hasChallengeSnapshot(m.challenge_info);
  const ci = m.challenge_info ?? {};

  let statusStr: string;
  let cpStr: string;
  let challengeStr: string;
  let isChamp = false;
  let terminated = false;
  let statusKind: RankStatusKind = "unknown";

  if (!challengeDetailAvailable) {
    statusStr = "—";
    cpStr = "—";
    challengeStr = "—";
  } else {
    isChamp = !!ci.is_champion;
    terminated = ci.status === "terminated";

    if (isChamp) {
      statusKind = "champion";
      statusStr = "★ CHAMPION";
      cpStr = "—";
      challengeStr = "—";
    } else if (terminated) {
      statusKind = "terminated";
      statusStr = "TERMINATED";
      cpStr = String(ci.checkpoints_passed ?? 0);
      challengeStr = (ci.total_losses ?? 0) === 0 ? "pairwise" : `L:${ci.total_losses}/${maxLosses}`;
    } else {
      statusKind = "sampling";
      statusStr = "sampling";
      cpStr = `${ci.checkpoints_passed ?? 0}/${dethroneCp}`;
      if ((ci.checkpoints_passed ?? 0) >= dethroneCp && (ci.consecutive_wins ?? 0) > 0) {
        challengeStr = "READY";
      } else if ((ci.total_losses ?? 0) > 0) {
        challengeStr = `L:${ci.total_losses}/${maxLosses}`;
      } else {
        challengeStr = "—";
      }
    }
  }

  return {
    challengeDetailAvailable,
    statusStr,
    cpStr,
    challengeStr,
    isChamp,
    terminated,
    statusKind,
  };
}
