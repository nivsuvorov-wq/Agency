# KEY × K15 server ingress — implementation candidate

**Status: not deployed; do not connect to production forms or store real client data until the release gate is passed.** This is a server-side integration scaffold, not a live CRM connector.

## Included
- Node.js 22+ HTTP ingress endpoint for signed external-form webhooks.
- HMAC-SHA256 signature verification (`X-Key-Signature: sha256=<hex>`).
- Input normalization and validation; landing URL cleanup; no raw payload logging.
- PostgreSQL schema with contacts, leads, event history table and unique `(provider, submission_id)` idempotency key.
- Transactional persistence example, contact matching by normalized phone/email, first-touch preservation, last-paid-touch update only when paid attribution is present.
- Unit tests for validation, URL cleanup, signature verification and duplicate handling at the adapter contract level.

## Important integration gap
The actual form provider is unknown. Its webhook signature scheme, retry behavior, event envelope, and stable submission ID must be verified before writing a provider-specific mapper. The actual production CRM is also not identified; this scaffold writes to a PostgreSQL reference store and does not push records into an external CRM. Do not treat the reference store as the final CRM without an explicit architecture decision.

## Local tests
```bash
npm test
```

## Environment
Copy `.env.example` to a secure environment manager (do not commit secrets). Configure:
- `DATABASE_URL`: PostgreSQL connection string.
- `FORM_WEBHOOK_SECRET`: strong secret configured on the provider side.
- `FORM_PROVIDER_ID`: stable provider key used in the webhook route.
- `INTERNAL_API_TOKEN`: reserved internal token; direct lead ingestion is intentionally disabled until a trusted authenticated caller is defined.
- `PORT`: optional, default 8787.
- `PGSSL`: set to `disable` only for isolated local development; default expects TLS with certificate validation.

Apply the Event Core schema only through the guarded `npm run migrate:db` flow after database/privacy review and the required manual preflight reports. Do not manually cherry-pick migrations or point this candidate runner at production. Run the service behind TLS, a firewall, request-rate limits, and a monitoring system. Rotate secrets if exposed.

## Endpoint contract
`POST /webhooks/forms/:provider`
- Content-Type: `application/json`
- Signature header: `X-Key-Signature: sha256=<HMAC-SHA256 of exact raw request body>`
- Body: canonical contract in `../MARKETING_ANALYTICS_INTEGRATION_SPEC.md`.
- `202`: accepted new submission; `200` with `duplicate:true`: idempotent replay; `401`: invalid signature; `422`: payload validation error; `503`: persistence error safe to retry.

`GET /health` is a liveness check only, not a full dependency readiness check.

## Still required before production
1. Confirm provider and implement its exact signature/envelope adapter.
2. Confirm final CRM and implement tested CRM sync; define source of truth and retry/dead-letter behavior.
3. Add rate limiting, request timestamp/replay window if supported by provider, structured redacted logs, alerting and operational dashboard.
4. Review concurrent contact creation and merge policy; test against a real PostgreSQL instance.
5. Implement consent/legal basis, role-based access, retention/deletion, backups, restore test, and audit policy.
6. Integrate Yandex Metrica success event only after confirmed form success; never include PII in analytics.
7. Run end-to-end QA against a staging form, staging database and staging counter. Do not count test leads as marketing conversions.

## Optional cloud voice transcription (V46.8 candidate)

`POST /api/voice/transcribe` accepts a raw audio body (`audio/webm`, `audio/ogg`, `audio/wav`, `audio/mpeg`, `audio/mp4`, or supported aliases) up to 20 MiB and sends it to OpenAI Audio Transcriptions from the server. It returns only the transcript and model metadata; audio and transcript are not written to the database or logged by this handler. The route has a per-principal in-memory rate limit (hard-capped at 10,000 active principals) and a 45-second provider timeout. Provider response bodies are streamed with a 64 KiB hard limit; oversized bodies are cancelled rather than buffered without bound. Invalid timeout/limiter configuration fails at handler creation. The in-memory limiter is only a process-local guard, not a shared quota or production rate-limit boundary. The default model is `gpt-transcribe`; override via `VOICE_TRANSCRIPTION_MODEL` only after evaluating the quality/cost tradeoff.

### Authentication is a release blocker, not a frontend token

The endpoint denies requests unless one of the following is configured:
- `VOICE_API_TOKEN`: bearer authentication for trusted server-to-server calls only. Never embed this token in the browser bundle.
- `VOICE_TRUST_PROXY_AUTH=true`: intended only behind a trusted reverse proxy that authenticates the user's existing KEY OS session, strips any client-supplied `X-Authenticated-User` header, and injects that header from the authenticated session. Keep the Node service bound to a private interface; default bind is `127.0.0.1`.

When `VOICE_TRUST_PROXY_AUTH=true`, the server now refuses to start unless `HOST` is `127.0.0.1`, `::1` or `localhost`. This supports only a same-host reverse proxy. A remote/container proxy requires a separately reviewed trusted-source allowlist and is not supported by this candidate. The proxy must still strip any inbound `X-Authenticated-User` value and inject it only after session validation. Keep proxy trust disabled until the host authentication and CSRF boundary is verified.

The optional browser client is activated only when the host app explicitly configures `window.KEYVoiceCloudConfig = { enabled: true, endpoint: '/api/voice/transcribe', getAuthHeaders: async () => ({}) }`. `getAuthHeaders` should rely on the host app's session/CSRF mechanism, never a shared server secret. Cloud recording uses `getUserMedia`/`MediaRecorder`; when disabled, V46.7's browser recognition path remains available. The transcript enters the existing review-first voice pipeline and does not itself transition Event Core state.

### Required before enabling
1. Connect the real KEY OS authentication/session and CSRF controls to the reverse proxy or authenticated route.
2. Keep `OPENAI_API_KEY` in the server's secret manager; never in HTML, JS, source control, or browser storage.
3. Confirm consent notice, lawful basis, retention/deletion policy and provider data terms before recording real client conversations.
4. Add a distributed rate limiter and request quotas at the gateway; current limiter is process-local.
5. Run HTTPS browser/device tests (Chrome/Android, Safari/iOS, desktop) with real microphone permissions, supported MIME types, provider timeout, and malformed audio.
6. Configure monitoring without transcript/audio/PII content, and complete security review before production.

This is an integration candidate only. It is not deployed and must not be enabled in production until those gates pass.


## First CRM vertical slice (internal-only foundation)

Migration `sql/003_crm_interactions_tasks.sql` adds users, interaction history, and next-task records. The command service in `src/crm-repository.mjs` writes an interaction and its next task in one transaction, checks that the actor and assignee are active, locks the idempotency key, and returns the original result for a replay. It is deliberately **not wired to an HTTP route**: a trusted authentication/session adapter and deny-by-default RBAC are required before exposing client data or writes.

Use the guarded Event Core migration runner described below rather than manually selecting or reordering numbered migration files. It applies the complete numbered sequence (including forward migration 002 and later migrations through 076) in numeric-prefix/filename order, while excluding read-only preflight scripts. The data-sensitive migrations 002, 004, 007 and 009 have explicit preflight gates; the runner stops at each gate until the matching report has been reviewed and the exact preflight filename has been acknowledged. Migration `011_crm_deals.sql` depends on the composite lead/contact uniqueness from `009` and the audit ledger from `005/006`. Migration `071_deal_lifecycle_schema_alignment.sql` is intentionally sequenced after `034_crm_attachments.sql`, because it adds the optional attachment foreign key to `key_deal_lifecycle_events`; it was moved out of the earlier 031 slot, where the referenced table did not yet exist. Migration `007` intentionally fails and rolls back if phone collisions remain; it never merges or deletes contacts automatically. Migration `006` adds database triggers that reject UPDATE, DELETE, and TRUNCATE against the audit ledger for ordinary SQL operations; database owners/superusers can still alter or disable triggers, so database role grants and monitoring remain required. The runner is not a production deployment mechanism; production rollout requires a separately reviewed release process.

### Disposable PostgreSQL acceptance environment

