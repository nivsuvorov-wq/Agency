# KEY OS — runtime configuration contract

**Date:** 2026-12-11  
**Status:** source-derived inventory; not a deployment approval  
**Purpose:** identify every configuration surface that must be provisioned and reviewed before a synthetic staging run. This document contains names and constraints only; it contains no secret values.

## 1. Event Core process

Source: `apps/event-core/server/src/server.mjs`

| Variable | Requirement / behavior |
|---|---|
| `DATABASE_URL` | Required PostgreSQL connection string. |
| `FORM_WEBHOOK_SECRET` | Required provider webhook secret. |
| `INTERNAL_API_TOKEN` | Required internal API token. |
| `HOST` | Defaults to `127.0.0.1`; public binding is not approved by this document. |
| `PORT` | Defaults to `8787`. |
| `PGSSL` | Only the literal `disable` disables TLS; otherwise PostgreSQL TLS certificate verification is enabled. |
| `FORM_PROVIDER_ID` | Optional; defaults to `external-form`. |
| `NODE_ENV` | Affects attachment endpoint validation; production requires HTTPS for a configured S3 endpoint. |

## 2. Required employee-authentication policy

Source: `apps/event-core/server/src/first-slice-runtime-config.mjs`

All 25 variables below are required. The parser deliberately supplies no security-sensitive defaults.

| Variable | Source validation |
|---|---|
| `KEY_OS_ALLOWED_ORIGINS` | Comma-separated, unique, exact HTTPS origins; no paths or trailing slash differences. |
| `KEY_OS_ARGON2_MEMORY_COST_KIB` | Positive integer; benchmark and approve on the actual host. |
| `KEY_OS_ARGON2_TIME_COST` | Positive integer; benchmark and approve on the actual host. |
| `KEY_OS_ARGON2_PARALLELISM` | Positive integer; benchmark and approve on the actual host. |
| `KEY_OS_ARGON2_HASH_LENGTH` | Integer ≥ 16. |
| `KEY_OS_ARGON2_SALT_LENGTH` | Integer ≥ 16. |
| `KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET` | At least 32 UTF-8 bytes; secret. |
| `KEY_OS_LOGIN_RATE_WINDOW_SECONDS` | Positive integer. |
| `KEY_OS_LOGIN_RATE_MAX_ATTEMPTS` | Positive integer. |
| `KEY_OS_LOGIN_RATE_BLOCK_SECONDS` | Positive integer. |
| `KEY_OS_LOGIN_RATE_RETENTION_SECONDS` | Positive integer and greater than window + block. |
| `KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE` | Integer 1–10,000. |
| `KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS` | Integer 1–31,536,000. |
| `KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS` | Integer 1–31,536,000. |
| `KEY_OS_LOGIN_MAX_BODY_BYTES` | Integer 256–65,536. |
| `KEY_OS_AUTH_CHALLENGE_TTL_SECONDS` | Integer 120–600. |
| `KEY_OS_MFA_ENCRYPTION_KEY_ID` | 1–64 characters matching letters, digits, dot, underscore or hyphen. |
| `KEY_OS_MFA_ENCRYPTION_KEY_BASE64` | Canonical Base64 encoding of exactly 32 bytes; secret. |
| `KEY_OS_MFA_ISSUER` | At most 64 characters; excludes colon, slash, question mark and hash. |
| `KEY_OS_TOTP_ALGORITHM` | One of `sha1`, `sha256`, `sha512`. |
| `KEY_OS_TOTP_DIGITS` | 6 or 8. |
| `KEY_OS_TOTP_PERIOD_SECONDS` | Integer 15–120. |
| `KEY_OS_TOTP_WINDOW` | Integer 0–2. |
| `KEY_OS_MFA_ENROLLMENT_TTL_SECONDS` | Integer 120–900. |
| `KEY_OS_MFA_CHALLENGE_MAX_ATTEMPTS` | Integer 1–10. |

Do not choose Argon2 costs, rate thresholds, session lifetimes or MFA policy values by guesswork. Benchmark and approve them for the actual host and expected team size. Key rotation and recovery procedures for the MFA encryption key and rate-limit HMAC secret remain operational requirements.

