<!-- Current main baseline notice (2026-12-14): this server package now also contains mounted employee auth and first-slice CRM handlers, purchase-only manual intake, developer catalogue, and an explicit migration runner. The old marketing-ingress description below is historical/contextual, not a complete description of current server composition. See ../../../../../docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md. INTERNAL_ONLY; no production data or migrations. -->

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

Apply `sql/001_init.sql` only after database/privacy review. Run the service behind TLS, a firewall, request-rate limits, and a monitoring system. Rotate secrets if exposed.

## Endpoint contract
`POST /webhooks/forms/:provider`
- Content-Type: `application/json`
- Signature header: `X-Key-Signature: sha256=<HMAC-SHA256 of exact raw request body>`
- Body: canonical contract in `../MARKETING_ANALYTICS_INTEGRATION_SPEC.md`.
- `202`: accepted new submission; `200` with `duplicate:true`: idempotent replay; `401`: invalid signature; `422`: payload validation error; `503`: persistence error safe to retry.

`GET /health` is a liveness check only. Internal loopback-only `GET /ready` is a read-only dependency/schema readiness check: it returns 200 only when the runtime database can read `public.key_schema_migrations` and the complete ordered ledger matches the current source manifest (version, filename and SHA-256 for every active migration). Missing, partial, reordered or checksum-drifted history returns 503 without exposing database details. It never applies migrations. The protected staging launcher waits for `/ready` before announcing readiness. The active manifest currently contains migrations 001–029. The isolated PostgreSQL 16 runtime-role acceptance provisions a non-owner runtime role, grants the reviewed column-level ACL matrix (including read-only `SELECT` on `public.key_schema_migrations`), and verifies the complete migration ledger can be read while prohibited schema, table and sequence privileges remain denied. This exact acceptance passed in run `52340971629`, job `161883921023`, on source baseline `17eb0f7e33686574dbabd9f74d64afae8904910b`. This proves the test-harness ACL contract only: no target/staging/production runtime credential or database is provisioned, and its effective grants remain UNKNOWN / NOT VERIFIED. `/ready` returns 503 when the actual runtime credential cannot read or match the ledger; no automatic grant or migration is performed by readiness.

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

Migration `sql/003_crm_interactions_tasks.sql` adds users, interaction history, and next-task records. The command service in `src/crm-repository.mjs` writes an interaction and its next task in one transaction, checks that the actor and assignee are active, locks the idempotency key, and returns the original result for a replay. The internal candidate's active `server.mjs` composes employee login/session, deny-by-default action authorization, mutation Origin/CSRF verification, scoped repositories, lead assignment and CRM HTTP routes over one canonical PostgreSQL pool. This source mount is internal-only: it does not authorize public exposure, real client data or production use.

Apply migrations in order on a disposable test database: `001_init.sql`, `003_crm_interactions_tasks.sql`, `004_responsible_user_fk.sql` after its manual preflight/reconciliation, `005_crm_audit_events.sql`, `006_audit_append_only.sql`, `007_phone_key_ru_normalization.sql`, `008_scope_list_order_indexes.sql`, `009_relational_integrity_constraints.sql` after its identifier-only preflight, `010_task_assignment_version.sql`, `011_crm_deals.sql`, and `012_finance_core.sql`. Run the corresponding `004`, `007`, and `009` preflights and resolve reported data issues before applying those migrations. The later internal candidate chain also includes `013_employee_sessions.sql`, `014_employee_credentials.sql`, `015_argon2_phc_parameter_order.sql`, `016_login_rate_limit_buckets.sql`, `017_lead_assignment.sql`, `018_employee_mfa_state.sql`, `019_employee_auth_challenges.sql`, and `020_crm_history_integrity.sql`; apply these only in the reviewed disposable PostgreSQL acceptance sequence. Run `020_crm_history_integrity_preflight.sql` before 020. Migration 020 binds task-assignment history to the exact task/lead pair and changes interaction/task lead references to `ON DELETE RESTRICT`, so hard deletion cannot detach historical interactions or leave open tasks as hidden standalone rows. No lead archive lifecycle or archive route is implemented; do not treat hard deletion as an archive operation. `011_crm_deals.sql` requires the composite lead/contact uniqueness added by `009` and the audit ledger from `005/006`. Before migration `007`, run `007_phone_key_ru_normalization_preflight.sql` and manually resolve any reported collisions. Migration `007` intentionally fails and rolls back if collisions remain; it never merges or deletes contacts automatically. Migration `006` adds database triggers that reject UPDATE, DELETE, and TRUNCATE against the audit ledger for ordinary SQL operations; database owners/superusers can still alter or disable triggers, so production role grants and monitoring remain required. Migration `002_phone_key_normalization.sql` is a forward migration for a database created with an earlier schema and must be run only after duplicate-phone preflight. Do not apply migrations to production from this candidate.