Requirements: Docker Compose, Node.js 20+, npm access to install the declared `pg` dependency.

```bash
cd server
npm install
docker compose -f docker-compose.postgres-test.yml up -d --wait
KEY_OS_TEST_DATABASE_URL='postgres://keyos_test:keyos_test_local_only@127.0.0.1:55432/keyos_test' \
KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 PGSSL=disable npm run test:postgres:safe
docker compose -f docker-compose.postgres-test.yml down -v
```

This compose file binds only to `127.0.0.1` and uses a disposable in-memory database volume. The safe runner verifies loopback host, exact disposable database/user, live PostgreSQL 16 version, an empty `public` schema, and absence of stale `keyos_it_*` schemas before it starts the acceptance harness. The harness creates temporary schemas and removes them afterward. The explicit opt-in flag is still required because the harness creates and drops database objects. Never use these credentials or this command against production or a database containing real client data. The PostgreSQL acceptance result remains unverified until the command has actually run successfully.

### Authentication/RBAC primitives and automated gates

`src/authz.mjs` now provides fail-closed primitives only: it accepts a host application's injected trusted session resolver and authoritative user lookup, rejects inactive/unknown-role users, exposes the actor ID from the resolved principal, and denies permissions unless an explicit policy is injected. It does **not** interpret arbitrary browser identity headers, implement a session provider, decide team/ownership scope, or enable CRM routes. The role/permission matrix remains a draft pending product-owner decisions and host-session integration.

`.github/workflows/key-os-candidate-ci.yml` defines separate unit/build and disposable-PostgreSQL acceptance jobs. The PostgreSQL job is configured to run on GitHub Actions; it has not been executed from this local environment. A green local unit suite is not evidence of PostgreSQL transaction/concurrency acceptance.

## Lead responsibility migration and scoped reads (internal candidate only)

Before applying `sql/004_responsible_user_fk.sql`, run the read-only `sql/004_responsible_user_preflight.sql` against a reviewed non-production copy. It reports UUIDs that match existing users, unresolved UUIDs, blank values, and non-UUID legacy values. The migration preserves the legacy `responsible_id` column and only backfills `responsible_user_id` when the legacy value is a valid UUID matching an existing `key_users.id`. Names, emails, and unresolved UUIDs are left unmapped for manual reconciliation.

`src/lead-scope-repository.mjs` is a query-level scope primitive for **agent-owned leads only**. The actor ID comes from the trusted principal supplied by the host. Role checks and ownership predicates are enforced before/inside the SQL query; manager/admin/operations access is denied because their policy has not been approved. This repository is not connected to HTTP routes. It does not establish contact ownership, task visibility, export policy, team membership, or full RBAC.

PostgreSQL acceptance now includes a fixture proving the forward migration maps a matching UUID and leaves a legacy name untouched. These tests remain unverified until run against an actual disposable PostgreSQL database (locally or through GitHub Actions).


### Task scope repository (not wired to routes)

The task scope repository limits list, read, and status update operations to tasks joined to leads assigned to the trusted active agent. Unlinked tasks are excluded intentionally. Status changes now require a transaction-capable pool and write `key_audit_events` in the same transaction as the status mutation; if audit insertion fails, the status change rolls back. Repeating the current status is a no-op without a duplicate audit event. Route-level tests and live PostgreSQL acceptance remain required before enablement.

See `../AUTHORIZATION_DECISION_REGISTER_V46_8.md` for unresolved owner decisions, including the current task-visibility policy mismatch. No role policy is approved by the candidate implementation.

## CRM HTTP runtime (internal-only; source-wired, acceptance pending)

The earlier narrow route-factory note below described a historical candidate state and is superseded by the current first-slice composition. The active `src/server.mjs` creates the employee login/MFA runtime, composes `createFirstSliceCrmRuntime`, and passes `crmRuntime.handleCrmRequest` to `createKeyHttpServer({ crmHandler })`. The active handler exposes the current scoped CRM, catalogue, buyer matching, calendar/showing, deals/lifecycle, attachments, finance, KPI, analytics, operations, notifications, workflow and metadata route families.

Local Admin's `EVENT_CORE_AUTH` mode calls this API through its same-origin loopback BFF. The BFF is not the authorization authority: Event Core resolves the trusted server session, enforces Origin/CSRF, role/action policy and repository-level record scope. Local Admin's separate `LOCAL_DEMO_ONLY` mode remains a synthetic Local JSON sandbox and does not initialize the Event Core runtime.

This is source wiring only. Event Core migrations, secrets, browser cookie behavior, BFF-to-handler contracts, PostgreSQL acceptance and full user journeys have not been accepted on this branch. Product remains `INTERNAL_ONLY`; do not use real client data or expose either service externally. See `docs/security/KEY_OS_LOCAL_ADMIN_EVENT_CORE_INTEGRATION_AUDIT_2026-12-12.md`.

Run focused route/auth/scope tests:

```bash
cd server
node --test tests/crm-http.test.mjs tests/authz.test.mjs tests/contact-scope-repository.test.mjs tests/lead-scope-repository.test.mjs tests/task-scope-repository.test.mjs
```


## Canonical CRM booking / deal command (internal-only; wired to Event Core CRM routes)

Migration `sql/011_crm_deals.sql` adds `key_deals`, the canonical CRM identity for one confirmed booking. One lead may have multiple bookings; each booking gets its own deal ID. The deal stores the canonical lead/contact pair, the immutable booking-agent ID, the trusted recorder ID, booking time and optional project/property references. It does not store commission amounts or cash movements; Finance references `key_deals.id` in its own bounded tables within this same Event Core database.

`src/deal-repository.mjs` implements the transactional create command. It derives contact identity from the locked canonical lead, serializes actor-scoped idempotency keys, rejects changed-payload key reuse, and requires an explicit host authorization callback. When a canonical `propertyId` is supplied, the command locks the lead and property/project rows, rechecks that inventory is `available` and the project is bookable, creates the canonical deal, conditionally changes the property to `reserved`, and appends property history/audit in the same transaction. The database trigger appends the `deal.booked` audit event in that transaction as well.

The active `src/server.mjs` mounts `createFirstSliceCrmRuntime`. That runtime injects the deal command into `createCrmHttpHandler` and supplies the reviewed first-slice policy: a manager records the booking on behalf of the agent currently responsible for the lead. The POST `/api/crm/leads/:leadId/deals` route is manager-only, verifies mutation protection, and derives the actor ID from the trusted principal. A scoped GET route lists deals for a lead. The Local Admin manager booking form calls this CRM route, sends the selected canonical property ID and an idempotency key, and refreshes the deal list after success.

Confirmed deal rows reject UPDATE, DELETE and TRUNCATE. Lifecycle changes use the separate deal-lifecycle repository and its permission/evidence rules. Cancellation and correction remain unavailable until their own policy and compensating-event workflow are approved. The disposable PostgreSQL fixture covers canonical deal creation, same-key retry, lifecycle permissions and audit rollback. A separate competing-booking case now covers two different leads and idempotency keys racing for one canonical property; it asserts one winner, one 409 loser, one deal/audit, one property-history entry and a reserved final inventory state. This new race assertion is authored but **NOT_RUN**. A route-level `crm-http.test.mjs` regression also covers manager-only access, mutation verifier fail-closed behavior, payload validation, 201/200 response semantics and 409 conflict propagation; it is authored but **NOT_RUN**. A `first-slice-crm-runtime.test.mjs` regression also sends requests through the actual Node HTTP server and checks the runtime's manager/current-responsible-agent booking policy against the real deal repository with a fake transaction pool, including Origin/CSRF verification; it is authored but **NOT_RUN**. This remains internal-only and is not production migration approval.



## Finance core persistence (migration 012; internal-only)

Migration `sql/012_finance_core.sql` adds three bounded Finance tables in the same Event Core PostgreSQL database:

