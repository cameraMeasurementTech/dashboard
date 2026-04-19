import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMinerDetail } from "../hooks/useMinerDetail";
import { MinerDetailBody } from "./MinerDetailBody";

export function MinerView() {
  const { uid: uidFromRoute } = useParams();
  const navigate = useNavigate();
  const [inputUid, setInputUid] = useState(uidFromRoute ?? "");
  const routeUid =
    uidFromRoute && /^\d+$/.test(uidFromRoute) ? parseInt(uidFromRoute, 10) : null;
  const { loading, err, miner, stats } = useMinerDetail(routeUid);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const n = parseInt(inputUid.trim(), 10);
    if (Number.isNaN(n)) {
      return;
    }
    navigate(`/miner/${n}`, { replace: true });
  };

  useEffect(() => {
    if (uidFromRoute) setInputUid(uidFromRoute);
  }, [uidFromRoute]);

  return (
    <div className="stack">
      <header className="hero">
        <h1>Miner detail</h1>
        <p className="muted">
          Same data as <code>af get-miner UID</code>: <code>GET /miners/uid/&lt;uid&gt;</code> and{" "}
          <code>GET /miners/uid/&lt;uid&gt;/stats</code>
        </p>
      </header>

      <form className="row-form" onSubmit={onSubmit}>
        <label>
          UID
          <input
            type="text"
            inputMode="numeric"
            value={inputUid}
            onChange={(e) => setInputUid(e.target.value)}
            placeholder="e.g. 42"
          />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? "Loading…" : "Load"}
        </button>
      </form>

      <MinerDetailBody loading={loading} err={err} miner={miner} stats={stats} density="default" />

      <p className="muted small">
        <Link to="/">Back to ranking</Link>
      </p>
    </div>
  );
}
