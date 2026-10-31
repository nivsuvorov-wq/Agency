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
## Known authorization-boundary limitation

The existing candidate `createPrincipalResolver` deliberately fails closed, but currently maps session-store and user-store exceptions to the same `401 unauthorized` response as invalid credentials. This is safe against granting access, but it hides dependency outages from callers and monitoring. Before HTTP wiring, preserve the deny-by-default behavior while distinguishing invalid credentials (`401`) from identity-store unavailability (`503`), without leaking internal error details. This spike does not change the candidate authorization contract.
