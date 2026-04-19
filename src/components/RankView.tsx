import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  baseUrl,
  fetchChampionConfig,
  fetchEnvironmentsConfig,
  fetchScoresLatest,
  fetchWeightsLatest,
  isLeaderboardSnapshotBase,
} from "../api/client";
import { envNamesFromScores } from "../api/leaderboardCompat";
import type { ChampionConfigValue, MinerScore } from "../api/types";
import { useMinerDetail } from "../hooks/useMinerDetail";
import { formatIsoUtc, formatRelativeTime, envDisplayName } from "../lib/format";
import {
  appendSnapshot,
  downloadHistoryJson,
  emptyHistory,
  loadHistoryFromStorage,
  parseHistoryFileJson,
  saveHistoryToStorage,
  seriesAverageScore,
  seriesEnvScore,
  type ScoreHistoryFile,
} from "../lib/scoreHistory";
import { DASHBOARD_POLL_MS } from "../lib/constants";
import { hasChallengeSnapshot, leaderboardHasChallengeData } from "../lib/challengeDisplay";
import { computeRankRowDisplay, type RankRowDisplayModel } from "../lib/rankRowDisplay";
import {
  defaultDirectionForColumn,
  type SortColumnId,
  sortMinersByColumn,
  type TableSortState,
} from "../lib/rankTableSort";
import { sortMinersLikeCli } from "../lib/rankSort";
import { computeRankFooterStats } from "../lib/rankFooterStats";
import { MinerDetailBody } from "./MinerDetailBody";
import { ScoreSparkline } from "./ScoreSparkline";

