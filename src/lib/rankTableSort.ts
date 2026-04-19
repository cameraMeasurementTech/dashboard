import type { MinerScore } from "../api/types";
import { computeRankRowDisplay } from "./rankRowDisplay";

export type SortColumnId =
  | "hotkey"
  | "uid"
  | "model"
  | "avg"
  | "status"
  | "cp"
  | "challenge"
  | `env:${string}`;

export type SortDirection = "asc" | "desc";

export interface TableSortState {
  column: SortColumnId;
  direction: SortDirection;
}

function envScorePercent(m: MinerScore, env: string): number {
  const ed = m.scores_by_env?.[env];
  if (!ed) return Number.NEGATIVE_INFINITY;
  return (ed.score ?? 0) * 100;
}

/** Lower = champion, then sampling, then terminated; missing data last. */
function statusOrder(m: MinerScore, dethroneCp: number, maxLosses: number): number {
  const d = computeRankRowDisplay(m, dethroneCp, maxLosses);
  if (!d.challengeDetailAvailable) return 99;
  if (d.isChamp) return 0;
  if (d.terminated) return 2;
  return 1;
}

function compareNullableNum(a: number, b: number, dir: SortDirection): number {
  const ax = Number.isFinite(a) ? a : dir === "asc" ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
  const bx = Number.isFinite(b) ? b : dir === "asc" ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
  return dir === "asc" ? ax - bx : bx - ax;
}

function compareStr(a: string, b: string, dir: SortDirection): number {
  const c = a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
  return dir === "asc" ? c : -c;
}

export function sortMinersByColumn(
  miners: MinerScore[],
  sort: TableSortState,
  dethroneCp: number,
  maxLosses: number
): MinerScore[] {
  const { column, direction: dir } = sort;
  const list = [...miners];

  list.sort((a, b) => {
    let cmp = 0;
    switch (column) {
      case "hotkey":
        cmp = compareStr(a.miner_hotkey, b.miner_hotkey, dir);
        break;
      case "uid":
        cmp = compareNullableNum(a.uid, b.uid, dir);
        break;
      case "model":
        cmp = compareStr(a.model ?? "", b.model ?? "", dir);
        break;
      case "avg":
        cmp = compareNullableNum(a.average_score ?? 0, b.average_score ?? 0, dir);
        break;
      case "status":
        cmp = compareNullableNum(
          statusOrder(a, dethroneCp, maxLosses),
          statusOrder(b, dethroneCp, maxLosses),
          dir
        );
        break;
      case "cp": {
        const ca = computeRankRowDisplay(a, dethroneCp, maxLosses).cpStr;
        const cb = computeRankRowDisplay(b, dethroneCp, maxLosses).cpStr;
        cmp = compareStr(ca, cb, dir);
        break;
      }
      case "challenge": {
        const ca = computeRankRowDisplay(a, dethroneCp, maxLosses).challengeStr;
        const cb = computeRankRowDisplay(b, dethroneCp, maxLosses).challengeStr;
        cmp = compareStr(ca, cb, dir);
        break;
      }
      default:
        if (column.startsWith("env:")) {
          const env = column.slice(4);
          cmp = compareNullableNum(envScorePercent(a, env), envScorePercent(b, env), dir);
        }
        break;
    }
    if (cmp !== 0) return cmp;
    return a.uid - b.uid;
  });

  return list;
}

/** First click: numbers default desc, text default asc. */
export function defaultDirectionForColumn(column: SortColumnId): SortDirection {
  if (
    column === "hotkey" ||
    column === "model" ||
    column === "status" ||
    column === "challenge"
  ) {
    return "asc";
  }
  return "desc";
}
