# KEY OS — Shared login rate limiter

**Date:** 2026-11-01  
**Current status (2026-12-24):** Source module, runtime composition, migration 016 and tests are present in current main; the login runtime is mounted. Production thresholds, HMAC secret provisioning/rotation, cleanup ownership and PostgreSQL acceptance remain unapproved / NOT_RUN. Repository visibility is PUBLIC; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.  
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
- `pruneExpired()` deletes only stale, unblocked rows and uses a bounded `FOR UPDATE SKIP LOCKED` batch. A controlled maintenance schedule must call it; no public route or automatic startup job is added by this PR.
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
- cleanup scheduling and monitoring are implemented;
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

## Current-main one-shot cleanup command — 2026-12-27

The Event Core package now exposes `npm run maintenance:login-rate-limit-cleanup`. It is a provider-neutral, one-shot maintenance command for a deployment scheduler; it is not started by the HTTP server and does not create its own timer.

- It requires `DATABASE_URL` plus the six existing `KEY_OS_LOGIN_RATE_*` policy settings. The rate-limit policy parser is shared with the main runtime; no security thresholds or retention values are defaulted.
- It invokes the existing `createPostgresLoginRateLimiter().pruneExpired()` implementation: one transaction, stale and unblocked rows only, bounded by `KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE`, with `FOR UPDATE SKIP LOCKED`.
- Success logs only the deleted-row count. Failure exits non-zero with a sanitized error code; it never logs bucket hashes, usernames, client keys or connection details.
- **Proposed cadence:** every 15 minutes. This is a technical proposal, not an approved production schedule. Accountable role: the designated Event Core service operator; the individual/operator roster is not assigned.
- The command is not scheduled or deployed. A provider-neutral command does not establish a process supervisor, alerting, backup/restore or production readiness. Do not configure it against a shared or production database until the hosting topology, service operator and runtime policy are approved.

The existing disposable PostgreSQL 16 acceptance assertion covers bounded cleanup. Exact-head execution evidence must be recorded separately; source/test presence is not a pass.
