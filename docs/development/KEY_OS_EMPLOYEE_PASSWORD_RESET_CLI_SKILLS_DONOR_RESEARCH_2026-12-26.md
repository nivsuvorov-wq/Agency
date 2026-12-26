# KEY OS — admin-triggered agent password reset CLI: skills and donor research

**Date:** 2026-12-26  
**Status:** BOUNDED IMPLEMENTATION SELECTED / OWNER POLICY ALREADY APPROVED  
**Scope:** local, loopback-only admin CLI for an existing active agent account  
**Authority:** Release Control remains authoritative.

## 1. Problem and verified gap

The owner-approved D-03 contract requires an administrator-triggered one-time password reset, with the employee—not the administrator—choosing the new permanent password.

The candidate already has the secure domain primitives:
- `employee-credential-repository.mjs::issuePasswordResetToken` creates a random 32-byte base64url token, stores only its SHA-256 digest, locks actor and target rows, verifies the target is active and already activated, applies the injected authorization policy, revokes prior unused reset tokens and creates a bounded-expiry token.
- `employee-credential-public-http.mjs` accepts the one-time token and new password, enforces exact HTTPS Origin, JSON content type, request-size bound and mandatory rate limiting; completion consumes the token and revokes existing sessions.
- `employee-login-runtime.mjs` composes the password-reset completion handler using the canonical Event Core pool, Argon2id adapter, password policy and PostgreSQL rate limiter.
- `employee-credential-authorization.mjs::createLocalAgentProvisioningPolicies` permits only an active administrator to issue activation/reset tokens for an agent; the CLI independently verifies the administrator's current Argon2id password.
- Existing `scripts/provision-local-agent.mjs` is local-only, requires a TTY, requires loopback PostgreSQL, requires explicit environment and confirmation, uses a hidden admin-password prompt, issues a 10-minute one-time activation credential and tells the admin to deliver it through an approved private channel.

**Gap:** the existing CLI provisions and activates new agents, but has no operator command to issue a reset token for an existing active agent. The repository-level PostgreSQL acceptance tests reset semantics, but not the operator path. The alternative `employee-credential-issue-http.mjs` requires a configured credential-delivery adapter and is not mounted in the active server. No email relay is configured for this candidate.

## 2. Owner-approved constraints — no new decision required

- Administrator only; no manager, agent or operations reset authority.
- Target must be an existing active agent with an activated credential.
- Administrator issues a one-time reset credential; employee sets the new permanent password.
- Administrator never learns or sets the permanent password.
- One-time token only, short expiry, hash-only persistence, previous unused reset token revoked.
- Successful reset revokes every existing session.
- Use the existing loopback-only local CLI path; no public reset route or email/SMS delivery integration is introduced by this pilot.
- No schema, migration, production deployment, network listener or real employee data changes.

## 3. Skills review

### `secrets-management` — ADAPT METHODS

Pinned source: `wshobson/agents`, commit `6bd882757248cbe78282d8625b61fec169bf3045`, `plugins/cicd-automation/skills/secrets-management/SKILL.md`.

Apply least privilege, short-lived credentials, no secret logging, explicit environment separation, auditability and revocation. Vault/cloud secret-manager examples are not relevant to a local interactive CLI and are not adopted.

### `systematic-debugging` / TDD / verification-before-completion — ADOPT METHODS

- Add a failing PostgreSQL 16 PTY acceptance before the implementation.
- Exercise the real CLI, real repository transaction, actual token completion handler and session store.
- Test wrong admin password, non-agent target, confirmation failure, successful reset, one-time replay denial, old-session revocation and new-password login.
- Verify token is printed once only to the interactive terminal, never echoed in errors or captured logs.
- Do not use fixed sleeps or mock away the database/token/session boundary.

No dedicated compatible CLI skill was found in the pinned skills repository. No skill is installed and no dependency is added.

## 4. Donor review

- **Existing KEY OS `provision-local-agent.mjs` — ADAPT:** primary code donor for TTY handling, loopback database guard, current admin password verification, Argon2id configuration, explicit confirmation, repository composition, token display-once and failure-safe output.
- **Existing `employee-credential-repository.mjs` — REUSE:** canonical reset-token transaction; do not duplicate hashing, authorization, token persistence, expiry or revocation.
- **Existing `employee-credential-public-http.mjs` / runtime — REUSE:** canonical employee-owned password completion and session revocation; no alternate reset handler.
- **External CLI frameworks / shell scripts — REJECT:** unnecessary dependency and inconsistent with the existing Node.js CLI. No external code is copied.

## 5. Bounded implementation and acceptance plan

1. Add a PG16 PTY acceptance that invokes `provision-local-agent.mjs --reset-password` for an already activated synthetic agent.
2. Assert admin-only authentication, target must be an active agent, explicit confirmation, one-time token, 10-minute expiry, no secret echo/logging, reset-token digest only, and previous reset token replacement.
3. Complete reset through the actual public credential completion handler using a new employee password.
4. Assert the old session no longer resolves, the old password no longer authenticates, the new password does, and token replay is rejected.
5. Keep existing provisioning mode unchanged and re-run all employee credential, auth/session, Argon2id, PostgreSQL and Chromium acceptance on exact head.
6. No email relay, HTTP token-issuance route, new permission grant, schema migration or production operation.

**Disposition:** ADAPT EXISTING ADMIN CLI / REUSE EXISTING RESET REPOSITORY + COMPLETION HANDLER / ADD PG16 PTY ACCEPTANCE / NO NEW RUNTIME ROUTE / NO NEW POLICY.
