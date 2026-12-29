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


## Current-main runtime reconciliation — 2026-12-24

This section supersedes conflicting 2026-11-01 and 2026-12-13 source-state statements above. The original audit remains historical evidence for the earlier repository baseline.

### Current source composition

- Event Core `server.mjs` now composes employee password-login runtime and first-slice CRM runtime, then supplies login, deferred-MFA and CRM handlers to `createKeyHttpServer()`. CRM/auth are therefore mounted at source level; the old claim that the active entrypoint is ingress-only is obsolete.
- Current first-slice MFA is deferred for all roles. The mounted MFA seam returns `404 mfa_deferred`; this is not the manager/admin MFA control described in the original audit.
- Local Admin has an optional `EVENT_CORE_AUTH` mode with a same-origin BFF, but remains loopback-only. It defaults to `LOCAL_DEMO_ONLY` when Event Core URL/Origin are not configured. This is not a public cloud client topology.
- Event Core defaults to `127.0.0.1`; its configured host is still constrained by runtime safety checks. Do not infer that setting a public bind address alone creates an accepted deployment boundary.
- The Event Core `/health` route returns a basic `{ok:true}` response. It does not establish database readiness or dependency health. A distinct readiness contract and operational probe remain unaccepted.
- The entrypoint closes the HTTP server and PostgreSQL pool on SIGTERM/SIGINT, but the inspected code does not establish a bounded shutdown deadline, supervisor policy, restart behavior, worker/scheduler recovery or missed-job reconciliation.
- Package scripts expose Event Core `start`, unit tests, PostgreSQL acceptance, migration runner, migration acceptance and local manager bootstrap. These scripts do not prove that migrations have been safely accepted or that a production supervisor/worker deployment exists.
- The inspected server uses console startup/error output; this is not a structured, redacted operational logging, metrics, tracing or alerting system. Request IDs are generated for handlers but no complete observability pipeline is established.

### Current blocking status

1. **Authentication/authorization:** password login and CRM source wiring exist; MFA is deferred. Full runtime/browser security acceptance, logout wiring, trusted proxy model, production secrets and exact Origin/TLS deployment contract remain open.
2. **Migration:** an Event Core manifest-backed runner now exists in source, but AP-01 remains blocked pending migration ID/dependency reconciliation, owner decisions, database-role separation and PostgreSQL 16 fresh/upgrade acceptance. The old statement that no runner exists is superseded; no runner execution is authorized by this addendum.
3. **Storage:** S3 storage factory is not instantiated by current Event Core server composition and required AWS SDK dependencies are absent from current package metadata. Production file storage remains unavailable.
4. **Operations:** backup/restore, independent export, tested RPO/RTO, structured logs/metrics/alerts, readiness/liveness, incident response, access review and supervised recovery remain unverified.
5. **Hosting:** Railway remains a preferred candidate only for a future synthetic-data staging environment. No Railway project/resource, service, database, bucket, secrets, production topology or real-data processing is approved or evidenced.

**Current decision remains unchanged:** do not deploy either current entrypoint as a production service. This addendum is a source-state correction, not a deployment authorization or acceptance result. Product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## Current-main staging, health/readiness and provider reconciliation — 2026-12-29

This addendum supersedes the 2026-12-24 statement that a distinct Event Core readiness contract is not present. It updates source/CI evidence only; it does not authorize or evidence a Railway deployment.

### What is implemented and verified without creating provider resources