### Disposable PostgreSQL acceptance environment

Requirements: Docker Compose, Node.js 22+, npm access to install the declared `pg` dependency.

```bash
cd server
npm install
docker compose -f docker-compose.postgres-test.yml up -d --wait
KEY_OS_TEST_DATABASE_URL='postgres://keyos_test:keyos_test_local_only@127.0.0.1:55432/keyos_test' \
KEY_OS_BOOTSTRAP_DATABASE_URL='postgres://keyos_bootstrap_owner:keyos_bootstrap_local_only@127.0.0.1:55432/keyos_test' \
KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 PGSSL=disable npm run test:postgres
docker compose -f docker-compose.postgres-test.yml down -v
```

The compose initialization script creates a separate `keyos_bootstrap_owner` login with `NOINHERIT`; it is granted only the required credential-table privileges by migration 029. Its local-only password must never be reused elsewhere. This compose file binds only to `127.0.0.1` and uses a disposable in-memory database volume. Both `npm run test:postgres` and `npm run test:postgres:safe` invoke the same guarded runner. The runner validates the URL before opening a socket, then verifies the live database/user, PostgreSQL 16 version, TCP server and client addresses that are loopback or RFC1918 private (for the documented local Docker bridge; null/Unix-socket and public addresses are rejected), absence of relations/routines/types/extensions in `public`, and absence of stale `keyos_it_*` schemas. The acceptance harness repeats the live-target guard itself, so direct invocation of `tests/postgres-acceptance.mjs` cannot bypass the target checks. The harness creates random temporary schemas and removes only those schemas afterward. The explicit opt-in flag is still required because the harness creates and drops database objects. Never use these credentials or this command against production or a database containing real client data. The PostgreSQL acceptance result remains unverified until the command has actually run successfully. The guarded PostgreSQL harness also invokes `tests/event-core-http-postgres-acceptance.mjs`, which exercises the mounted Node HTTP server with the real auth and CRM runtimes against the isolated test schema. It is an authored acceptance suite, not evidence of a passing run until the guarded command has executed successfully.

### Authentication/RBAC primitives and automated gates

`src/authz.mjs` now provides fail-closed primitives only: it accepts a host application's injected trusted session resolver and authoritative user lookup, rejects inactive/unknown-role users, exposes the actor ID from the resolved principal, and denies permissions unless an explicit policy is injected. It does **not** interpret arbitrary browser identity headers or decide team/ownership scope. The internal Event Core server composes these primitives with the trusted session provider and scoped repositories; production exposure remains separately gated. The first-slice named-action matrix is owner-approved and implemented in `KEY_OS_FIRST_SLICE_ACTION_POLICY`; it is intentionally narrow and is not the complete agency-wide RBAC model. The active internal server supplies the trusted session integration, while production approval remains separate.

`.github/workflows/key-os-candidate-ci.yml` defines separate unit/build and disposable-PostgreSQL acceptance jobs. The PostgreSQL job is configured to run on GitHub Actions; it has not been executed from this local environment. A green local unit suite is not evidence of PostgreSQL transaction/concurrency acceptance.

## Lead responsibility migration and scoped reads (internal candidate only)

