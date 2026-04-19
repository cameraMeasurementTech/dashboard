import type { ChallengeInfo, MinerScore } from "../api/types";

/**
 * True when this row includes challenge state from the same payload as `af get-rank`
 * (`GET /scores/latest` → `scores[].challenge_info`), populated by the scorer
 * (`affine/src/scorer/scorer.py`).
 *
 * The public BFF (`www.affine.io/api/affine/scores/latest`) usually omits `challenge_info`
 * on each miner — then we must not guess "sampling" / CP (unlike a bare `{}` from the
 * full API, which `rank.py` treats as default sampling).
 */
export function hasChallengeSnapshot(ci: ChallengeInfo | null | undefined): boolean {
  if (ci == null || typeof ci !== "object") return false;
  if (Object.keys(ci).length === 0) return false;
  // Treat as present if any scorer field exists (handles minimal / partial objects).
  return (
    "status" in ci ||
    "is_champion" in ci ||
    "checkpoints_passed" in ci ||
    "total_losses" in ci ||
    "consecutive_wins" in ci ||
    "consecutive_losses" in ci ||
    "termination_reason" in ci
  );
}

export function leaderboardHasChallengeData(scores: MinerScore[]): boolean {
  return scores.some((m) => hasChallengeSnapshot(m.challenge_info));
}