## 3. Attachment storage and malware scanning

Sources: `attachment-storage-runtime.mjs`, `clamav-scanner.mjs`, `server.mjs`.

| Variable | Requirement / behavior |
|---|---|
| `KEY_ATTACHMENT_S3_ENABLED` | Literal `true` or `false`; absent/empty behaves as disabled. |
| `KEY_ATTACHMENT_S3_BUCKET` | Required when S3 storage is enabled. |
| `KEY_ATTACHMENT_S3_REGION` | Required when S3 storage is enabled. |
| `KEY_ATTACHMENT_S3_ENDPOINT` | Optional; HTTPS required in production. HTTP is accepted only for local non-production endpoints. |
| `KEY_ATTACHMENT_S3_ACCESS_KEY_ID` + `KEY_ATTACHMENT_S3_SECRET_ACCESS_KEY` | Optional pair; both or neither. IAM/runtime credentials may be used when supported by the environment. |
| `KEY_ATTACHMENT_S3_SESSION_TOKEN` | Optional; requires the static access-key pair. |
| `KEY_ATTACHMENT_S3_FORCE_PATH_STYLE` | Literal boolean; defaults to `true`. |
| `KEY_OS_ATTACHMENT_UPLOAD_ORIGINS` | Optional comma-separated exact HTTPS origins; Local Admin adds only these origins to CSP `connect-src` for direct presigned uploads. No wildcards, paths or non-HTTPS origins are accepted. |
| `CLAMAV_HOST` | Required whenever private S3 attachment storage is enabled; without it startup fails closed. |
| `CLAMAV_PORT` | Defaults to 3310. |
| `CLAMAV_TIMEOUT_MS` | Defaults to 120,000 ms; maximum 120,000 ms in scanner validation. |

The S3 bucket CORS policy must independently allow the exact browser origin, `PUT`, and the required `content-type` request header; CSP permission alone does not grant object-store CORS access. No production bucket, malware-scanning service, retention policy or backup/restore process has been provisioned or accepted.

## 4. Local Admin development/BFF process

Source: `apps/local-admin/src/server.mjs` and `event-core-auth-proxy.mjs`.

| Variable | Requirement / behavior |
|---|---|
| `HOST` | Defaults to `127.0.0.1`; server refuses non-loopback binds. |
| `PORT` | Defaults to `4173`. |
| `KEY_EVENT_CORE_URL` | Optional, but must be set together with `KEY_EVENT_CORE_ORIGIN`; configured URL must be loopback-only. |
| `KEY_EVENT_CORE_ORIGIN` | Optional, but must be set together with `KEY_EVENT_CORE_URL`; exact HTTPS origin used for the upstream Origin header. |
| `KEY_LOCAL_DATA_FILE` | Local-demo-only JSON file override. |
| `KEY_LOCAL_SEED_FILE` | Local-demo-only synthetic seed override. |

When Event Core proxy mode is enabled, Local Admin disables its JSON demo API. The current Local Admin server still accepts only loopback Host/peer and loopback browser Origin. This is not a public multi-user deployment configuration.

## 5. First-administrator bootstrap

Source: `scripts/bootstrap-first-admin.mjs`.

- `KEY_OS_BOOTSTRAP_ENV` must equal `local`; `NODE_ENV` must be unset, `development` or `test`. Production, staging and other environment values are rejected.
- `DATABASE_URL` must use a loopback host (`localhost`, `127.0.0.1` or `::1`) and a database name explicitly containing a `dev`, `test` or `local` token; production/staging/live-like names are rejected before a connection is opened.
- After connecting, the script verifies the actual database name and refuses a superuser role or a role with `CREATEDB`/`CREATEROLE`.
- `DATABASE_URL`, `KEY_OS_PASSWORD_MIN_LENGTH` and the five Argon2 parameters are required.
- Password minimum is constrained to 12–128 characters by this utility; this is not an approval of the final production password policy.
- Requires an interactive TTY and typed confirmation in the form `CREATE FIRST ADMIN <exact_database_name>`.
- The one-time command creates the first role=admin account. The two bootstrap credential audit events use actor_type=system.bootstrap and actor_id=NULL; this is not a login principal. The admin can then provision agent accounts. MFA is deferred for every first-slice role.

