import type { MinerDetail, MinerStatsResponse, WindowStats } from "../api/types";

const WINDOWS = ["last_15min", "last_1hour", "last_6hours", "last_24hours"] as const;

type Density = "default" | "sidebar";

export function MinerDetailBody({
  loading,
  err,
  miner,
  stats,
  density = "default",
}: {
  loading: boolean;
  err: string | null;
  miner: MinerDetail | null;
  stats: MinerStatsResponse | null;
  density?: Density;
}) {
  const compact = density === "sidebar";
  const cls = compact ? "miner-detail miner-detail--sidebar" : "miner-detail";

  if (loading && !miner && !err) {
    return (
      <div className={cls}>
        <p className="muted">Loading miner…</p>
      </div>
    );
  }

  if (err) {
    return (
      <div className={`${cls} panel error`}>
        <p>{err}</p>
      </div>
    );
  }

  return (
    <div className={cls}>
      {miner && (
        <section className="panel">
          <h2>Identity</h2>
          <dl className={compact ? "kv kv--compact" : "kv"}>
            <dt>UID</dt>
            <dd>{miner.uid}</dd>
            <dt>Hotkey</dt>
            <dd className="mono">{miner.hotkey}</dd>
            <dt>Model</dt>
            <dd>{miner.model ?? "—"}</dd>
            <dt>Revision</dt>
            <dd className="mono small">{miner.revision ?? "—"}</dd>
            <dt>Chute</dt>
            <dd>
              {miner.chute_id ?? "—"} {miner.chute_slug ? `(${miner.chute_slug})` : ""}
            </dd>
            <dt>Chute status</dt>
            <dd>{miner.chute_status ?? "—"}</dd>
            <dt>Valid</dt>
            <dd>{miner.is_valid ?? "—"}</dd>
            <dt>Blocks</dt>
            <dd>
              first {miner.first_block ?? "—"}, seen {miner.block_number ?? "—"}
            </dd>
            <dt>Model hash</dt>
            <dd className="mono small">{miner.model_hash ?? "—"}</dd>
            {miner.invalid_reason && (
              <>
                <dt>Invalid reason</dt>
                <dd className="warn">{miner.invalid_reason}</dd>
              </>
            )}
          </dl>
        </section>
      )}

      {stats && (
        <>
          <ChallengeSection cs={stats.challenge_state} compact={compact} />
          <SamplingSection sampling={stats.sampling_stats} title="Global sampling" compact={compact} />
          {stats.env_stats && Object.keys(stats.env_stats).length > 0 && (
            <section className="panel">
              <h2>Per-environment</h2>
              {Object.entries(stats.env_stats).map(([envName, byWindow]) => (
                <div key={envName} className="env-block">
                  <h3>{envName}</h3>
                  <SamplingSection sampling={byWindow} title="" compact={compact} />
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ChallengeSection({
  cs,
  compact,
}: {
  cs: MinerStatsResponse["challenge_state"];
  compact: boolean;
}) {
  if (!cs || Object.keys(cs).length === 0) {
    return null;
  }
  const status = cs.challenge_status ?? "sampling";
  return (
    <section className="panel">
      <h2>Challenge</h2>
      <dl className={compact ? "kv kv--compact" : "kv"}>
        <dt>Status</dt>
        <dd>{status}</dd>
        <dt>Checkpoints</dt>
        <dd>{cs.challenge_checkpoints_passed ?? 0}</dd>
        <dt>Consecutive wins</dt>
        <dd>{cs.challenge_consecutive_wins ?? 0}</dd>
        <dt>Total losses</dt>
        <dd>{cs.challenge_total_losses ?? 0}</dd>
        <dt>Consecutive losses</dt>
        <dd>{cs.challenge_consecutive_losses ?? 0}</dd>
        {status === "terminated" && cs.termination_reason && (
          <>
            <dt>Termination</dt>
            <dd>{cs.termination_reason}</dd>
          </>
        )}
      </dl>
    </section>
  );
}

function SamplingSection({
  sampling,
  title,
  compact,
}: {
  sampling: Record<string, WindowStats> | null | undefined;
  title: string;
  compact: boolean;
}) {
  if (!sampling || Object.keys(sampling).length === 0) {
    return title ? (
      <section className="panel muted">
        <h2>{title}</h2>
        <p>No sampling statistics.</p>
      </section>
    ) : null;
  }

  return (
    <section className="panel">
      {title ? <h2>{title}</h2> : null}
      <div className={compact ? "windows-grid windows-grid--compact" : "windows-grid"}>
        {WINDOWS.map((w) => {
          const row = sampling[w];
          if (!row) return null;
          return <WindowCard key={w} windowKey={w} stats={row} />;
        })}
      </div>
    </section>
  );
}

function WindowCard({ windowKey, stats }: { windowKey: string; stats: WindowStats }) {
  const label = windowKey.replace(/_/g, " ");
  return (
    <div className="window-card">
      <h4>{label}</h4>
      <ul className="stat-list">
        <li>
          Samples <strong>{stats.samples ?? 0}</strong>
        </li>
        <li>
          Success <strong>{stats.success ?? 0}</strong>
        </li>
        <li>
          Success rate <strong>{((stats.success_rate ?? 0) * 100).toFixed(1)}%</strong>
        </li>
        <li>
          Samples/min <strong>{(stats.samples_per_min ?? 0).toFixed(2)}</strong>
        </li>
        <li className="muted small">
          RL {stats.rate_limit_errors ?? 0} · TO {stats.timeout_errors ?? 0} · other{" "}
          {stats.other_errors ?? 0}
        </li>
      </ul>
    </div>
  );
}
