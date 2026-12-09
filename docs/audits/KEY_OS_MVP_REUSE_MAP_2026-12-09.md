# KEY OS — MVP reuse map and first vertical slice

**Date:** 2026-12-09  
**Status:** SOURCE REVIEW / IMPLEMENTATION PLAN / NOT OWNER APPROVED  
**Repository baseline:** `nivsuvorov-wq/Agency`, `main` at `98690f0ad4ebe80028fa9604a7831d5914215dfa`  
**Scope:** closed, single-agency internal CRM MVP; no VPS/deployment work in this phase.

> This document records repository evidence and a proposed implementation order. It does not approve business rules, production use, real client data, or deployment. `KEY OS` remains `INTERNAL_ONLY`.

## 1. Executive conclusion

Do not start a new CRM repository and do not rewrite the existing Event Core foundation.

The canonical direction is already owner-decided:
- Event Core owns the CRM backend, API, persistence and domain writes.
- Local Admin is a client/interface only; it must not become a second writable CRM backend.
- The initial product is one agency / one legal entity. Do not import Local Admin's draft organizations/memberships or multi-tenant constraints into the canonical model.
- One PostgreSQL database and one canonical write path.

The immediate work is integration, not more platform architecture: complete the trusted employee HTTP boundary, expose the minimum protected CRM routes, connect one UI to those routes, and prove the first buyer workflow with synthetic data.

## 2. Source inventory

| Area | Existing source | What is reusable | What must not be assumed |
|---|---|---|---|
| Event Core domain | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-repository.mjs`, `crm-http.mjs`, `authz.mjs` | Contact/lead/interaction/task repository contracts; SQL-scoped reads; framework-neutral HTTP handler; fail-closed authorization seams | CRM handler is not wired into the active `server.mjs`; injected callbacks are not proof of a complete runtime policy |
| Event Core auth | `auth-session-store.mjs`, `employee-credential-repository.mjs` and migrations 013/014 in the same server tree | Hash-only opaque sessions, CSRF token storage, credential activation/reset primitives, audit integration | No complete active login/session/cookie/MFA/Origin/CSRF composition; real Argon2id provider/parameters and remaining policy gates are not production-ready |
| Event Core active server | `server/src/server.mjs`, `http-server.mjs` | Node HTTP server, PostgreSQL pool, ingress, bounded voice handler, testable CRM injection seam | Active composition still supplies no CRM handler; CRM endpoints remain unavailable |
| Event Core browser UI | `apps/event-core/core/KEY_OS_Core_Base.jsx` and V46.8 release assembly | Existing product vocabulary, lead/client workflows, visual patterns and voice/text interaction ideas | Browser persistence is localStorage prototype storage; not canonical CRM persistence and not suitable for real client data |
| Local Admin UI | `apps/local-admin/public/index.html`, `app.js`, `styles.css` | Existing admin layout, tables, list controls, status rendering, empty/loading/error patterns, navigation | It is a standalone local sandbox; not yet a React app and not connected to canonical CRM API |
| Local Admin service | `apps/local-admin/src/application/key-os-service.mjs`, `local-json-repository.mjs` | Small service/repository separation, input validation, optimistic version conflict pattern, transactional audit pattern | Active server uses local JSON; its data model/status vocabulary differs from Event Core |
| Local Admin PostgreSQL draft | `apps/local-admin/src/repositories/postgres-repository.mjs` and draft migrations | Selected SQL scope, version conflict and rollback test patterns may be studied individually | Do not transplant organizations/memberships, organization_id, tenant composite FKs or its inline contact-in-lead model |
| Finance candidate | Event Core migrations 012 and related finance command/read-model modules documented in repository status | Preserve as a later module sharing canonical deal/user IDs and audit | Not part of first buyer CRM vertical slice; no finance UI/runtime integration is implied |
| Twenty snapshot | `Agency-twenty` research branch and comparative audit | Architecture concepts, UX patterns, workflow and metadata ideas; independently implement where useful | Do not copy AGPL or Enterprise-marked code into a closed product without a separate approved licensing path |

## 3. What is already real versus only a candidate

### Reusable backend foundation
- Contacts and leads are separate entities.
- Interactions and tasks have canonical repository contracts.
- Interaction + follow-up task + audit are designed and tested as an atomic, idempotent command in the canonical candidate baseline.
- Agent assigned-lead reads and manager agency-wide lead reads exist.
- Task visibility follows the owner-approved rule: task assignee OR current owner of the linked lead.
- Contact identity can be shared across leads; agent contact access is scoped through at least one currently assigned linked lead.
- Audit append-only baseline, relational constraints and PostgreSQL 16 acceptance harnesses exist.
- Session and employee credential persistence primitives exist in candidate source.

### Integration gaps that block a usable MVP
- Active HTTP server does not mount CRM routes.
- Login/session issuance and cookie lifecycle are not composed into the active server.
- CSRF/Origin verification and trusted principal resolution are not live-wired.
- Named action authorization and SQL resource scope must be wired together for every protected route.
- Assignment/reassignment and per-task handoff candidate work is not merged into canonical runtime.
- Contact identity collision-safe intake and the all-writer cutover remain open.
- Interaction writer must enforce current lead ownership transactionally against concurrent reassignment.
- No single browser UI is connected to the canonical API.
- Property catalog, buyer requirements, property selection and viewing workflows are not yet a proven integrated domain.

### Open PRs are not delivered functionality
At the latest repository refresh, PRs #127, #129, #131 and #135 remain open. In particular, #131 is a draft composition candidate and must not be treated as active server wiring. PR #135 is a Finance decimal-input candidate and is outside the first CRM slice. Recheck each PR and its CI before depending on it.

### Focused review of PR #131

PR #131 head is `217459edc4a1335567368add8ec956487f0237e4`. Its candidate changes are useful, but they are not a finished CRM runtime:

- Adds Argon2id adapter, employee login service/HTTP handler, PostgreSQL login rate limiter, session composition and CSRF/Origin verifier.
- Adds `createFirstSliceCrmRuntime()` for scoped lead/task/contact reads and task status mutation over the same canonical PostgreSQL pool.
- Adds a standalone manager lead-assignment repository with mandatory injected authorization and recipient-eligibility policies.
- Adds TOTP and encrypted MFA-secret persistence primitives.
- Does **not** mount login or CRM handlers in active `server.mjs`; the active paths remain 404.
- Does **not** implement the interaction + follow-up task command in this composition or expose manager assignment/handoff through CRM HTTP routes.
- Leaves material operational/security settings unresolved (Argon2 cost/password policy, MFA recovery and challenge continuation, session lifetimes, trusted proxy/client key, Origin allowlist, secrets/key management).

The current head's two available pull-request workflow runs (#41344402965 and #41344402971) are both marked failed. Earlier audit evidence reports that failed attempts did not expose step logs; therefore this is **unverified CI**, not proof of a source defect. Do not merge or deploy PR #131 as-is. Reuse its modules selectively only after a valid full CI run, source review, resolution of owner-policy gates, and explicit integration tests.

## 4. Canonical architecture for the MVP

```text
KEY OS browser client (one UI)
          |
          | HTTPS / JSON, session cookie + CSRF
          v