Before applying `sql/004_responsible_user_fk.sql`, run the read-only `sql/004_responsible_user_preflight.sql` against a reviewed non-production copy. It reports UUIDs that match existing users, unresolved UUIDs, blank values, and non-UUID legacy values. The migration preserves the legacy `responsible_id` column and only backfills `responsible_user_id` when the legacy value is a valid UUID matching an existing `key_users.id`. Names, emails, and unresolved UUIDs are left unmapped for manual reconciliation.

`src/lead-scope-repository.mjs` provides agent-assigned lead reads and manager agency-wide lead reads, including the unassigned queue. The actor ID comes from the trusted server-session principal. Agent record reads remain assigned-only; managers receive the explicitly approved agency-wide lead view. Admin/operations do not inherit CRM access merely from their role. Contact and task reads remain agent-scoped; manager contact/task access, team membership, export policy and full agency-wide RBAC are outside this first slice. The internal CRM HTTP runtime composes these scopes; production exposure remains separately gated.

PostgreSQL acceptance now includes a fixture proving the forward migration maps a matching UUID and leaves a legacy name untouched. These tests remain unverified until run against an actual disposable PostgreSQL database (locally or through GitHub Actions).


### Task scope repository (not wired to routes)

The task scope repository limits list, read, and status update operations to tasks joined to leads assigned to the trusted active agent. Unlinked tasks are excluded intentionally. Status changes now require a transaction-capable pool and write `key_audit_events` in the same transaction as the status mutation; if audit insertion fails, the status change rolls back. Repeating the current status is a no-op without a duplicate audit event. Route-level tests and live PostgreSQL acceptance remain required before enablement.

See `../AUTHORIZATION_DECISION_REGISTER_V46_8.md` for unresolved owner decisions, including the current task-visibility policy mismatch. No role policy is approved by the candidate implementation.

## CRM HTTP route factory (internal-only, not wired to the running server)

`src/crm-http.mjs` exposes a framework-neutral handler for agent-scoped lead/task list and detail reads, contact detail reads, plus task-status updates. Contact detail requires an explicitly assigned lead for that contact and returns only ID, name, phone, email, and timestamps. Contact listing/search remains disabled. The handler accepts an injected trusted principal resolver and scoped repositories. `createAuthenticatedCrmHttpHandler` can adapt the existing trusted-session contract when the host provides a real `resolveSession` implementation and authoritative `loadUser` lookup.

These routes are deliberately **not mounted in `src/server.mjs`**: this candidate has no verified host session provider, no approved manager/operations/admin policy, and no verified PostgreSQL acceptance run. The handler does not expose contact listing/search, exports, lead mutation, or tasks without a lead. Contact detail is exposed only through `src/contact-scope-repository.mjs`, whose SQL requires an assigned lead and omits attribution/raw metadata. Database errors are masked as `503`; resource scope is enforced by repository SQL.

Run focused route/auth/scope tests:

```bash
cd server
node --test tests/crm-http.test.mjs tests/authz.test.mjs tests/contact-scope-repository.test.mjs tests/lead-scope-repository.test.mjs tests/task-scope-repository.test.mjs
```


## Canonical CRM booking / deal command (internal-only; not wired to routes)

Migration `sql/011_crm_deals.sql` adds `key_deals`, the canonical CRM identity for one confirmed booking. One lead may have multiple bookings; each booking gets its own deal ID. The deal stores the canonical lead/contact pair, the immutable booking-agent ID, the trusted recorder ID, booking time and optional project/property references. It does not store commission amounts or cash movements; Finance will reference `key_deals.id` in its own bounded tables within this same Event Core database.

`src/deal-repository.mjs` implements the transactional create command only. It derives contact identity from the locked lead rather than accepting a contact ID from the caller, locks the actor/lead/booking-agent rows, requires an injected explicit `authorizeCreateDeal` policy, serializes idempotency keys, returns the original deal for an identical retry, rejects a reused key with a changed payload, and relies on the database trigger to append the `deal.booked` audit event in the same transaction. The booking-agent ID is stored separately from the actor ID. A manager/on-behalf permission is not defined by this repository and must be explicitly supplied by a reviewed host policy.

