# First CRM slice: local runtime composition

Status: integration candidate; not a production deployment guide.

## What is now mounted

The Event Core `server.mjs` composes one PostgreSQL pool with:
- employee login runtime;
- session-backed principal resolution and Origin/CSRF verification;
- CRM lead/task/contact read scopes;
- agent interaction + follow-up transaction;
- manager lead assignment and task handoff transaction.

The HTTP server mounts `POST /api/auth/login`, a reserved `/api/auth/mfa/*` route seam (currently disabled with `mfa_deferred`), and `/api/crm/*` only when this explicit runtime composition succeeds. No browser identity headers are trusted. Login rate-limit client identity comes only from the TCP socket peer; `X-Forwarded-For` and similar headers are ignored.

## Required environment configuration

The runtime intentionally has no security-policy defaults. Set all of the following before starting Event Core:

- `KEY_OS_ALLOWED_ORIGINS`: comma-separated exact HTTPS origins.
- `KEY_OS_ARGON2_MEMORY_COST_KIB`
- `KEY_OS_ARGON2_TIME_COST`
- `KEY_OS_ARGON2_PARALLELISM`
- `KEY_OS_ARGON2_HASH_LENGTH`
- `KEY_OS_ARGON2_SALT_LENGTH`
- `KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET`: at least 32 UTF-8 bytes; keep secret and rotate through a reviewed procedure.
- `KEY_OS_LOGIN_RATE_WINDOW_SECONDS`
- `KEY_OS_LOGIN_RATE_MAX_ATTEMPTS`
- `KEY_OS_LOGIN_RATE_BLOCK_SECONDS`
- `KEY_OS_LOGIN_RATE_RETENTION_SECONDS`
- `KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE`
- `KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS`
- `KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS`
- `KEY_OS_LOGIN_MAX_BODY_BYTES`

Choose Argon2id costs only after benchmarking the actual target machine. Choose rate-limit and session values as explicit product/security policy. The config parser validates shape and bounds; it does not decide the policy values.

The existing required Event Core variables remain required: `DATABASE_URL`, `FORM_WEBHOOK_SECRET`, and `INTERNAL_API_TOKEN`. Database TLS verification remains enabled unless the existing local-only `PGSSL=disable` switch is explicitly used.

## Employee authentication and MFA policy

**Owner decision (2026-12-12): MFA is deferred for every role in the first slice.** After a valid password check, every active role (agent, manager, admin and operations) receives the normal server-side session. Login does not issue MFA enrollment or TOTP pre-auth challenges, including when a legacy MFA state is present. MFA is not an access prerequisite.

The MFA cryptographic, persistence and enrollment/challenge modules are deferred work, not a dependency for password login. The mounted `/api/auth/mfa/*` route seam returns `404 { error: 'mfa_deferred' }` in this release. MFA environment secrets are not required for startup. Do not represent MFA as enabled, enforced or operational. Any future optional enrollment flow must be separately reviewed and must not silently reintroduce mandatory MFA.


## Proxy and local testing

The login limiter uses the socket peer address. If Event Core is placed behind a reverse proxy, the socket peer will be the proxy address unless the network boundary is changed. Do not start trusting forwarding headers as a shortcut. A production proxy-aware resolver needs an explicit trusted-proxy allowlist and tests.

Before running locally, apply the Event Core SQL migrations required by the auth and CRM repositories to a disposable PostgreSQL database. Do not point this candidate at production or real customer data. This document does not provide production values or authorize deployment.


## First administrator bootstrap (local only)

After applying the reviewed Event Core migrations to a disposable local PostgreSQL database, the first administrator account is created only through the owner-operated CLI. There is no public registration route and no bootstrap endpoint.

Run from this package directory:

```bash
npm run bootstrap:first-admin
```

Required environment:
- `KEY_OS_BOOTSTRAP_ENV=local` (the command refuses `NODE_ENV=production`);
- `DATABASE_URL` pointing to the intended local database;
- `KEY_OS_ARGON2_MEMORY_COST_KIB`, `KEY_OS_ARGON2_TIME_COST`, `KEY_OS_ARGON2_PARALLELISM`, `KEY_OS_ARGON2_HASH_LENGTH`, `KEY_OS_ARGON2_SALT_LENGTH`;
- `KEY_OS_PASSWORD_MIN_LENGTH` (explicit owner-selected value from 12 to 128).

The CLI accepts username, display name and optional email interactively; the password is entered twice without terminal echo and is never accepted as a command-line argument or environment variable. Before writing, it displays the database host/name and requires the exact phrase `CREATE FIRST ADMIN`.

The transaction takes a dedicated transaction-scoped advisory lock to serialize concurrent bootstrap invocations, refuses to run if any manager/admin account already exists (active or inactive), creates the first admin and activates its Argon2id credential in one transaction. It does not require table ownership or broaden the runtime role's table-lock privileges. Migration 029 classifies the two credential audit events as actor_type=system.bootstrap with actor_id=NULL; this system subject is not a user or login principal. The CLI uses the canonical `key_users` and `key_user_credentials` tables; it does not create a parallel identity store.

This command is a local owner bootstrap, not a production provisioning workflow. The bootstrap creates a distinct admin account; the owner sets its password in the hidden TTY prompt. Its provision/activation audit entries use actor_type=system.bootstrap with no employee actor ID. The admin then provisions agent accounts through the normal admin-only flow. MFA is deferred for all first-slice roles. Do not run it against production or real customer data.


## Current-main acceptance boundary — 2026-12-24 (G163)

The composition and route descriptions above are static current-main source findings, not evidence that the server has been started or that the browser, HTTP, PostgreSQL, security or production gates passed. Current main has password login/session and a limited first-slice CRM runtime; MFA is deferred for all roles. The manager assignment preview/command and generic interaction/follow-up route are mounted, but task-recipient policy and named action/read-policy traceability remain incomplete. There is no dedicated lead status-transition route/UI, calendar/showing runtime, deal lifecycle route or attachment upload route. Finance Core persistence primitives do not create a finance API/workspace. Current product remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Use the Implementation Catalog and Release Control for exact status; do not treat this local runtime note as a deployment guide.

No runtime, browser, test, PostgreSQL, migration or deployment was run by this clarification.
