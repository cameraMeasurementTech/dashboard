import { useCallback, useEffect, useState } from "react";
import { fetchMinerBundle } from "../api/client";
import type { MinerDetail, MinerStatsResponse } from "../api/types";
import { DASHBOARD_POLL_MS } from "../lib/constants";

export function useMinerDetail(uid: number | null) {
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [miner, setMiner] = useState<MinerDetail | null>(null);
  const [stats, setStats] = useState<MinerStatsResponse | null>(null);

  const load = useCallback(async (id: number, opts?: { silent?: boolean }) => {
    const silent = opts?.silent ?? false;
    if (!silent) {
      setLoading(true);
      setErr(null);
      setMiner(null);
      setStats(null);
    }
    try {
      const { miner: m, stats: s } = await fetchMinerBundle(id);
      setMiner(m);
      setStats(s);
      setErr(null);
    } catch (e) {
      if (!silent) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (uid == null || Number.isNaN(uid)) {
      setErr(null);
      setMiner(null);
      setStats(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    void load(uid);

    const id = window.setInterval(() => {
      if (!cancelled) void load(uid, { silent: true });
    }, DASHBOARD_POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [uid, load]);

  return { loading, err, miner, stats, reload: load };
}