Do not run bootstrap against production or a shared database as part of this source-only work.

## 6. Background worker and scheduler

Sources: `background-worker.mjs`, `job-scheduler.mjs`.

Both require `DATABASE_URL`; both honor `PGSSL` with the same TLS behavior as Event Core.

Worker optional variables and source defaults/bounds:
- `KEY_JOB_WORKER_ID`: generated if absent.
- `KEY_JOB_POLL_MS`: 1,000 ms; range 100–30,000.
- `KEY_JOB_BATCH_SIZE`: 10; range 1–50.
- `KEY_JOB_LEASE_SECONDS`: 60; range 10–900.
- `KEY_JOB_CONCURRENCY`: 4; range 1–20.
- `KEY_JOB_MAX_BACKOFF_MS`: 900,000 ms; range 1,000–86,400,000.
- `KEY_ATTACHMENT_RECOVERY_INTERVAL_MS`: 60,000 ms; range 5,000–300,000.
- `KEY_ATTACHMENT_SCAN_STALE_AFTER_SECONDS`: 900; range 60–86,400.

Scheduler optional variables and source defaults/bounds:
- `KEY_SCHEDULER_POLL_MS`: 5,000 ms; range 500–60,000.
- `KEY_SCHEDULER_BATCH_SIZE`: 25; range 1–100.

The worker and scheduler are separate processes. Their deployment, supervision, health checks, graceful restart and alerting policies have not been accepted.

## 7. Unresolved topology requirements

- No public HTTPS origin variable or trusted reverse-proxy contract is currently implemented in Local Admin.
- Event Core's login client-key resolver trusts the TCP peer address only. Behind a shared proxy, all users would share the client-address rate-limit bucket unless a separately reviewed trusted-proxy propagation model is implemented.
- The exact browser Origin, TLS termination, private service network, inbound header stripping and service-to-service boundary must be designed before public exposure.
- Production secret provisioning, rotation, backup, restore, monitoring, log retention and incident response remain open.

## 8. Safe use of this inventory

This inventory is for planning a synthetic staging configuration. It is not a ready-to-copy `.env`, does not select security policy values, and does not authorize deployment, production migrations, public exposure or real client/employee PII. Keep the product `INTERNAL_ONLY` until the release gates and separate owner approval are complete.


## Current-main reconciliation — 2026-12-24