- `key_finance_commission_bases`: one commission basis per canonical `key_deals.id`, with standard/own-client classification, currency, expected commission, explicit confirmation and evidence references. Confirmed commission requires a positive amount and at least one evidence reference. Changes are versioned, reasoned and audited.
- `key_finance_expenses`: planned/accrued/cancelled obligations, with fixed/variable and direct-deal/overhead classification. Direct deal costs require a canonical deal ID. Payment state is derived from linked actual movement rows (including partial payments), never manually asserted on the obligation.
- `key_finance_movements`: positive `NUMERIC(24,6)` amounts with explicit direction, currency, optional deal/expense/agent references, compensation month and transfer group. Movements are immutable except for a one-way, evidence-backed reconciliation metadata transition. Migration 076 rejects new linked reversals and the retired commission_refund type; the legacy reversal_of_id column and any historical rows remain untouched.

All three tables reference canonical KEY OS IDs and append to the existing `key_audit_events` ledger in the same transaction. Audit payloads intentionally omit counterparty and free-text purpose/description fields. No P&L, tax calculation, FX conversion, bank sync, finance API or browser persistence is introduced by this migration. Internal transfers are represented as paired rows sharing a transfer group and must be reconciled as such by a later command/read-model.

Apply migration 012 only after 011 and only in the disposable PostgreSQL 16 acceptance environment. No production data or real bank statements are used. This migration does not grant permissions or mount Finance routes.


### Finance account opening and paired transfers (migration 061; internal-only)

`sql/061_finance_accounts_transfers.sql` adds an immutable account register with a one-time, evidence-backed opening balance. It also enforces that every internal transfer is represented by exactly two same-currency, same-amount movement rows with opposite directions and distinct account references. The deferred database constraint rejects an incomplete pair at transaction commit. The repository exposes an idempotent account-opening command and one atomic paired-transfer command; the legacy single-row movement command rejects `internal_transfer`. GET `/api/crm/finance/accounts/balances?asOf=YYYY-MM-DD` returns account balances in the account's own currency. The opening baseline is the balance at the start of the stated opening date; same-day movements are counted on top of it. The confirmed balance is this immutable baseline plus reconciled net movements from the opening-balance date through the requested date. Unreconciled inflows and outflows are returned separately and never alter confirmed balance. Movements with no account, an unknown account reference, a currency mismatch, or a date before that account's opening baseline are grouped under `unallocated` with a reason, account reference, currency, net reconciled movement and pending inflow/outflow. New movements referencing a registered account must use its currency. These are not presented as cash balances. No cross-currency total is produced.\n\nThe account and paired-transfer commands are exposed through guarded manager-only CRM routes. No available-balance figure is calculated, and unreconciled transfers are not treated as bank-confirmed cash.

The disposable PostgreSQL acceptance fixture applies migration 061 and contains synthetic account, opening-evidence, paired-transfer, audit and immutability assertions. This acceptance code is authored but NOT_RUN. Do not apply this migration to production.

### Finance write-command boundary (internal-only)

The manager-only POST `/api/crm/finance/accounts` route opens an immutable cash/bank account baseline using an evidence reference. POST `/api/crm/finance/transfers` records one atomic paired internal transfer; both legs share a transfer group, currency and amount, and are committed together. Both routes require the existing `finance.movement.record` capability and mutation verification. They do not create an available-balance report; the opening balance is a declared baseline and actual balances remain subject to reconciliation.

`src/finance-repository.mjs` provides fail-closed command primitives for recording a commission basis against a canonical CRM deal, recording an expense/obligation, recording an actual cash movement, and reconciling a movement against an evidence reference. Each command requires the trusted server principal's actor ID and an explicit injected authorization policy. It uses Event Core's existing PostgreSQL pool, transaction boundary, canonical `key_deals`/`key_users` references and migration 012's audit triggers. Command idempotency is actor-scoped; changed-payload key reuse returns a conflict.

The Finance repository and read model are injected by the active first-slice CRM runtime. The guarded manager routes expose account opening and atomic paired transfers, alongside existing commission and movement commands. The repository does not calculate P&L/tax, import bank statements or independently authorize roles. Expense settlement is derived from actual movement rows; an obligation cannot be manually marked paid. Account-level confirmed balance is available from the evidence-backed opening baseline and reconciled movements only; pending movements remain separate. Unallocated movements are not cash balances. New reversal links are prohibited by migration 076. Historical reversal metadata remains available for legacy history and is not included in current compensation calculations.


### Finance read model (internal-only)

`src/finance-read-model.mjs` adds authorized, read-only repeatable-read snapshots for the operational overview, one CRM deal's commission/expense/movement history, and the unreconciled-movement queue. Both overview and deal reads require explicit injected host policies; inactive/unknown users and policy errors fail closed. Deal history includes cash movements linked indirectly through a direct-deal expense.

The overview groups cash movements by currency, direction and reconciliation state; expenses by currency, obligation status and cost class; and commission bases by currency/confirmation state. Commission bases are a current all-deals snapshot, while movement and expense totals honor the requested date period. The response explicitly does not claim a cash balance (there is no opening-balance model), verified bank cash for unreconciled rows, statutory P&L or tax figures. This read model is not mounted to an HTTP route or UI.

## Manager manual lead intake (internal candidate)

The authenticated CRM handler also exposes a deliberately narrow manager workflow:

- `POST /api/crm/leads` — creates one contact and one manual lead in a single PostgreSQL transaction, then appends the lead-created audit event in that same transaction. The actor is derived from the trusted manager session; actor/contact IDs are not accepted from the request body.
- `GET /api/crm/agents?limit=100` — returns only active `agent` users and only the fields needed for assignment. The route requires the manager role and the named `lead.assign` capability.

Manual lead creation uses the `manual` provider namespace and the caller's opaque request key for idempotency. The payload hash is stored in `raw_metadata` so a retry with the same key and same payload returns the original record, while reusing the key with a different payload returns `409 idempotency_conflict`.

Phone keys use the same Russian 10-digit normalization as migration `007_phone_key_ru_normalization.sql`. Advisory locks serialize matching phone/email identity keys, and the canonical unique indexes remain the final integrity boundary. If either identity already exists, creation returns `409 contact_identity_conflict`; it does not merge contacts or attach a new lead to an existing contact. A dedicated manager contact-search/review workflow is required before safe reuse can be offered.

The first Local Admin UI only supports initial assignment of unassigned leads. It obtains the current assignment version from the existing manager preview route and invokes the existing atomic assignment command. Reassignment and per-task handoff are intentionally not exposed by this UI yet. This remains `INTERNAL_ONLY`; run the disposable PostgreSQL acceptance suite before treating the command as validated.

### Finance overview integration (manager read-only)

The active first-slice CRM runtime now composes the existing `finance-read-model.mjs` with explicit host capability checks for `finance.read`. Authenticated manager requests may read `GET /api/crm/finance/overview?from=YYYY-MM-DD&to=YYYY-MM-DD`; the Local Admin Finance workspace consumes this endpoint. It presents actual movement rows by currency/direction/reconciliation, expense obligations by status/class, and expected commission bases separately. This is intentionally not a cash balance, P&L, statutory accounting or tax report. Finance command primitives remain unmounted and require separately reviewed capability wiring before any user-facing writes are enabled.

### Finance entry commands (manager-only)

The runtime composes `finance-repository.mjs` with fail-closed host capability callbacks. The CRM API exposes manager-only POST `/api/crm/finance/commission-bases` and POST `/api/crm/finance/movements` (commission receipts only in this slice), plus GET `/api/crm/finance/deals` for the finance deal picker. Both writes require the browser mutation-integrity verifier and named Finance action authorization. Commission basis is one-per-deal; a confirmed basis requires evidence references. A commission receipt is a positive inflow linked to a canonical deal and begins unreconciled. Idempotency keys are required. Historical note from the initial finance slice: later migrations and current source supersede this limited state. Migration 076 retires new refund/reversal movements; existing historical rows remain untouched.

### Finance reconciliation queue and command

