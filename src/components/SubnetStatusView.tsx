import { useEffect, useState } from "react";
import {
  estimateMinerEmissionTaoPerDay,
  fetchSubnetLatest,
  getSubnetNetuid,
  raoToTao,
} from "../api/taostatsClient";
import type { TaostatsSubnetRow } from "../api/taostatsTypes";
import { SUBNET_STATUS_POLL_MS } from "../lib/constants";

function fmtTao(n: number | null | undefined, digits = 6): string {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function SubnetStatusView() {
  const netuid = getSubnetNetuid();
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [row, setRow] = useState<TaostatsSubnetRow | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load(silent: boolean) {
      if (!silent) {
        setLoading(true);
        setErr(null);
      }
      try {
        const data = await fetchSubnetLatest(netuid);
        if (cancelled) return;
        setRow(data);
        setErr(null);
      } catch (e) {
        if (!cancelled && !silent) {
          setErr(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (!cancelled && !silent) setLoading(false);
      }
    }

    void load(false);
    const id = window.setInterval(() => void load(true), SUBNET_STATUS_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [netuid]);

  const regCost = raoToTao(row?.neuron_registration_cost);
  const minBurn = raoToTao(row?.min_burn);
  const maxBurn = raoToTao(row?.max_burn);
  const recycled24h = raoToTao(row?.recycled_24_hours);
  const emissionTao = raoToTao(row?.emission);
  const minerDay = estimateMinerEmissionTaoPerDay(row?.emission, row?.active_miners);

  if (loading && !row) {
    return (
      <div className="stack">
        <div className="panel muted">
          <p>Loading subnet status…</p>
        </div>
      </div>
    );
  }

  if (err && !row) {
    return (
      <div className="stack">
        <div className="panel error">
          <p>{err}</p>
          <p className="muted small">
            Get an API key from{" "}
            <a href="https://taostats.io/pro" target="_blank" rel="noopener noreferrer">
              taostats.io/pro
            </a>
            , then set <code>TAOSTATS_API_KEY</code> in <code>.env</code> (used only by the Vite proxy; not
            bundled). Restart <code>npm run dev</code> or <code>npm run preview</code>. Alternatively set{" "}
            <code>VITE_TAOSTATS_API_KEY</code> and <code>VITE_USE_TAOSTATS_PROXY=false</code> if your deploy
            allows CORS to <code>api.taostats.io</code>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <header className="hero">
        <h1>Subnet status</h1>
        <p className="muted">
          NetUID <strong>{netuid}</strong>
          {row?.block_number != null && (
            <>
              {" "}
              · block <strong>{row.block_number}</strong>
            </>
          )}
          {row?.timestamp != null && (
            <>
              {" "}
              · {row.timestamp}
            </>
          )}
        </p>
        <p className="muted small">
          Data from Taostats{" "}
          <code>GET /api/subnet/latest/v1</code> (
          <a href="https://docs.taostats.io/reference/get-subnets-1" target="_blank" rel="noopener noreferrer">
            docs
          </a>
          ). Opens{" "}
          <a
            href={`https://taostats.io/subnets/${netuid}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            taostats.io subnet {netuid}
          </a>
          .
        </p>
      </header>

      <div className="stat-grid">
        <section className="stat-card panel">
          <h2>Registration cost</h2>
          <p className="stat-value">{fmtTao(regCost)} τ</p>
          <p className="muted small">neuron_registration_cost (rao → TAO)</p>
        </section>

        <section className="stat-card panel">
          <h2>Burn band</h2>
          <p className="stat-value">
            {fmtTao(minBurn)} – {fmtTao(maxBurn)} τ
          </p>
          <p className="muted small">min_burn / max_burn (registration burn range)</p>
        </section>

        <section className="stat-card panel">
          <h2>TAO recycled (24h)</h2>
          <p className="stat-value">{fmtTao(recycled24h)} τ</p>
          <p className="muted small">recycled_24_hours — recent burn / recycle activity</p>
        </section>

        <section className="stat-card panel">
          <h2>Subnet emission (raw)</h2>
          <p className="stat-value">{fmtTao(emissionTao)} τ</p>
          <p className="muted small">emission field (see Taostats for exact units)</p>
        </section>

        <section className="stat-card panel stat-card--wide">
          <h2>Est. miner emission / day</h2>
          <p className="stat-value">{fmtTao(minerDay)} τ</p>
          <p className="muted small">
            Heuristic: emission ÷ active miners × ~7200 blocks/day (12s blocks). Verify against Taostats; their
            definition of <code>emission</code> may differ.
          </p>
        </section>
      </div>

      <section className="panel">
        <h2>Network snapshot</h2>
        <dl className="kv kv--compact">
          <dt>Active miners</dt>
          <dd>{row?.active_miners ?? "—"}</dd>
          <dt>Active validators</dt>
          <dd>{row?.active_validators ?? "—"}</dd>
          <dt>Validators (max)</dt>
          <dd>{row?.validators ?? "—"}</dd>
          <dt>Max neurons</dt>
          <dd>{row?.max_neurons ?? "—"}</dd>
          <dt>Tempo (blocks)</dt>
          <dd>{row?.tempo ?? "—"}</dd>
          <dt>Difficulty</dt>
          <dd className="mono small">{row?.difficulty ?? "—"}</dd>
        </dl>
      </section>
    </div>
  );
}