Confirmed deal rows reject UPDATE, DELETE and TRUNCATE in this first slice. Cancellation, booking correction, status transitions, read/list routes and Finance commands are not implemented. No HTTP route is mounted; the active `src/server.mjs` remains unchanged and CRM paths remain unmounted. The command and migration are exercised by the disposable PostgreSQL 16 acceptance suite and unit validation tests. This is not a production migration approval.


## Finance core persistence (migration 012; internal-only)

Migration `sql/012_finance_core.sql` adds three bounded Finance tables in the same Event Core PostgreSQL database:

- `key_finance_commission_bases`: one commission basis per canonical `key_deals.id`, with standard/own-client classification, currency, expected commission, explicit confirmation and evidence references. Confirmed commission requires a positive amount and at least one evidence reference. Changes are versioned, reasoned and audited.
- `key_finance_expenses`: planned/accrued/cancelled obligations, with fixed/variable and direct-deal/overhead classification. Direct deal costs require a canonical deal ID. Payment state is derived from linked actual movement rows (including partial payments), never manually asserted on the obligation.
- `key_finance_movements`: positive `NUMERIC(24,6)` amounts with explicit direction, currency, optional deal/expense/agent references, compensation month, transfer group and reversal link. Movements are immutable except for a one-way, evidence-backed reconciliation metadata transition. Linked reversals must use the opposite direction, matching currency/links, and cannot exceed the original movement amount.

All three tables reference canonical KEY OS IDs and append to the existing `key_audit_events` ledger in the same transaction. Audit payloads intentionally omit counterparty and free-text purpose/description fields. No P&L, tax calculation, FX conversion, bank sync, finance API or browser persistence is introduced by this migration. Internal transfers are represented as paired rows sharing a transfer group and must be reconciled as such by a later command/read-model.

Apply migration 012 only after 011 and only in the disposable PostgreSQL 16 acceptance environment. No production data or real bank statements are used. This migration does not grant permissions or mount Finance routes.


### Finance write-command boundary (internal-only)

`src/finance-repository.mjs` provides fail-closed command primitives for recording a commission basis against a canonical CRM deal, recording an expense/obligation, recording an actual cash movement, and reconciling a movement against an evidence reference. Each command requires the trusted server principal's actor ID and an explicit injected authorization policy. It uses Event Core's existing PostgreSQL pool, transaction boundary, canonical `key_deals`/`key_users` references and migration 012's audit triggers. Command idempotency is actor-scoped; changed-payload key reuse returns a conflict.

The repository is not wired to `server.mjs` or an HTTP route. It does not calculate P&L/tax, import bank statements, decide agent compensation, expose read models, or authorize roles by itself. Expense settlement is derived from actual movement rows; an obligation cannot be manually marked paid. Internal transfers still require a later paired-transfer command/read model to guarantee balanced legs. Reversal amount limits are enforced by the database trigger under a row lock.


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

## Local environment setup (synthetic data only)

Requirements: Node.js 22+ and PostgreSQL 16+ for Event Core. This candidate is
`INTERNAL_ONLY`; do not connect it to production or enter real customer data.

1. Copy `.env.example` to `.env` in this server directory. Replace the sample
   HMAC secret and all `replace_*` values with fresh local-only secrets. The
   sample values are not production credentials.
2. Create a dedicated runtime database role and a separate migration role.
   Their connection URLs must identify different PostgreSQL roles. The migration
   role must not be a superuser and must not have CREATEDB/CREATEROLE; it needs
   CREATE on the confirmed non-production database and public schema.
3. Confirm the database name explicitly identifies development/test/staging.
   The migration runner refuses production-like names, unknown migration history,
   checksum drift, and non-empty untracked schemas.
4. Install dependencies in this directory with `npm install`.
5. Apply schema explicitly with `node --env-file=.env src/migration-runner.mjs`.
   Review the target database and migration role before running. Never run this
   command against production. This manifest-driven runner is the only current migration procedure; older manual migration lists elsewhere in this historical candidate README are context only and must not be followed as an alternative sequence.
