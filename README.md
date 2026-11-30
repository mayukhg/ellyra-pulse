# Ellyra Pulse

NPS and sentiment intelligence for [Ellyra Health](https://ellyra.health/)'s medical AI
companion — safety-gated feedback routing, PHI-safe redaction, and a clinical-trust dashboard.

---

## Problem statement

Ellyra Health is a B2C medical AI companion — lab and blood report interpretation, imaging
insight summaries, symptom-guidance chat, and GP-visit preparation. Every one of those
interactions happens at a moment of real anxiety: someone reading their own bloodwork, waiting
on what a scan means, trying to describe symptoms they don't have the vocabulary for.

For a product like this, customer sentiment is not a standard growth metric. A dip in NPS can
mean three very different things — a UI annoyance, a tone problem, or an AI response that
actively damaged someone's trust in their own care decisions — and today those three look
identical in a single aggregate score. Meanwhile the feedback itself is a compliance liability:
free-text NPS responses from this product routinely contain PHI, and a small number of them
describe a genuine safety failure (a missed abnormal marker, a misread decimal point, a
contradiction with a clinician) that has to reach a human within minutes, not at the end of a
weekly report.

**The problem, concretely:** Ellyra has no system today that (a) safely captures this feedback
without asking for it at the wrong moment, (b) tells detractor volume apart from detractor
*severity*, (c) routes a genuine safety signal to clinical review before it's just one more row
in a dashboard, and (d) gives product, clinical, and exec stakeholders a shared, trustworthy view
of what "sentiment" means for a medical AI product specifically.

## Vision

**Sentiment as a clinical-trust instrument, not a growth metric.** Ellyra Pulse should let the
team answer, at any time and with evidence: *do our users trust what the AI tells them, and do
we know within minutes when that trust is broken?*

That means:
- Feedback capture that respects the moment it's asked in — never competing with an emergency
  banner, never asking a generic question when a feature-specific one would tell us more.
- Analysis that separates *how many people are unhappy* from *how badly this specific failure
  could hurt someone* — a rare OCR misread on a blood panel matters more than a thousand
  complaints about button placement.
- A closed loop that is fast by default for anything safety-adjacent, and transparent everywhere
  else — every detractor gets a human response, every safety flag gets a clinical one.
- One dashboard that clinical, product, and support teams all trust, instead of three teams
  reading the same NPS number three different ways.

## Strategy

Three commitments carry the vision into the system design in `docs/DESIGN.md` and
`docs/DESIGN_UI.md`:

1. **Safety gates the pipeline, not the other way around.** The clinical risk filter runs
   *before* any survey trigger and before any routing decision — a safety signal is never
   downstream of an NPS score. See `docs/workflow.md` for the exact sequencing.
2. **Redaction is a pipeline stage, not a policy document.** PHI redaction and leakage
   verification happen in code, before storage or any model call, with an append-only audit
   trail — not as a promise layered on top of an existing analytics pipeline.
3. **Build the skeleton first, then the judgment.** The synthesis in `docs/DESIGN_COMPARISON.md`
   is the strategic call here explicitly: ship the schema, the routing engine, and a working
   dashboard before layering in deeper clinical-nuance analysis (root-cause quadrants, driver
   analysis, cross-period correlation) — each phase below is buildable and demoable on its own.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| **Phase 0 — Design** | NPS/sentiment system design (`docs/DESIGN.md`), UI integration spec (`docs/DESIGN_UI.md`), design synthesis (`docs/DESIGN_COMPARISON.md`) | ✅ Done |
| **Phase 1 — Prototype UI + backend scaffold** | Interactive dashboard prototype (Lovable), canonical DB schema, ingestion pipeline logic, all 8 API endpoints against an in-memory store, synthetic dataset | ✅ Done (see Current Implementation) |
| **Phase 2 — Real backend** | Postgres wired to the migrations in `db/migrations/`, real JWT authentication, a heuristic name-redaction pass, CI running the redaction/safety/contract tests | ✅ Done, with caveats — see Current Implementation |
| **Phase 3 — Production routing** | Signed (HMAC) ingestion endpoint, clinical on-call paging, shadow-mode validation | ✅ Done as a pluggable mechanism — see caveats below. **Live survey triggers in the Ellyra app are out of scope**: they require integration in that app's own codebase, not this repo |
| **Phase 4 — Deep-dive analysis** | Root-cause quadrant analysis, driver analysis (SHAP), outcome correlation (retention, repeat usage), monthly ABSA taxonomy re-clustering | ⏳ Not started |

## Current implementation

**Prototype UI** (`src/routes/`, `src/components/nps/`) — the executive scorecard, feature table, root-cause quadrant, ABSA explorer, and closed-loop stats read the seeded corpus through `src/lib/live-dashboard.ts`. Definitions and the demo figures are in [`docs/METRICS.md`](docs/METRICS.md). Verbatim cards are still the 12 fixtures in `src/lib/nps-data.ts`. Closed-loop buttons confirm in the UI and do not persist.

**Backend** (`src/backend/`):
- `contracts.ts`: shared TypeScript types and zod validation schemas for every request/response.
- `ingestion/`: redaction (deterministic pattern matching + a heuristic self-introduction name
  detector + leakage scan), the clinical safety gate, an ABSA classifier, and the routing
  engine — each a standalone, testable module.
- `pipeline.ts`: orchestrates those stages in the required order for both the sandbox simulator
  and ingestion.
- `router.ts`: all 8 endpoints from the integration spec plus an SSE realtime stream, as a manual
  dispatcher wired into `src/server.ts` — the installed TanStack Start version (1.168.32) has no
  file-based "server routes" API, so this isn't done via `src/routes/api/**` files.
- `auth.ts`: real JWT session verification (`jsonwebtoken`, HS256) and HMAC-SHA256 signed-request
  verification (with a timestamp window and nonce replay protection) for the ingestion endpoint.
- `paging.ts`: clinical on-call paging for P0 routes — a generic webhook transport (PagerDuty
  Events API v2 shape) with a console fallback when unconfigured.
- `repositories/`: a `Repository` interface with two implementations — `memory.ts` (the original
  in-memory scaffold) and `postgres.ts` (real SQL against the schema below) — selected by
  whether `DATABASE_URL` is set (`repositories/index.ts`).
- Shadow mode: setting `INGESTION_MODE=shadow` runs the full pipeline on ingest requests without
  persisting or paging, for validating routing decisions against real traffic before enabling
  writes.

**Database schema** (`db/migrations/`) — the canonical schema, runnable via
`scripts/setup-postgres.sh` (creates the role/db and applies `0001_init.sql`,
`0002_synthetic_metrics.sql`, `0003_telemetry_cohort.sql`, and `0004_session_model_version.sql`) and seedable with the synthetic dataset via
`scripts/seed-postgres.mjs`.

**Synthetic dataset** — a seeded quota corpus (`src/backend/synthetic/buildCorpus.ts`) covering
NPS, survey invitations, clinical sessions, closed-loop clocks, redaction quarantine, and
patient-session telemetry. The in-memory store builds it on first use. Postgres loads the JSONL
written by `bun scripts/generate-synthetic-data.mjs`. Metric formulas are in
[`docs/METRICS.md`](docs/METRICS.md). See `data/synthetic/README.md`.

**Gemini eval** (`src/backend/eval/`, `bun run eval:gemini`) — a black-box reason-code check
for a closed Gemini model. The committed gold set is an unsigned draft, so it cannot promote a
version. No model is called unless `GEMINI_EVAL_ENDPOINT` points at a BAA-covered HTTPS endpoint.
See [`docs/EVALS.md`](docs/EVALS.md).

**Behavioural telemetry (Hotjar)** (`src/lib/hotjar.ts`, `src/components/analytics/`) — an
SSR-safe Hotjar wrapper initialised from the root layout, fixed-name product events (filters, tab
views, simulator runs, error boundary), and `data-hj-suppress` masking on every verbatim,
session-telemetry, and simulator-input surface. Dev-only tooling, excluded from production
builds: a floating QA harness (`?debug=hotjar`) and a synthetic-data insights dashboard at
`/dev/hotjar-insights`, both driven by `src/test/fixtures/hotjarSyntheticData.ts`. See
[`docs/HOTJAR_TELEMETRY.md`](docs/HOTJAR_TELEMETRY.md), and
[`docs/PRIVACY_HOTJAR_DPIA.md`](docs/PRIVACY_HOTJAR_DPIA.md) before enabling it for real users.

**Product analytics (Mixpanel)** (`src/lib/mixpanel.ts`, `src/lib/mixpanel-events.ts`) — a typed,
PHI-safe Mixpanel client (localStorage persistence, DNT respected, no session replay) initialised
alongside Hotjar from the root layout. Catalogue events cover dashboard engagement, NPS/sentiment
ingestion, and safety gating; `identify` / `reset` are ready for when workforce auth lands.
Server-side ingest in `src/backend/analytics/mixpanelServer.ts` dual-tracks categorical props only
(never verbatim or other PHI). Backfill ~90 days of synthetic events with
`npm run generate-data` (or `-- --dry-run` to preview); older import path:
`npm run mixpanel:import`. Live board:
[Ellyra Pulse Mixpanel dashboard](https://mixpanel.com/project/4070033/view/4566488/app/boards#id=11588335).

**Tests** (`bun run test`) — backend vitest tests (`src/backend/**/__tests__/`) covering
redaction, the safety gate, lexicon ABSA, routing, JWT/HMAC auth, paging, shadow mode, the
quota corpus, dashboard metrics, the Gemini eval scorer, and full request/response integration
through the dispatcher — run against both the in-memory repository (always) and the real Postgres
repository (when `DATABASE_URL` is set) — plus frontend tests (`src/test/`) for the Hotjar wrapper,
Mixpanel sanitisation / synthetic catalogue, and related fixtures. `docs/VALIDATION_REPORT.md`
records an earlier run and is not the current count. What those tests do and do not decide is in
[`docs/EVALS.md`](docs/EVALS.md).

**CI** (`.github/workflows/ci.yml`) — applies migrations through `0004_session_model_version.sql`, generates and verifies the quota corpus, checks the Gemini gold set without calling a model, seeds Postgres, then runs the test suite against both repositories, plus `tsc --noEmit` and `eslint` scoped to `src/backend`.

### Known gaps and caveats (read before treating this as production-ready)

- **Live survey triggers are out of scope.** They belong in the actual Ellyra Health app's
  codebase, which this repo doesn't have access to.
- **Cloudflare Workers + `pg`:** `vite.config.ts` targets Cloudflare via Nitro, but the Postgres
  repository uses `pg` (node-postgres), which needs raw TCP sockets — not available in the
  standard Workers runtime. Deploying this to Cloudflare as-is will not be able to reach
  Postgres; either run the backend on a Node-compatible target, or switch to a Workers-compatible
  driver (e.g. Neon's serverless driver, or Cloudflare Hyperdrive) before deploying there.
- **The name-redaction heuristic is not a clinical NER model.** It only catches a name following
  a self-introduction cue ("this is X", "my name is X"); a name mentioned any other way is not
  redacted. Replace with an approved medical NER service before production use — see the comment
  in `src/backend/ingestion/redaction.ts`.
- **Auth is real but self-issued.** `auth.ts` verifies JWTs cryptographically, but there's no
  real identity provider behind it yet — `scripts/mint-dev-token.mjs` is a dev-only stand-in.
- **Realtime is single-process.** The SSE event stream is an in-memory pub/sub — it works
  correctly but doesn't fan out across multiple server instances; that needs a shared broker
  (e.g. Redis pub/sub) before horizontal scaling.
- **The scorecard is on the corpus; verbatim cards are not.** Feature, quadrant, ABSA, and
  closed-loop stats come from `getLiveDashboard()`. The verbatim list is still the fixtures in
  `src/lib/nps-data.ts`, and closed-loop actions do not persist.
- **The Gemini gold set is unsigned.** `bun run eval:gemini` validates draft cases and will not
  promote a model until a clinician sets held-out rows to `signed`. See `docs/EVALS.md`.
- **Hotjar is not cleared for real patient data.** Hotjar does not sign a HIPAA BAA, masking
  via `data-hj-suppress` is opt-in per element, and `initHotjar()` is not yet gated on user
  consent (required for UK/EU users). Until the decisions in `docs/PRIVACY_HOTJAR_DPIA.md` are
  signed off, leave `VITE_HOTJAR_SITE_ID` unset in any deployment that shows real feedback.
  `resetHotjarUser()` also isn't wired to a logout yet — the frontend has no auth flow.
- **Production builds must not set `VITE_ENABLE_HOTJAR_DEBUG=true`** — doing so compiles the
  dev QA harness and `/dev/hotjar-insights` into the bundle (as lazy chunks).
- The pre-existing Lovable-generated frontend has ~390 Prettier formatting violations unrelated
  to this work (`bun run lint` unscoped will show them); CI's lint step is scoped to
  `src/backend` for that reason.

## Future roadmap (next concrete steps)

1. Pick a Postgres-reachable deployment target (or a Workers-compatible driver) before deploying
   to Cloudflare — see the caveat above.
2. Replace the dev JWT issuance with the real workforce identity provider.
3. Replace the heuristic name-redaction pass with the approved medical NER service, keeping the
   existing regression test corpus (`src/backend/ingestion/__tests__/redaction.test.ts`) as a
   baseline and expanding it (OCR spacing, Unicode, adversarial text).
4. Replace the remaining verbatim fixtures in `src/lib/nps-data.ts` with corpus or API reads, and
   persist closed-loop actions. The scorecard path already uses `src/lib/live-dashboard.ts`.
5. Move realtime pub/sub to a shared broker before running more than one server instance.
6. Resolve the Hotjar privacy decisions (`docs/PRIVACY_HOTJAR_DPIA.md` §5), then add consent
   gating to `initHotjar()` and wire `resetHotjarUser()` into logout once auth exists.
7. Layer in Phase 4's deeper analysis (root-cause quadrant, driver analysis, outcome correlation,
   taxonomy re-clustering) once the above is live and generating real data.

---

## Standalone HTML version

[`standalone/ellyra-pulse-standalone.html`](standalone/ellyra-pulse-standalone.html) is the whole
dashboard in one self-contained file: all four tabs (executive scorecard, root cause & ABSA,
verbatims & closed loop, workflow simulator), with the same seeded corpus, filters, charts and
simulator pipeline as the running app. Download it and open it in any modern browser — no
install, no server. The JavaScript and CSS are inlined and the page makes no network requests:
it uses system fonts instead of Google Fonts, and `@/lib/mixpanel` and `@/lib/hotjar` are aliased
to no-op stubs in `standalone/stubs/`, so no analytics or session-recording code is bundled. A
banner at the top marks all data as synthetic. Closed-loop actions do not persist (as in the app).

The shared UI lives in `src/components/nps/Dashboard.tsx`, which the `/` route also renders.
To rebuild the file after changing the dashboard:

```sh
npm run build:standalone
```

## How to bring up the app

The frontend and backend API run as a single TanStack Start process (`bun run dev` / `npm run
dev` under the hood) — there's no separate server to start.

**Prerequisites:** [Node.js](https://nodejs.org) 20.19+ or 22+ (npm comes with it) — Vite 8
and Vitest 5 do not run on Node 18 or earlier. [Bun](https://bun.sh) is optional but used
automatically if present (`bun.lock` is checked in) — it installs faster. Installing with npm
(rather than bun) currently needs `npm install --legacy-peer-deps` because of a pre-existing
peer-dependency conflict.

**Quick start (recommended):**

| Platform | Start | Stop |
|---|---|---|
| macOS / Linux | [`./start.sh`](start.sh) | [`./stop.sh`](stop.sh) |
| Windows (PowerShell) | [`./start.ps1`](start.ps1) | [`./stop.ps1`](stop.ps1) |

```sh
git clone https://github.com/mayukhg/ellyra-pulse
cd ellyra-pulse
./start.sh          # installs dependencies on first run, then starts the app
```

Then open **http://127.0.0.1:5173**. On first run the script also generates `.env` with fresh
`AUTH_JWT_SECRET`/`INGEST_HMAC_SECRET` values (see `.env.example`) — the backend needs these to
verify requests. It writes a PID file (`.ellyra-pulse.pid`) and logs (`.ellyra-pulse.log`) so
`./stop.sh` can find and stop the right process, and detects if the app is already running so it
won't start a second copy.

**Flags:**

| Flag | Effect |
|---|---|
| `--host`, `--port` | Override the bind address (default `127.0.0.1:5173`) |
| `--with-postgres` | Use a real Postgres database instead of the in-memory store — run `scripts/setup-postgres.sh` first |
| `--shadow` | Sets `INGESTION_MODE=shadow`: ingest requests are evaluated (redaction, safety gate, ABSA, routing) but nothing is persisted or paged |

**Using real Postgres instead of the in-memory store:**

```sh
bash scripts/setup-postgres.sh          # creates the role/db and applies db/migrations/*.sql
bun scripts/generate-synthetic-data.mjs # writes data/synthetic/generated/*.jsonl
bun scripts/seed-postgres.mjs           # optional: load that corpus into Postgres
DATABASE_URL=postgres://ellyra:ellyra_dev_pw@127.0.0.1:5432/ellyra_pulse ./start.sh --with-postgres
```

**Manual start**, if you'd rather not use the scripts:

```sh
npm i          # or: bun install
npm run dev    # or: bun run dev
```

**Verifying the backend is up**, once the app is running:

```sh
# Mint a workforce session token (dev-only — see scripts/mint-dev-token.mjs)
source .env
TOKEN=$(AUTH_JWT_SECRET=$AUTH_JWT_SECRET node scripts/mint-dev-token.mjs administrator)

curl -H "Authorization: Bearer $TOKEN" \
  "http://127.0.0.1:5173/api/v1/metrics/executive?from=2026-03-01&to=2026-09-21"
```

This should return live metrics computed from the synthetic quota corpus (built into the
in-memory store on first API request, or seeded into Postgres — see `data/synthetic/README.md`).

**Optional — Hotjar behavioural telemetry:** set these in `.env` or `.env.local` (see
`.env.example`). They're inlined at build time, so rebuild/restart after changing them.

| Variable | Effect |
|---|---|
| `VITE_HOTJAR_SITE_ID` | Hotjar site ID; Hotjar doesn't load at all when unset |
| `VITE_HOTJAR_VERSION` | Snippet version (default `6`) |
| `VITE_ENABLE_HOTJAR_DEBUG` | `true` = Hotjar debug logging + dev tooling compiled in. **Leave unset/`false` for production** |

In dev, the Hotjar QA harness sits collapsed in the bottom-right corner and the insights
dashboard is at **http://127.0.0.1:5173/dev/hotjar-insights**. Full guide:
[`docs/HOTJAR_TELEMETRY.md`](docs/HOTJAR_TELEMETRY.md).

**Optional — Mixpanel product analytics:** set these in `.env` or `.env.local` (see
`.env.example` / `.env.local.example`). Client tracking is disabled when the project token is
unset. Service-account vars are only needed for `npm run generate-data` / `npm run mixpanel:import`.

| Variable | Effect |
|---|---|
| `NEXT_PUBLIC_MIXPANEL_TOKEN` | Project token for the browser SDK (also accepts `VITE_MIXPANEL_TOKEN`) |
| `MIXPANEL_SERVICE_ACCOUNT_USERNAME` | Service account user for the Import / Engage APIs |
| `MIXPANEL_SERVICE_ACCOUNT_SECRET` | Service account secret (server-only; never ship to the client) |
| `MIXPANEL_PROJECT_ID` | Numeric project id required by the Import API |

Board: [Ellyra Pulse Mixpanel dashboard](https://mixpanel.com/project/4070033/view/4566488/app/boards#id=11588335).

**Using the dashboard UI once it's running:** see [`docs/HOW_TO_USE.md`](docs/HOW_TO_USE.md) for
a walkthrough of all four dashboard workflows (executive scorecard, root-cause drill-down,
verbatim review/closed-loop actions, and the sandbox simulator), plus the developer-only UX
telemetry tools, each with a diagram and click-by-click steps.
