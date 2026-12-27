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

## 5. First-manager bootstrap

Source: `scripts/bootstrap-first-manager.mjs`.

- `KEY_OS_BOOTSTRAP_ENV` must equal `local`.
- `NODE_ENV=production` is rejected.
- `DATABASE_URL`, `KEY_OS_PASSWORD_MIN_LENGTH` and the five Argon2 parameters are required.
- Password minimum is constrained to 12–128 characters by this utility; this is not an approval of the final production password policy.
- Requires an interactive TTY and explicit typed confirmation of the target database.
- The first manager receives only an MFA enrollment/login challenge after password authentication; a full session requires successful MFA.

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

### MFA and first-manager bootstrap

MFA is deferred for all first-slice roles. `employee-login-runtime.mjs` (blob `e04f62531ac82b2effc16f8ec7166fa2e2bfc1cc`) supplies a reserved handler that returns `404 mfa_deferred`; no MFA key, TOTP or challenge service is initialized. Event Core mounts this disabled handler as a reserved route seam. Historical §5 wording that the first manager must complete an MFA enrollment/login challenge is superseded.

The current bootstrap script (blob `e25f957379b5afc5baca3d1fc19c210538a3b3d3`) is local-only, rejects `NODE_ENV=production`, requires an interactive TTY and explicit typed database confirmation, and prints that manager login uses the normal password-authenticated session with MFA deferred for all roles. It remains a one-time bootstrap utility; do not run it during source inventory.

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


## Current-main first-slice runtime bounds and auth/BFF correction — 2026-12-27

**Current source:** `main` at `380b5a6d7bd2bf724d7bc5351c5c574f61b27160`. This addendum supersedes the older positive-integer-only Argon2/rate/session bounds and the 2026-12-24 statement that the BFF auth allowlist exposes login only. It remains a source-derived contract, not a deployment approval or a ready-to-copy environment file.

### Required first-slice auth configuration

The active parser requires all 15 values listed in the 2026-12-24 reconciliation, supplies no security-sensitive defaults and validates:

- `KEY_OS_ALLOWED_ORIGINS`: unique, exact HTTPS origins; no paths or trailing-slash variants.
- `KEY_OS_ARGON2_MEMORY_COST_KIB`: integer 8–1,048,576 and at least 8 × configured parallelism.
- `KEY_OS_ARGON2_TIME_COST`: integer 1–10; `KEY_OS_ARGON2_PARALLELISM`: integer 1–16.
- `KEY_OS_ARGON2_HASH_LENGTH` and `KEY_OS_ARGON2_SALT_LENGTH`: integer 16–128.
- `KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET`: at least 32 UTF-8 bytes.
- `KEY_OS_LOGIN_RATE_WINDOW_SECONDS`: 1–86,400; `KEY_OS_LOGIN_RATE_MAX_ATTEMPTS`: 1–1,000; `KEY_OS_LOGIN_RATE_BLOCK_SECONDS`: 1–604,800.
- `KEY_OS_LOGIN_RATE_RETENTION_SECONDS`: 2–2,592,000 and strictly greater than window + block; `KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE`: 1–10,000.
- `KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS`: 60–2,592,000; `KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS`: 300–31,536,000; idle timeout must not exceed absolute lifetime.
- `KEY_OS_LOGIN_MAX_BODY_BYTES`: 256–65,536.

These are validation bounds, not approved operating values. Argon2 parameters, rate thresholds, session lifetimes and HMAC-secret rotation still require target-host benchmarking and owner/operations approval. MFA variables in the historical §2 table are not part of this active 15-variable runtime; MFA is deferred for all first-slice roles.

### Current auth/BFF route and network boundary

- Local Admin's BFF allowlists the active login, first-login, admin provisioning/temporary-password reissue, logout and supported CRM route families. It does not expose MFA, standalone contact list/search or offboarding routes. Cookies/CSRF are forwarded for the allowed routes; browser identity headers are not treated as authority.
- Local Admin validates the configured Origin for non-GET requests, accepts only loopback peer/host connections and requires a loopback Event Core upstream URL plus an exact configured HTTPS Origin.
- Event Core defaults `HOST` to `127.0.0.1`, but the `HOST` environment override is not itself constrained to loopback. The exact reverse-proxy/TLS termination, inbound-header stripping and direct-listener reachability must be proven for the selected topology before exposure. No trusted forwarding-header/client-IP resolver exists; the login rate limiter trusts the TCP peer only.
- The first-slice session/CSRF and logout browser acceptance is now proven on PR #309 exact head `e548f348a7ceff3b68db2b0d9770b56c9f505cf8`, run `52165894521`: Event Core PostgreSQL 16 acceptance PASS on Node 22/24/26; Chromium session restore, CSRF rehydration, logout, both cookie clears, DB revocation and audit PASS. Opaque session resolver and native Argon2id runtime tests also pass on Node 22/24/26.

No production values have been selected or provisioned. No TLS proxy, public Event Core listener, production secret, backup, restore, DNS or failover configuration is accepted by this document. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
