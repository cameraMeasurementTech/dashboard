/** Mirrors Affine API JSON (see affine/api/routers and affine/src/miner/rank.py). */

export interface MinerScore {
  miner_hotkey: string;
  uid: number;
  model_revision: string;
  model: string;
  first_block: number;
  overall_score: number;
  average_score: number;
  scores_by_env: Record<string, EnvScore>;
  total_samples: number;
  challenge_info?: ChallengeInfo | null;
}

export interface EnvScore {
  score?: number;
  historical_count?: number;
  sample_count?: number;
}

export interface ChallengeInfo {
  is_champion?: boolean;
  status?: string;
  consecutive_wins?: number;
  total_losses?: number;
  consecutive_losses?: number;
  checkpoints_passed?: number;
  termination_reason?: string;
}

export interface ScoresLatestResponse {
  block_number: number;
  calculated_at: number;
  scores: MinerScore[];
}

export interface ConfigParam<T = unknown> {
  param_key?: string;
  param_value?: T;
}

/** Value from GET /config/champion (param_value). */
export interface ChampionConfigValue {
  hotkey?: string;
  revision?: string;
  uid?: number;
  since_block?: number;
}

export interface WeightsLatestResponse {
  config?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface MinerDetail {
  model?: string | null;
  chute_id?: string | null;
  hotkey: string;
  revision?: string | null;
  block_number?: number | null;
  first_block?: number | null;
  uid: number;
  invalid_reason?: string | null;
  model_hash?: string | null;
  chute_slug?: string | null;
  chute_status?: string | null;
  is_valid?: string | null;
}

export interface WindowStats {
  samples?: number;
  success?: number;
  success_rate?: number;
  samples_per_min?: number;
  rate_limit_errors?: number;
  timeout_errors?: number;
  other_errors?: number;
}

export interface MinerStatsResponse {
  uid: number;
  hotkey: string;
  revision: string;
  sampling_stats?: Record<string, WindowStats> | null;
  env_stats?: Record<string, Record<string, WindowStats>> | null;
  challenge_state?: ChallengeState | null;
}

export interface ChallengeState {
  challenge_status?: string;
  challenge_checkpoints_passed?: number;
  challenge_consecutive_wins?: number;
  challenge_total_losses?: number;
  challenge_consecutive_losses?: number;
  termination_reason?: string;
}
