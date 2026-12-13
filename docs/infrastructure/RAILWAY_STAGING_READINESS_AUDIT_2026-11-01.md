# Railway staging readiness audit — KEY OS

**Date:** 2026-11-01  
**Repository baseline reviewed:** `main` at `bb6bf9c2c2abeb6c8695edbbe3e400344d121f73`  
**Infrastructure proposal:** PR #127, branch `infra/infrastructure-design-v1`  
**Decision:** Railway remains the owner's preferred platform candidate. **No current application runtime is approved or ready to deploy there.**  
**Data rule:** synthetic data only until all security, legal and release gates pass.

## 1. Executive result

A Railway project can be prepared later, but deploying the current candidate now would publish the wrong application boundary:

- Event Core's current Node `server.mjs` is a marketing/webhook and optional voice-ingress candidate. It is not the protected CRM/Finance HTTP runtime.
- The Local Admin Node server is explicitly a loopback-only local demo backed by a JSON file. It is not a cloud runtime and must not be made public by changing `HOST`.
- The Event Core browser prototype uses localStorage and is not connected to the canonical PostgreSQL CRM/Finance repositories.
- CRM and Finance repository primitives, migrations, sessions and credentials exist in the source tree, but the active HTTP server does not compose them into protected routes.
- Authentication is incomplete: there is no production login/password verification flow, real Argon2id implementation, manager/admin MFA, or completed D-04/D-05 policy composition.

**Conclusion:** do not create a Railway deployment from either existing server entrypoint. This is a runtime integration blocker, not a Railway configuration problem.

## 2. Verified runtime inventory

### 2.1 Event Core server

Source:
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/package.json`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/server.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/http-server.mjs`

Observed facts:
- Package name is `key-os-marketing-ingress-candidate`; start command is `node src/server.mjs`.
- Startup requires `DATABASE_URL`, `FORM_WEBHOOK_SECRET` and `INTERNAL_API_TOKEN`.
- Default bind is `127.0.0.1`; the voice proxy guard only supports loopback binding when enabled.
- HTTP routes include `/health`, signed form webhooks and optional voice transcription. Direct internal lead ingestion returns 410.
- The HTTP server accepts a `crmHandler` injection point, but `server.mjs` does not pass one. CRM route requests therefore return 404.
- This runtime does not mount login, session, employee credential, CRM or Finance APIs.

This entrypoint is not a safe Railway deployment target. Setting `HOST=0.0.0.0` would change network exposure without supplying the missing authenticated CRM application.

### 2.2 Local Admin server

