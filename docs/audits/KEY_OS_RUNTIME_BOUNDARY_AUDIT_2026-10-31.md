# KEY OS — runtime boundary and integration audit

**Status:** STATIC AUDIT / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Reviewed candidate:** `KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED.zip`  
**Candidate SHA-256:** `937575414f36df0f53d39b8d1951fb90cdc5bb7a9b7ad8bfd8e6896405d84486`  
**CI evidence:** [run #26](https://github.com/nivsuvorov-wq/Agency/actions/runs/41143759495), all three jobs PASS.  
**Scope:** source structure, manifests, runtime wiring, SQL schema and acceptance scripts. This is not a full penetration test, legal review, or production readiness certification.


> **Scope alignment (2026-10-31):** the owner has decided KEY OS serves one agency and one legal entity. Multi-tenant isolation, multiple organizations, memberships and organization switching are outside the approved product scope. References below to missing organization tables or cross-tenant tests are retained as factual observations about the inspected candidates, not as requirements or defects for the chosen model. The relevant security requirement is internal agent/manager resource authorization within one agency.

## 1. Executive finding

The ZIP contains two separate application candidates, not one unified runtime:

- **Event Core V46.8** is a browser-oriented prototype with localStorage persistence plus a separate Node ingress/CRM server candidate. Its PostgreSQL CRM schema and authorization primitives are not wired into the actual browser application/server entrypoint.
- **Local Admin 0.1.0** is an operational admin prototype whose active HTTP server uses a local JSON repository. It contains a PostgreSQL repository adapter and organization/authentication migrations, but those are not the active runtime persistence/authentication path.

The current PostgreSQL 16 acceptance is real and valuable: it proves the selected migration and repository test paths against disposable PostgreSQL 16 for this candidate. It does **not** prove that either UI is using PostgreSQL, that both applications share one source of truth, or that Event Core has complete agent/manager resource authorization.

**Conclusion:** do not merge the two schemas or enable production routes. First choose the canonical backend/data owner and identity boundary, then map both clients to it.

## 2. Verified as-is architecture

### 2.1 Event Core

Evidence:
- `apps/event-core/manifest.json` states persistence is prototype-only localStorage and marks the candidate `INTERNAL_ONLY`.
- `apps/event-core/server/src/authz.mjs` requires injected trusted session resolution and authoritative user lookup. Its module header explicitly says CRM routes are not wired yet.
- `apps/event-core/server/src/crm-http.mjs` is a framework-neutral handler factory requiring injected resolver/repositories; it is not itself the running HTTP server.
- `apps/event-core/server/sql/001_init.sql` creates `key_contacts`, `key_leads`, and `key_lead_events`.
- `003_crm_interactions_tasks.sql` adds `key_users`, `key_interactions`, and `key_tasks`.
- `005_crm_audit_events.sql` and `006_audit_append_only.sql` add the audit table and append-only trigger protections.

Observed limitations relative to the approved single-agency model:
- Event Core has no complete protected CRM route wiring; repository-level agent scope is not yet an end-to-end authorization boundary.
- `key_users` stores one global role per user. This is compatible with one agency, but role lifecycle and permission evaluation still need a trusted server-side contract.
- Contact phone/email uniqueness and lead provider/submission idempotency are global within this candidate database. Their business semantics still require review, but cross-organization uniqueness is not a requirement.
- Agent/manager access must be tested at repository and route level; absence of tenant columns is not a defect for the approved scope.

### 2.2 Local Admin

Evidence:
- `apps/local-admin/manifest.json` says active storage is a local JSON file, production suitability is false, and the PostgreSQL repository is draft/unconnected.
- `apps/local-admin/src/server.mjs` constructs `LocalJsonRepository` directly. It exposes local demo API routes and has no session/authentication middleware.
- The server binds to loopback and rejects non-local requests. This is a useful local-demo guard, not an authentication system or production access-control boundary.
- `apps/local-admin/src/repositories/postgres-repository.mjs` expects trusted `organizationId` and `actorUserId` constructor context and performs organization/membership checks, but the active server does not instantiate it.
- `apps/local-admin/docs/db/migrations/001_team_scaling_schema_draft.sql` and `002_auth_credentials_sessions_draft.sql` are under `docs/db/migrations` and explicitly remain drafts. The acceptance script applies them only to a disposable test database.

Observed state: Local Admin has a tested PostgreSQL draft path, but its live application process remains local JSON + local-only request checks.

Historical Local Admin multi-organization acceptance evidence:
- `apps/local-admin/tests/postgres.integration.test.mjs` creates two synthetic organizations and verifies cross-organization lead isolation in its draft repository.
- This is evidence only for that draft repository/schema. The owner-approved KEY OS target has no multi-tenant requirement; do not carry organizations/memberships into the canonical model. Transaction rollback, optimistic concurrency and event idempotency patterns may still be evaluated independently.

Contrast with Event Core:
- `assertContactScope()` in `apps/event-core/server/tests/postgres-acceptance.mjs` verifies agent-to-assigned-lead contact visibility within one schema.
- It tests actor/resource scope within one agency. That is the relevant security boundary for the approved product scope; complete route-level acceptance remains required.

## 3. Duplicate and incompatible domain ownership

| Domain | Event Core candidate | Local Admin candidate | Integration consequence |
|---|---|---|---|
| Identity | `key_users`, global role | `users` + organization memberships in draft schema (multi-org design outside target scope) | One identity owner and one employee role/permission contract required |
| Leads | `key_leads`, contact-linked | `leads` in organization draft schema | Field/status/assignment mapping required; no parallel write ownership |
| Contacts | Separate `key_contacts` | Contact data is not yet a matching canonical aggregate in the draft | Decide contact identity, dedupe scope and PII retention before migration |
| Tasks | `key_tasks`, interaction-linked | `tasks`, organization-scoped draft | Unify task lifecycle, assignment and concurrency semantics |
| Events | `key_lead_events` | `external_event_ledger` draft | Separate business history from integration delivery/idempotency ledger |
| Audit | `key_audit_events`, append-only trigger | `audit_log` draft | One audit contract, actor identity, retention, readers and DB grants required |

Do not copy data between these structures until the mapping, source-of-truth rule, duplicate resolution and rollback plan are approved.

## 4. Authentication and authorization boundary

- Event Core has fail-closed primitives, but depends on a host-supplied trusted session resolver and user lookup. The real host/session implementation is absent from this candidate.
- The Event Core CRM handler is dependency-injected and is not wired to the active server entrypoint.
- Local Admin's active JSON server has no authentication or per-user authorization boundary. Loopback-only binding limits network exposure but does not authenticate local users/processes.
- Local Admin's PostgreSQL adapter expects organization and actor IDs from trusted context; those values must never be accepted directly from browser payloads.
- The two applications currently do not share a proven principal/session contract.

Required target: one server-side principal containing `user_id`, effective role/permission set, active status and verified session state. Protected repository queries must derive actor/resource scope from that principal. No organization or membership context is required. The identity/session provider and revocation behavior must be explicitly selected.

## 5. What CI #26 actually proves

All three jobs passed:
1. Static/unit/regression tests and Event Core build.
2. Local Admin PostgreSQL 16 migration/repository acceptance.
3. Event Core PostgreSQL 16 migration/repository acceptance with the reviewed test-harness corrections.

The normalized artifact was downloaded and independently checked. The corrections are limited to the acceptance harness:
- canonical host parsing for the existing loopback safety check;
- explicit text/UUID SQL parameter typing in two fixtures;
- query-capable schema-scoped test pool with guaranteed connection release.

The patch is applied in CI to the extracted immutable source archive. The source ZIP in `main` is unchanged. This is not yet a versioned canonical source release.

## 6. Reproducibility gaps in CI

- Candidate app directories do not contain package lockfiles; the workflow uses explicit `npm install --no-save` for `pg@8.16.3` and `typescript@5.6.3` to make the current run deterministic enough for this test. This is a bridge, not the desired dependency-management model.
- `node-version: '22'` selects a major line, not an exact patch release.
- GitHub Actions are referenced by mutable major tags (`@v4`), and PostgreSQL uses mutable `postgres:16-alpine`; pinning reviewed action SHAs and an image digest is a hardening task.
- No production secrets are present in the test jobs; the databases and credentials are synthetic/disposable.

Before relying on CI as a long-term release gate, add and review lockfiles, pin exact runtime/action/container versions, and verify the dependency provenance policy.

## 7. Decisions required before implementation

1. **Canonical backend owner:** Event Core server, Local Admin backend, or a separately named shared backend. Do not let both own leads/tasks/audit writes.
2. **Resource authorization:** define and test agent/manager/other-role access within the single agency; do not add tenant or organization scope.
3. **Identity provider:** choose the actual session authority and define login, logout, revocation, MFA policy, CSRF/Origin and trusted reverse-proxy contract.
4. **Canonical lead/contact lifecycle:** statuses, assignment history, unassigned triage, duplicate contact policy, data retention and deletion.
5. **Role policy:** permissions for agent, manager, operations and admin; manager visibility and cross-team exceptions.
6. **Audit and event semantics:** distinguish user/business audit from external delivery ledger; define required event payload, access, immutability, retention and backup.
7. **Migration strategy:** define a single canonical schema and data mapping from both drafts; do not run parallel write paths.

## 8. Next implementation sequence

1. Freeze current candidate and acceptance record; retain `INTERNAL_ONLY`.
2. Approve canonical backend ownership and identity/session contracts in the decision register.
3. Produce a source-to-canonical mapping matrix for every table/field and list destructive/ambiguous transformations.
4. Implement a single backend vertical slice: trusted session -> agent-scoped lead list/detail -> interaction + next task + audit transaction -> manager verification.
5. Add two-agent resource-scope and manager-visibility PostgreSQL tests before any UI connection.
6. Connect one UI workflow to the backend; remove localStorage/JSON as business-data source of truth only after server parity and recovery tests.
7. Run security/privacy, backup/restore, browser/device and operational pilot gates.

**Release status remains `INTERNAL_ONLY`.** Passing CI does not authorize deployment, production migrations, real customer PII, or external exposure.


## Current-main reconciliation — 2026-12-24

This 2026-10-31 audit predates the canonical backend and authentication decisions. Current main selects Event Core as the canonical CRM backend and composes employee login/session plus the first CRM runtime; the CRM handler is mounted. Local Admin still defaults to LocalJsonRepository for its local prototype surface and uses an explicit BFF allowlist for the Event Core routes that are actually available.

The current main composition includes CRM, lead assignment, catalogue and Buyer Matching. It does not mount Finance, calendar/showing, deal lifecycle, attachment storage/scanning or generic workflow execution. The old statement that no canonical backend or login/session lifecycle exists is historical, not current. The old two-candidate comparison remains useful provenance but is not the current architecture decision. Current product label: PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No deployment, database, browser or test acceptance is implied.