Manager-only GET `/api/crm/finance/unreconciled-movements?limit=50&offset=0` lists pending movements through the Finance read capability. Mutation-protected manager-only POST `/api/crm/finance/movements/reconcile` accepts `movementId`, `evidenceRef` and `requestId`; it requires the `finance.movement.reconcile` capability. The command performs a one-way reconciliation transition, keeps the movement's amount/date/type immutable, and is audited by migration 012 triggers. A repeated request with the same evidence is idempotent; conflicting evidence is rejected. Migration 012 must be applied before runtime use.

### Finance expense register and payments

Manager-only GET `/api/crm/finance/expenses?status=planned&limit=100&offset=0` lists expenses with cumulative paid and outstanding amounts. POST `/api/crm/finance/expenses` records a planned or accrued expense; `costClass=company_overhead` requires no deal, while `costClass=direct_deal_cost` requires a canonical deal ID. Planned records require `plannedDate`; accrued records require `incurredDate`. POST `/api/crm/finance/expenses/:id/payments` records a partial or full payment as an immutable `expense_payment` outflow. Payments require an accrued expense, matching currency, and cannot cumulatively exceed the expense amount. Each payment starts unreconciled and uses the existing Finance reconciliation workflow. Both write routes require mutation protection and explicit Finance capabilities. Migration 012 must be applied before runtime use.

### Finance expense register and payments

Manager-only GET `/api/crm/finance/expenses?status=planned|accrued|cancelled&limit=100&offset=0` returns the expense register with paid totals and outstanding balances. Manager-only POST `/api/crm/finance/expenses` records planned or accrued expenses using the existing Finance expense ledger and requires `finance.expense.record`. Direct deal costs must reference a deal; planned records require `plannedDate`, accrued records require `incurredDate`.

Manager-only POST `/api/crm/finance/expenses/:id/payments` records a partial or full `expense_payment` outflow using the existing movement ledger and requires `finance.movement.record`. Only accrued expenses can be paid; currency must match and payments cannot exceed the remaining amount. Each payment is a separate immutable movement and remains unreconciled until checked through the reconciliation workflow. Migration 012 must be applied before runtime use.


### Agent commission allocations and payouts

Manager-only endpoints:

- `GET /api/crm/finance/agent-compensation?limit=&offset=` — per-deal agent commission register and the latest 200 payout operations.
- `POST /api/crm/finance/agent-compensation/allocations` — records one immutable commission share for a deal. The deal must have a confirmed commission basis; the agent is derived from the immutable booking-agent assignment. Body: `dealId`, `ratePercent` (0.0001–100, up to four decimal places), `idempotencyKey`.
- `POST /api/crm/finance/agent-compensation/payouts` — records a partial or full agent payout. Body: `dealId`, `agentId`, `compensationMonth` (first day of month), `movementDate`, `amount`, `currency`, optional `counterpartyRef`, `purpose`, `accountRef`, and `idempotencyKey`. The API fixes movement type to `agent_payout` and direction to `outflow`.

Earned compensation is the configured percentage of reconciled commission receipts. Registered agent payouts are tracked separately and reduce the remaining payable amount; later independent cash movements do not rewrite earned commission or prior payouts. Payouts already recorded (including payouts awaiting reconciliation) reserve the available balance, preventing duplicate/overpayment. Payouts remain in the existing immutable finance movement ledger and are reconciled through the standard manager reconciliation queue. Commission receipt reconciliation and payout recording serialize on the deal allocation row. No refund reserve or reversal offset is applied to earned commission or registered payouts. No currency conversion is performed. Migration `028_agent_commission_allocations.sql` must be applied before using these endpoints; it has not been applied in the current development branch.

- `GET /api/crm/finance/agent-compensation/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` — manager-only monthly accrual/payout report (maximum 366-day date window) plus lifetime agent payable balances grouped by agent and currency. Monthly earnings use reconciled commission receipts in the movement month; payouts are assigned to their declared compensation month. Lifetime outstanding is earned commission share less all registered payouts, including payouts awaiting reconciliation. Later independent movements do not reduce these historical values. Negative balances represent advances. No cross-currency aggregation.

- `GET /api/crm/finance/agent-compensation/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` — manager-only monthly accrual/payout report (maximum 366-day date window) plus lifetime agent payable balances grouped by agent and currency. Monthly earnings use reconciled commission receipts in the movement month; payouts are assigned to their declared compensation month. Lifetime outstanding is earned commission share less all registered payouts, including payouts awaiting reconciliation. Later independent movements do not reduce these historical values. Negative balances represent advances. No cross-currency aggregation.

## Sales analytics — agent activity metrics

The manager-only `GET /api/crm/analytics/sales?from=YYYY-MM-DD&to=YYYY-MM-DD` report also returns `agentActivity` rows derived from canonical CRM events:

- first outbound response count and average/median elapsed hours from lead receipt to its first outbound interaction;
- outbound interactions and meeting-channel interactions;
- tasks completed during the selected period;
- current overdue open-task backlog (a point-in-time count, not a period flow).

First-response attribution belongs to the actor who recorded the first outbound interaction for the lead. Completed-task counts use the task assignee and completion update timestamp. The report retains historical agent identities for the selected period, including currently inactive agents.

These are operational measures, not a composite performance score. They depend on accurate interaction/task recording; meeting count is not proof of meeting quality or attendance. The overdue backlog is intentionally current as of report execution and is not constrained to tasks created in the selected period. No plan attainment, quality score, or unrecorded phone/messenger activity is inferred.

## Agent monthly KPI plans

Migration `029_agent_kpi_plans.sql` adds append-only monthly agent plan headers and metric targets. Manager-only authenticated endpoints:

- `GET /api/crm/kpi/agents` — agent directory for plan assignment.
- `GET /api/crm/kpi/plans?periodMonth=YYYY-MM-01` — latest plan version per agent for a month.
- `POST /api/crm/kpi/plans` — create a new plan version; body allowlist: `agentId`, `periodMonth`, `targets`, `idempotencyKey`. Mutation protection is required.
- `GET /api/crm/kpi/performance?periodMonth=YYYY-MM-01` — plan-vs-actual metrics.

Supported metrics: leads received, first outbound responses, average first-response hours, meeting-channel interactions, bookings, completed deals, and completed tasks. Lower response time is better; all other metrics use a higher-is-better threshold. A zero target is treated as achieved when the actual is present. Missing actuals remain null rather than being represented as zero.

Plans are immutable. Changing a target creates a new version; the read model selects the latest version for that agent/month. Idempotency is scoped to the manager and request key. No plan is auto-generated and no employee pay is tied to KPI results.

Attribution caveats: lead intake is attributed to the lead's current responsible agent; first response to the actor recording the first outbound interaction; meetings to the actor logging an outbound meeting interaction; bookings to the immutable booking agent; completed deals to the booking agent; completed tasks to the task assignee. Reassignments may therefore affect historical lead intake attribution. These metrics measure recorded CRM activity, not unrecorded work or interaction quality. Migration 029 must be applied before using these endpoints.

## Manager operations overview

Manager-only `GET /api/crm/operations/overview` returns a current operational snapshot without changing assignments or task status.

- Agent workload: count of leads currently assigned to each active agent, open tasks, overdue open tasks, and open tasks due in the next 24 hours.
- Attention queue: open tasks overdue or due within the next 24 hours, with lead contact and assigned agent context.
- Signals: overdue tasks, tasks due in 24 hours, leads without a responsible agent, and leads received more than 48 hours ago with no recorded outbound interaction.

The queue is bounded to 100 tasks by default. The task list includes overdue items first, then the nearest due dates. The workload lead count is all currently assigned leads (not a lifecycle-filtered active-lead count). The unassigned count is all leads with no responsible agent. The untouched-lead signal is based on absence of a recorded outbound interaction and does not infer actual phone, email, or messenger activity. All counts are operational signals, not an automatic agent quality or overload score. No arbitrary workload threshold is applied. The endpoint is backed by the canonical Event Core database and requires no new migration.

## CRM notification inbox

Migration `030_notification_receipts.sql` adds per-user read receipts only. Notification content is derived from canonical CRM records and audit events; no second business-event store is introduced.

