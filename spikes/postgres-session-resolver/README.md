# PostgreSQL opaque-session resolver spike

**Status:** isolated technical proof only; not part of the normalized candidate archive and not wired to the active server.

## What this proves

- A browser presents one opaque 32-byte random base64url cookie value using the approved name `__Host-key_os_session`.
- The database stores only its SHA-256 hash; the session-bound CSRF synchronizer token is also stored as a SHA-256 hash.
- A session is accepted only when both absolute and idle expiry are in the future, it is not revoked, and it belongs to an active KEY user. Successful resolution updates last-seen and slides idle expiry without exceeding absolute expiry.
- The resolver returns only the user ID and token hash for the existing trusted-principal adapter.
- Missing, malformed, duplicate, and oversized cookie values are rejected before a database query.

## What this does not implement

No login, password verification, session issuance/rotation, logout endpoint, cookie-setting/attribute enforcement, CSRF/Origin middleware wiring, rate limiting, account recovery, MFA, or production HTTP wiring. Idle timeout is an explicit required resolver configuration; numeric production durations remain undecided and no default is selected. A real host must issue random session and CSRF tokens, persist only their hashes, set HttpOnly, Secure, SameSite=Lax, Path=/, no Domain, and expiry attributes correctly; it must revoke sessions on logout and account/security events. The `__Host-` prefix requires HTTPS. Cookie-authenticated mutations require a separately reviewed CSRF/Origin defense. This adapter alone is not a complete authentication system.

## Run unit tests

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

## Run PostgreSQL 16 acceptance

Use only a disposable loopback PostgreSQL 16 database named `keyos_session_test`, owned by user `keyos_session_test`:

```bash
KEY_OS_TEST_DATABASE_URL='postgres://keyos_session_test:keyos_session_test_only@127.0.0.1:5432/keyos_session_test' \
KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 npm run test:postgres
```

The harness checks the database identity and server version before creating a random temporary schema; it drops only that schema on exit. Never point it at a database containing real or production data.

The migration expects the existing single-agency `key_users` table from the Event Core CRM candidate schema. The acceptance harness creates a minimal synthetic `key_users` table solely inside its temporary schema.

## Exit criteria before moving this into the candidate

1. Unit and PostgreSQL 16 tests pass from committed source.
2. The actual host login/session lifecycle is designed and reviewed.
3. Cookie attributes, CSRF/Origin controls, session rotation/revocation, and operational recovery are implemented and tested.
4. The normalized candidate archive, checksum, and source provenance are regenerated together.
5. The existing CRM authorization contract is connected only after trusted principal and resource-scope tests pass.

No production migrations or runtime routes are changed by this spike.
## Known authorization-boundary limitation

The candidate `createPrincipalResolver` deliberately fails closed and currently distinguishes invalid credentials (`401`) from session-store or authoritative user-store dependency failures (`503`) without exposing internal error details. Unit tests in the candidate server's `tests/authz.test.mjs` cover both outcomes. This is a handler-level contract only; it does not provide the actual HTTP session/cookie transport, CSRF/Origin enforcement, or production wiring.


## Current-main status precedence — 2026-12-24 (G161)

This isolated opaque-session resolver remains a spike and is not wired into the active server. Current main has a separate password-login/server-side-session implementation source-mounted in Event Core; this does not promote the spike's adapter, cookie transport, CSRF, rotation or revocation proposal into current runtime. MFA remains deferred for all first-slice roles. The spike's INTERNAL_ONLY wording refers to its technical scope, not repository visibility (PUBLIC) or product lifecycle (INTERNAL_PRODUCT / NOT_PRODUCTION_READY). Keep the spike as provenance; do not mount it or infer runtime acceptance from its tests.