export function RankView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const uidParam = searchParams.get("uid");
  const selectedUid =
    uidParam && /^\d+$/.test(uidParam) ? parseInt(uidParam, 10) : null;

  const { loading: detailLoading, err: detailErr, miner, stats } =
    useMinerDetail(selectedUid);

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [blockNumber, setBlockNumber] = useState<number | null>(null);
  const [calculatedAt, setCalculatedAt] = useState<number | undefined>();
  const [miners, setMiners] = useState<MinerScore[]>([]);
  const [envNames, setEnvNames] = useState<string[]>([]);
  /** Display names from `/config/environments` when using full API; empty on public snapshot. */
  const [envConfigs, setEnvConfigs] = useState<Record<string, Record<string, unknown>>>({});
  const [dethroneCp, setDethroneCp] = useState(10);
  const [maxLosses, setMaxLosses] = useState(3);
  const [championCfg, setChampionCfg] = useState<ChampionConfigValue | null>(null);

  const [history, setHistory] = useState<ScoreHistoryFile | null>(() => loadHistoryFromStorage());
  const importRef = useRef<HTMLInputElement>(null);
  const [tableSort, setTableSort] = useState<TableSortState | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchRank(silent: boolean) {
      if (!silent) {
        setLoading(true);
        setErr(null);
      }
      try {
        /** Same parallel bundle as `print_rank_table` / `asyncio.gather` in `affine/src/miner/rank.py`. */
        const [scoresData, envRes, weightsData, champ] = await Promise.all([
          fetchScoresLatest(256),
          fetchEnvironmentsConfig().catch(() => null),
          fetchWeightsLatest().catch(() => null),
          fetchChampionConfig(),
        ]);
        if (cancelled) return;

        const sorted = sortMinersLikeCli(scoresData.scores ?? []);
        setBlockNumber(scoresData.block_number);
        setCalculatedAt(scoresData.calculated_at);
        setMiners(sorted);
        setErr(null);

        const applyEnvWeights = (
          er: { param_value?: Record<string, Record<string, unknown>> } | null,
          wd: { config?: Record<string, unknown> } | null
        ) => {
          const cfg = wd?.config;
          if (cfg && typeof cfg === "object") {
            const d = (cfg as Record<string, unknown>).champion_dethrone_min_checkpoint;
            const m = (cfg as Record<string, unknown>).champion_termination_total_losses;
            if (typeof d === "number") setDethroneCp(d);
            if (typeof m === "number") setMaxLosses(m);
          }
          const pv = er?.param_value;
          if (pv && typeof pv === "object") {
            const enabled: string[] = [];
            const map: Record<string, Record<string, unknown>> = {};
            for (const [name, ec] of Object.entries(pv)) {
              if (ec && typeof ec === "object" && (ec as { enabled_for_scoring?: boolean }).enabled_for_scoring) {
                enabled.push(name);
                map[name] = ec as Record<string, unknown>;
              }
            }
            enabled.sort();
            setEnvNames(enabled);
            setEnvConfigs(map);
          }
        };

        if (isLeaderboardSnapshotBase(baseUrl())) {
          setChampionCfg(null);
          setEnvNames(envNamesFromScores(sorted));
          setEnvConfigs({});
          setDethroneCp(10);
          setMaxLosses(3);
        } else {
          setChampionCfg(champ);
          applyEnvWeights(envRes, weightsData);
          setEnvNames((prev) => (prev.length > 0 ? prev : envNamesFromScores(sorted)));
        }
      } catch (e) {
        if (!cancelled && !silent) {
          setErr(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (!cancelled && !silent) {
          setLoading(false);
        }
      }
    }

    void fetchRank(false);
    const pollId = window.setInterval(() => {
      void fetchRank(true);
    }, DASHBOARD_POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
    };
  }, []);

  useEffect(() => {
    if (loading || err != null || blockNumber == null || calculatedAt == null || miners.length === 0) {
      return;
    }
    setHistory((prev) => {
      const next = appendSnapshot(prev, blockNumber, calculatedAt, miners);
      saveHistoryToStorage(next);
      return next;
    });
  }, [loading, err, blockNumber, calculatedAt, miners]);

  const seriesByUid = useMemo(() => {
    const map = new Map<
      number,
      { avg: number[]; env: Record<string, number[]> }
    >();
    for (const m of miners) {
      const env: Record<string, number[]> = {};
      for (const e of envNames) {
        env[e] = seriesEnvScore(history, m.uid, e);
      }
      map.set(m.uid, {
        avg: seriesAverageScore(history, m.uid),
        env,
      });
    }
    return map;
  }, [history, miners, envNames]);

  const displayMiners = useMemo(() => {
    if (!tableSort) return miners;
    return sortMinersByColumn(miners, tableSort, dethroneCp, maxLosses);
  }, [miners, tableSort, dethroneCp, maxLosses]);

  const footerStats = useMemo(
    () => computeRankFooterStats(miners, championCfg),
    [miners, championCfg]
  );

  const championTenureBlocks = useMemo(() => {
    if (blockNumber == null || championCfg?.since_block == null) return null;
    return blockNumber - championCfg.since_block;
  }, [blockNumber, championCfg?.since_block]);

  const handleColumnSort = (column: SortColumnId) => {
    setTableSort((prev) => {
      const def = defaultDirectionForColumn(column);
      if (!prev || prev.column !== column) {
        return { column, direction: def };
      }
      if (prev.direction === def) {
        return { column, direction: def === "asc" ? "desc" : "asc" };
      }
      return null;
    });
  };

  const onImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseHistoryFileJson(String(reader.result ?? ""));
      if (parsed) {
        saveHistoryToStorage(parsed);
        setHistory(parsed);
      } else {
        window.alert("Invalid JSON (expected version 1 with snapshots array).");
      }
    };
    reader.readAsText(file);
  };

  const selectMiner = (uid: number) => {
    setSearchParams({ uid: String(uid) });
  };

  const clearSidebar = () => {
    setSearchParams({});
  };

  if (loading) {
    return (
      <div className="panel muted">
        <p>Loading ranking…</p>
      </div>
    );
  }
  if (err) {
    return (
      <div className="panel error">
        <p>{err}</p>
        <p className="muted small">
          <strong>Why 403:</strong> <code>api.affine.io</code> returns this before your request hits the JSON API —
          typically edge/WAF rules (IP type, VPN/datacenter, bot scoring). Proxies only change where the TCP
          connection starts; if that network is blocked, you still get 403.
        </p>
        <p className="muted small">
          <strong>Fix (default):</strong> the app should use <code>/affine-api</code> → <code>www.affine.io</code> (set{" "}
          <code>VITE_AFFINE_PUBLIC_BFF=true</code> in <code>.env</code> or leave defaults in{" "}
          <code>affineApiConstants.ts</code>), then restart Vite. Do not use <code>/api/affine-v1</code> from a cloud IP
          unless <code>curl https://api.affine.io/api/v1/scores/latest?top=1</code> returns 200 from that host.
        </p>
        <p className="muted small">
          <strong>Full API like <code>af get-rank</code>:</strong> There is no app-only fix — run from a network where{" "}
          <code>curl https://api.affine.io/api/v1/scores/latest?top=1</code> returns 200 (often the same place the CLI
          works), deploy your proxy from such a network, or ask Affine for documented API access if your IP stays
          blocked.
        </p>
      </div>
    );
  }

  const championUid = miners.find(
    (m) => hasChallengeSnapshot(m.challenge_info) && m.challenge_info?.is_champion
  )?.uid;
  const hasSidebar = selectedUid != null;
  const challengeDataAvailable = leaderboardHasChallengeData(miners);
  const onSnapshotBff = isLeaderboardSnapshotBase(baseUrl());

  return (
    <div className={`rank-layout ${hasSidebar ? "rank-layout--with-sidebar" : ""}`}>
      <div className="rank-main">
        <div className="stack">
          <header className="hero">
            <h1>Champion challenge ranking</h1>
            {blockNumber != null && (
              <p className="muted">
                Block <strong>{blockNumber}</strong>
                {calculatedAt != null && (
                  <>
                    {" "}
                    · calculated {formatRelativeTime(calculatedAt)} (
                    {formatIsoUtc(calculatedAt)})
                  </>
                )}
              </p>
            )}
            {onSnapshotBff && (
              <div className="notice notice--info" role="status">
                <strong>Public leaderboard proxy</strong> (<code>/affine-api</code>). Status, CP, and challenge need{" "}
                <code>challenge_info</code> from the full API. Set <code>VITE_AFFINE_PUBLIC_BFF=false</code> in{" "}
                <code>.env</code> (and restart Vite) when <code>api.affine.io</code> returns 200 from this host (same as{" "}
                <code>af get-rank</code>).
              </div>
            )}

            {!onSnapshotBff && championCfg && (
              <div className="champion-card">
                <div className="champion-card-label">On-chain champion</div>
                <p className="champion-card-main">
                  <span className="mono">{(championCfg.hotkey ?? "").slice(0, 8)}…</span>
                  {championCfg.since_block != null && (
                    <>
                      {" "}
                      <span className="muted">
                        since block {championCfg.since_block}
                        {championTenureBlocks != null && (
                          <> · {championTenureBlocks.toLocaleString()} blocks in office</>
                        )}
                      </span>
                    </>
                  )}
                </p>
                <p className="champion-card-sub muted small">
                  {championUid != null ? (
                    <>
                      Appears in this table as <span className="ok">UID {championUid}</span>.
                    </>
                  ) : (
                    <>
                      Not in this ranking round — still shown as reigning on-chain (
                      <span className="warn">offline for this snapshot</span>).
                    </>
                  )}
                </p>
              </div>
            )}

            {!onSnapshotBff && !championCfg && (
              <p className="muted small">No champion registered yet (cold start or config unavailable).</p>
            )}

            {!challengeDataAvailable && onSnapshotBff && (
              <p className="muted small">
                Status, checkpoints (CP), and challenge columns need richer score rows from the full API.
              </p>
            )}

            <div className="rank-summary-chips" aria-label="Ranking summary">
              <span className="visually-hidden">{footerStats.summaryLine}</span>
              <div className="rank-chip">
                <span className="rank-chip-value">{footerStats.total}</span>
                <span className="rank-chip-label">Miners</span>
              </div>
              <div
                className={`rank-chip rank-chip--accent${
                  !footerStats.challengeAggregatesAvailable ? " rank-chip--dim" : ""
                }`}
              >
                <span className="rank-chip-value">
                  {footerStats.championInSnapshotUid != null
                    ? `UID ${footerStats.championInSnapshotUid}`
                    : championCfg?.uid != null
                      ? `UID ${championCfg.uid}`
                      : !footerStats.challengeAggregatesAvailable
                        ? "…"
                        : "—"}
                </span>
                <span className="rank-chip-label">
                  {footerStats.championInSnapshotUid != null
                    ? "Champion"
                    : championCfg
                      ? "Reigning (off table)"
                      : !footerStats.challengeAggregatesAvailable
                        ? "Champion / CP need API"
                        : "Cold start"}
                </span>
              </div>
              <div
                className={`rank-chip${!footerStats.challengeAggregatesAvailable ? " rank-chip--dim" : ""}`}
                title={
                  footerStats.challengeAggregatesAvailable
                    ? undefined
                    : "Counts require challenge_info on each score (full Affine API)."
                }
              >
                <span className="rank-chip-value">{footerStats.sampling ?? "—"}</span>
                <span className="rank-chip-label">Sampling</span>
              </div>
              <div
                className={`rank-chip${!footerStats.challengeAggregatesAvailable ? " rank-chip--dim" : ""}`}
                title={
                  footerStats.challengeAggregatesAvailable
                    ? undefined
                    : "Counts require challenge_info on each score (full Affine API)."
                }
              >
                <span className="rank-chip-value">{footerStats.terminated ?? "—"}</span>
                <span className="rank-chip-label">Terminated</span>
              </div>
            </div>

            <div className="history-toolbar muted small">
              <span>Score history (local JSON): {history?.snapshots?.length ?? 0} snapshots</span>
              <button
                type="button"
                className="linkish"
                onClick={() => history && downloadHistoryJson(history)}
                disabled={!history || history.snapshots.length === 0}
              >
                Download JSON
              </button>
              <button
                type="button"
                className="linkish"
                onClick={() => importRef.current?.click()}
              >
                Import JSON
              </button>
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                className="visually-hidden"
                onChange={onImportFile}
              />
              <button
                type="button"
                className="linkish"
                onClick={() => {
                  if (window.confirm("Clear all stored score history?")) {
                    const e = emptyHistory();
                    saveHistoryToStorage(e);
                    setHistory(e);
                  }
                }}
              >
                Clear history
              </button>
            </div>
          </header>

          <div className="table-wrap">
            <table className="rank-table">
              <thead>
                <tr>
                  <SortTh
                    columnId="hotkey"
                    label="Hotkey"
                    sort={tableSort}
                    onSort={handleColumnSort}
                  />
                  <SortTh columnId="uid" label="UID" sort={tableSort} onSort={handleColumnSort} />
                  <SortTh columnId="model" label="Model" sort={tableSort} onSort={handleColumnSort} />
                  <SortTh
                    columnId="avg"
                    label="Avg"
                    title="Average score (%) with history sparkline"
                    sort={tableSort}
                    onSort={handleColumnSort}
                  />
                  {envNames.map((env) => (
                    <SortTh
                      key={env}
                      columnId={`env:${env}`}
                      label={envDisplayName(env, envConfigs)}
                      title={env}
                      sort={tableSort}
                      onSort={handleColumnSort}
                    />
                  ))}
                  <SortTh
                    columnId="status"
                    label="Status"
                    title="Per-miner challenge_info from GET /scores/latest — sampling, TERMINATED, or ★ CHAMPION (same as af get-rank)"
                    sort={tableSort}
                    onSort={handleColumnSort}
                  />
                  <SortTh columnId="cp" label="CP" sort={tableSort} onSort={handleColumnSort} />
                  <SortTh
                    columnId="challenge"
                    label="Challenge"
                    sort={tableSort}
                    onSort={handleColumnSort}
                  />
                </tr>
              </thead>
              <tbody>
                {displayMiners.map((m) => (
                  <RankRow
                    key={`${m.uid}-${m.miner_hotkey}`}
                    m={m}
                    envNames={envNames}
                    dethroneCp={dethroneCp}
                    maxLosses={maxLosses}
                    isSelected={selectedUid === m.uid}
                    onSelect={() => selectMiner(m.uid)}
                    series={seriesByUid.get(m.uid)}
                  />
                ))}
              </tbody>
            </table>
          </div>

          <footer className="footer-stats muted small">
            <div className="footer-stats-meta" aria-label="Scoring parameters">
              Dethrone CP threshold: {dethroneCp} · max losses (M): {maxLosses}
              {hasSidebar && (
                <span>
                  {" "}
                  · click{" "}
                  <button type="button" className="linkish" onClick={clearSidebar}>
                    clear
                  </button>{" "}
                  to close the sidebar
                </span>
              )}
            </div>
          </footer>
        </div>
      </div>

      <aside className="miner-sidebar" aria-label="Miner details">
        <div className="miner-sidebar-head">
          <h2>{selectedUid != null ? `UID ${selectedUid}` : "Miner details"}</h2>
          {hasSidebar && (
            <button type="button" className="sidebar-close" onClick={clearSidebar} aria-label="Close sidebar">
              ×
            </button>
          )}
        </div>
        {selectedUid == null ? (
          <p className="muted sidebar-placeholder">Click a row to load miner details.</p>
        ) : (
          <div className="miner-sidebar-scroll">
            <MinerDetailBody
              loading={detailLoading}
              err={detailErr}
              miner={miner}
              stats={stats}
              density="sidebar"
            />
          </div>
        )}
      </aside>
    </div>
  );
}