- `GET /api/crm/notifications?limit=50` returns a bounded inbox (1–100).
- Mutation-protected `POST /api/crm/notifications` with `notificationKey` marks an item read for the authenticated user.
- Agents see recent lead assignment/reassignment events affecting their assignment (including reassignment away from them), task handoffs affecting their assignment, tasks created by another employee and assigned to them, and their open tasks overdue or due within 24 hours.
- Managers see team task status changes recorded by agents, the team task due/overdue queue, operational signals for overdue tasks, unassigned leads and leads without a recorded outbound interaction for 48+ hours, plus KPI metrics below the current month's plan where an actual value exists.
- Read receipts are scoped to the current user. Marking a notification read does not mutate leads, tasks, assignments, KPI plans or audit events.

The inbox is in-app only; it does not send push, email, SMS or messenger messages. Assignment notifications depend on the canonical `lead.assigned` / `lead.reassigned` audit events. Task creation notices are derived from task assignee/creator fields; task status changes use `task.status_changed` audit events. KPI alerts compare registered CRM actuals to the latest immutable plan for the current UTC month. Cumulative metrics use a pro-rated pace target for elapsed calendar days; average response time compares directly to its maximum target. Metrics without an actual value do not generate alerts. The new migration has not been applied.

## Manager workflow SLA policies (migration 031; preview-only)

Migration `031_crm_workflow_policies.sql` adds manager-configurable policy thresholds for:
- first outbound response after a lead is received;
- inactivity after the most recent outbound interaction;
- overdue open tasks.

The Event Core runtime composes `crm-workflow-automation-repository.mjs` and exposes:
- `GET /api/crm/automation/policies` — current policy settings;
- `PUT /api/crm/automation/policies` — update one allowlisted policy (manager principal, CSRF/mutation verification, audit event);
- `GET /api/crm/automation/preview?limit=100` — read-only list of currently breached policies with suggested manual next steps.

All policies are seeded by first manager configuration and are absent/disabled until explicitly configured. Thresholds are minutes, bounded to 1–10,080. The preview does not create tasks, interactions, assignments, notifications, or messages.
- Local Admin adds manager controls for the three thresholds and a read-only breach preview; the loopback Event Core proxy allowlists only the two policy/preview routes and their documented methods/query keys. This is intentional: a task requires a real linked interaction in the current canonical schema, so the system must not invent a customer contact to satisfy task creation. Lead assignment remains manager-controlled.

Workflow SLA preview remains explicit and read-only. Shared PostgreSQL scheduler/worker infrastructure has since been added, but workflow SLA policies are not connected to it; no automatic escalation is claimed. Migration 031 remains unapplied; the original preview slice was not deployed or end-to-end verified.

## Workflow Engine v1 (migration 032; explicit execution)

Migration `032_crm_workflow_engine.sql` adds:
- manager-configured workflow definitions with a version counter;
- idempotent run records unique by workflow and source audit event;
- internal workflow notifications addressed to manager(s) or the current responsible agent.

Supported triggers are the existing audit events `lead.created.manual`, `lead.assigned`, `lead.reassigned`, `interaction.recorded`, and `task.created`. Supported actions are internal notifications to active managers or to the current responsible agent. The engine does not create tasks, invent interactions, contact clients, or assign leads.

Event Core endpoints:
- `GET /api/crm/automation/workflows`
- `POST /api/crm/automation/workflows`
- `PUT /api/crm/automation/workflows/:id`
- `POST /api/crm/automation/run` with a bounded batch limit (1–200)
- `GET /api/crm/automation/notifications`

The run endpoint is manager-only, mutation-protected, explicitly invoked, and idempotent per workflow/source event. It reads events created after each workflow definition and persists run/notification records in one transaction. Notifications are surfaced in the existing per-user inbox and can be marked read there. The workflow engine itself is not connected to the shared scheduler/worker and has no automatic trigger loop. No outbound delivery provider is included.

Local Admin includes a manager-only workflow builder, enable/disable controls, and a manual run button. Migration 032 is unapplied; tests were not run; no deployment or E2E verification was performed.

## Workflow Conditions v1 (migration 033)

Migration `033_crm_workflow_conditions.sql` adds a constrained JSONB conditions object to workflow definitions. V1 supports optional exact-match conditions:
- lead source (exact match, up to 80 characters);
- lead channel (exact match, up to 80 characters);
- lead status (exact match against the current stored status, up to 80 characters; the engine does not impose a new status vocabulary);
- minimum event age in minutes (1–10,080).

Lead-field conditions are evaluated against the current lead projection when the manager explicitly runs the workflow processor. Lead-backed events resolve the lead directly for lead events, through `key_tasks.lead_id` for task events, and through `key_interactions.lead_id` for interaction events. If a configured lead-field condition cannot be evaluated because no linked lead exists, that event is recorded as skipped. The event-age condition is independent of lead linkage: events younger than the configured minimum are deferred (not marked skipped) and can be processed on a later manual run. Deferred events count against the bounded scan batch and are reported separately from condition mismatches. An empty conditions object preserves the original unconditional behavior.

The Local Admin scenario form exposes source, channel, status, and minimum-age filters and displays configured conditions in the scenario list. No arbitrary SQL, free-form expressions, nested boolean groups, amount comparisons, or automatic scheduler is supported. Migration 033 is unapplied; tests and runtime verification were not performed.

## Calendar Meeting Reminder Engine (migration 036; internal implementation)

The existing calendar event repository now enqueues two versioned background jobs per attendee when a scheduled meeting is created or updated:
- 24-hour reminder;
- 1-hour reminder.

The enqueue operations share the calendar event's PostgreSQL transaction. A rollback of the event mutation also rolls back the reminder jobs. The Background Worker allowlist includes `calendar.meeting_reminder.v1`.

At delivery, the handler re-reads the canonical event and attendee. It only persists an in-app notification if the event remains scheduled, the event version still matches the job, the start time is in the future, and the attendee has not declined. Rescheduling increments the event version and creates new jobs; old jobs safely finish as stale no-ops. Cancellation/completion prevents new reminders and makes outstanding jobs stale. The notification table uses a per-recipient idempotency key and the existing Inbox read receipts.

Migration `036_calendar_reminder_notifications.sql` creates durable in-app reminder records. Email, push, SMS and messenger delivery are not included. No live migration or deployment has been performed.

PostgreSQL acceptance assertions were added for event creation, 24h/1h scheduling, idempotent delivery, rescheduling, stale jobs, declined attendees and cancellation. The suite is wired into the existing PostgreSQL 16 acceptance runner but has not yet been executed.


## Metadata-driven object platform — relation metadata slice

Migrations `020_object_field_metadata.sql` and `021_custom_field_values.sql` provide the initial object/field registry and custom-field value store. Migration `022_object_relation_metadata.sql` adds logical relation definitions between registered objects. `src/object-relation-metadata-repository.mjs` creates source/inverse relation field metadata atomically, lists active relations, and deactivates the relation together with its metadata fields. The manager-only HTTP contract is exposed by the framework-neutral CRM handler:
- `GET /api/crm/metadata/relations?objectKey=...`
- `POST /api/crm/metadata/objects/:objectKey/relations`
- `DELETE /api/crm/metadata/relations/:relationId`

This is metadata registration only. It does not yet persist relation values between records, perform relation-aware joins, add relation filters, or render relation widgets. The handler requires explicit repository injection and is not by itself proof that the active server runtime mounts these routes. The disposable PostgreSQL acceptance runner now includes relation metadata assertions; it has not been executed as part of this change. Apply no migration to production.


## Record relation engine (candidate, not deployed)

Migration `023_record_relations.sql` adds persisted links between canonical records using relation metadata from migration `022_object_relation_metadata.sql`. The repository supports idempotent link creation, unlinking, forward and inverse traversal, and database-enforced cardinality for `many_to_one`, `one_to_many`, and `many_to_many`. Object table names are selected only from a server-side allowlist; record visibility is checked for both ends of a link. Relation metadata administration remains manager-only.

