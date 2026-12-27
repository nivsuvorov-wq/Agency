# KEY OS — Shared login rate limiter

**Date:** 2026-11-01  
**Current status (2026-12-27):** Source module, runtime composition, migration 016, tests and Event Core-owned hourly cleanup scheduler are present in current main. The cleanup schedule is implemented and tested; production thresholds, HMAC secret provisioning/rotation, trusted proxy/client-key derivation, monitoring/alerting and target-host acceptance remain unapproved / NOT_RUN. Repository visibility is PUBLIC; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.  
**Historical status:** Implementation candidate; thresholds and runtime composition pending.  
**Security boundary:** INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
## Purpose

Provide one atomic login-abuse control shared by all Event Core replicas without introducing a second persistence service. The limiter uses the canonical Event Core PostgreSQL database.

## Data model

Migration `016_login_rate_limit_buckets.sql` adds `key_login_rate_limit_buckets`:

- Stores only a 64-character HMAC-SHA256 bucket identifier, window start, attempt count, optional block expiry and update time.
- Does not store raw usernames, client addresses, passwords, PHC hashes, cookies or tokens.
- Uses three independent dimensions for each attempt:
  1. normalized username — prevents one account being attacked from many clients;
  2. trusted client key — limits one source across many usernames;
  3. username/client pair — limits concentrated retries.
- The three buckets are consumed in one PostgreSQL transaction, in deterministic key order, using `INSERT ... ON CONFLICT DO UPDATE`. Concurrent requests serialize on the relevant primary-key rows.

## Configuration — no approved production thresholds

The constructor requires all of the following; it supplies no defaults:

| Setting | Purpose | Status |
|---|---|---|
| `windowSeconds` | Fixed-window duration | Owner/operations decision required |
| `maxAttempts` | Allowed attempts before blocking | Owner/operations decision required |
| `blockSeconds` | Block duration after threshold exceeded | Owner/operations decision required |
| `retentionSeconds` | Retain inactive buckets before cleanup | Must exceed window + block; exact value pending |
| `pruneBatchSize` | Maximum rows deleted per maintenance pass | Operations setting pending |
| `hmacSecret` | Secret key for pseudonymous bucket identifiers | Must be generated and managed as a runtime secret |

The current PostgreSQL acceptance tests use low, test-only thresholds. They are not production recommendations.

## Client identity boundary

`clientKey` is supplied by the trusted HTTP host layer. It must be derived from the direct socket address or a separately documented trusted proxy boundary. Never copy an untrusted `X-Forwarded-For`, `X-Real-IP` or browser-supplied identity header into the limiter.

The HMAC key must be shared across all Event Core replicas. Rotation requires a deliberate plan: rotating it resets the effective bucket namespace and can temporarily reset throttling state.

## Failure behavior and maintenance

- Database errors propagate; the login service maps limiter outages to generic 503 and does not fall back to an in-memory limiter.
- Blocked attempts do not extend an active block.
- After the block expires, the bucket starts a fresh window.
- `pruneExpired()` deletes only stale, unblocked rows and uses a bounded `FOR UPDATE SKIP LOCKED` batch. The active Event Core process now runs one cleanup immediately after the HTTP server begins listening, then hourly. The scheduler prevents overlapping runs, uses the configured batch size, emits a sanitized failure event and retries at the next interval; its timer is unreferenced and stopped on SIGTERM/SIGINT. No public cleanup route is exposed.
- The fixed-window model can permit a burst around a window boundary. Threshold selection and load testing must consider this limitation.

## Acceptance

PostgreSQL 16 acceptance covers:
- threshold behavior and blocked state;
- account-level protection across different clients;
- client-level protection across different usernames;
- concurrent attempts cannot exceed the configured threshold;
- no raw username/client key is persisted;
- bounded stale-bucket cleanup;
- migration rerun safety.

## Stop conditions

Do not mount login routes until:
- production thresholds and operational ownership are approved;
- the HMAC secret is provisioned and rotation/recovery are documented;
- trusted client-key derivation matches the final TLS/proxy topology;
- cleanup scheduling is implemented; target-deployment monitoring/alerting and operational ownership are verified;
- the actual HTTP login route maps limiter failure to fail-closed 503;
- end-to-end tests cover hostile Origin, CSRF, session and abuse-control behavior.

Historical release label superseded: current product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

## Current-main reconciliation — 2026-12-24

The opening current-status note supersedes the original pre-mount stop condition below for internal source composition only:

- The shared PostgreSQL-backed limiter, migration 016, tests and employee-login runtime composition are present in current main. Password login is source-mounted in the internal Event Core candidate; this does not establish runtime or production acceptance.
- The original instruction “Do not mount login routes until…” is historical. The remaining gates still apply before external/production exposure: approved thresholds and HMAC secret provisioning/rotation, trusted client-IP/proxy model, cleanup scheduling/ownership, monitoring/alerting, PostgreSQL acceptance and actual HTTP Origin/CSRF/session/abuse tests.
- pruneExpired() remains a bounded maintenance method with no scheduled cleanup job. Do not infer automatic cleanup from the method's presence.
- No limiter thresholds, HMAC production secret, proxy topology or maintenance schedule have been approved or provisioned. No tests, Actions, runtime, database, migration or deployment were run.

**Disposition:** KEEP as the rate-limiter design and operations checklist. Treat original pre-mount wording as historical; keep production stop conditions.
## Current-main reconciliation — 2026-12-27

- PR #316 adds `createLoginRateLimitCleanupScheduler()` and mounts it in active Event Core `server.mjs`. Event Core owns cleanup: one immediate bounded prune after listen, then every 60 minutes; overlapping runs are skipped; failures are logged without database error details and retried hourly; the timer is stopped during process shutdown.
- The interval is a conservative maintenance default for the 10-agent target, not a production deployment approval. The existing `retentionSeconds` and `pruneBatchSize` remain required bounded configuration; no rate-limit threshold or HMAC secret value is selected here.
- Automatic CI run `52167114033` on exact PR #316 head `8462a043f1b1ec2434c81eedf6c483fb19d5e1fd` passed the new scheduler unit tests and Event Core PostgreSQL 16 acceptance on Node 22.23.4, 24 and 26; native Argon2id and opaque session resolver PostgreSQL tests passed on all three versions. Broad Local Admin/Event Core unit and Local Admin PostgreSQL failures remain visible and are not represented as green.
- Remaining operational gates: provision/rotate the production HMAC secret; choose production window/attempt/block/retention/batch values; define trusted proxy/client-key derivation from the actual TLS topology; verify monitoring/alerting and runbook ownership. No production config or deployment was performed.