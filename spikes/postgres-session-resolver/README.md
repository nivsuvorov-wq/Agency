# PostgreSQL opaque-session resolver spike

**Status:** isolated technical proof only; not part of the normalized candidate archive and not wired to the active server.

## What this proves

- A browser presents one opaque 32-byte random base64url cookie value.
- The database stores only its SHA-256 hash.
- A session is accepted only when it is unexpired, not revoked, and belongs to an active KEY user; the schema rejects expiry at or before session creation.
- The resolver returns only the user ID and token hash for the existing trusted-principal adapter.
- Missing, malformed, duplicate, and oversized cookie values are rejected before a database query.

## What this does not implement

No login, password verification, session issuance, rotation, logout endpoint, idle-timeout enforcement or last-seen updates, session retention/cleanup policy, cookie-setting policy, CSRF/Origin middleware, rate limiting, account recovery, MFA, or production HTTP wiring. A real host must issue random tokens and set HttpOnly, Secure, SameSite, Path, and expiry attributes correctly; it must revoke sessions on logout and account/security events. Cookie-authenticated mutations require a separately reviewed CSRF/Origin defense. This adapter alone is not a complete authentication system.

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
## Authorization-boundary status correction

The current candidate `createPrincipalResolver` already distinguishes invalid credentials from identity dependency failures:
- a resolver error explicitly marked `401` becomes generic `401 unauthorized`;
- other session-resolver errors and user-store lookup errors become generic `503 authentication_service_unavailable`;
- internal dependency error messages are not exposed in the returned error.

This behavior is covered by `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/tests/authz.test.mjs` and the CRM HTTP contract tests. The earlier statement that these errors all become `401` was stale and has been removed.

This correction does not make the spike a production authentication system. Login/issuance, rotation, idle timeout, logout/revocation endpoints, cookie-setting, CSRF/Origin, rate limiting, recovery/MFA and protected-route wiring remain unimplemented.