HTTP routes:
- `GET /api/crm/metadata/relations/:relationId/records?sourceRecordId=:uuid` — forward links.
- `GET /api/crm/metadata/relations/:relationId/records?targetRecordId=:uuid` — inverse links.
- `POST /api/crm/metadata/relations/:relationId/records` — body contains `sourceRecordId` and `targetRecordId`; requires the existing mutation verification.
- `DELETE /api/crm/metadata/relations/:relationId/records/:sourceRecordId/:targetRecordId` — remove a link; requires the existing mutation verification.

The supported record adapters are explicitly limited to canonical contacts, leads, tasks, interactions and deals. This does not yet provide generic relation storage for arbitrary custom objects, relation-aware filter operators, or a record-page relation widget. PostgreSQL assertions are wired into the disposable-database acceptance runner but have not been executed. Do not apply migrations to production or treat this candidate as deployed.


## Record workspace related-record sections

The authenticated record workspace exposes `GET /api/crm/records/:objectKey/:recordId/relations`. It verifies visibility of the anchor record, resolves active relation metadata in both directions, and returns bounded related-record sections with direction-aware labels and explicit field projections. Related records are independently scoped before they are returned. The current adapters cover contacts, leads, tasks, interactions and deals only. The Local Admin record page now consumes this endpoint and renders direction-aware related-record sections with links that open the related record in its own workspace. The page keeps the existing object-specific detail fields and lifecycle panels. Manager-visible custom field values are grouped by their metadata `settings.section` and ordered by field `position`, with a flat fallback when metadata is unavailable. A frontend default-layout registry composes sections and widgets per canonical object (`contacts`, `tasks`, `deals`, `interactions`) and filters widget visibility by the current `manager`/`agent` role. Persisted object-level overrides are stored in `key_object_page_layouts` (migrations 037 and 038), read through `GET /api/crm/metadata/objects/:objectKey/page-layout`, and manager-updated through CSRF/mutation-protected `PUT` on the same route. The repository validates section/widget keys against a canonical server-owned registry in `src/record-page-widget-registry.mjs`, including per-object support and allowed roles; agents may read layouts but cannot mutate them. The authenticated `GET /api/crm/metadata/page-widgets?objectKey=:objectKey` endpoint exposes the same object-scoped catalog (key, label, description, category and role targets) for configuration clients. Local Admin loads this catalog for the selected record type and uses its labels and default role targets when adding widgets; it no longer maintains a separate add-widget allowlist. Layout validation rejects widgets unsupported for the selected object and role targets not permitted by that widget's registry entry. Local Admin loads a persisted override when present and falls back to code-defined defaults otherwise. Managers now have an in-card layout editor to add/remove sections, rename and reorder sections, add/remove and reorder allowlisted widgets, toggle manager/agent visibility, restore defaults, and save through the protected API. Widget keys are unique across the layout and the server remains the validation boundary. Reordering currently uses explicit up/down controls rather than drag-and-drop; user/team-specific layouts and custom tabs are not implemented. Widget visibility is presentation only, not a server-side authorization system; scoped data endpoints remain the authorization boundary. Local Admin now renders record-page widgets through a small Widget Runtime: it resolves catalog definitions, enforces object/role compatibility at render time, wraps instances with lifecycle states (`loading`, `ready`, `empty`, `error`), and provides a retry action that reloads the selected record. Existing record-scoped API loaders remain responsible for fetching and authorizing data. The runtime maps relation sections, direct contact/lead links, contact lead lists, lifecycle events and manager-only custom values to their own instance states; data-backed widgets begin in `loading` and transition independently to `ready`, `empty` or `error`. Retry reloads the currently selected record and its scoped data. Widget placements now carry a stable `instanceId` (legacy layouts normalize to their widget key), so a page layout may contain multiple placements of the same widget type. Migration 039 adds `instance_id` to `key_object_page_widget_configs`, preserves existing rows by setting their instance ID to the legacy widget key, and changes uniqueness to `(object_metadata_id, instance_id)`. Instance settings use `GET/PUT /api/crm/metadata/objects/:objectKey/widgets/:widgetKey/instances/:instanceId/config`; the legacy route remains an alias for the original widget-key instance. Writes remain manager-only and mutation-protected; active managers and agents may read. The server validates instance IDs, widget/object support and typed config values. Local Admin loads config per placement and sends its instance ID on save; the Page Layout editor can add repeated widget types with fresh IDs. Existing configs remain accessible through legacy IDs. Widget Configuration Runtime now evaluates each instance's config when rendering: summary density and empty fields; custom-field grouped/list layout and empty values; lifecycle period filtering, stage history, time-in-stage and per-deal outcome; related-record limits and empty relation visibility; contact-lead limits/details; linked contact/lead detail visibility. Repeated instances of the same type receive independent config values. The `conversion` option currently reports the individual deal outcome (completed/cancelled/in progress), not an aggregate funnel conversion rate. Presentation settings do not expand server authorization or data scope. This first runtime does not execute arbitrary plugin code or provide isolated third-party extensions. Repository unit tests, HTTP authorization tests, and a PostgreSQL acceptance assertion (including migrations 037–039, independent instance versioning, role enforcement and readback) were added but have not been executed.


### Widget Aggregation & Metrics Engine

The server-side Widget Aggregation Repository composes the existing canonical Sales Analytics and Marketing Analytics read models; it does not duplicate their SQL or introduce a parallel source of truth. The manager-only `GET /api/crm/analytics/widgets?from=YYYY-MM-DD&to=YYYY-MM-DD` endpoint returns normalized metric cards, a lead-to-booking/completion funnel, source-level booking conversion and completion rates, agent results/activity, current pipeline stage counts, stage durations, campaign attribution and spend rows. Pipeline stage counts use the selected lead cohort and resolve each booking's latest lifecycle event before the exclusive end boundary of the selected period; completed and cancelled stages remain visible in the distribution. Zero-denominator rates are represented as `null`, never fabricated as zero. Existing source repositories enforce manager access and date-range bounds; the aggregation repository independently requires an active manager principal. Local Admin's Sales Analytics panel consumes this aggregated endpoint, renders the server-defined metric cards and cohort funnel, and shows source-efficiency rows. Funnel bar widths are normalized against the largest cohort stage and clamped to 0–100%; labels and values are escaped/formatted before rendering. An opt-in `compare=previous` query compares the selected inclusive date range with the immediately preceding range of equal length. The response includes previous-period boundaries and per-metric current/previous/delta/deltaPercent values; zero previous values yield a null percentage delta, and null conversion rates remain null rather than being coerced. Local Admin requests this comparison and renders a comparison table, including percentage-point deltas for conversion metrics. The comparison performs two additional read-model queries and remains manager-only. This is a fixed composition layer over existing read models, not yet a general-purpose user-defined metric DSL or real-time BI warehouse. Unit, HTTP and Local Admin contract tests were added but have not been executed.

### Widget Query Engine

The Widget Query Engine compiles bounded query plans from the active Page Layout and per-instance widget configuration. It aggregates the largest required window/limit across duplicate instances sharing one source, then sends validated parameters to the source API. Deal lifecycle supports server-side `sinceDays` (1–3650) and `limit` (1–500); related-record sections support server-side `limit` (1–100). The lifecycle repository applies the time predicate and bounded limit in SQL, preserving chronological presentation after selecting the most recent matching events. Relation repository applies the requested per-relation limit in SQL. Query parameters are allowlisted and range-checked at the HTTP boundary and repository boundary. Lifecycle stage transitions bypass the short-lived cache for the affected lifecycle source so the newly recorded event appears immediately. Query-aware cache keys include normalized parameters, so different plans do not share stale/incompatible results. Contact-lead and custom-field adapters currently have no server-side query parameters; their widget-specific presentation limits remain client-side. This is a fixed query planner, not a general user-authored SQL/query language.

### Widget Data Source Architecture (Local Admin)

