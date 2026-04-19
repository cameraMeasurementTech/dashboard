import type { MinerScore } from "../api/types";

export const SCORE_HISTORY_STORAGE_KEY = "affine-dashboard-score-history-v1";
export const SCORE_HISTORY_FILE_NAME = "affine-score-history.json";

export type ScoreHistorySnapshot = {
  block_number: number;
  calculated_at: number;
  miners: Record<
    string,
    {
      average_score: number;
      scores_by_env: Record<string, number>;
    }
  >;
};

export type ScoreHistoryFile = {
  version: 1;
  snapshots: ScoreHistorySnapshot[];
};

const MAX_SNAPSHOTS = 300;

export function emptyHistory(): ScoreHistoryFile {
  return { version: 1, snapshots: [] };
}

function minerSliceFromScores(scores: MinerScore[]): ScoreHistorySnapshot["miners"] {
  const miners: ScoreHistorySnapshot["miners"] = {};
  for (const s of scores) {
    const envScores: Record<string, number> = {};
    for (const [k, v] of Object.entries(s.scores_by_env ?? {})) {
      const sc = v?.score;
      if (typeof sc === "number" && !Number.isNaN(sc)) {
        envScores[k] = sc;
      }
    }
    miners[String(s.uid)] = {
      average_score: typeof s.average_score === "number" ? s.average_score : 0,
      scores_by_env: envScores,
    };
  }
  return miners;
}

export function appendSnapshot(
  prev: ScoreHistoryFile | null,
  blockNumber: number,
  calculatedAt: number,
  scores: MinerScore[]
): ScoreHistoryFile {
  const base = prev ?? emptyHistory();
  const miners = minerSliceFromScores(scores);
  const snapshots = [...base.snapshots];
  const last = snapshots[snapshots.length - 1];

  const incoming: ScoreHistorySnapshot = {
    block_number: blockNumber,
    calculated_at: calculatedAt,
    miners,
  };

  if (last && last.block_number === blockNumber) {
    snapshots[snapshots.length - 1] = incoming;
  } else {
    snapshots.push(incoming);
  }

  let trimmed = snapshots;
  if (trimmed.length > MAX_SNAPSHOTS) {
    trimmed = trimmed.slice(-MAX_SNAPSHOTS);
  }

  return { version: 1, snapshots: trimmed };
}

export function loadHistoryFromStorage(): ScoreHistoryFile | null {
  try {
    const raw = localStorage.getItem(SCORE_HISTORY_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as ScoreHistoryFile;
    if (data?.version !== 1 || !Array.isArray(data.snapshots)) return null;
    return data;
  } catch {
    return null;
  }
}

export function saveHistoryToStorage(data: ScoreHistoryFile): void {
  try {
    localStorage.setItem(SCORE_HISTORY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* quota */
  }
}

export function parseHistoryFileJson(text: string): ScoreHistoryFile | null {
  try {
    const data = JSON.parse(text) as ScoreHistoryFile;
    if (data?.version !== 1 || !Array.isArray(data.snapshots)) return null;
    return data;
  } catch {
    return null;
  }
}

/** Time-ordered snapshot list. */
function sortedSnapshots(h: ScoreHistoryFile | null): ScoreHistorySnapshot[] {
  if (!h?.snapshots?.length) return [];
  return [...h.snapshots].sort((a, b) => a.calculated_at - b.calculated_at);
}

export function seriesAverageScore(history: ScoreHistoryFile | null, uid: number): number[] {
  const out: number[] = [];
  for (const snap of sortedSnapshots(history)) {
    const row = snap.miners[String(uid)];
    if (row && typeof row.average_score === "number") {
      out.push(row.average_score);
    }
  }
  return out;
}

export function seriesEnvScore(
  history: ScoreHistoryFile | null,
  uid: number,
  env: string
): number[] {
  const out: number[] = [];
  for (const snap of sortedSnapshots(history)) {
    const row = snap.miners[String(uid)];
    if (!row) continue;
    const v = row.scores_by_env[env];
    if (typeof v === "number" && !Number.isNaN(v)) {
      out.push(v);
    }
  }
  return out;
}

export function downloadHistoryJson(data: ScoreHistoryFile): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = SCORE_HISTORY_FILE_NAME;
  a.click();
  URL.revokeObjectURL(url);
}