function StatusCell({ row }: { row: RankRowDisplayModel }) {
  const { statusStr, statusKind, challengeDetailAvailable } = row;
  if (!challengeDetailAvailable) {
    return (
      <td className="status-cell">
        <span
          className="status-pill status-pill--unknown"
          title="This feed omits challenge_info. Set VITE_AFFINE_PUBLIC_BFF=false in .env when api.affine.io works from this server (same as af get-rank)."
        >
          No data
        </span>
      </td>
    );
  }
  return (
    <td className={`status-cell status-cell--${statusKind}`}>
      <span className={`status-pill status-pill--${statusKind}`}>{statusStr}</span>
    </td>
  );
}

function SortTh({
  columnId,
  label,
  title: thTitle,
  sort,
  onSort,
}: {
  columnId: SortColumnId;
  label: string;
  title?: string;
  sort: TableSortState | null;
  onSort: (c: SortColumnId) => void;
}) {
  const active = sort?.column === columnId;
  const arrow = active ? (sort!.direction === "asc" ? " ↑" : " ↓") : "";
  return (
    <th title={thTitle}>
      <button type="button" className="sort-th-btn" onClick={() => onSort(columnId)}>
        {label}
        <span className="sort-th-arrow" aria-hidden>
          {arrow}
        </span>
      </button>
    </th>
  );
}