6. Start Event Core with `node --env-file=.env src/server.mjs`.
7. In the Local Admin directory, copy `.env.example` to `.env`, run
   `npm install`, then `node --env-file=.env src/server.mjs`. Open
   `http://127.0.0.1:4173`. Event Core auth mode is enabled only when both
   `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN` are set.
8. Bootstrap the first administrator only after the reviewed migrations and Event Core are ready:
   `node --env-file=.env --env-file=.env.bootstrap scripts/bootstrap-first-admin.mjs`.
   Keep the owner-only connection string in a separate `.env.bootstrap` file
   created from `.env.bootstrap.example`; restrict it to the owner and do not
   place it in `.env` or load it into the running application process. The ordinary `.env.example` contains
   no bootstrap credential.
   This is local-only: `KEY_OS_BOOTSTRAP_ENV=local`, unset/`development`/`test`
   `NODE_ENV`, a loopback PostgreSQL host, and a database name explicitly marked
   `dev`, `test` or `local` are required. It connects through
   `KEY_OS_BOOTSTRAP_DATABASE_URL` as `keyos_bootstrap_owner`, never through
   `DATABASE_URL` or the migration URL. Provision that login out-of-band before
   migration 029 (for example, as the database owner: `CREATE ROLE
   keyos_bootstrap_owner LOGIN NOINHERIT PASSWORD '<owner-managed-secret>';`).
   It must have no role memberships, no elevated role attributes, and its
   credential must remain separate from application runtime. Migration 029
   grants only schema USAGE, SELECT/INSERT on `key_users`, and
   SELECT/INSERT/UPDATE on `key_user_credentials` in the active migration schema. The CLI verifies both
   `current_user` and `session_user` equal `keyos_bootstrap_owner`; PostgreSQL's
   `session_user` is the provenance signal used by the audit trigger. The CLI
   also rejects role inheritance, role memberships, `BYPASSRLS`, replication and
   other elevated attributes. The
   interactive confirmation must include the exact database name. The command
   refuses to proceed if a manager/admin already exists.

The checked-in `.env.example` files are templates, not automatically loaded by
npm scripts. Use Node's `--env-file` flag as shown. Keep real `.env` files out
of version control.



## Current-main external form ingress reconciliation — 2026-12-24

The old “actual production CRM is not identified” statement in §Important integration gap is superseded: Event Core is now the canonical CRM/backend owner. The external form provider remains unidentified; the route below writes to Event Core's canonical `key_leads` repository and does not synchronize to a third-party CRM.

- Current `server.mjs` mounts `POST /webhooks/forms/:provider` using `createIngressHandler`, `FORM_PROVIDER_ID` (default `external-form`) and `FORM_WEBHOOK_SECRET`. HMAC-SHA256 is checked over the exact raw body using `X-Key-Signature` or `X-Webhook-Signature`.
- `POST /internal/leads` remains disabled and returns `410 direct_ingress_disabled`; the reserved `INTERNAL_API_TOKEN` does not enable direct lead creation.
- New provider submissions are persisted transactionally with a unique `(provider, submission_id)` identity; duplicate retries return the existing lead. Contact identity conflicts return 409 for manual review; persistence failures return retryable 503.
- This is not the manager's manual purchase intake. The webhook normalizer and repository insert do not set `request_type` or capture consent. Migration 022 permits NULL for unresolved external/legacy leads and only permits non-null `purchase`; never infer purchase from `interest_type`, property, free text or campaign metadata.
- No provider-specific signature/envelope/retry contract, timestamp/replay window, application rate limiter, source/channel allowlist, consent/legal-basis record or duplicate-delivery E2E acceptance has been established. The HTTP server applies the generic 256 KiB JSON request limit.
- Do not connect real forms or real client data until provider contract, consent/purpose, data minimization, retry/replay, rate-limit, retention/deletion, monitoring and staging acceptance are approved.

This corrects the CRM ownership and source-composition wording only. It does not upgrade the webhook to provider-accepted or production-ready status. No source, secret, route, data, test, Actions, database, migration or deployment was changed or executed.


## Current-main migration and runtime precedence — 2026-12-24 (G162)

The numbered migration instructions in the historical body above describe an earlier manual 001–020 acceptance sequence. They are not the current canonical migration instructions and must not be used as a current execution plan.