This inventory remains a source-derived configuration contract, not a deployment approval or ready-to-copy environment file. The current repository/product labels are `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; historical `INTERNAL_ONLY` wording below describes the earlier release boundary and does not describe repository visibility. Employee login and CRM handlers are now composed/mounted in the internal Event Core candidate, but this is source wiring only—not runtime, HTTP, PostgreSQL, security or production acceptance.

The listed configuration names and validation rules remain source-derived requirements. Their presence in `.env.example` does not mean production values have been selected or provisioned. Argon2id parameters, login throttling policy, session lifetimes, exact HTTPS Origin allowlist, TLS termination/proxy trust, secret provisioning/rotation, monitoring, backups and incident response remain open for target-environment review. The separate worker and scheduler remain separate operational processes without accepted supervision/health/alerting. Do not expose publicly, process real client/employee data or deploy based on this document.


## Current-main configuration reconciliation — 2026-12-24 (MFA deferral and local-only trust boundary)

This addendum supersedes conflicting statements in §§2, 5 and 7 above. The original tables are retained as dated design history, not current runtime requirements.

### First-slice authentication environment

Current source `apps/event-core/server/src/first-slice-runtime-config.mjs` (blob `1f7e89cdad812340df64da89c7b911ebbf307027`) requires **15** values, not the 25 values listed in the historical §2 table:

- `KEY_OS_ALLOWED_ORIGINS`
- `KEY_OS_ARGON2_MEMORY_COST_KIB`, `KEY_OS_ARGON2_TIME_COST`, `KEY_OS_ARGON2_PARALLELISM`, `KEY_OS_ARGON2_HASH_LENGTH`, `KEY_OS_ARGON2_SALT_LENGTH`
- `KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET`, `KEY_OS_LOGIN_RATE_WINDOW_SECONDS`, `KEY_OS_LOGIN_RATE_MAX_ATTEMPTS`, `KEY_OS_LOGIN_RATE_BLOCK_SECONDS`, `KEY_OS_LOGIN_RATE_RETENTION_SECONDS`, `KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE`
- `KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS`, `KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS`, `KEY_OS_LOGIN_MAX_BODY_BYTES`

The runtime config test (blob `ec5258d5e817c71f7ea841d54d80865968cc0a8c`) supplies exactly these 15 values and does not provide MFA variables. MFA encryption/TOTP/enrollment/challenge environment variables listed in historical §2 are **not required by the current first-slice runtime**.

### MFA and first-admin bootstrap

MFA is deferred for all first-slice roles. `employee-login-runtime.mjs` (blob `e04f62531ac82b2effc16f8ec7166fa2e2bfc1cc`) supplies a reserved handler that returns `404 mfa_deferred`; no MFA key, TOTP or challenge service is initialized. Event Core mounts this disabled handler as a reserved route seam. Historical §5 wording that the first manager must complete an MFA enrollment/login challenge is superseded.

The current bootstrap script validates local opt-in, an unset/development/test NODE_ENV, a loopback PostgreSQL host, an explicitly non-production database name, exact connected database identity and a non-superuser runtime role without CREATEDB/CREATEROLE. It requires an interactive TTY and confirmation containing the exact database name. It remains a one-time local bootstrap utility; do not run it during source inventory.

### Current trust and network boundary

- `resolveSocketClientKey()` trusts only the TCP peer address and deliberately ignores forwarding headers. No trusted reverse-proxy identity/IP propagation contract is implemented.
- Event Core's allowed browser Origins must be exact HTTPS origins. The Local Admin server refuses non-loopback binds and only proxies to a loopback Event Core URL with a separately configured exact HTTPS Event Core Origin.
- The BFF auth allowlist currently exposes only `POST /api/auth/login`; it does not expose logout. Its MFA paths are not proxy-allowlisted, and the mounted Event Core MFA seam returns `mfa_deferred`.
- These source controls describe a loopback/local integration boundary. They do not establish an accepted public multi-user topology, TLS termination, trusted proxy chain, production secrets, rate-limit tuning, Argon2 benchmark, session lifetime approval, monitoring, backup/restore or incident response.

### Status

Current repository/product status remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Configuration names and source validation are inventory evidence, not provisioned values or deployment approval. The config tests are authored and remain NOT_RUN. No runtime, server, test, database, migration, browser, deployment or network probe was run for this reconciliation.


## Credential-delivery configuration boundary — 2026-12-24

The source-only credential issue/delivery adapters optionally require `AUTH_CREDENTIAL_MAIL_RELAY_URL`, `AUTH_CREDENTIAL_MAIL_RELAY_TOKEN` and `AUTH_PUBLIC_APP_ORIGIN`. These are **not** part of the active 15-variable password-login runtime configuration and are not provisioned in current main. The credential runtime/issue handler is not composed by `server.mjs`, and no activation/reset route is mounted. Do not add relay values to production or expand required startup configuration until the owner authorizes the credential lifecycle and a concrete relay/recipient policy is approved. No email was sent and no provider was configured.


## Current-main process packaging reconciliation — 2026-12-24

This addendum supersedes any implication that the worker and scheduler have npm lifecycle scripts. The canonical Event Core package is under `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/`. Its current `package.json` exposes `start` for the HTTP server and test, migration and bootstrap scripts, but **does not define** `start:worker` or `start:scheduler`. The source entrypoints are separate files: `src/background-worker.mjs` and `src/job-scheduler.mjs`. They can be invoked directly with Node from the package directory, but that is not an approved deployment or supervision configuration. The queue-design instruction `npm run start:scheduler` is not executable against this package as currently committed.

Both processes require `DATABASE_URL` and use the same `PGSSL` behavior as Event Core. Worker optional settings are source-defaulted and bounded: worker ID generated if absent; poll 1,000 ms (100–30,000); batch 10 (1–50); lease 60 seconds (10–900); concurrency 4 (1–20); max backoff 15 minutes (1,000 ms–24 hours); attachment recovery interval 60 seconds (5–300 seconds); stale scan threshold 900 seconds (60–86,400). Scheduler poll defaults to 5,000 ms (500–60,000) and batch to 25 (1–100). These optional keys are not listed in the current `.env.example`; defaults apply unless explicitly set.

The worker registry currently contains only `system.noop.v1` and `calendar.meeting_reminder.v1`; attachment scan recovery is a separate periodic routine. It does not register `crm.workflow.trigger.dispatch.v1` or `crm.workflow.execute.v1`. The scheduler only materializes due recurring schedules into queue jobs; it is not the outbox dispatcher or workflow step runner. Both entrypoints log lifecycle/poll events and handle SIGTERM/SIGINT in source, but no health/readiness endpoint, metrics export, alert delivery, process supervisor or accepted deployment manifest is established by this source/document review.

**Disposition:** source entrypoints exist; package scripts are absent; deployment/supervision and operational acceptance remain NOT ESTABLISHED. Do not start these processes against a shared or production database as part of inventory work.


## Current-main health/readiness and staging-process scope correction — 2026-12-29

This addendum supersedes the earlier sentence stating that no health/readiness endpoint exists. It does not change the process packaging or authorize deployment.

- Event Core exposes `GET /health` as a liveness-only response (`200 {ok:true}`). It does not test database or dependency health.
- Event Core exposes loopback-only `GET /ready`. Its read-only handler queries `public.key_schema_migrations` and returns ready only when the ordered version/filename/SHA-256 ledger matches the active source manifest exactly. It returns 503 on database failure, missing/partial/reordered/drifted history or absent handler. It never applies migrations and does not check worker/scheduler, object storage, external providers, metrics or alert delivery.
- The protected staging entrypoint waits for `/ready` before starting Local Admin. The staging-only child-process supervisor owns Caddy, cloudflared, Event Core and Local Admin within one container; an unexpected child exit triggers bounded SIGTERM/SIGKILL shutdown of siblings. It is not a deployed platform supervisor and does not restart processes.
- The staging entrypoint does not start `background-worker.mjs` or `job-scheduler.mjs`. Those remain separate processes with no package `start:worker`/`start:scheduler` scripts, no health/readiness endpoints and no accepted process supervision.
- The staging image, Caddy configuration, non-root runtime, cloudflared email-allowlist flag and Caddy header normalization passed their source-tree CI steps on Node 22.23.4 in workflow `52512135963`; staging runtime/supervisor tests are part of Local Admin's `tests/*.test.mjs` suite. No tunnel, Railway resource or deployment was created.
- No metrics/Prometheus/OpenTelemetry exporter, distributed tracing, independent monitor, alert-delivery integration, log-retention policy or on-call routing is provisioned. Local Admin's `/api/health` is a `LOCAL_DEMO_ONLY` local-JSON response and is not the Event Core readiness contract.

**Disposition:** source-level liveness/readiness and a staging-only child supervisor exist; external monitoring, worker/scheduler supervision, alerting and provider deployment remain NOT ESTABLISHED. Railway egress 7844 remains unverified because no Railway runtime exists. Do not start worker/scheduler against shared databases or create provider resources without separate explicit approval.


## Current-main server-test configuration reconciliation — 2026-12-31

This addendum supersedes conflicting statements in the historical tables and addenda above. It is a source-derived checklist for a disposable synthetic server test, not deployment approval and not a ready-to-copy secret file.

### Event Core (current `apps/event-core/server/src/server.mjs`)

Required base process variables:
- `DATABASE_URL`
- `FORM_WEBHOOK_SECRET`
- `INTERNAL_API_TOKEN`

The process defaults to `HOST=127.0.0.1`, `PORT=8787`; `PGSSL=disable` is the only explicit TLS opt-out, otherwise PostgreSQL TLS certificate validation is enabled. Keep the service on loopback/private networking.

The active first-slice parser requires exactly these 15 authentication-policy variables (no MFA configuration is required because MFA is deferred):
- `KEY_OS_ALLOWED_ORIGINS`
- `KEY_OS_ARGON2_MEMORY_COST_KIB`, `KEY_OS_ARGON2_TIME_COST`, `KEY_OS_ARGON2_PARALLELISM`, `KEY_OS_ARGON2_HASH_LENGTH`, `KEY_OS_ARGON2_SALT_LENGTH`
- `KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET`, `KEY_OS_LOGIN_RATE_WINDOW_SECONDS`, `KEY_OS_LOGIN_RATE_MAX_ATTEMPTS`, `KEY_OS_LOGIN_RATE_BLOCK_SECONDS`, `KEY_OS_LOGIN_RATE_RETENTION_SECONDS`, `KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE`
- `KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS`, `KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS`, `KEY_OS_LOGIN_MAX_BODY_BYTES`

The current source composes employee login, first-login password change, credential provisioning, employee directory, deactivation, logout, deferred-MFA response, CRM runtime and migration-readiness handlers. Do not follow older statements above that credential runtime or employee deactivation are not mounted. The temporary credential is handled by the admin provisioning flow; no external mail relay is a mandatory Event Core startup dependency. Do not provision relay credentials unless email delivery is separately selected and implemented for this test.

### Local Admin BFF (current `apps/local-admin/src/server.mjs`)

- `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN` must be set together. The upstream URL is loopback-only; upstream Origin must be an exact HTTPS origin.
- Local Admin defaults to `HOST=127.0.0.1`, `PORT=4173` and refuses non-loopback binds.
- When the proxy is configured, Local JSON demo persistence is not initialized and demo API routes fail closed. Local Admin forwards the approved auth routes (login, logout, first-login change, employee directory/provision/reissue/deactivation) and mounted CRM routes, including `/api/crm/catalog/*`.
- For a trusted reverse-proxy edge, set both `KEY_LOCAL_ADMIN_PUBLIC_ORIGIN` and `KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS`; the public origin must exactly equal `KEY_EVENT_CORE_ORIGIN`. Edge mode also requires `KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET` (at least 32 bytes).
- Event Core receives the matching `KEY_OS_BFF_CLIENT_IDENTITY_SECRET`. Its signed client-address assertion is accepted only from a loopback BFF peer. The secret values must match. In a strictly loopback-only local test with no trusted edge, the explicit edge variables and identity secrets may be omitted; do not infer that this permits public exposure.

The source implements a trusted-proxy boundary (CIDR allowlist, one canonical forwarded client IP, exact Origin and signed BFF client-address assertion). This does not approve any particular proxy, host, firewall, TLS certificate or public route. Validate the selected topology and header normalization before remote access.

### Database and migrations

- Active migration manifest: contiguous `001–035`; source checksum/ordering is validated by the runner and read-only `/ready` handler.
- Run migrations only as a separate, explicitly named non-superuser migration role against an explicitly confirmed `development`, `test` or `staging` database. Runtime and migration roles must be distinct. The runner refuses production-like names, mismatched database/role identity, unsupported PostgreSQL versions and untracked schema adoption.
- Ordinary Event Core startup does not apply migrations. `GET /ready` is loopback-only and returns ready only when the runtime role can read the complete exact migration ledger; it never mutates schema.
- `GET /health` is liveness only; it is not database readiness.

### Test-contour operational boundaries

- Use synthetic data and a dedicated disposable PostgreSQL database only. No real client/employee PII, production credentials, shared database, paid provider or external tunnel.
- For a one-off test instance, a human operator can observe process logs and check `/health` and `/ready`; external alerting and long-term backup infrastructure are not prerequisites if the database is disposable and fully reproducible.
- If the environment retains valuable test evidence or any non-synthetic data, add independent encrypted backup, restore rehearsal, monitoring/alerting and a named operator before it is treated as a sustained pilot.
- The historical `Dockerfile.staging` / Quick Tunnel / Railway design is not an authorized launch path. Do not use Railway or create a tunnel. A chosen self-hosted topology requires separate host/network approval and a final-host Argon2 benchmark/policy approval.

**Remaining values that cannot be chosen from source alone:** exact HTTPS Origin for the selected test host, trusted proxy CIDR(s) if remote ingress is used, final host-benchmarked Argon2 parameters, login rate thresholds/session lifetimes if owner review changes them, database endpoint/credentials and the explicit target database name. Keep all secret values outside Git and chat.


## Loopback SSH server-test edge — 2026-12-31

A no-cost, private server-test access pattern is now represented by a **test-only** Caddy fixture:

- Fixture: `apps/local-admin/tests/fixtures/Caddyfile.loopback-ssh`; it is not part of the staging image/runtime.
- Caddy listens only on `127.0.0.1:8443`, uses `tls internal`, and proxies only to Local Admin at `127.0.0.1:4173`.
- Exact browser/BFF/Event Core Origin for this topology: `https://localhost:8443`.
- Local Admin edge settings: `KEY_LOCAL_ADMIN_PUBLIC_ORIGIN=https://localhost:8443`, `KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS=127.0.0.1/32`, and a matching `KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET` / `KEY_OS_BFF_CLIENT_IDENTITY_SECRET` pair (at least 32 bytes).
- Event Core remains loopback-only at `127.0.0.1:8787`; `KEY_OS_ALLOWED_ORIGINS` must exactly equal the same HTTPS Origin.
- The tester maps `localhost` to its own loopback by default and uses an SSH local port-forward to the remote host's loopback port 8443. No public host port, cloud tunnel, Railway resource or paid provider is involved.
- The edge overwrites inbound `X-Forwarded-For` with its immediate peer address and strips alternate client-IP assertion headers. Because an SSH tunnel presents the remote loopback peer, this topology intentionally identifies the test client as `127.0.0.1`; it is for controlled testing, not a multi-client production rate-limit topology.
- Caddy's internal CA root must be transferred to the tester through a separate trusted channel and explicitly trusted by the browser/OS. Never copy a private CA key or server secret into Git or chat.

The Caddy fixture and its integration test are being validated in PR work for STR-05. This source pattern is not host authorization, deployment approval, or evidence that a real server has been configured. The owner must still select and authorize the exact host, database and SSH access method before any live server test.


## Windows 11 direct-loopback browser Origin — 2026-12-31

The Windows 11 disposable local-test launcher uses one additional Local Admin variable:

| Variable | Requirement / behavior |
|---|---|
| `KEY_LOCAL_ADMIN_ALLOW_LOOPBACK_HTTP_ORIGIN` | Defaults to disabled. The literal `true` is permitted only when Event Core BFF mode is enabled and no trusted-edge/public-origin configuration is present. It accepts only the exact `http://localhost:<Local Admin port>` Origin when the request Host is also `localhost:<same port>` and the TCP peer is loopback. It does not accept IP-literal, alternate-host, external, missing or mismatched Origins. The BFF rewrites the accepted browser Origin to the exact HTTPS `KEY_EVENT_CORE_ORIGIN` before calling Event Core. The launcher sets this only in its ignored Windows-local test environment file. |

This exception exists only because the direct Windows test browser opens the loopback Local Admin HTTP listener without a separate TLS edge. It does not relax Event Core's HTTPS Origin policy, Local Admin's loopback peer check, or the edge-mode trust contract. The flag is not enabled by default and startup rejects it in trusted-edge mode. Do not use it for remote access, shared networks, production or any non-loopback deployment.

The browser treats localhost as a potentially trustworthy context in modern Chromium, but this source/CI test does not prove Secure `__Host-` cookie persistence or session restoration on the owner's Windows browser. That remains an explicit host acceptance item: confirm login, first-login password change, reload/session restore and logout in Chromium on the actual Windows 11 computer before declaring the server-test instance ready.
