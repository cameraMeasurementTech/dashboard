import type { MinerScore } from "../api/types";

/** Same ordering as `sort_key` in affine/src/miner/rank.py. */
function sortKey(m: MinerScore): number[] {
  const c = m.challenge_info || {};
  if (c.is_champion) return [0];
  if (c.status === "terminated") {
    return [2, -(c.total_losses ?? 0), -(c.checkpoints_passed ?? 0)];
  }
  return [1, -(c.checkpoints_passed ?? 0), -(m.average_score ?? 0)];
}

export function compareRank(a: MinerScore, b: MinerScore): number {
  const ka = sortKey(a);
  const kb = sortKey(b);
  const len = Math.max(ka.length, kb.length);
  for (let i = 0; i < len; i++) {
    const va = ka[i] ?? 0;
    const vb = kb[i] ?? 0;
    if (va !== vb) return va < vb ? -1 : 1;
  }
  return 0;
}

export function sortMinersLikeCli(scores: MinerScore[]): MinerScore[] {
  return [...scores].sort(compareRank);
}