Local Admin now has a server-owned KEY_OS_WIDGET_DATA_SOURCES registry and createKeyOsWidgetDataSourceRuntime loader. The first adapters are relations, lifecycle, custom_fields (manager-only), and contact_leads. Each adapter owns its state key, availability predicate, endpoint builder and response normalizer; the loader owns loading/ready/empty/error results, a 10-second in-memory cache, in-flight request deduplication and forced refresh. Record detail, Page Layout and widget-config metadata are resolved first; independent widget data sources then load concurrently with Promise.all, so one source failure does not suppress successful sibling data. The existing server endpoints remain the authorization boundary; the registry only selects among fixed, application-owned endpoints and never accepts arbitrary URLs or SQL. Refresh retries the selected widget's source with cache bypass. The cache is tab-local and short-lived; this is not persistent caching, background refresh, cross-tab coordination or a plugin SDK.

## Relation-aware record filters

Recursive record filters accept relation predicates in the form `{ field: "relation:main_contact", op: "has_related" }` or `op: "not_related"`. They compile to parameterized `EXISTS` / `NOT EXISTS` predicates over active relation metadata and persisted record links. Related records are resolved only through canonical server-owned adapters and checked against the caller's role scope; the record-list repository keeps its own row scope outside the user filter expression. The first increment supports relationship existence, not predicates over related fields, relation sorting or relation grouping. Runtime and PostgreSQL acceptance remain pending.


Related-field predicates extend the relation filter syntax to `relation:<key>.<field>`, with `eq`, `contains`, `empty` and `not_empty`. The current server-owned scalar field maps cover canonical contacts, leads, tasks, deals and interactions. Each SQL branch is tied to its exact related object type and role visibility scope; field identifiers come only from static adapters and comparison values are parameterized. This does not yet support custom fields on related records, multi-hop traversal, relation sorting/grouping or PostgreSQL runtime acceptance.


Record Workspace sorting and grouping also accept relation paths in the form `relation:<key>.<field>`. The query uses correlated scalar expressions across forward and inverse links, so related rows do not duplicate the base record. For one-to-many links, the current deterministic value is `MIN(related_value)`. The first increment permits only related field names that map to exactly one canonical adapter; ambiguous field names are rejected because relation keys are scoped to object pairs. Related custom fields and multi-hop traversal are not supported yet.


Record Workspace supports selected relation display columns using the `relatedColumns` list query parameter (or saved-view `columns`). The server returns projected values separately in each row's `related_fields` object, keyed by the full `relation:<key>.<field>` path. Only canonical, unambiguous scalar fields are accepted; native record fields and custom fields remain separate. The Local Admin record table now consumes the column catalog, renders selected relation values alongside native/custom fields, and exposes discovered columns in its existing column selector. Related sorting, grouping, and scalar related-field filters are available in that table. The filter builder sends mixed native/custom/related conditions through the recursive `filterGroups` API, supports one nested AND/OR subgroup, and exposes `has_related` / `not_related` predicates for discovered relations. These conditions persist in saved views and use the same server-side relation visibility and canonical field allowlists as the API. Deeper nested-group editing, record-page relation widgets, and other frontend clients remain separate work.


Saved-view relation columns are restored by the record-list endpoint from the persisted `columns` definition and projected through the same scoped relation expression as ad-hoc `relatedColumns`. Saved-view validation accepts only scalar fields that map to exactly one canonical adapter, rejects ambiguous fields such as `status` or `created_at`, and caps custom and related columns independently at 30 each. The relation-column response remains in `related_fields`, keyed by the complete relation path. The Local Admin frontend consumes this catalog for its column selector, labels, relation-value rendering, and supported sorting/grouping choices. The catalog is discovery metadata only; the scoped record-list repository remains the enforcement boundary.


## Record Workspace column catalog

The authenticated record workspace exposes `GET /api/crm/records/:objectKey/columns`. It returns the available native fields, active custom fields visible to the caller's role, and active relation-backed fields for the canonical related-record adapters. Each column descriptor includes its stable key, display label, data type, kind (`native`, `custom`, or `relation`), and supported workspace capabilities (`sortable`, `groupable`, `filterable`, and `filterGroupFilterable` where applicable). Relation descriptors publish their allowed scalar operators (`eq`, `contains`, `empty`, `not_empty`) for the recursive filter builder. Relation descriptors use `relation:<key>.<field>`; ambiguous related fields are omitted to match the current query compiler's allowlist. This endpoint describes selectable columns only; the record-list repository remains responsible for validating every selected field and enforcing row/field visibility during data projection.


## Private CRM attachment malware scanning (candidate)

The CRM attachment path includes a server-side ClamAV `INSTREAM` client. It streams quarantined object bytes to clamd without writing them to local disk, computes SHA-256 server-side, and permits promotion to the private final object only after a clean verdict and byte-count check. Infected files are rejected; scanner errors/timeouts and storage-promotion failures remain unavailable in quarantine.

See `docs/CLAMAV_ATTACHMENT_SCANNING.md` for the private-network deployment contract and release gates.

**Not enabled for production:** the active server composition still defaults attachment storage to disabled, and the repository does not provision S3 credentials or a ClamAV daemon. Configure `CLAMAV_HOST` only when a private clamd service is reachable. Real PostgreSQL/S3/ClamAV end-to-end acceptance, actual-content MIME detection and DOCX/XLSX archive validation remain required.


## Attachment content validation and recovery

The candidate attachment completion path now validates actual file signatures against the declared MIME type and filename extension. DOCX/XLSX uploads are checked as bounded ZIP/OOXML packages (entry count, traversal, encryption, compression method, CRC, required parts and expansion limits) before ClamAV scans the validated bytes. The scanner SHA-256 must match the independent content-validation hash before the object can be promoted to the private final key.

The background worker periodically recovers abandoned `scanning` rows to retryable `quarantined` state; it never manufactures a clean verdict. Signed deletion commits the metadata tombstone before attempting object deletion, so a storage cleanup failure cannot leave a deleted record downloadable.

See `docs/CLAMAV_ATTACHMENT_SCANNING.md`. These are candidate changes, not a production enablement: S3/ClamAV provisioning, failed-object cleanup, and real PostgreSQL/S3/ClamAV end-to-end acceptance remain required.


The candidate also has a separate, optional manager review state and queue for clean attachments. Malware scanning never implies legal or business approval. Under the agency's developer-handoff model, signed-contract confirmation requires a manager-confirmed developer status and signed date; a clean same-deal attachment may be retained as optional evidence, but manager review is not a prerequisite. The deal-page upload/list/download controls and optional manager review queue are present in Local Admin. AI document analysis remains unconnected.


