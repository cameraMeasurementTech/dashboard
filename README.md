# Affine miner dashboard

React + Vite UI that mirrors **`af get-rank`** and **`af get-miner &lt;uid&gt;`**: same HTTP endpoints the CLI uses (`affine.utils.api_client`). Base URLs and proxy paths are defined in **`src/api/affineApiConstants.ts`**.

## Commands → APIs

### `af get-rank` (`affine/src/miner/rank.py`)

| Endpoint | Purpose |
|----------|---------|
| **`GET /scores/latest?top=256`** | Latest score snapshot: `block_number`, `calculated_at`, `scores[]`. Each score has `miner_hotkey`, `uid`, `model`, `model_revision`, `average_score`, `overall_score`, `scores_by_env` (per-env `score`, `historical_count` / `sample_count`), `challenge_info` (`is_champion`, `status`, `consecutive_wins`, `total_losses`, `consecutive_losses`, `checkpoints_passed`). |
| **`GET /config/environments`** | Config row; **`param_value`** is a map of env name → `{ enabled_for_scoring, display_name, ... }`. Used to pick **enabled** env columns and labels. |
| **`GET /scores/weights/latest`** | Latest weights snapshot; **`config`** includes `champion_dethrone_min_checkpoint` and `champion_termination_total_losses` (shown as CP denominator and **M** in the CLI). |
| **`GET /config/champion`** | **`param_value`**: on-chain champion `{ hotkey, revision, uid, since_block }`. May **404** on cold start. |

The CLI sorts rows like **`sort_key`** in `rank.py` (champion first, then active sampling by checkpoints / avg score, then terminated).

### `af get-miner <uid>` (`affine/src/miner/commands.py` → `get_miner_command`)

| Endpoint | Purpose |
|----------|---------|
| **`GET /miners/uid/{uid}`** | Miner record: `hotkey`, `uid`, `model`, `revision`, `chute_id`, `chute_slug`, `chute_status`, `block_number`, `first_block`, `is_valid`, `invalid_reason`, `model_hash`, … (see `MinerResponse` in `affine/api/models.py`). |
| **`GET /miners/uid/{uid}/stats`** | `sampling_stats` keyed by **`last_15min`**, **`last_1hour`**, **`last_6hours`**, **`last_24hours`** (each: `samples`, `success`, `success_rate`, `samples_per_min`, `rate_limit_errors`, `timeout_errors`, `other_errors`). **`env_stats`**: same structure per environment (keys may be **display names**). **`challenge_state`**: challenge challenge fields (`challenge_status`, checkpoints, wins/losses, `termination_reason`). |

## Run locally

```bash
cd affine/dashboard
npm install
npm run dev
```

`npm run dev` runs **Vite** only. By default the UI uses **`/affine-api`** → **`www.affine.io`** so dev servers on **cloud / VPS IPs** (for example **`http://65.x.x.x:5173`**) avoid **403** from **`api.affine.io`**. **`npm run dev:with-proxy-app`** runs **Express** (`server/index.ts` on **8787**) **and** Vite if you want to mirror **`npm start`** locally.

### API hosts and paths (code + `.env`)

Origins and path prefixes live in **`src/api/affineApiConstants.ts`**. Runtime overrides (restart Vite after change):

| `.env` | Effect |
|--------|--------|
| **`VITE_AFFINE_PUBLIC_BFF=true`** (default if unset in code) | **`/affine-api`** → public leaderboard (**no `challenge_info`** on scores). |
| **`VITE_AFFINE_PUBLIC_BFF=false`** | **`/affine-full-api`** → **`api.affine.io/api/v1`** (like **`af get-rank`**; needs **200** from that host). |
| **`VITE_AFFINE_BACKEND_PROXY_PATH=true`** | **`/api/affine-v1`** → still **`api.affine.io`** (same **403** risk on blocked IPs). |

`vite.config.ts` imports the same constants so proxy **targets** and **rewrites** stay in sync.

**Production:** build the SPA, then run the same Express app (static files from **`dist/`** plus the Affine proxy):

```bash
npm run build
npm start
```

Override listen port with **`AFFINE_PROXY_PORT`** or **`PORT`**; bind address with **`BIND_ADDRESS`** (default **`0.0.0.0`** when serving **`dist/`**).

**`.env`** is for **secrets** and **preview proxy mode**: **`TAOSTATS_API_KEY`**, and **`VITE_USE_API_PROXY=true`** for **`npm run preview`** so **`/taostats-api`** (and legacy **`/affine-*`**) paths resolve.

```bash
npm run build
npm run preview
```

## Screens

1. **Ranking** — Champion banner + sortable table. Full **Status / CP / challenge** needs **`challenge_info`** from **`api.affine.io`**; set **`VITE_AFFINE_PUBLIC_BFF=false`** (and do not force **`/api/affine-v1`**) when your network can reach the full API without **403**.
2. **Miner detail** — Form by UID; identity card + challenge block + global / per-env sampling windows (same breakdown as the CLI).
3. **Subnet** (`/subnet`) — On-chain subnet metrics from **Taostats** [`GET /api/subnet/latest/v1`](https://docs.taostats.io/reference/get-subnets-1). Host and path are in **`affineApiConstants.ts`**; subnet id is **`TAOSTATS_DEFAULT_NETUID`** (120). Set **`TAOSTATS_API_KEY`** in **`.env`** for the dev/preview proxy so the key is not shipped in the client bundle.
