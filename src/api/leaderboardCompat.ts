import type {
  ChallengeInfo,
  MinerDetail,
  MinerScore,
  MinerStatsResponse,
} from "./types";

/** Env columns: union of `scores_by_env` keys across the snapshot (sorted). */
export function envNamesFromScores(scores: MinerScore[]): string[] {
  const keys = new Set<string>();
  for (const m of scores) {
    for (const k of Object.keys(m.scores_by_env ?? {})) {
      keys.add(k);
    }
  }
  return [...keys].sort();
}

export function minerDetailFromScore(
  m: MinerScore,
  blockNumber: number | null
): MinerDetail {
  return {
    uid: m.uid,
    hotkey: m.miner_hotkey,
    model: m.model ?? null,
    revision: m.model_revision ?? null,
    first_block: m.first_block,
    block_number: blockNumber,
    chute_id: (m as { chute_id?: string | null }).chute_id ?? null,
    chute_slug: null,
    chute_status: null,
    is_valid: null,
    model_hash: null,
    invalid_reason: null,
  };
}

function challengeStateFromInfo(ci: ChallengeInfo | null | undefined) {
  if (!ci) return null;
  const status = ci.status;
  return {
    challenge_status: status ?? "sampling",
    challenge_checkpoints_passed: ci.checkpoints_passed ?? 0,
    challenge_consecutive_wins: ci.consecutive_wins ?? 0,
    challenge_total_losses: ci.total_losses ?? 0,
    challenge_consecutive_losses: ci.consecutive_losses ?? 0,
    termination_reason: status === "terminated" ? ci.termination_reason : undefined,
  };
}

export function minerStatsFromScore(m: MinerScore): MinerStatsResponse {
  return {
    uid: m.uid,
    hotkey: m.miner_hotkey,
    revision: m.model_revision ?? "",
    sampling_stats: null,
    env_stats: null,
    challenge_state: challengeStateFromInfo(m.challenge_info),
  };
}