Event Core active HTTP server
  - trusted session -> principal
  - Origin / CSRF / request validation
  - named action authorization
  - SQL resource scope
  - CRM command/read handlers
          |
          v
Event Core repositories + PostgreSQL
  - contacts / leads
  - assignments / interactions / tasks
  - audit / idempotency
```

Local Admin can be the quickest visual shell to adapt, but only after its API client is changed to call Event Core. The browser must not retain an independent writable local JSON/localStorage CRM. Event Core's existing React/browser client is also a possible shell, but its storage boundary must be replaced. Choose one UI, not two competing applications.

## 5. Recommended first vertical slice

Build this exact end-to-end workflow before property inventory or Finance:

1. Manager signs in through the native KEY employee account flow.
2. Manager creates a contact and an inbound lead, or receives a synthetic provider lead.
3. Manager assigns the lead to an active agent.
4. Agent signs in and sees only their assigned lead.
5. Agent opens the lead, records a phone/message/meeting interaction.
6. In the same transaction, agent creates the next task and the system writes the audit events.
7. Agent sees the updated timeline and task list after refresh, from PostgreSQL.
8. Manager sees the agency-wide lead list and the assignment history.
9. Negative tests prove that a second agent cannot read the first agent's lead/contact/activity/task by direct ID, list, search or cursor manipulation.

The first slice intentionally excludes:
- broad contact search and exports;
- automatic contact merge;
- exchange/claim and three-distinct-day no-answer automation;
- bulk assignment or automatic task reassignment;
- property catalog, recommendation engine and showings;
- CFO/Finance UI;
- AI-driven writes and unreviewed transcript extraction.

## 6. Reuse decisions

| Component/pattern | Decision | Reason |
|---|---|---|
| Event Core CRM repositories and SQL scopes | REUSE / COMPLETE | Closest to canonical single-agency domain and already contains tested patterns |
| Event Core auth/session/credential primitives | REUSE / COMPLETE / HARDEN | Preserve native employee identity and hash-only session design; finish policy and active HTTP wiring |
| Event Core active HTTP server | EXTEND | Keep one server and add protected CRM composition only after security gates |
| Event Core React UI | EVALUATE AS UI DONOR | Product workflows exist, but localStorage must be removed from canonical data path |
| Local Admin HTML/CSS/JS | REUSE SELECTIVELY | Useful layout and operational widgets; migrate fetch client to Event Core API |
| Local Admin JSON persistence | DO NOT REUSE | Violates single-source-of-truth decision |
| Local Admin multi-tenant PostgreSQL model | DO NOT REUSE | Conflicts with approved single-agency scope |
| Local Admin optimistic concurrency / pagination / error UI patterns | REUSE AS PATTERNS | Useful isolated patterns, after checking compatibility with Event Core contracts |
| Twenty code | NO DIRECT COPY INTO CLOSED CORE | License boundary; architecture/UX learning only unless file-level license review explicitly clears use |
| Twenty interaction patterns | REIMPLEMENT / ADAPT | Use to reduce product-design uncertainty without importing incompatible platform architecture |

## 7. Implementation order and exit checks

### Slice 0 — establish exact source baseline
- Recheck current `main`, open PRs, and CI.
- Record exact source refs for Event Core and UI.
- Review PR #131/#129/#135 against current main; cherry-pick or port only reviewed, necessary changes.
- No code or migration changes in this step.

**Exit:** one reproducible source baseline and a list of changes that are actually merged versus draft.

### Slice 1 — protected HTTP boundary
- Close the remaining credential/hash/MFA/session configuration decisions.
- Compose login, session cookie, logout/revocation, CSRF/Origin, trusted principal and active-user lookup.
- Wire explicit action permissions and SQL resource scope into actual CRM routes.
- Keep non-MVP routes disabled.
- Test positive and negative requests through the actual HTTP server.

**Exit:** session -> principal -> permission -> record scope verified through mounted HTTP, including forged identity headers, invalid/revoked session, wrong Origin/CSRF, cross-agent direct-ID and list access.

### Slice 2 — one connected UI
- Select one UI shell.
- Replace local persistence with API reads/writes.
- Add login, manager lead queue, assignment, agent lead list/detail, activity entry, next task and timeline.
- Add loading, empty, conflict, forbidden and server-error states.

**Exit:** refresh/browser restart does not lose canonical data; every write is visible through Event Core/PostgreSQL only.

### Slice 3 — property workflow
Only after the first slice is accepted: developments/projects, properties/units, buyer requirements, matching/selection, viewing and outcomes. Model these as explicit domain entities and relationships; do not overload free-text fields or generic tasks.

### Slice 4 — later modules
Finance/CFO, automation, analytics, voice/AI and integrations only after the core buyer workflow has stable data and measured operational need.

## 8. Guardrails

- `INTERNAL_ONLY` remains in force.
- No production deployment, VPS, production migration or real client personal data.
- Use synthetic fixtures only.
- Do not change business policy by inference.
- No dual writable CRM or parallel persistence.
- No automatic contact merge.
- No broadening of permissions through UI visibility.
- Do not count open PRs, isolated proofs or green CI as live product functionality.
- Keep changes on a dedicated branch and PR; never experiment directly on `main`.

## 9. Evidence sources

- `docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md` — owner decisions D-01/D-02 and related invariants.
- `docs/architecture/REPOSITORY_STATUS.md` — technical status and open gates.
- `docs/operations/KEY_OS_BUYER_CRM_IMPLEMENTATION_GAP_REPORT_DRAFT_v0.1.md` — Event Core/Local Admin implementation split.
- `docs/architecture/KEY_OS_BACKEND_HOST_SPIKE_REPORT_DRAFT_v0.1.md` — source-level comparison and backend boundary.
- `docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md` — browser/localStorage and Local Admin/local JSON boundaries.
- `docs/audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md` — minimum MVP gates.
- `docs/audits/KEY_OS_VS_TWENTY_COMPARATIVE_ARCHITECTURE_AUDIT_2026-12-09.md` — Twenty capability and licensing audit.
- Candidate source tree: `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`.

## 10. Decision requested

This is a technical implementation plan, not a request to choose a new architecture. D-01/D-02 remain the governing owner decisions. The next implementation task should be a narrow audit of the actual open #131 changes against the active Event Core source and the protected HTTP acceptance requirements, then a small PR that closes one verified integration gap without enabling production use.
