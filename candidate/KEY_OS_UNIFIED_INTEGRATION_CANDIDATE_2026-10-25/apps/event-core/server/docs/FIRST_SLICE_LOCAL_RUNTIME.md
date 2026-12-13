# First CRM slice: local runtime composition

Status: integration candidate; not a production deployment guide.

## What is now mounted

The Event Core `server.mjs` composes one PostgreSQL pool with:
- employee login runtime;
- session-backed principal resolution and Origin/CSRF verification;
- CRM lead/task/contact read scopes;
- agent interaction + follow-up transaction;
- manager lead assignment and task handoff transaction.

The HTTP server mounts `POST /api/auth/login`, the MFA pre-authentication endpoints under `/api/auth/mfa/*`, and `/api/crm/*` only when this explicit runtime composition succeeds. No browser identity headers are trusted. Login rate-limit client identity comes only from the TCP socket peer; `X-Forwarded-For` and similar headers are ignored.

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
- `KEY_OS_AUTH_CHALLENGE_TTL_SECONDS`: short-lived pre-authentication challenge lifetime, 120–600 seconds.
- `KEY_OS_MFA_ENCRYPTION_KEY_ID`: identifier stored in the encrypted TOTP envelope.
- `KEY_OS_MFA_ENCRYPTION_KEY_BASE64`: exactly 32 random bytes encoded as Base64; do not commit it or put it in source control.
- `KEY_OS_MFA_ISSUER`: authenticator-app issuer label.
- `KEY_OS_TOTP_ALGORITHM`: `sha1`, `sha256` or `sha512`.
- `KEY_OS_TOTP_DIGITS`: `6` or `8`.
- `KEY_OS_TOTP_PERIOD_SECONDS`: 15–120 seconds.
- `KEY_OS_TOTP_WINDOW`: accepted clock window, 0–2 steps.
- `KEY_OS_MFA_ENROLLMENT_TTL_SECONDS`: pending enrollment lifetime, 120–900 seconds.
- `KEY_OS_MFA_CHALLENGE_MAX_ATTEMPTS`: maximum failed TOTP attempts per pre-auth challenge, 1–10.

Choose Argon2id costs only after benchmarking the actual target machine. Choose rate-limit and session values as explicit product/security policy. The config parser validates shape and bounds; it does not decide the policy values.

The existing required Event Core variables remain required: `DATABASE_URL`, `FORM_WEBHOOK_SECRET`, and `INTERNAL_API_TOKEN`. Database TLS verification remains enabled unless the existing local-only `PGSSL=disable` switch is explicitly used.

## Manager/admin authentication and MFA

Manager/admin password login never issues a full session directly. It creates a short-lived, single-use pre-authentication token stored only as a SHA-256 hash in Event Core. If MFA is not enabled, the token is limited to enrollment; after MFA is enabled, subsequent password logins receive a TOTP login challenge.

- `POST /api/auth/mfa/enrollment/start`: returns an `otpauth://` URI for the authenticator app.
- `POST /api/auth/mfa/enrollment/confirm`: enables MFA only after a valid TOTP code is verified.
- `POST /api/auth/mfa/verify`: completes a login challenge; only then does Event Core issue the normal session cookie.

The enrollment secret is encrypted at rest with AES-256-GCM. The accepted TOTP counter and challenge consumption are updated together in a PostgreSQL transaction, preventing replay and concurrent reuse. Invalid codes increment the challenge failure count; the shared login rate limiter also applies.

The local environment key is an explicit 32-byte Base64 key. It is a local-MVP key-provider implementation, not a key-management/rotation service. Do not reuse the development key in production, do not commit it, and do not deploy this candidate. Production key custody, rotation, recovery codes, lost-device recovery, and audited MFA reset are still separate work. There is deliberately no MFA bypass or manual session-creation workaround.

## Proxy and local testing

The login limiter uses the socket peer address. If Event Core is placed behind a reverse proxy, the socket peer will be the proxy address unless the network boundary is changed. Do not start trusting forwarding headers as a shortcut. A production proxy-aware resolver needs an explicit trusted-proxy allowlist and tests.

Before running locally, apply the Event Core SQL migrations required by the auth and CRM repositories to a disposable PostgreSQL database. Do not point this candidate at production or real customer data. This document does not provide production values or authorize deployment.


## First manager bootstrap (local only)

After applying the reviewed Event Core migrations to a disposable local PostgreSQL database, the first manager account is created only through the owner-operated CLI. There is no public registration route and no bootstrap endpoint.

Run from this package directory:

```bash
npm run bootstrap:first-manager
```

Required environment:
- `KEY_OS_BOOTSTRAP_ENV=local` (the command refuses `NODE_ENV=production`);
- `DATABASE_URL` pointing to the intended local database;
- `KEY_OS_ARGON2_MEMORY_COST_KIB`, `KEY_OS_ARGON2_TIME_COST`, `KEY_OS_ARGON2_PARALLELISM`, `KEY_OS_ARGON2_HASH_LENGTH`, `KEY_OS_ARGON2_SALT_LENGTH`;
- `KEY_OS_PASSWORD_MIN_LENGTH` (explicit owner-selected value from 12 to 128).

The CLI accepts username, display name and optional email interactively; the password is entered twice without terminal echo and is never accepted as a command-line argument or environment variable. Before writing, it displays the database host/name and requires the exact phrase `CREATE FIRST MANAGER`.

The transaction takes an advisory lock and table locks, refuses to run if any manager/admin account already exists (active or inactive), creates the manager and activates the Argon2id credential in one transaction. The existing credential triggers append the provisioning and activation audit events. The CLI uses the canonical `key_users` and `key_user_credentials` tables; it does not create a parallel identity store.

This command is a local owner bootstrap, not a production provisioning workflow. Manager login proceeds only through the pre-authentication MFA enrollment/login flow. Do not run it against production or real customer data.