- Current active schema authority is server/sql/migrations.manifest.json, a contiguous sequence 001–025. Current canonical runner is src/migration-runner.mjs and package command npm run migrate; it uses DATABASE_MIGRATION_URL, a dedicated migration role distinct from DATABASE_URL, explicit non-production environment/database confirmation, manifest ordering, checksum history and transaction/rollback controls.
- Migration application state for any target database remains UNKNOWN / NOT VERIFIED. Do not execute the runner or apply any migration without a separately authorized target/ledger reconciliation.
- scripts/migrate-event-core.mjs is a legacy alternate runner using the old key_event_core_schema_migrations history table and old KEY_EVENT_CORE_ALLOW_MIGRATIONS/DATABASE_URL contract. It is not exposed by current package scripts and is not the canonical runner. Keep as historical source provenance; do not invoke or route it.
- scripts/run-postgres16-acceptance.mjs wraps tests/postgres-acceptance.mjs. That suite manually applies selected SQL only through 020 and omits active manifest migrations 021–025; it does not exercise the canonical runner. It is not complete current-manifest acceptance.
- scripts/run-migration-runner-postgres16-acceptance.mjs is a separate runner test harness, but its rollback fixture still assumes 023 is the final migration and expects 22 ledger rows; this conflicts with the active 001–025 manifest. It is NOT_RUN and must be reconciled before any separately authorized execution.
- The root source-tree workflow currently calls the former manual Event Core acceptance path, not the latter canonical-runner acceptance harness. Therefore a future green run of that job alone would not prove the manifest runner or all 25 migrations are accepted.
- Current runtime source/wiring and product status are defined by the Implementation Catalog and Release Control. Calendar/showing routes remain absent; deal lifecycle 026/061 and document register 066 remain deferred; Finance Core has persistence primitives but no finance API/workspace; attachments are not wired; MFA is deferred. Source presence is not acceptance.

No script, package, SQL, manifest, database or runtime was changed or executed by this clarification. Current product remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.


Bootstrap provenance is enforced by PostgreSQL `session_user`: migration 029 recognizes `system.bootstrap` only from the dedicated `keyos_bootstrap_owner` login. Keep `KEY_OS_BOOTSTRAP_DATABASE_URL` unavailable to the running application and provision the login out-of-band before applying migration 029.


## Current-main migration 030 and readiness contract — 2026-12-29

This addendum supersedes the earlier 001–025 manifest, stale runner-acceptance and “no readiness” statements above.

- The active canonical migration manifest is the contiguous sequence **001–031**. Migration 030 is `030_stage4_audit_history_replay_retention.sql`; migration 031 adds fixed-purpose scoped audit readers and removes runtime SELECT on the broad audit projection view. The canonical runner and unit tests validate the exact 001–031 sequence.
- Post-merge CI on main merge commit `b323aee1b2d0891795459e6d55caa437da8920f2` passed `npm run test:migrations:postgres` in disposable PostgreSQL 16 (`keyos_test`), job `162460270301`, with separate migration/runtime roles. Event Core PostgreSQL 16 acceptance passed on Node 22.23.4/24/26. This is not evidence that any staging/shared/production database has been migrated.
- `GET /health` is liveness only. Loopback-only `GET /ready` checks that the runtime can read the complete ordered `public.key_schema_migrations` ledger and that version, filename and SHA-256 values match the active source manifest. It is read-only, returns 503 on mismatch/unavailability and never applies migrations. The protected staging launcher waits for it before starting Local Admin.
- The staging image/Caddy/Quick Tunnel launcher is source-only. The CI build and Caddy header-normalization checks passed, but no Railway service, database, bucket, tunnel, domain or deployment exists. Do not infer target readiness or run migrations against a target from CI evidence.
- The earlier statements about migration 023 being final, the runner harness being stale, and the absence of a readiness endpoint are historical and superseded. The legacy `scripts/migrate-event-core.mjs` and Local Admin's `db:migrate:internal` remain non-canonical; do not invoke them.
- Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; no real client data or production use is approved.