The repository also contains `.github/workflows/event-core-unit-tests.yml`, targeting Node 22 and `npm test`. The first push run and one retry failed before GitHub exposed any job steps or logs; test execution is therefore **NOT_VERIFIED**, not a confirmed test failure. See [run 48849757130](https://github.com/nivsuvorov-wq/Agency/actions/runs/48849757130). `package.json` currently declares AWS SDK dependencies not listed in the lockfile root dependency set; regenerate the lockfile and switch CI to `npm ci` when a working Node/npm runner is available.


### Showing inventory and time-slot guards

`crm-calendar-event-repository.mjs` validates linked inventory inside the same transaction as showing creation and scheduled-showing property relink/reschedule. It locks the canonical property and parent-project rows in stable `(project_id, property_id)` order, requires `key_properties.status='available'`, then checks for another `scheduled` showing linked to any selected property whose time interval overlaps the requested interval. The interval comparison is half-open (`existing.starts_at < requested.ends_at AND existing.ends_at > requested.starts_at`), so adjacent appointments are allowed. The current event is excluded during its own update. The row locks serialize concurrent showing creation/update and canonical booking operations that use the same inventory locks.

The previous `key_projects.status IN ('active','completed')` gate was removed: that rule came from booking semantics and was not established as a viewing policy by the reviewed donor evidence. Project-state eligibility remains an explicit domain decision, not an inferred rule. This guard currently checks property-linked appointments only; project-only appointments are not represented by the current `key_calendar_event_properties` junction and remain a known contract gap.

Targeted Node regression fixtures cover unavailable property statuses, unknown property IDs, overlapping scheduled showings on create and relink; fixtures are authored but **NOT_RUN**. CI, PostgreSQL concurrency acceptance and browser acceptance remain **NOT_RUN**.

## Finance commission evidence lifecycle — current source contract (2026-12-12)

This section supersedes earlier historical notes in this README that describe Finance commands as unmounted or limited to the initial commission-basis/receipt slice.

The active Event Core runtime composes the finance repository and read model into the authenticated CRM handler. Finance reads are manager-only and use the explicit `finance.read` capability. Finance writes are manager-only, require the browser mutation-integrity verifier, and use explicit named capabilities for basis creation, evidence add/revoke, allocation, movement recording, reconciliation and payout. The trusted actor ID is always derived from the resolved server principal.
The manager-only `GET /api/crm/finance/movements/history` endpoint exposes the complete immutable cash-movement register through `finance.read`. It supports bounded offset pagination and optional inclusive date, movement type, direction, currency, reconciliation status and deal filters. The Local Admin Finance workspace displays this register alongside (not instead of) the unreconciled queue and deal/payout histories; filters and subsequent pages retain the selected period and filter context. Amounts remain grouped by their original currency; no FX conversion or cross-currency totals are implied.

Commission basis evidence is append-only:
- A basis is confirmed once against a canonical deal and at least one same-deal attachment that is available, malware-scan clean, checksummed and scanned.
- Revocation is an audited append-only event. It does not delete the attachment or its original link.
- A replacement document is added as a new link to the same basis. Re-linking the same attachment is rejected; old links and revocation reasons remain visible.
- Internal legal/business review status is not a prerequisite. Malware scan validity and same-deal provenance are the relevant technical gates.
- If any active valid evidence remains, the basis remains usable. If the last active evidence is revoked, new commission receipts, allocations and agent payouts are blocked until a replacement is linked.
- Historical earned commission and registered payouts remain visible after revocation. Read models distinguish historical earnings from the currently payable amount. Reconciliation of a pending commission receipt is also gated by active evidence; an already reconciled command replay remains idempotent.
- Commission receipt reconciliation, evidence revoke/replacement and payout/allocation operations serialize on the canonical deal row before locking basis/allocation rows. This is a source-level lock-order contract; PostgreSQL race acceptance remains outstanding.

Relevant schema migrations are `067_commission_basis_attachment_evidence.sql`, `068_commission_evidence_attachment_retention.sql`, `069_commission_evidence_revocation.sql`, `070_commission_evidence_replacement.sql`, `072_signed_contract_evidence_attachment_retention.sql` and `073_signed_contract_evidence_database_validation.sql`. Migration 073 enforces an active manager for a `contract_signed` event and, when an optional evidence attachment is supplied, requires a clean, available, checksummed attachment belonging to that same deal. Its `FOR SHARE` lock serializes evidence registration against attachment mutation. Commission-basis evidence and signed-contract evidence remain separate business purposes; neither is treated as a substitute for the other. Migration 072 protects any attachment actually referenced by a `contract_signed` lifecycle event: it prevents deletion and changes to its parent, storage key, filename, declared media type, uploader/idempotency provenance, creation timestamp, availability/scan trust state, checksum, scan timestamp or byte size. The signed-contract file remains optional; if the agency records one as evidence, that exact file becomes immutable. The signed date remains mandatory under the lifecycle schema; the migration does not make an attachment mandatory. They live in `server/sql/`. Event Core has a dedicated guarded runner at `scripts/migrate-event-core.mjs`, exposed as `npm run migrate:db`. It reads only numbered SQL files in `server/sql/`, sorts by numeric prefix and filename, and excludes all `preflight` scripts. It uses the separate `key_event_core_schema_migrations` history table, a session advisory lock, SHA-256 verification, and one transaction per migration that includes the history insert. If rollback or advisory-lock release fails, the runner discards the database client instead of returning a session with uncertain transaction/lock state to the pool. Before applying pending files, it also refuses to proceed if the history contains a filename that is no longer present in the numbered migration directory (for example, a deleted or renamed migration); reconcile that history only through a separately reviewed baseline procedure. If the history is empty but existing `key_*` domain tables are present, it refuses implicit adoption; an existing database needs a separately reviewed baseline/adoption plan. Standalone `BEGIN;`/`COMMIT;` wrappers are removed before execution so the runner owns the transaction; PL/pgSQL blocks are preserved. The runner fails closed unless `KEY_EVENT_CORE_ALLOW_MIGRATIONS=1`, `KEY_EVENT_CORE_MIGRATION_TARGET=disposable|staging`, and `DATABASE_URL` are supplied; production targets are deliberately unsupported. Use a reviewed disposable database first. Data-sensitive migrations stop until the operator has run the matching read-only preflight at the correct point in the sequence, resolved its findings, and included the exact preflight filename in `KEY_EVENT_CORE_PREFLIGHTS_CONFIRMED` (comma-separated when acknowledging multiple completed preflights). The gated pairs are `002_phone_key_normalization.sql` → `002_phone_key_normalization_preflight.sql`, `004_responsible_user_fk.sql` → `004_responsible_user_preflight.sql`, `007_phone_key_ru_normalization.sql` → `007_phone_key_ru_normalization_preflight.sql`, and `009_relational_integrity_constraints.sql` → `009_relational_integrity_preflight.sql`. `preflight_lead_lifecycle_inventory.sql` is a separate read-only planning report and is never auto-executed. Do not infer that a migration is applied from its presence in Git. Migration history and PostgreSQL acceptance have not been inspected or executed in this work cycle.

Example operator sequence (replace the URL with a disposable database connection; never paste credentials into source control):

```bash
KEY_EVENT_CORE_ALLOW_MIGRATIONS=1 KEY_EVENT_CORE_MIGRATION_TARGET=disposable DATABASE_URL="$DATABASE_URL" npm run migrate:db
# When the runner stops at a gate, execute the named read-only report manually:
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f sql/002_phone_key_normalization_preflight.sql
# Review and resolve collisions, then acknowledge that exact report and resume:
KEY_EVENT_CORE_ALLOW_MIGRATIONS=1 KEY_EVENT_CORE_MIGRATION_TARGET=disposable KEY_EVENT_CORE_PREFLIGHTS_CONFIRMED=002_phone_key_normalization_preflight.sql DATABASE_URL="$DATABASE_URL" npm run migrate:db
```

Repeat the same review/acknowledgement cycle for the 004, 007 and 009 reports when the runner reaches those gates. Acknowledgement is an operator attestation, not an automated proof that findings were resolved; keep the preflight output and review record with the deployment change.

Tests for repository commands, read-model projections and HTTP contracts are authored in `tests/finance-repository.test.mjs`, `tests/finance-read-model.test.mjs` and `tests/crm-http.test.mjs`. They have not been executed in this work cycle. No CI, PostgreSQL, browser or live HTTP acceptance is claimed.


## Bank statement registry scaffold (WP-0.4ci)

The pure module `src/tochka-statement-registry-contract.mjs` converts a prepared Tochka import result into immutable-shaped metadata drafts. It requires an injected identifier-fingerprinting function, emits keyed fingerprints instead of raw provider account/statement/transaction IDs, validates dates, positive amounts, currency/direction, private archive reference and candidate movement references, and computes normalized line SHA-256. It does not persist records, create provenance links, reconcile or create cash movements. Tests are authored and have not been run. The proposed durable schema and owner/security gates are documented in the repository finance design docs; no migration is included.


## Statement registry persistence contract (WP-0.4cj)

The pure module `src/tochka-statement-registry-persistence-contract.mjs` produces a deterministic future transaction plan only. It has no database client and returns `persistenceEnabled: false`. The non-runnable SQL draft is stored under `sql/drafts/080_tochka_statement_registry.sql.draft`, outside migration discovery. Same statement identity and same artifact digest is a read-only replay; a different or unverifiable digest is a hard conflict. Candidate provenance is not reconciliation. Tests are authored, not run; no DB persistence or migration is enabled.