- **Event Core liveness:** `GET /health` returns `200 {ok:true}`; it is a liveness response only and does not check PostgreSQL or other dependencies.
- **Event Core readiness:** `GET /ready` is restricted to loopback peers. It returns 200 only when the runtime can read `public.key_schema_migrations` and the complete ordered ledger exactly matches the current source manifest (version, filename and SHA-256). Missing, partial, reordered or checksum-drifted history, an unavailable database or an absent handler returns 503 without database details. It is read-only and never applies migrations. The staging launcher waits for this check before starting Local Admin.
- **Scope limitation:** `/ready` verifies schema/migration readiness, not worker/scheduler health, file storage, external providers, metrics, alert delivery or end-to-end business availability. It is loopback-only and is not exposed as a public provider health probe through Caddy.
- **Protected staging source:** `Dockerfile.staging` pins Node 22.23.4, Caddy 2.11.8 and cloudflared 2026.9.2 images by digest. The image is built non-root and excludes development/test assets. `staging-runtime.mjs` requires synthetic-only classification, a private `.railway.internal` database named exactly `keyos_staging`, TLS not disabled, matching 32-byte BFF identity secrets and exact public-origin configuration.
- **Ingress and process controls:** the entrypoint starts Caddy, cloudflared Quick Tunnel, Event Core and Local Admin; waits for Event Core `/ready`; and waits for the Local Admin auth proxy. Caddy binds loopback, rejects requests without Cloudflare client identity, replaces X-Forwarded-For with the Cloudflare-derived value and strips alternate client-supplied proxy headers. The staging process supervisor shuts down sibling processes after an unexpected child exit; it does not provide automatic restart or a production service supervisor. The staging entrypoint does not start the separate background worker or scheduler.
- **CI evidence:** post-merge Source Tree workflow `52512135963` on merge commit `b323aee1b2d0891795459e6d55caa437da8920f2` passed the Caddyfile validation, pinned staging Docker build, non-root/development-asset check, cloudflared `--allowed-mail` flag check and real Caddy header-normalization integration test. The Local Admin unit suite also includes staging runtime, ingress and process-supervisor tests; none is in the recorded baseline failure identities. Docker/Caddy integration steps run on Node 22.23.4 only. This is CI evidence, not a deployed staging exercise.

### What remains unverified / owner-gated

- **Provider state (corrected 2026-12-29):** the 2026-12-28 inspection was a historical snapshot showing $0 usage and zero projects. An empty KEY OS Staging project shell was subsequently created by mistake on 2026-12-29. It has no service, PostgreSQL instance, bucket, volume, custom domain, secret set or deployment. Owner has explicitly set spend authorization to $0 and prohibited Railway provisioning/runtime.
- **Egress:** TCP/UDP 7844 remains unverified from Railway. No Railway runtime exists from which to test it; a GitHub Actions runner is a different network and cannot establish Railway egress. No no-resource egress-probe path is available through the connected integration. Do not create a temporary service/tunnel or run a paid probe to resolve this.
- **External monitoring:** no independent health probe, metrics/telemetry exporter, tracing pipeline, alert-delivery path, log-retention policy or on-call routing is provisioned.
- **Worker/scheduler operations:** they remain separate entrypoints without package start scripts, a deployed supervisor, readiness endpoints or alerting. They are not launched by the staging entrypoint.
- **Recovery:** no independent backup target/account, WAL/PITR archive, encryption/key-custody process, recovery compute, off-site restore rehearsal or approved RPO/RTO exists. The logical dump/restore acceptance remains inside one disposable PostgreSQL 16 instance.
- **Authorization:** no provider resource, egress probe, migration, database, secret, tunnel, DNS record, deployment or real-data operation is authorized by this addendum. Railway remains a candidate for synthetic-data staging only. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## Railway connected and staging project shell created — 2026-12-29

- **Superseded:** owner does not authorize any spend; project budget is $0. The earlier “5” was not a $5 monthly ceiling. Railway must not be used for provisioning/runtime. Railway MCP authentication is irrelevant to project authorization.
- Created **KEY OS Staging** project in the personal workspace, environment `staging`.
  - Project ID: `2ce8e456-aad2-4004-a962-725322ed2e6e`
  - Environment ID: `01b640cd-3d63-4ad3-a8b2-0ddd0f03e60e`
- Environment inventory is empty: no services, databases, volumes, buckets or shared variables. No source, secrets or deployments exist.
- Historical billing snapshot: trial plan, $5 trial credit, $0 current/projected bill; usage hard/soft limits were unset (`null`). These credits are not a spending authorization or hard cap. Owner's later explicit decision sets authorized spend to $0.
- **Provisioning gate is closed:** do not create Postgres/application services, tunnels, paid probes or any provider resources. No cost-control workaround or trial-credit interpretation authorizes spend.
- No egress probe, deployment, migration, database or real-data operation was performed.


## Owner decision: no spending, Railway not to be used — 2026-12-29

- Owner explicitly clarified that they do not want to pay. Project spend authorization is **$0**; the previous “5” must not be interpreted as a $5 budget.
- Do not provision, deploy, enable paid features, convert a trial, attach payment details, run billable probes or create hosted infrastructure in Railway or another provider.
- The already-created **KEY OS Staging** Railway project is an empty shell: zero services, databases, volumes, buckets, variables or deployments. No resources are running. Leave it empty; no further Railway actions.
- Continue only source-level development and existing no-cost local/disposable synthetic checks and GitHub workflows. Stop before any action that may incur user charges.
- Staging, live network verification, provider database, external backup, monitoring subscription and pilot remain blocked. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