Source:
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/server.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/package.json`

Observed facts:
- Startup constructs `LocalJsonRepository` and writes to `data/dev-store.json` by default.
- It rejects non-loopback bind hosts and checks that requests originate from a local address.
- Its health response explicitly identifies `LOCAL_DEMO_ONLY`, `local-json` storage and `productionConnected: false`.
- The PostgreSQL repository adapter is not instantiated by this active server.
- Its package start command is `node src/server.mjs`.

This process must not be exposed to the public internet or converted to a cloud runtime by simply relaxing its loopback guard. That would expose an unauthenticated local-demo API.

### 2.3 Browser/UI persistence

The runtime-boundary audit records:
- Event Core's browser prototype uses localStorage persistence and is not wired to its PostgreSQL server.
- Local Admin's active UI/server path is local JSON; its PostgreSQL adapter and migration design are not the active persistence path.
- The canonical architecture decision D-01 requires Event Core to own all CRM writes and Local Admin to be client/interface only.

The current UI-to-canonical-API integration is therefore incomplete.

## 3. Backend primitives that exist but are not yet a deployable application

The source tree contains:
- PostgreSQL CRM schema and migrations through `014_employee_credentials.sql`;
- CRM repository and scoped lead/task/contact repository primitives;
- deal command repository;
- Finance write repository and read model;
- opaque server-side session store;
- employee provisioning/activation/reset repository;
- framework-neutral CRM HTTP handler factory.

These are valuable foundations, but they are not equivalent to a composed service. The active Event Core server does not yet provide the trusted principal, CSRF/Origin enforcement, D-05 policy checks and resource-scope enforcement around these commands.

The employee-auth status document records further blockers:
- no selected and wired real Argon2id package;
- no password verification/login endpoint;
- no manager/admin TOTP MFA;
- no activation/reset delivery mechanism;
- numeric session lifetimes and deployment Origin/TLS settings are not selected;
- D-04 trusted principal and D-05 action policies are not fully composed into the HTTP server.

No Finance routes or CFO Cockpit API integration are mounted.

## 4. Deployment blockers

| Gate | Current evidence | Required before Railway staging |
|---|---|---|
| Canonical runtime | Event Core entrypoint is ingress-only; Local Admin is local JSON demo | Build one explicit Event Core service entrypoint that owns the canonical database and API |
| UI integration | UI persistence remains localStorage/JSON | Convert Local Admin into an API-only client; remove competing business-data writes |
| Authentication | Session and credential repositories exist, but no complete login/verification flow | Complete login, password verification, session lifecycle and account abuse controls |
| MFA | Required for managers/admins before real CRM data; not implemented | Implement and test enrollment, recovery and enforcement |
| HTTP boundary | CRM handler factory exists but is not mounted | Compose trusted principal, exact Origin, CSRF, D-05 action policy and resource authorization |
| Finance | Repositories/read model exist, no protected routes | Add protected read/write API and connect CFO Cockpit as client |
| Database lifecycle | Candidate SQL migrations exist; no production migration authorization | Add reviewed deploy-time migration command with checksum/history, preflight, backup and rollback plan |
| Health/readiness | Existing `/health` is liveness only for ingress candidate | Add separate readiness check for app + DB and dependency state without exposing internals |
| Storage | No canonical property-file object-storage adapter in active runtime | Define upload authorization, metadata, size limits, malware/content validation and object lifecycle |
| Operations | No Railway service, backup, restore, alerting or failover rehearsal verified | Synthetic staging, monitored backup, independent export, restore and timed recovery test |
| Legal/account | No Railway account, contract, DPA or payment verification established | Verify account access, payment, contractual data flows and jurisdiction; synthetic data only until legal review |

## 5. Safe implementation sequence

1. **Freeze hosting configuration for now.** Do not add a Railway deploy manifest or Dockerfile that starts either existing server as if it were KEY OS.
2. Complete the canonical Event Core HTTP composition:
   - trusted employee principal from the Event Core-owned server session;
   - password verification and activation/reset lifecycle;
   - exact Origin and session-bound CSRF for mutations;
   - explicit D-05 action policies;
   - SQL-backed agent/manager resource authorization;
   - CRM and Finance routes with actual-server positive/negative tests.
3. Convert Local Admin into a thin client to Event Core. It must not open or mutate local JSON business data in the cloud.
4. Add a deliberate Event Core production-style entrypoint, graceful shutdown, structured redacted logs, bounded requests, readiness/liveness separation and explicit port binding.
5. Add deployment-safe database migration orchestration. Do not run schema migrations automatically on every app replica startup.
6. Add object-storage adapter and protected evidence/file lifecycle.
7. Only then add Railway config for a synthetic-data staging environment. Pin runtime/dependencies, define environment variable schema, use private DB networking, and keep all secrets outside Git.
8. Prove staging restore and export to an independent provider. Record measured RPO/RTO; do not claim the 60-minute/4-hour objectives until a timed test passes.

## 6. Railway staging acceptance checklist

- [ ] Exact Event Core entrypoint and package scripts reviewed.
- [ ] Service binds to Railway-provided port without weakening trust checks.
- [ ] Health and readiness endpoints behave correctly.
- [ ] Database is private and TLS/connection policy is verified.
- [ ] Migration command is explicit, single-run and rollback-aware.
- [ ] Synthetic employee, lead, deal and Finance fixtures only.
- [ ] Authentication, CSRF/Origin and authorization HTTP tests pass.
- [ ] No CRM/Finance data is written to browser localStorage or Local Admin JSON.
- [ ] Logs contain no secrets, credentials, client PII, audio or financial payloads.
- [ ] Database backup/PITR restore and independent export are verified.
- [ ] File/object upload, retrieval, integrity and independent copy are verified.
- [ ] Railway service, DB and bucket regions are recorded.
- [ ] Full usage cost and payment feasibility are confirmed.
- [ ] Legal review completed before any real personal data is introduced.
- [ ] Timed recovery rehearsal proves RPO ≤ 60 minutes and RTO ≤ 4 hours.

## 7. Explicit non-actions

This audit does not:
- create a Railway project or activate paid resources;
- deploy any service;
- create or rotate secrets;
- apply migrations to any shared or production database;
- upload real personal, employee, financial or property-owner data;
- approve Railway for regulated/personal data;
- change KEY OS release status from `INTERNAL_ONLY`.

**Current decision:** Railway is the preferred future hosting platform for a controlled synthetic-data staging environment. The application runtime must be made deployable and secure first.


## Addendum — source status after PRs #163–#165 (2026-12-13)

The original 2026-11-01 audit remains a historical snapshot of the earlier source tree. Since then:
- PR #163 integrated Argon2id employee login, session-backed CRM HTTP composition, rate limiting, interaction/follow-up and lead assignment into the candidate Event Core tree.
- PR #164 integrated manager/admin MFA enrollment and login challenges, local owner bootstrap, manager lead intake, and the authenticated Local Admin CRM UI/API proxy.
- PR #165 added exact decimal-string Finance repository input validation and an isolated RUB BigInt primitive; the CFO kernel/adapters/snapshot/UI remain on the old numeric contract.

These are source-presence facts, not runtime acceptance. GitHub Actions monthly quota is exhausted; no CI success or local Node/PostgreSQL/browser test execution is claimed. Production secrets/key management, deployment-image compatibility, PostgreSQL 16 migration acceptance, backup/restore validation, and staging security review remain open. Railway is still only a provider candidate; this addendum does not authorize creating a deployment or using real personal/customer data.