function ScoreMetricCell({
  title,
  spark,
  main,
  sub,
}: {
  title?: string;
  spark: number[];
  main: string;
  sub: string;
}) {
  return (
    <td className="score-metric-cell" title={title}>
      <div className="score-metric-inner">
        <ScoreSparkline values={spark} />
        <div className="score-metric-text">
          <span className="num">{main}</span>
          <span className="muted small">{sub}</span>
        </div>
      </div>
    </td>
  );
}

function RankRow({
  m,
  envNames,
  dethroneCp,
  maxLosses,
  isSelected,
  onSelect,
  series,
}: {
  m: MinerScore;
  envNames: string[];
  dethroneCp: number;
  maxLosses: number;
  isSelected: boolean;
  onSelect: () => void;
  series?: { avg: number[]; env: Record<string, number[]> };
}) {
  const row = computeRankRowDisplay(m, dethroneCp, maxLosses);
  const { cpStr, challengeStr, challengeDetailAvailable, isChamp, terminated, statusStr } = row;

  const rowClass = [
    challengeDetailAvailable && isChamp ? "row-champion" : challengeDetailAvailable && terminated ? "row-terminated" : "",
    isSelected ? "row-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <tr
      className={rowClass}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      tabIndex={0}
      aria-selected={isSelected}
      aria-label={`Miner ${m.uid}, ${m.miner_hotkey.slice(0, 8)}, ${challengeDetailAvailable ? statusStr : "status unknown"}`}
    >
      <td className="mono">{m.miner_hotkey.slice(0, 8)}</td>
      <td className="mono">{m.uid}</td>
      <td className="model-cell" title={m.model}>
        {m.model.length > 28 ? `${m.model.slice(0, 28)}…` : m.model}
      </td>
      <ScoreMetricCell
        title="Average score % (sparkline = saved history)"
        spark={series?.avg ?? []}
        main={((m.average_score ?? 0) * 100).toFixed(2)}
        sub="%"
      />
      {envNames.map((env) => {
        const ed = m.scores_by_env?.[env];
        if (!ed) {
          return (
            <td key={env} className="score-metric-cell">
              <span className="muted">—</span>
            </td>
          );
        }
        const score = (ed.score ?? 0) * 100;
        const hist = ed.historical_count ?? ed.sample_count ?? 0;
        return (
          <ScoreMetricCell
            key={env}
            title={env}
            spark={series?.env[env] ?? []}
            main={score.toFixed(2)}
            sub={`/${hist}`}
          />
        );
      })}
      <StatusCell row={row} />
      <td className="num">{cpStr}</td>
      <td>{challengeStr}</td>
    </tr>
  );
}
