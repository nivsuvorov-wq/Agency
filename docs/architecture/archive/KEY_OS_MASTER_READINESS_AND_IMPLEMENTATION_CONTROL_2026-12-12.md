# KEY OS — master readiness audit and implementation control

**Date:** 2026-12-12  
**Repository:** `nivsuvorov-wq/Agency`  
**Historical audited branch:** `feature/key-os-phase2-won-milestone-ui` (not current main)  
**Product status:** `INTERNAL_ONLY` — no production approval  
**Document status:** HISTORICAL CONSOLIDATION SNAPSHOT — superseded as a control document on 2026-12-14.



> **SUPERSEDED / REFERENCE ONLY (2026-12-14).** This document is retained for provenance. It is not the active readiness control, backlog, navigation authority or work-selection source. The only active control and task order is [KEY OS Release Control](../../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Current capability/source/wiring truth is in [Implementation Catalog](../KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) and its [Source Manifest](../KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json); acceptance evidence is in the current acceptance matrix. Historical branch, roadmap priority, phase and status statements below must not be used as current instructions.

## 1. Historical purpose and authority

This document originally connected repository inventory, donor audits, implementation baseline and specialist audits into a consolidation snapshot. That role has been superseded by the current Release Control and Implementation Catalog.

It answers four questions:
1. What must a usable first-agency CRM do?
2. What is already present, partial, missing, deferred or not yet verified?
3. In what order must the remaining work be completed?
4. What evidence is required before a capability or release gate can be called complete?

**Authority rules**
- This was a historical navigation/execution-control index; it is superseded. Current navigation is docs/INDEX.md and current execution control is Release Control.
- The donor roadmap is a strategic/technical reference only; it does not set current priority, phase order or task selection.
- `KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md` remains the detailed source-level map of current implementation.
- `KEY_OS_REPOSITORY_WIDE_AUDIT_AND_IMPLEMENTATION_REGISTER_2026-12-11.md` remains the evidence/gap register and deep-audit queue.
- Specialist contracts and audits remain authoritative for their narrow technical semantics.
- Current source on the active branch is the implementation source of truth. Historical PR snapshots and older audit snapshots must not be silently treated as current.
- No feature is complete merely because a file, contract, migration, test or UI control exists.

This document does not replace the underlying evidence or certify production readiness.

## 2. What has already been audited

| Audit / artifact | What it establishes | Current limitation |
|---|---|---|
| Repository-wide inventory and implementation register | Repository structure, canonical app boundaries, source presence, initial P0/P1 audit queue, migration/runtime risks | Baseline inventory is complete; deep source/behavior audit is explicitly still in progress |
| Master donor coverage matrix (Twenty + Topnlab) | Which platform and real-estate capabilities are adopted, partial, gaps, conditional or unknown | Source-level donor comparison; not runtime parity or acceptance |
| PR #151 implementation inventory and acceptance matrix | Scope and disposition of the large integration change; useful sales workflow vs dormant/overbuilt workflow control plane | PR snapshot differs from active branch; re-reconcile ancestry and changed source before merge decisions |
| Current implementation baseline | Current Event Core / Local Admin composition and source status by domain | Snapshot is dated; each work package must refresh exact source paths and commit |
| Twenty object-by-object audit | Uneven capabilities across leads, contacts, tasks, interactions, deals and property catalogue | Static source review; no browser/runtime acceptance |
| PostgreSQL migration dependency map | SQL file inventory, duplicate numeric prefixes, inferred dependencies, preflight/manual scripts and test-harness coverage | Proposed dependency graph; actual DB history and a single canonical migration chain remain unverified |
| Workflow runtime end-to-end audit | Workflow definitions/persistence exist, but the complete producer → dispatcher → queue → worker → effect chain is not operationally established | Keep generic workflow expansion frozen |
| Finance UI/BFF/Event Core audit | Finance routes and BFF allowlist are present and wired at source level | Accounting correctness, role scope and end-to-end reconciliation remain open |
| Buyer Matching / showing / booking audits | Core buyer/property journey has substantial source implementation, including matching v2, showing feedback and canonical booking | Tests, PostgreSQL concurrency and browser journey remain NOT_RUN |

### Consolidated diagnosis

KEY OS is not an empty CRM and should not be rebuilt from scratch. It has substantial source-level foundations for authentication, CRM records, leads, contacts, tasks, interactions, deals, finance, real-estate inventory, buyer matching, showings, analytics, attachments and metadata-driven workspace behavior.

However, source presence is not operational readiness. The most material program gaps currently visible are:
- complete route × role × record-scope × field/action authorization acceptance;
- consistent user-facing CRM workspace and object/view coverage;
- end-to-end core buyer/sales journey acceptance;
- full SQL migration dependency and release process;
- production-safe runtime topology, supervision, observability, backup/restore and secrets;
- secure attachment storage/scanning runtime acceptance if files are enabled;
- accounting/finance invariant and reconciliation acceptance;
- reconciliation of the separate root CFO Cockpit with Event Core finance;
- explicit product decisions for unresolved lifecycle and role policies.

The following remain conditional/deferred, not first-release blockers unless scope is reopened: Avito publication, PBX synchronization, partner inventory, generic import/export platform, service cases, broad hierarchy, email/calendar provider sync, AI/OCR/legal-document processing and generic workflow automation.

## 3. Readiness status vocabulary

Use these statuses consistently in every work package:

- `SOURCE_PRESENT` — source exists and relevant composition/wiring was traced.
- `PARTIAL` — a useful slice exists but scope or lifecycle coverage is incomplete.
- `CONTRACT_ONLY` — design, schema, validator or pure contract exists without operational wiring evidence.
- `MISSING` — required capability was not found after checking current composition and related modules.
- `POLICY_DECISION_REQUIRED` — implementation must wait for an explicit product/owner rule.
- `TEST_AUTHORED_NOT_RUN` — test source exists, execution evidence does not.
- `STATICALLY_TRACED` — source path and contracts were manually followed; no runtime claim.
- `RUNTIME_ACCEPTED` — exact active commit passed the approved API/database/browser acceptance for the stated scope.
- `DEFERRED` / `NOT_REQUIRED` — intentionally excluded from current release scope.

A capability may carry multiple labels, e.g. `SOURCE_PRESENT + PARTIAL + TEST_AUTHORED_NOT_RUN`. Do not collapse these into a generic “done”.

## 4. First-agency CRM release scope

The initial operational product is one agency's internal CRM and real-estate sales operating system. It is not a multi-tenant SaaS platform.

### Required core capabilities

1. Secure employee authentication, session lifecycle and role-aware workspace.
2. Lead intake, assignment/reassignment, ownership, qualification and contact history.
3. Contacts, tasks, interactions, calendar and record timeline.
4. Real-estate developers, projects and canonical property/unit inventory.
5. Buyer requirements, explainable matching, shortlist and property feedback.
6. Client meetings/showings, attendance/outcome, follow-up and reminders.
7. Recording developer-confirmed booking evidence; developer remains the owner of inventory availability and reservation confirmation.
8. Deal lifecycle, developer document handoff and signed-contract commercial `won` milestone.
9. Sales, agent, operations and finance reporting based on canonical events.
10. Audit trail, record/field/action permissions and safe private attachment handling where the agency retains files.
11. Repeatable database release/migration process and operable API/worker/scheduler deployment.
12. Browser-usable daily workflows for agent and manager.

### Explicit boundaries

- Event Core owns CRM API, domain logic, authorization, repositories and PostgreSQL persistence.
- Local Admin is the authenticated client/BFF; it is not a second CRM write model.
- Twenty is the primary platform/CRM architecture donor; Topnlab is the real-estate domain donor. Do not copy AGPL source or embed either donor as a runtime.
- Developer legal teams own legal preparation and registration. KEY OS records agency-side handoff and commercial progress; it is not a legal case/document approval system.
- Booking and signed contract are different milestones; signed contract is commercial `won`, registration/completion are later milestones.
- Property availability is distinct from publication/channel state.
- No second CRM core, task store, calendar, analytics engine, attachment store, event bus or generic workflow runtime.
- Avito remains explicitly deferred. No provider-specific telephony/email/calendar integration without a selected provider and approved use case.

## 5. Master implementation sequence

The order below is mandatory unless the owner explicitly changes priorities. Work packages are evidence-first; no speculative implementation while a preceding gate is unresolved.

### Phase 0 — consolidate the source of truth and finish the readiness audit

**Priority:** P0 / current phase.

| WP | Work package | Required output | Exit condition |
|---|---|---|---|
| 0.1 | Reconcile active branch, PR ancestry and audit snapshots | Exact active-ref/source index; historical artifacts labeled | No PR snapshot or old HEAD is mistaken for current source |
| 0.2 | Consolidate functional capability register | One row per required capability, owner, source paths, status, dependencies, open decision and acceptance evidence | Every core release capability has a current status and evidence link |
| 0.3 | Finish role/record/action/field authorization audit | Agent/manager (and any approved additional role) × object × action × record-scope matrix | Every core route and command has positive and negative scope evidence planned |
| 0.4 | Finish CRM UI/API coverage audit | UI route → BFF → Event Core route → authorization → repository mapping | No unmatched core UI request or unexplained API surface |
| 0.5 | Finish database and operational readiness audit | SQL dependency map, migration release requirements, runtime topology, backup/restore and monitoring checklist | All P0 operational blockers are explicit and ordered |
| 0.6 | Confirm product policy decisions | Decision list: role scope, lead lifecycle, shortlist transitions, booking/deal lifecycle, attachment retention, first release role set | No implementation depends on an invented business rule |

**Phase 0 exit:** signed-off first-release scope; complete P0/P1 gap register for required capabilities; one ordered implementation backlog; acceptance definitions for every P0 work package. Phase 0 does not require CI or production access.

### Phase 1 — stabilize the CRM platform foundation (P0)

| WP | Work package | Main scope | Acceptance evidence |
|---|---|---|---|
| 1.1 | Authentication and session boundary | Login/MFA, cookies, CSRF/Origin, expiry/revocation, rate limits, trusted proxy assumptions, recovery | API/security tests + browser login/logout/session-expiry flows |
| 1.2 | Role and record authorization | Agent/manager matrix, ownership, assignment, field visibility/editability, named actions, finance scope | Positive and negative route/repository tests; no cross-agent leakage |
| 1.3 | CRM workspace and views | Leads, contacts, tasks, deals; saved views, nested filters, columns, sort/group, table/Kanban/calendar where supported | Browser workflows per role/object; legacy view compatibility |
| 1.4 | Record pages and relations | Detail pages, tabs, widgets, custom fields, relation navigation, versioned layouts | Browser coverage + authorization and version-conflict tests |
| 1.5 | Search, navigation and timeline | Object coverage, ranking, scoped results, deep links, browser history, activities/timeline | API + browser coverage, scope isolation and pagination |
| 1.6 | Tasks/calendar/notifications | Task lifecycle, calendar event, reminders, interactions, timeline and follow-up semantics | Duplicate/idempotency, permissions, timezone and lifecycle acceptance |

**Phase 1 exit:** the agent and manager can securely perform their daily CRM work; every supported view and record page respects server-side scope; no critical navigation, authorization or task/calendar regression.

### Phase 2 — complete the agency's core sales journey (P0)

| WP | Work package | Main scope | Acceptance evidence |
|---|---|---|---|
| 2.1 | Lead qualification | Buyer-stated/confirmed/unknown requirements, financial context, qualification and ownership | Full lead lifecycle and audit; no duplicate qualification entity |
| 2.2 | Real-estate catalogue | Developer/project/property integrity, filters, availability, history and navigation | Catalogue API/UI and inventory invariant acceptance |
| 2.3 | Buyer matching and shortlist | Matching v2, SQL/evaluator parity, explanation, freshness, shortlist decisions | Unit + isolated PostgreSQL parity + browser selection and refresh |
| 2.4 | Showing and feedback | One calendar event with properties, attendance, per-property feedback/history, next task | Multi-property/multi-showing isolation, correction/idempotency, buyer projection |
| 2.5 | Canonical booking | Responsible-agent policy, property/project locks, availability recheck, conflict handling | Real PostgreSQL competing-booking race and rollback/audit assertions |
| 2.6 | Deal lifecycle and developer handoff | Booking vs signing, requested/received/handed-off/developer-processing, signed `won`, registration/completion | Full state transition and manager authorization acceptance |
| 2.7 | Sales analytics | Funnel, cohort, attribution, showing follow-up, multiple booking and won semantics | Reconcile UI metrics to canonical SQL events and test boundary dates |

**Phase 2 exit:** one test lead can be taken from intake through qualification, suitable property, shortlist, showing, booking and developer handoff; manager can confirm signed-contract `won`; analytics agree with the canonical event history.

### Phase 3 — data quality and one approved external channel (P1; only after Phases 1–2)

| WP | Work package | Main scope | Acceptance evidence |
|---|---|---|---|
| 3.1 | Controlled import/export | Named source, mapping, preview, validation, dedup/merge, idempotency, row errors, access and audit | Repeatable import fixture and scoped export acceptance |
| 3.2 | Property publication | Deferred Avito first-channel decision; channel listing identity/state/sync/reconciliation/media rights | Only after owner reopens scope and provider/account is available |
| 3.3 | Provider call history | PBX webhook, provider IDs, dedup, direction/status/timestamps, recording consent/retention | Only after provider selection and end-to-end webhook acceptance |

### Phase 4 — management scale and optional capabilities (P2 / conditional)

Team hierarchy, configurable dashboards, service requests, legal-party extensions, document templates, email/calendar sync and other domain extensions require a named user, recurring workflow, data owner, permission model and approved benefit before design or implementation.

## 6. Cross-cutting operational release gate (P0)

This gate runs alongside Phases 1–2 but must be complete before external or production use.

| Area | Current known status | Required work before release |
|---|---|---|
| Event Core migrations | SQL assets exist; no canonical production migration runner/manifest established in inspected package; duplicate numeric prefixes exist | Complete SQL dependency validation; owner-approved unique migration IDs/order/checksums; guarded runner, dry run, backup/rollback or forward recovery; empty and previous-version disposable DB acceptance |
| PostgreSQL acceptance | Harness and many assertion fixtures exist; not all migrations are covered by one chain | Add focused coverage for uncovered critical migrations and one canonical fresh/upgrade path; execute only in approved disposable DB |
| Unit tests | Many test files exist; current execution evidence absent under the runner quota restriction | Do not claim pass; review test/source contracts statically until execution is explicitly authorized and available |
| Browser acceptance | UI and BFF source exists; comprehensive browser acceptance not performed | Agent + manager end-to-end scripts for login, leads, views, tasks/calendar, buyer journey, finance and attachments |
| Worker/scheduler | Separate processes and partial handler registry exist; generic workflow execution is not operationally established | Define only required handlers; process supervision, health, missed-job recovery and graceful shutdown acceptance |
| Workflow runtime | Extensive persistence/contracts; missing complete dispatcher/worker execution path | Keep frozen; no generic workflow engine release claim |
| Attachments | Source pipeline includes storage/scanning components; production S3/ClamAV provisioning and full acceptance unverified | If enabled: private bucket, scanner, quarantine, signed URL scope, retention, recovery and malware/failure tests |
| Finance | Event Core finance APIs/UI paths are present at source level; separate CFO Cockpit integration not reconciled | Verify ledger/decimal/commission/payout/reconciliation invariants and explicitly decide CFO Cockpit source-of-truth/UI integration |
| Deployment/security operations | Runtime config fails closed for key auth settings; production topology and operations not established | TLS/proxy trust, secrets/rotation, readiness/liveness, metrics/alerts, backup/restore drill, incident and migration runbooks |

## 7. Immediate ordered backlog

The next work is not to add another feature. Complete the following sequence:

1. **WP-0.1 — source snapshot reconciliation.** Reconcile active branch HEAD, PR #151/#152 ancestry, and dated audit snapshots. Mark stale refs.
2. **WP-0.2 — canonical capability register.** Convert the baseline, donor matrix and PR inventory into one deduplicated register. Include exact source paths and statuses.
3. **WP-0.3 — authorization matrix.** Finish role/object/action/field/record-scope gaps; settle dormant roles rather than granting them by assumption.
4. **WP-0.4 — UI/BFF/Event Core route coverage.** Compare all current UI requests and dynamic paths against BFF allowlists and Event Core routes, including request/response semantics.
5. **WP-0.5 — migration and runtime release blockers.** Finish dependency audit and release design; do not implement a migration runner until migration history and owner-approved strategy are known.
6. **WP-0.6 — product policy decisions.** Record decisions for shortlist state graph, role scope, lead/deal lifecycle and attachment retention.
7. Only then finalize Phase 1/2 implementation tickets and start targeted source changes.

Each backlog item must be updated with: `status`, `evidence`, `dependencies`, `decision_owner`, `acceptance`, `commit`. No free-form “done” status.

## 8. Verification policy and current hard constraints

- **Do not launch, rerun or trigger GitHub Actions/CI.** Runner usage limits are exhausted and the user explicitly prohibited CI execution. Do not create a replacement workflow or attempt a workaround.
- No PostgreSQL test, migration, EXPLAIN/load profile, browser acceptance, deployment or real-data operation without separate explicit authorization and the approved environment.
- Continue static source review and manual test-fixture contract review. Label every such result as static, authored or not run.
- PostgreSQL acceptance requires an approved disposable database and the explicit destructive-test guard; never infer permission from the presence of a test harness.
- Product remains `INTERNAL_ONLY`. No production credentials or real client data.
- Do not use CI failure-without-logs as evidence that tests failed. Root cause remains unverified unless logs become available.

## 9. Definition of CRM readiness

KEY OS may be called ready for internal operational use only when all of the following are true on one exact release candidate:
1. Required Phase 1 and Phase 2 capabilities are implemented and connected across UI → BFF → Event Core → repository → database.
2. Agent and manager permissions are demonstrated through positive and negative tests; no cross-agent data leakage exists.
3. Authentication, CSRF/Origin, session lifecycle and sensitive-file controls pass the approved security acceptance.
4. Canonical buyer/sales journey passes PostgreSQL and browser acceptance, including competing booking and audit integrity.
5. Finance and sales reporting reconcile to canonical records and events.
6. Migration release, backup/restore and runtime operations are repeatable and documented.
7. Known limitations, deferred features and operational procedures are documented and accepted by the owner.
8. The exact release commit has evidence for every required gate; no source-only or test-authored item is silently promoted to accepted.

Until then the product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 10. Relationship to existing authoritative artifacts

- [Master donor implementation roadmap](KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md)
- [Master capability register](KEY_OS_MASTER_CAPABILITY_REGISTER_2026-12-12.md)
- [Current implementation baseline](KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md)
- [Repository-wide audit and implementation register](../../audits/KEY_OS_REPOSITORY_WIDE_AUDIT_AND_IMPLEMENTATION_REGISTER_2026-12-11.md)
- [Master donor coverage matrix](../../research/KEY_OS_MASTER_DONOR_COVERAGE_MATRIX_2026-12-12.md)
- [PR #151 implementation inventory and acceptance matrix](../../research/KEY_OS_PR151_IMPLEMENTATION_INVENTORY_AND_ACCEPTANCE_MATRIX_2026-12-12.md)
- [Twenty object-by-object coverage audit](../../research/KEY_OS_TWENTY_OBJECT_BY_OBJECT_COVERAGE_AUDIT_2026-12-12.md)
- [PostgreSQL migration dependency map](../KEY_OS_POSTGRESQL_MIGRATION_DEPENDENCY_MAP_2026-12-11.md)
- [Workflow runtime end-to-end audit](../KEY_OS_WORKFLOW_RUNTIME_END_TO_END_AUDIT_2026-12-11.md)
- [Buyer Matching v2 contract](../KEY_OS_BUYER_MATCHING_V2_CONTRACT_2026-12-11.md)

**Historical maintenance note:** this file is frozen as provenance. Current capability changes belong in the Implementation Catalog and Source Manifest; execution status and next action belong only in Release Control. Do not update this historical document as a parallel control.


## 11. Active branch / stacked PR reconciliation — 2026-12-12

**Scope:** GitHub compare metadata and PR descriptions only. This is ancestry evidence, not a file-by-file semantic diff or merge approval.

- Active working branch: `feature/key-os-phase2-won-milestone-ui`.
- PR #151 is draft/open and unmerged. Its description identifies PR #145 head `27124329e1b2cd1e0f994f1a0991fbcebb117a45` as its integration base. Compare confirms the active branch is ahead of that commit by 1,370 commits with zero commits behind; the named base commit is therefore an ancestor of the active branch.
- PR #152 is draft/open and unmerged, and its description explicitly says it is stacked on PR #151 and must not be merged independently. The current developer-handoff branch `feature/key-os-developer-handoff-v1-current` is an ancestor of the active branch: active is ahead by 654 commits, zero behind.
- The workflow integration branch `feature/key-os-workflow-steps-integrated` is also an ancestor of the active branch: active is ahead by 676 commits, zero behind. The compare identifies its base commit as `a264226d51da2dca69623a38fe184e0d147af0f0`; PR #152's description identifies this same commit as the PR #151 base where the reported workflow failures already existed. This supports stacked lineage, not a CI diagnosis.
- Comparing active branch with `main` reports `diverged`: active is 3,206 commits ahead and 26 behind, with a merge base of `bb6bf9c2c2abeb6c8695edbbe3e400344d121f73`. The compare endpoint returned at most 300 file entries, so this is not an exhaustive changed-file review. Do not merge or rebase onto `main` based on counts alone; a dedicated conflict/semantic reconciliation is required.

**WP-0.1 status:** `PARTIALLY_VERIFIED`. The PR stack ancestry and active working branch relationship are established at commit-count/merge-base level. Remaining: obtain exact PR head/base metadata and changed-file lists for #151/#152; compare active branch with the intended integration target; classify changes by functional domain and detect unrelated/stale work; then perform semantic diff on critical source, migrations and workflows. No merge, rebase or branch rewrite is authorized by this audit.

**WP-0.2 status:** `INITIAL_REGISTER_CREATED / DEEP_AUDIT_OPEN`. Created [Master Capability Register](KEY_OS_MASTER_CAPABILITY_REGISTER_2026-12-12.md) with stable IDs across identity/access, CRM operations, buyer journey, catalogue, finance/analytics, communication/automation, administration/security/operations and release acceptance. Each row has a priority, evidence path, source-level status and next acceptance gate. The register deliberately retains `NOT_AUDITED` and `POLICY_DECISION_REQUIRED` where source or product decisions are insufficient. It is not yet a line-by-line route/field inventory.

**WP-0.3 status:** `INITIAL_STATIC_TRACE_RECORDED / AUDIT_OPEN`. Created [Authorization Matrix Audit](../../security/KEY_OS_AUTHORIZATION_MATRIX_AUDIT_2026-12-12.md). It records the current 26 named action policy entries, four recognized role identifiers, the fact that only agent/manager receive first-slice grants, and 16 distinct literal action names extracted from the active CRM HTTP handler. This is not a full route/action/scope matrix: computed actions, read policies, repository predicates and field projections still require tracing. Admin/operations privileges remain an explicit owner decision.

**Next dependency:** continue WP-0.3 by tracing route → injected policy → repository predicate → response projection, then WP-0.4 UI/BFF/Event Core route coverage. Keep main-branch divergence as a separate integration/release gate.


### WP-0.3 route-to-repository scope trace — 2026-12-12

**Status:** `STATIC_TRACE_PARTIAL / POLICY_AND_FIELD_GAPS_OPEN`.

Created [Authorization Route/Scope Trace](../../security/KEY_OS_AUTHORIZATION_ROUTE_SCOPE_TRACE_2026-12-12.md). The active-branch review maps the principal route families to repository enforcement and SQL resource predicates. Source-level scope controls were traced for leads, contacts, tasks, interactions, timeline, generic records, saved views, relations, calendar, buyer matching, deals, attachments, finance, notifications, workflows and analytics. Assignment and booking commands repeat critical checks under transaction/row locks.

Remaining decisions/gaps are now explicit:
- Native field visibility classification (custom-field visibility is implemented separately).
- Whether historical booking agents retain deal access after lead reassignment.
- Whether managers need a dedicated contact-detail endpoint.
- Property attachment read policy.
- Complete exact route × method × role × action matrix and response projection inventory.

This is not a complete security audit. It is not evidence of runtime correctness. No tests, CI, PostgreSQL, browser acceptance or deployment were run.

**Next work package:** WP-0.3b field/data classification and close policy decisions; in parallel, WP-0.4 map every Local Admin caller/BFF method and payload to Event Core routes. Do not start implementation changes for unresolved access policies until product owner decisions are recorded.


### WP-0.4 Local Admin ↔ Event Core BFF integration trace — 2026-12-12

**Status:** `SOURCE_WIRED / STATIC_TRACE_PARTIAL / NOT_VERIFIED_RUNTIME`.

Created [Local Admin ↔ Event Core Integration Audit](../../security/KEY_OS_LOCAL_ADMIN_EVENT_CORE_INTEGRATION_AUDIT_2026-12-12.md). Corrected an outdated assumption: the current active branch does contain an optional Event Core auth mode. Local Admin chooses between `LOCAL_DEMO_ONLY` (Local JSON) and `EVENT_CORE_AUTH` (same-origin BFF). In Event Core mode, Local Admin disables demo routes, proxies a strict auth/CRM allowlist, and Event Core `server.mjs` mounts the CRM handler.

Static source findings:
- Local Admin BFF defines 81 CRM route patterns and strict method/query allowlists.
- Browser CRM calls use same-origin credentials; mutations attach the in-memory CSRF token.
- BFF forwards the session cookie and CSRF token, replaces Origin with the configured exact Event Core Origin, and rejects unapproved routes/methods/query keys.
- UI feature route families were matched to BFF patterns at family level. Exhaustive caller-by-caller method/query/body/response mapping remains open.
- Critical lifecycle gap: session store has `revokeCurrentSession`, but no logout HTTP/BFF/UI route is exposed. Session restoration/CSRF rehydration after refresh is also not implemented.
- Local Admin README and architecture doc were reconciled to describe the two modes and their limits.

No tests were run. BFF tests remain authored/not run; no CI, PostgreSQL, migrations, browser acceptance or deployment.

**Next work package:** WP-0.4b exact UI caller → BFF rule → Event Core handler → repository → policy mapping, plus owner-approved logout and safe session-bootstrap design. Do not expose or deploy; keep `INTERNAL_ONLY`.


### WP-0.4b UI caller route-family matrix — 2026-12-12

**Status:** `STATIC_ROUTE_FAMILY_MATCHED / CONTRACT_TRACE_PARTIAL`.

Created [UI → BFF → Event Core Caller Matrix](../../security/KEY_OS_UI_BFF_EVENT_CORE_CALLER_MATRIX_2026-12-12.md). More than 100 UI CRM request call-site occurrences were inventoried by source line and grouped into route families. Those families were checked against 81 BFF CRM allowlist patterns and corresponding Event Core handler branches. No definite HTTP-verb versus BFF method-allowlist mismatch was found in the traced families.

This is not yet a full contract proof. Request JSON schemas, response projections, dynamic values, repository injection, action policies, SQL scope and exhaustive negative cases still need per-caller trace. Continue from the matrix rather than repeating broad route discovery.

**Next:** trace payload and response contracts for the P0 buyer journey and sensitive paths first: lead create/update/assignment, buyer matching/shortlist, calendar/showings/feedback, deal booking/lifecycle, attachments, and finance. Keep logout and safe session bootstrap as explicit blockers. No CI, DB, migration, browser or deployment actions.


### WP-0.4c selected P0 mutation payload trace — 2026-12-12

**Status:** `SELECTED_PAYLOADS_STATICALLY_MATCHED / REMAINING_CONTRACTS_OPEN`.

Created [P0 UI Payload Contract Trace](../../security/KEY_OS_P0_UI_PAYLOAD_CONTRACT_TRACE_2026-12-12.md). Compared the Local Admin caller payloads with Event Core validation and repository normalization for lead creation, reassignment (including task handoffs), lead detail update, buyer requirement save, shortlist add/update, calendar event creation and canonical deal booking. The selected payloads are statically compatible with their current allowlists and repository contracts.

Two important qualifications:
- Shortlist predecessor-state transition policy remains unresolved and must not be invented; showing reactions must not silently transition shortlist status.
- Buyer requirement save writes `requestId` into audit but does not use it as an idempotency key. Decide whether retries should deduplicate audit events or whether this behavior is intentional.

This pass does not yet cover every mutation payload, response projection or UI error/retry path. No tests, CI, PostgreSQL, migrations, browser acceptance or deployment were run.

**Next:** continue payload tracing for interaction, showing attendance/feedback, attachment intent/complete/review, finance, KPI, automation and metadata writes; then trace consumed response projections and error handling. Keep P0 logout and P1 session bootstrap open.


### WP-0.4d showing, attachment and finance payload trace — 2026-12-12

**Status:** `SELECTED_COMMAND_PAYLOADS_STATICALLY_MATCHED / RECOVERY_AND_READ_ACCEPTANCE_OPEN`.

Created [Showing, Attachment and Finance Contract Trace](../../security/KEY_OS_SHOWING_ATTACHMENT_FINANCE_CONTRACT_TRACE_2026-12-12.md). Compared UI payloads, Event Core HTTP allowlists, repository validation and selected runtime policy injection for attendance, event summary + next task, per-property feedback, attachment list/upload/complete/review/download, commission basis/receipt, reconciliation, allocation/payout and expense/payment.

Confirmed safeguards include: showing must be completed and its window ended; attendance correction is manager-only with a reason and is blocked after downstream effects; per-property feedback is responsible-agent scoped and immutable/idempotent; attachments have a 50 MiB limit, private signed upload, content validation, malware scan, quarantine/promote and parent-scoped download; finance writes are manager/action-gated and repository idempotent, with expense/payout capacity checks.

Open product/engineering gaps:
- Event summary + next-task and per-property feedback are separate commands; the UI processes property feedback sequentially. Partial completion is possible and needs explicit recovery UX acceptance.
- Attachment review has no idempotency key; a retry after a committed review can return 409 rather than duplicate success. Reconcile current state on conflict or add same-decision replay semantics.
- Finance write keys survive same-page retries but are recreated after reload; decide if durable command-intent recovery is needed for receipts, expenses and payouts.
- Finance read-model SQL, scope, projections and aggregate semantics remain incompletely audited.

No CI, tests, PostgreSQL, migrations, browser acceptance or deployment were run.

**Next:** trace KPI, marketing spend and automation mutation payloads and their response/error handling; then complete finance read-model SQL and exact BFF negative cases.


### WP-0.4e KPI, marketing and automation payload trace — 2026-12-12

**Status:** `SELECTED_PAYLOADS_STATICALLY_MATCHED / TWO_SOURCE_DEFECTS_FIXED / TESTS_NOT_RUN`.

Created [KPI, Marketing and Automation Contract Trace](../../security/KEY_OS_KPI_MARKETING_AUTOMATION_CONTRACT_TRACE_2026-12-12.md). Compared UI payloads, Event Core HTTP validators and repositories for KPI plan create/read, marketing spend create/read, workflow definition create/update/run and SLA policy update.

Two concrete defects were fixed in source:
- KPI plan idempotency now compares the complete target metric/value set. Reusing the same key with changed targets returns 409 instead of silently returning the old plan as duplicate.
- Marketing spend amount validation no longer uses binary floating-point multiplication to enforce two decimal places. It validates a canonical decimal string and normalizes to two places.

Added focused unit tests for both fixes. Tests are authored, **NOT_RUN**. CI remains untouched.

Open gaps: marketing spend writes lack durable idempotency and can duplicate after a committed request whose response is lost; SLA policy `requestId` is audit metadata, not deduplication; KPI performance/read-model cohort and period-boundary audit remains open.

**Next:** complete finance read-model SQL and aggregate reconciliation; then inspect remaining metadata write payloads and response/error recovery. No PostgreSQL, migrations, browser acceptance or deployment.


### WP-0.4f finance read-model SQL and UI projection audit — 2026-12-12

**Status:** `READ_POLICY_AND_AGGREGATE_STATIC_TRACE / UI_PAGINATION_GAPS_FOUND`.

Created [Finance Read-Model Scope and Aggregation Audit](../../security/KEY_OS_FINANCE_READ_MODEL_SCOPE_AND_AGGREGATION_AUDIT_2026-12-12.md). Confirmed manager-only `finance.read` policy injection, separate deal-finance policy, repeatable-read read-only snapshots, and canonical distinctions between reconciled commission, pending payout reservations, expense payments and all-time totals.

New P1 gaps:
- API `report.limitations` are not rendered by the finance UI, including the caveat that commission basis totals are an all-deals/current snapshot while the view shows a selected period.
- Finance lists are capped (queue 100; expenses, deals and compensation 200; payout history 200) without complete pagination/hasMore metadata or UI next-page controls. Older records can be silently absent after the caps.
- `financeReadModel.getDealFinance` has no matching HTTP route or UI caller. Decide whether this is intentionally unused or a missing required capability.

Existing finance read-model tests cover snapshot/policy/date/pagination logic at unit level but remain NOT_RUN. No CI, PostgreSQL, migrations, browser acceptance or deployment.

**Next:** continue response projection and truncation work; then inspect remaining metadata write payloads and negative BFF cases. Runtime acceptance remains a later gated phase.


### WP-0.4g metadata and record-page write trace — 2026-12-12

**Status:** `SELECTED_METADATA_WRITES_STATICALLY_MATCHED / FIELD_POLICY_AND_CONCURRENCY_DECISIONS_OPEN`.

Created [Metadata Write Contract Trace](../../security/KEY_OS_METADATA_WRITE_CONTRACT_TRACE_2026-12-12.md). Compared Local Admin create custom field, update field presentation, record custom values, page-layout save and widget-config save with Event Core route validators and repositories. Selected payloads match. Page layout and widget config use manager-only optimistic versions; custom values are typed/visibility validated and agents are restricted to assigned leads.

Open gaps: `is_ui_editable` is exposed in metadata but not enforced in the inspected value UI/write path (clarify policy); record-value PATCH has no expectedVersion/idempotency and concurrent edits are last-write-wins; custom-field create retry has no duplicate-success semantics; multi-select/JSON editing is raw text/JSON rather than structured UI.

No tests, CI, PostgreSQL, migrations, browser acceptance or deployment were run.

**Next:** consolidate exact BFF negative cases and response projections across all audited domains; then produce the release-blocker closure plan from the capability register. Runtime acceptance remains gated.


## 8. Cross-module source/wiring audit — 2026-12-11

**Superseded by the later RC-0.3 containment commits recorded in Release Control §§34–38.** The paragraph below described a pre-containment source snapshot and must not be used as the current active-server state.

Current active candidate `server.mjs` now composes only ingress and voice handlers. Employee-auth and CRM handlers, including the first-slice CRM runtime and its buyer-matching, catalogue, showing, deal, finance, analytics, notification, workflow, metadata and attachment repositories, remain in source but are deliberately not mounted pending security acceptance. This is a source-composition containment decision, not runtime proof that protected routes are unreachable or that the network boundary is safe.

The detailed source capability inventory remains useful as evidence of dormant implementation, but it does not establish an active request path. Current release authority is [KEY OS First Agency Release Control §§34–38](../../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md).

### Updated priority diagnosis
- P0: route × role × record scope × action matrix; Local Admin/BFF → Event Core route trace; full buyer journey trace; migration/release-chain reconciliation.
- P1: catalogue source provenance and last-confirmed freshness contract; attachment storage/scanner/retention acceptance; finance source-of-truth reconciliation; metric/UI acceptance.
- Freeze generic workflow expansion until producer → dispatcher → queue → worker → effect is proven.
- Do not rewrite Matching Engine or add inventory reservation/locking.

The source audit did not run tests, CI, PostgreSQL, browser acceptance or deployment. Product remains INTERNAL_ONLY.


## 9. Route × role × UI wiring audit — 2026-12-11

Detailed route/role/repository/UI evidence is recorded in [KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md](../../audits/KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md).

**Snapshot qualification:** the original route audit predates the RC-0.3 active-server containment in Release Control §35. Its handler/BFF/repository traces describe source capability only; they do not imply that CRM routes are currently mounted. Current active server remains ingress + voice only until the security acceptance gate is closed.

**New confirmed P1:** Local Admin calendar showing creation contains a malformed HTML string interpolation: manager-only responsible-agent selector is rendered as literal source text and does not become a selector. Fix as a narrowly scoped UI change, then perform browser acceptance when available.

**Authorization interpretation:** task runtime's injected transition callback returns true, but the repository enforces its own hard-coded agent-only open → completed/cancelled graph and current task-assignee SQL predicate under row lock. This is not a bypass; preserve the repository invariant. The roles `admin` and `operations` have no first-slice action grants and must not inherit manager permissions by assumption.

Updated P1 work queue:
1. Correct calendar showing-create manager selector interpolation.
2. Complete remaining route × role × record-scope inventory.
3. Reconcile all Local Admin controls with HTTP routes and role outcomes.
4. Browser acceptance for lead assignment, buyer matching, showing lifecycle and deal milestones when an approved environment is available.

No source code, tests, CI, PostgreSQL, browser or deployment was changed/run in this audit.

## 10. Showing UI correction and feedback-chain audit

The P1 calendar showing-create manager selector interpolation defect has been corrected in Local Admin source and statically re-fetched. Browser acceptance remains NOT_RUN.

The complete feedback flow is now statically traced: completion → attendance → overall interaction with mandatory next task → per-property feedback. Event summary/task are atomic together; property feedback writes are independent, sequential, idempotent and resumable, not one atomic multi-property transaction.

**Owner decision still open:** whether an overall showing reaction may be saved without a mandatory next task. Current UI, HTTP and repository require the task. Do not relax this rule without explicit approval. See [route × role × UI matrix, section 8](../../audits/KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md).

## 11. First-agency release control — 2026-12-12

The ordered release backlog and capability register have been consolidated into [KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md](../../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Use it as the single execution queue and first-release acceptance index. This document remains the detailed readiness diagnosis; specialist contracts remain authoritative for domain semantics.

**Important supersession:** older Phase 2 WP 2.5 text in the donor roadmap describing canonical KEY OS booking, inventory row locks, availability recheck and competing-booking races is withdrawn for this product. The owner-approved boundary is: developer owns availability and reservation confirmation; KEY OS records developer-confirmed booking evidence and manages agency-side deal progress. KEY OS must not reserve, hold, lock or block inventory. No booking concurrency/locking implementation is in the release scope. Any source/document claim that contradicts this boundary must be treated as stale and reconciled before implementation.

The release control also consolidates the required path from employee login through buyer intake, matching, multi-apartment showing, developer-confirmed booking, signed-contract `won`, finance and management reporting. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; all runtime acceptance remains NOT_RUN under current restrictions.


## 12. Active deal command aligned with developer-owned reservation — 2026-12-12

The old deal-create command was confirmed reachable from the active runtime and was mutating inventory (property/project row locks, availability gates, `reserved` status, property history and reservation audit). This was corrected in `deal-repository.mjs` commit `14d535e74dab530fdb7ecc110995eca3f2eccac9`. The command now resolves canonical property/project identity only and records the manager's report of a developer-confirmed booking. It does not lock or mutate inventory. The UI form now states this boundary.

See [first-agency release control, section 14](../../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md#14-critical-booking-boundary-correction--2026-12-12) and [route × role × UI audit, section 10](../../audits/KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md#10-active-deal-creation-route-booking-boundary-violation-found-and-corrected--2026-12-12).

Static source verification only. Fixture AUTHORED_NOT_RUN; runtime/browser/PostgreSQL acceptance NOT_RUN. Current deal form does not store a dedicated developer confirmation reference/evidence artifact; decide this before adding fields.


## 13. Deal transaction and database-trigger audit — 2026-12-12

The active manager deal route is statically traced through UI → HTTP → runtime → repository → database triggers. The repository performs identity-only property lookup and inserts the CRM deal. Migration 011's `key_deals_audit_insert_trigger` writes `deal.booked` atomically; migration 026's trigger seeds `booking_confirmed` lifecycle state atomically. Migration 025 refreshes the audit payload with canonical project/property IDs.

The migration 025 column comment was corrected because it incorrectly stated that the deal's property reference reserves inventory. It now states the developer-owned reservation boundary. No schema behavior changed in this comment correction.

The command still lacks a dedicated external developer confirmation reference/evidence artifact. This is an explicit product decision. The database audit proves who recorded the CRM event, not that the developer independently confirmed it.

See [First Agency Release Control, section 15](../../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md#15-deal-command-transaction-audit-and-lifecycle-trace--2026-12-12). Fixture AUTHORED_NOT_RUN; all runtime/browser/PostgreSQL acceptance NOT_RUN.


## 14. Deal lifecycle inventory mutation removed — 2026-12-12

The lifecycle repository still had terminal side effects that changed a reserved property to sold on `completed`, or to available on `cancelled`, and rejected terminal transitions if the catalogue did not say reserved. Removed all such inventory writes and gates. Lifecycle transitions now update only agency-side deal lifecycle/audit records.

The authored PostgreSQL fixture now models an external developer status update to reserved, then checks that both deal cancellation and completion preserve that status and produce no KEY OS property history/reservation audit. AUTHORED_NOT_RUN.

See [First Agency Release Control, section 16](../../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md#16-deal-lifecycle-inventory-side-effects-removed--2026-12-12). Runtime/PostgreSQL/browser acceptance remains NOT_RUN.


## 15. Agency deal closure wording aligned — 2026-12-12

The lifecycle UI no longer labels the `cancelled` agency deal state as `Бронь отменена`. It now says `Сделка закрыта без результата`; analytics and manager summary labels are aligned. This avoids implying KEY OS cancels a developer-owned reservation. Browser acceptance NOT_RUN.

## 16. Finance operational workflow audit — 2026-12-12

Finance has a source-connected manager workflow for commission basis, actual commission receipt, reconciliation, agent allocation/payout, expenses and partial expense payments. HTTP routes are mounted, manager/action checks are repeated in runtime/repositories, writes are transactional/idempotent, and finance audit triggers are in migration 012. Unreconciled cash is separated from reconciled cash; expected commission is not represented as received cash.

Open first-release gaps:
- No mounted refund/reversal command despite schema/repository-level refund support.
- `getDealFinance()` exists in the read model but is not mounted by HTTP; no per-deal finance panel.
- Commission basis can only be created through the API; versioned corrections are not exposed.
- Receipt recording currently accepts a deal with no commission basis or unconfirmed basis; owner must choose policy for early/unmatched receipts.
- Evidence refs are text references and are not independently validated against bank statements/contracts/attachments.
- No bank import, opening balances or statutory accounting.

Detailed trace and source SHAs: [First Agency Release Control, section 18](../../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md#18-finance-route-to-ledger-audit--2026-12-12). Static source trace only. Finance fixtures AUTHORED / NOT_RUN; PostgreSQL/browser/deployment acceptance NOT_RUN.

### Finance reporting caveat — 2026-12-12

The monthly agent compensation query groups earned commission by receipt/refund movement month but groups payouts by the separately selected compensation month. It is not a rolling carry-forward balance; a later payout for earlier earnings can make monthly `net_due` misleading. Decide whether this is a cash-period, accrual-period or rolling statement before using it as payroll approval. UI source SHA `fbb423b01e77fb36eaa535d7fcdc1b42e0a75dbf`. See Release Control section 18.

## 17. Owner decisions applied to Finance — 2026-12-12

- Receipt is prohibited unless a commission basis exists, is explicitly confirmed and has evidence references; repository enforces this inside the transaction while holding the basis row `FOR SHARE`. Currency must match.
- UI receipt selector includes only deals with `commission_confirmed=true`.
- Commission refunds are deferred from first release.
- Per-deal Finance panel is explicitly not required; Finance stays a separate workspace and `getDealFinance()` remains unmounted.
- Unit fixture for the negative receipt path is AUTHORED / NOT_RUN. Source SHAs and details are in Release Control section 19. No CI/tests/DB/browser acceptance.

## 18. Deal lifecycle and Finance separation — 2026-12-12

Deal progression to contract signed, registration or completed does not automatically create commission basis, recognize cash, reconcile a receipt, allocate agent commission or pay an agent. The lifecycle repository has no Finance or property-inventory side effects. Finance remains a separate manager-entered, audited and idempotent workflow. Agent allocation requires confirmed commission basis; payout capacity uses reconciled net receipts and is checked transactionally. This prevents agency deal status from being mistaken for developer payment. No automatic coupling added. See Release Control section 20.

## Deal documents and legal milestone readiness — 2026-12-12

Current source supports an append-only agency deal lifecycle plus generic deal attachments. Lifecycle stages include document preparation/request/receipt/handoff, mortgage approval, contract preparation/signing and registration/completion. Stage changes are not a document checklist: there is no typed per-deal document record, per-document owner, requested/received timestamp, version/supersession or external acceptance receipt.

Generic attachment flow includes scoped upload intents, technical content validation, malware scanning/quarantine, manager review metadata, download authorization and audit. Storage/scanner runtime remains configuration-dependent and NOT_VERIFIED. Internal review is explicitly separate from legal review and optional. A manager may record contract_signed with a signed date and no attachment; if a copy is attached, it must belong to the deal and be technically clean/available. The file's internal review_status is not a lifecycle gate. Do not reinterpret this as legal verification or impose a universal checklist.

**Readiness:** SOURCE_PRESENT / STATICALLY_TRACED / PARTIAL. The business requirement for document checklist contents and external evidence is not yet specified. Runtime, PostgreSQL, storage/scanner, browser and release acceptance NOT_RUN. See Release Control section 21.

## 19. Deal document workflow and legal-processing boundary — 2026-12-12

The active lifecycle and attachment implementation was statically traced through Local Admin, Event Core HTTP, runtime composition, repositories and migrations 026/056/060/061.

- Deal lifecycle history is append-only and actor-attributed. Agents can move ordinary stages within their assigned deal scope; managers have agency scope. contract_signed is manager-only through deal.contract.confirm_signed and requires signedAt. Optional evidence is linked to the lifecycle event.
- Migration 060 intentionally relaxes migration 056's earlier mandatory contract-file constraint. A copied signed contract is optional; the developer legal team owns legal processing and registration. KEY OS tracks agency-side operational milestones and the signed-contract commercial won event, not legal approval.
- If evidence is attached to contract_signed, it must be a deal attachment that is available and clean-scanned with hash/scan metadata. Generic manager review remains a separate optional operation; it is not legal review and is not required by the signed-contract repository check.
- Generic deal attachments have technical scan state and generic internal review state. No typed document requirements, checklist, completeness/missing-document view, or required-document gate is connected to the document-received and developer-handoff lifecycle transitions.
- The documents_requested, documents_received and documents_handed_to_developer stages currently record an operational assertion plus optional note. The system does not establish which exact files were handed over or whether a developer acknowledged receipt.
- No separate document-pack owner exists; actor attribution is per lifecycle event. The lifecycle event history displays the acting employee and event timestamp; signed date is persisted separately.

Readiness: lifecycle state machine and generic attachments are SOURCE_PRESENT / STATICALLY_TRACED; typed document checklist and missing-document visibility are NOT_PRESENT; developer legal work is intentionally OUT_OF_SCOPE. Do not invent required document types, handoff gates, retention policy or registration evidence. Obtain an owner-approved agency/developer document process before implementation. See Release Control section 21.

No code or migration changes; no tests, CI, PostgreSQL, browser or deployment acceptance.

### Follow-up UI data-quality correction — 2026-12-12

Local Admin now leaves the actual contract-signing date blank until the manager enters it, rather than silently pre-filling the current time. Lifecycle history displays both the actual signed date (signed_at) and the separate time the agency recorded the milestone (created_at). This preserves the distinction between the underlying event and its later CRM entry. Source SHA: bcf9766a8907c87a1ecb15cc6ed0741aca84c10a. Static source verification only; browser acceptance NOT_RUN. No tests or CI run.

## Deal document checklist — donor parity and design status

Twenty's inspected Attachment object is generic and target-linked; it informs file reuse, not a document checklist. Victory's DocumentRequirement + Builder/TemplateRegistry demonstrates a separate typed requirement layer with conditional templates, lifecycle timestamps, actor responsibility and optional SLA. Victory is not Topnlab source; proprietary Topnlab internals remain NOT_INSPECTED. KEY OS has not implemented this domain layer.

Design proposal: docs/architecture/KEY_OS_DEAL_DOCUMENT_CHECKLIST_DESIGN_2026-12-12.md. Status DESIGN ONLY / NOT_IMPLEMENTED. The final document kinds, applicability, responsible roles, developer receipt evidence and any stage gates require owner policy. No runtime readiness is implied.


## 20. Active-source correction — deal document register and date validation — 2026-12-12

Sections 18–19 and the linked checklist design document describe an earlier source snapshot. They are superseded on the active implementation branch for the narrow V1 manual document register: source now exists and is wired. Do not continue to report the typed per-deal register as NOT_PRESENT.

### Current source evidence

- Branch: `feature/key-os-phase2-won-milestone-ui`; implementation source commit before this documentation refresh: `ccd5ad9e0b8807e3a8dc9f2bd73a2a782046bdef`.
- HTTP handler: `crm-http.mjs` blob `216501d596fa83437c1c23485cc6a6e909500b93` exposes list/detail/create/transition/attachment-link routes under `/api/crm/deals/:dealId/document-items`.
- Runtime composition: `first-slice-crm-runtime.mjs` blob `4c6d0f314d35ffa3d58b8322da31c1a92b417b27` injects the document repository into the mounted CRM handler.
- Repository: `deal-document-register-repository.mjs` blob `d871bf0c9193f1fecb8b5a71f3d7500a4a93abe8`.
- Schema: `server/sql/066_deal_document_register.sql` blob `efcec3a686697ebae926d87979efb63aae9e964d`.
- Named actions: `deal.document_item.read/create/transition/attachment.link`, granted to agent and manager; repository separately scopes agents to deals whose lead is currently assigned to them.

### V1 behavior actually implemented

- Staff manually create a document item on the exact deal; there is no global taxonomy or template registry.
- Statuses are `needed → requested → received → handed_off → acknowledged`, with a versioned append-only event history and timestamps.
- A responsible agent and optional due date can be stored. Attachments are linked to existing deal attachments; only clean, available, scanned files with integrity metadata can be linked.
- No document item blocks contract signing, registration or completion. No legal sufficiency review, developer legal processing, OCR, e-signature or second file store is implemented.
- This is narrower than the earlier design proposal: applicability/conditional taxonomy, `verified/rejected`, template snapshots, automated SLA/reminders and formal evidence of external receipt beyond the acknowledged status remain out of scope unless separately approved.

### Defect found and corrected

Static inspection found that the timestamp regex in `deal-document-register-repository.mjs` used doubled backslashes in a regex literal, so a valid ISO-8601 due date was rejected. Corrected in commit `f6feeeaa7b356d2239c8c91910300ce2d30e35aa`. Added a valid-date regression test in commit `ccd5ad9e0b8807e3a8dc9f2bd73a2a782046bdef`. The existing invalid-calendar-date test remains. Tests were authored but NOT_RUN.

### Readiness status

`SOURCE_PRESENT + STATICALLY_TRACED + TEST_AUTHORED_NOT_RUN + RUNTIME_NOT_VERIFIED`. Migration 066 is present as a SQL asset but has not been applied or accepted in PostgreSQL. Browser flow, attachment storage/scanner runtime, and end-to-end handoff remain NOT_RUN.

The old statements in section 19 and the design document that say no typed document record exists are historical and must not be used as current source status. The remaining WP-0.3 authorization audit and WP-0.4 UI/BFF contract audit stay open. No CI, PostgreSQL, migration, browser test or deployment was run.


### 20.1. UI/BFF route gap closed in source — 2026-12-12

A second integration trace found that the Local Admin deal card called the document register, and Event Core handled it, but the same-origin BFF allowlist omitted the four `/document-items` patterns. The BFF therefore rejected the calls before Event Core.

Added four explicit BFF patterns and a regression test for list/detail/create/transition/attachment-link routes, cookie/CSRF behavior and negative method/query/path cases. Current BFF source blob: `00e69b68d811fb84f73c10e2ab1357f09357e111`; test blob: `79fbbef4d20978dffa6632cdf3696e1f5b848fc4`; fix commit: `e98493013cffcf37396eaa622ea83c62782ad2da`.

The UI → BFF → Event Core path is now source-wired for this feature. This is a static conclusion only; the new regression test and browser acceptance remain NOT_RUN.


### WP-0.3b native field/data classification — 2026-12-12

**Status:** `STATIC_CLASSIFICATION_CREATED / POLICY_DECISIONS_OPEN / RESPONSE_ENFORCEMENT_NOT_AUDITED`.

Created [Native Field and Data Classification](../../security/KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md). Inspected the active lead, contact, generic record, deal, catalogue and attachment repositories. Classified direct contact PII, operational lead data, free-text task/interaction notes, deal/booking metadata, developer business contacts and attachment review metadata. Confirmed custom fields have role-specific visibility checks, while native fields use fixed projections and record-scope predicates rather than field-level visibility rules.

The deal UI explicitly renders manager `review_note` to authorized deal users, so the current product behavior indicates this is actionable feedback, not manager-private commentary; reviewer identity/timestamp remain absent from the agent panel. The remaining owner decisions are: (1) property attachment sharing scope; (2) historical booking-agent access after lead reassignment; (3) manager direct contact-detail endpoint; (4) developer phone/email visibility; (5) whether an agent may delete another employee's attachment on an otherwise accessible parent.

Attachment list projection has since been hardened: agents retain the review status/note used by the deal UI, while reviewer ID, reviewer timestamp, uploader ID and internal verification timestamp are omitted; manager projection remains unchanged. Property-parent reads still verify property existence without an agent-specific project/deal predicate. That sharing policy remains open.

No tests, CI, PostgreSQL, migration, browser or deployment acceptance was run. Continue WP-0.3 with exact route × method × role × action/read-policy enumeration and response-field inventory; WP-0.4 remains parallel.


### WP-0.3c route × method × role × action inventory — 2026-12-12

**Status:** `STATIC_ROUTE_INVENTORY_CREATED / REPOSITORY_AND_RESPONSE_PROOF_PARTIAL / POLICY_DECISIONS_OPEN`.

Created [CRM Route × Role × Action Matrix](../../security/KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md). It inventories the active CRM HTTP route families and their methods, named actions, explicit role gates, mutation verifier requirements and repository/read policies. It distinguishes named-action checks from repository-only read/mutation policy rather than treating absence of a named action as unrestricted access.

The matrix now records the remaining owner decisions: property attachment sharing scope; historical booking-agent access after reassignment; manager direct contact-detail endpoint; developer phone/email visibility; and agent deletion rights for attachments uploaded by another employee. Attachment review feedback is treated as shared actionable information based on the existing UI, and internal reviewer/uploader identifiers have been removed from the agent projection.

This is not yet a full route-contract certification. Exact per-route query/body schemas, all response projections, complete runtime repository injection proof and exhaustive negative-test inventory remain open. No tests, CI, PostgreSQL, browser or deployment acceptance was run.


### WP-0.3d authorization negative-test inventory — 2026-12-12

**Status:** `EXISTING_TEST_SOURCE_MAPPED / NEGATIVE_TEST_INVENTORY_CREATED / TESTS_NOT_RUN`.

Created [Authorization Negative-Test Inventory](../../security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md). Inspected the existing authz, lead/contact/task scope, CRM HTTP, runtime composition, attachment scan, deal lifecycle/document, catalogue, showing-feedback and assignment test sources. Existing coverage is meaningful for trusted identity, deny-by-default roles, lead/task ownership, assignment, CSRF, selected route payloads and malware scanning.

Priority gaps: attachment parent-scope and response-field tests; dedicated deal-scope and deal-document SQL-scope tests; generic native-field projection tests; wrong-agent tests across every lead-derived route; and full query/body/method negative contract coverage. The inspected test directory contains no dedicated `deal-scope-repository.test.mjs`; a new `crm-attachment-repository.test.mjs` now covers the selected agent/manager projection and deal-parent scope SQL.

Tests remain NOT_RUN. No CI, PostgreSQL, migration, browser or deployment acceptance was performed. Do not encode unresolved FIELD-02..05 or cross-uploader deletion policy into tests before owner approval.


### WP-0.3e attachment response-field minimization — 2026-12-12

**Status:** `SOURCE_FIXED / REGRESSION_TEST_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED`.

UI inspection confirmed that the deal attachment panel intentionally renders manager review note/status as actionable feedback, while it does not consume reviewer identity, reviewer timestamp, uploader identity or internal verification timestamp. Updated `crm-attachment-repository.mjs` so agents receive only the required fields; manager projection is unchanged. Added `crm-attachment-repository.test.mjs` for agent/manager projection, role denial and deal-parent scope SQL.

No test was run, no CI launched, no PostgreSQL/browser/migration/deployment acceptance performed. Property attachment read scope and cross-uploader deletion remain policy-dependent.


### WP-0.4h notifications UI → BFF → Event Core contract — 2026-12-12

**Status:** `SOURCE_CONTRACT_MATCHED / HTTP_AND_BFF_REGRESSION_TESTS_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED`.

Traced the exact Local Admin notification list and mark-read contract. UI consumes `notification_key`, `title`, `subject`, `message`, `read`, and `created_at`; mark-read sends only `notificationKey`. BFF route/method/query/CSRF behavior matches Event Core; Event Core validates query/body, applies request-integrity verification on writes, and passes the trusted principal to `notificationRepository` for both list and mark-read.

Added focused Event Core HTTP and BFF regression tests for principal propagation, response fields consumed by UI, strict query/body validation, CSRF rejection and method denial. Sources are authored but NOT_RUN. The notification repository's SQL predicates and its runtime wiring still require separate evidence; no claim is made here about complete notification isolation.

No CI, tests, PostgreSQL, migrations, browser acceptance or deployment were run. Continue WP-0.4 with the remaining exact response projections and repository scope; keep logout/session bootstrap and finance pagination/caveats open.

### WP-0.4i finance capped-list and report-caveat visibility — 2026-12-12

**Status:** `SOURCE_FIXED / STATIC_SOURCE_CHECKED / RUNTIME_NOT_VERIFIED`.

Static cross-check of the Local Admin caller, Event Core finance routes and read model confirmed hard caps with no UI offset/next-page controls: reconciliation queue 100; expenses and agent compensation up to 200; deal picker 200; payout history 200. The UI previously treated an empty first page as an empty queue and did not render the read model's `report.limitations`. Updated the finance panel to flag potentially incomplete capped lists, avoid a false “all reconciled” implication at the reconciliation cap, render report limitations and label commission basis as a current all-deals snapshot.

Changed source: `apps/local-admin/public/app.js` blob `1ba3ae38213b07dd5baf58a32bb1a7002498ea2d`; commit `ad8f827e682979a9eb653b24e86e1cd0565a1e0e`.

This does not implement pagination or total/hasMore metadata. FIN-READ-UI-02 remains open; safe search/selection of older deals is still required. No test was run, no CI/GitHub Actions launched, and no PostgreSQL, browser, migration or deployment acceptance was performed.

### WP-0.4j explicit logout/session revocation gap — 2026-12-12

**Status:** `SOURCE_GAP_CONFIRMED / IMPLEMENTATION_NOT_STARTED / RUNTIME_NOT_VERIFIED`.

A cross-layer source trace confirmed that browser auth UI has no sign-out control, BFF auth allowlist has no logout route, Event Core HTTP server mounts login/MFA only, and the auth runtime does not expose a logout handler. The underlying session store already provides `revokeCurrentSession` and the cookie module provides `serializeClearedSessionCookie`; these are not currently connected to an HTTP logout flow. Clearing the browser's in-memory CSRF token on session expiry is not server-side revocation.

Next implementation: add CSRF-protected logout through runtime → Event Core HTTP → BFF → auth UI; revoke only the current authenticated session, clear the HttpOnly cookie, clear in-memory CSRF state, and return to sign-in. Add focused tests for trusted principal/session binding, CSRF denial, revocation and cookie clearing. Keep open until browser acceptance confirms the old cookie cannot authenticate.

No code changed for this gap. No CI, tests, PostgreSQL, browser acceptance, migration or deployment was performed.


### WP-0.4k notification repository SQL scope and runtime composition — 2026-12-12

**Status:** `SOURCE_SCOPE_REVIEWED / RUNTIME_INJECTION_CONFIRMED / REGRESSION_TEST_AUTHORED_NOT_RUN / POSTGRESQL_NOT_VERIFIED`.

Inspected the full notification repository, its receipt schema and active runtime composition. Agent-specific query sources bind the trusted actor ID; manager-wide task-due, first-response and showing signals are enabled only by the manager-derived boolean parameter; manager task-status notifications are limited to agent-originated status changes. Receipt reads and writes are scoped by the trusted actor, and migration 030 defines the per-actor primary key. Runtime creates the repository from the canonical pool, injects it into the CRM HTTP handler and supplies KPI/operations collaborators.

Added `crm-notification-repository.test.mjs` covering agent/manager scope parameters, personal receipt ownership and invalid principal/limit rejection. Test blob: `a21b9f64bfa1fc7d689907203c9251d506cbd96d`. The test is authored but **NOT_RUN**. This is static source evidence only; SQL behavior, migration application and actual cross-user isolation remain **RUNTIME_NOT_VERIFIED**.

The mark-read command accepts a syntactically valid key without checking that it belongs to the actor's current derived inbox. The receipt is still keyed by authenticated actor, so this does not let one employee alter another employee's read state. Existence validation is recorded as optional abuse-hardening, not treated as a demonstrated authorization breach.

No CI, tests, PostgreSQL, migration apply, browser acceptance or deployment was run. WP-0.4 remains open for remaining response projections, session bootstrap/CSRF rehydration, logout implementation and browser acceptance; finance pagination/older-deal selection also remains open.


### WP-0.4l authenticated logout source implementation — 2026-12-12

**Status:** `SOURCE_WIRED_ACROSS_BROWSER_BFF_EVENT_CORE / REGRESSION_TESTS_AUTHORED_NOT_RUN / BROWSER_ACCEPTANCE_NOT_RUN`.

The earlier WP-0.4j source gap is superseded for implementation status: added `POST /api/auth/logout` across the Local Admin auth UI, Local Admin server/BFF allowlist, Event Core HTTP server and employee-login runtime. The handler resolves the trusted principal, requires the existing session-bound mutation verifier for a live session, revokes only the current session through `revokeCurrentSession`, and returns the host-only HttpOnly cookie-clearing header. Missing/expired sessions are handled idempotently by clearing the stale cookie; a live session with invalid CSRF is rejected without revocation. No caller-supplied actor or session ID is accepted.

Added regression coverage in `employee-logout-http.test.mjs`, `http-server.test.mjs` and Local Admin `event-core-auth-proxy.test.mjs`. All tests are authored but **NOT_RUN**. Source wiring is statically traced, not runtime-certified.

**Acceptance still required:** browser login → logout → verify the cookie is expired → replay the old cookie against an authenticated CRM endpoint and confirm 401. Also verify CSRF denial leaves the live session usable and a second logout is harmless. Until this is performed, logout is `SOURCE_WIRED / RUNTIME_NOT_VERIFIED / BROWSER_ACCEPTANCE_NOT_RUN`, not production-ready.

No CI, tests, PostgreSQL, migration apply, browser session replay or deployment was run. No migrations are required for logout; it reuses the existing session store and audit event path.


### WP-0.4m browser session restore and CSRF continuity — 2026-12-12

**Status:** `SOURCE_WIRED / STATIC_CONTRACT_ASSERTIONS_AUTHORED_NOT_RUN / BROWSER_ACCEPTANCE_NOT_RUN`.

Resolved the page-reload gap: the UI now stores the issued synchronizer token in a host-only, Secure, SameSite=Strict, JavaScript-readable `__Host-key_os_csrf` cookie (no Domain); the opaque session cookie remains HttpOnly. On reload, the UI validates the CSRF cookie format and calls existing authenticated `GET /api/crm/me`. Only a successful session-authenticated response restores the workspace and in-memory CSRF token. Missing/invalid/expired session clears the CSRF cookie and displays login. Logout clears the CSRF cookie after successful server-side revocation. No localStorage/sessionStorage is used.

This does not make the CSRF cookie an authentication credential: it is only accepted alongside the HttpOnly session cookie, and Event Core still checks the supplied header against the session's stored hash. Static/integration assertions are authored in `auth-proxy-mode.integration.test.mjs`, blob `4519b342e3271a878b2346e09ba1b9b1917ad497`, **NOT_RUN**. Browser acceptance still must test live-session reload, expired/revoked-session reload, logout, and old-cookie replay. Mark `RUNTIME_NOT_VERIFIED` until that acceptance is completed.

No CI, test runner, browser, PostgreSQL, migration apply or deployment was run. WP-0.4 remains open for remaining response projections, finance pagination/older-deal selection and full end-to-end browser acceptance.

### WP-0.4n finance register offset pagination — 2026-12-12

Closed the source implementation gap identified in WP-0.4i for capped finance lists. The read model now uses one-row lookahead and bounded offsets for the finance deal picker, unreconciled movement queue, expenses, agent-compensation rows and payout history. Returned items exclude the lookahead row and include collection-specific `hasMore` flags. Compensation rows and payout history advance independently through the existing combined endpoint.

Event Core `GET /api/crm/finance/deals` now validates unique `limit`/`offset` query keys and forwards bounded values. Local Admin BFF explicitly permits those keys. Finance UI tracks independent offsets/loading/hasMore state, appends pages, and exposes “load more” controls for each register and deal picker. No new endpoint, table, migration, per-deal finance detail route or unapproved finance capability was added.

Regression tests authored (NOT_RUN): read-model lookahead and pagination, Event Core route bounds/forwarding, BFF query allowlist/forwarding. A stale reconciliation assertion was updated to account for the lookahead row. No CI, test runner, PostgreSQL, migration apply, browser acceptance or deployment was run.

**Status:** `SOURCE_WIRED / CONTRACT_TESTS_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED / BROWSER_ACCEPTANCE_NOT_RUN`. This supersedes WP-0.4i's “pagination not implemented” statement for source status only. Remaining: execute tests when the CI restriction is lifted; browser acceptance for all five lists and older-deal selection; confirm no regressions under concurrent inserts and large real datasets. WP-0.4 overall remains open for remaining response projections and end-to-end acceptance.

### WP-0.4o contact and real-estate catalogue response projections — 2026-12-12

Completed static source trace for contact and property catalogue reads across UI → BFF → Event Core → repository.

Contact generic-record list/detail returns the fixed native projection `id,name,phone,email,created_at,updated_at`. Agent reads are restricted through currently assigned leads; manager generic-record reads use the active-manager agency scope. The contact-leads widget route uses the same role distinction, but its repository is capped at 100 rows and the UI displays a configured subset (default 10) without continuation. This is a bounded widget summary, not full history. A dedicated manager contact-detail route remains an owner UX/API decision.

Catalogue read routes are available to active agent/manager principals; create/update are manager-only. The BFF and Event Core query allowlists agree on `q,limit,offset,projectId,status`. The repository page read returns `items,total` from one read-only REPEATABLE READ snapshot. Developer phone/email are included in the repository projection and rendered by the UI for both roles. This is the known unresolved FIELD-05 business-contact visibility policy; no masking or access expansion was made. Project address and property/lot details remain ordinary catalogue data. The property picker displays individual lots, treats status as reference information and does not reserve/change developer inventory.

**Source defect repaired:** the catalogue `listPage()` implementation was truncated after its SQL `LIMIT`, and the standalone `count()` method was lost. Restored parameterized item query, same-snapshot count query, transaction completion/rollback/release, and standalone count method. Existing repository tests cover snapshot consistency and filter parity. Added contact-scope regression coverage for agent assignment scope, fixed projection and active-manager scope. All tests are authored/updated but NOT_RUN.

**Status:** `SOURCE_REPAIRED / STATIC_CONTRACT_AUDIT_COMPLETE_FOR_CONTACT_AND_CATALOG_READS / TESTS_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED / BROWSER_ACCEPTANCE_NOT_RUN`. Remaining: confirm FIELD-05 and dedicated manager contact-detail UX with owner; consider contact-leads widget pagination only if complete history is required; run tests and browser acceptance when CI/runtime restrictions are lifted. No CI, test runner, PostgreSQL, migration apply, browser or deployment was run.

### WP-0.4p — real-estate catalogue stale-response protection — 2026-12-12

Static UI audit found that `loadRealEstateCatalog()` had no request sequencing. Rapid kind/filter/page changes could allow an older, slower request to overwrite newer catalogue results, totals, selected record and loading/error state. The loader now increments a catalogue-local request sequence, snapshots kind/offset/limit/query/status/projectId at request start, checks ownership after the primary and dependent catalogue requests, and only the current request may commit data, report errors, or clear loading state. Requests are also ignored after the workspace leaves the catalogue tab.

Added `catalog-ui-request-sequence.test.mjs` static regression assertions for request snapshotting, stale-response guards and current-request-only cleanup. Test authored, NOT_RUN.

**Status:** `SOURCE_WIRED / STATIC_REGRESSION_TEST_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED / BROWSER_ACCEPTANCE_NOT_RUN`. No CI, test runner, browser, PostgreSQL, migration apply or deployment was run. WP-0.4 remains open for remaining request/response projections and end-to-end browser acceptance.

### WP-0.4q — lead-list stale-response protection — 2026-12-12

The same asynchronous race pattern was present in the primary lead list: rapid saved-view/group changes or page requests could allow an older response to replace a newer lead list and pagination state. `loadCrmLeads()` now uses a monotonically increasing request sequence, snapshots groupBy and offset at request start, and ignores a response unless it still owns the latest sequence. Added `lead-list-request-sequence.test.mjs` static regression assertions, NOT_RUN.

**Status:** `SOURCE_WIRED / STATIC_REGRESSION_TEST_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED`. No CI, test runner, browser, PostgreSQL, migration apply or deployment was run. Continue auditing other list loaders and their stale-response/error-state contracts.

### WP-0.4r — finance overview range request sequencing — 2026-12-12

Static UI audit found a race in the finance overview: changing the reporting range or refreshing while a prior request remained pending could allow the older response to replace the newer report/register pages and clear the newer request's loading state. Added a finance-local request sequence and current-workspace ownership check. Only the latest finance request may apply the six independently settled response groups, set an error, or clear loading/saving state. Added `finance-overview-request-sequence.test.mjs` static regression assertions, NOT_RUN.

**Status:** `SOURCE_WIRED / STATIC_REGRESSION_TEST_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED`. No CI, test runner, browser, PostgreSQL, migration apply or deployment was run. Continue auditing asynchronous loaders and stale-state behavior.


### WP-0.4s — showing edit property-picker close race

**Status:** `SOURCE_FIXED / STATIC_REGRESSION_ASSERTION_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED`.

Continued the WP-0.4 asynchronous UI request audit from the existing request-sequence work. Closing the calendar showing-edit modal now increments the property picker's request sequence before clearing its state. A property-search response already in flight is therefore stale and cannot repopulate or alter the closed picker; the loader's existing sequence guard also prevents stale loading/error cleanup. Added a focused static regression assertion to `apps/local-admin/tests/crm-ui-request-sequence.test.mjs`.

Commits: UI `be99a9fbf59008087b1d5907b2a84c0a8d3dc866`; regression assertion `09c68610ab3bd7f6399a6a577f4827e585ad3207`. Both files were re-read from the active branch after the commits. The test is authored but **NOT_RUN**. No GitHub Actions, test runner, browser, PostgreSQL, migration apply or deployment was run.


## 47.43 RC-0.3 — conditional Event Core auth/CRM server composition — 2026-12-12

The previous active-server gap is now addressed at source level. The existing HTTP server already had injection seams for login, logout and CRM; the active entrypoint now composes and injects those handlers conditionally rather than leaving the runtime factories disconnected.

**Implementation**
- Added `apps/event-core/server/src/employee-auth-config.mjs`. `KEY_OS_AUTH_ENABLED` is an explicit opt-in: unset or `false` preserves the old startup and leaves auth/CRM unmounted; invalid values fail startup.
- When enabled, the config requires explicit Argon2id resource parameters, PostgreSQL login rate-limit thresholds and a 32-byte-minimum HMAC secret, idle/absolute session expiry, exact HTTPS Origin allowlist and bounded login-body size. It selects no production security defaults.
- `server.mjs` now creates `createEmployeeLoginRuntime()` and `createFirstSliceCrmRuntime()` over the same canonical PostgreSQL pool, then injects login, logout and CRM handlers into `createKeyHttpServer()`.
- Trusted client identity uses only Node's socket `remoteAddress`; no forwarding header is read. Behind a reverse proxy the limiter therefore sees the proxy peer until a separately reviewed trusted-proxy resolver is implemented.
- MFA remains excluded from the first-slice runtime. The owner-approved policy is 12 Unicode code points minimum for every role and no MFA requirement.
- Updated `server-wiring.test.mjs`, added `employee-auth-config.test.mjs`, and reconciled the employee-auth status document and source comments.

**Current source SHAs**
- `server.mjs`: `04bd258849342d9d217c51efe3b3f39297c588bb`
- `employee-auth-config.mjs`: `de828298c0d9ddc9e11903a755b2190f5222cd5b`
- config test: `843a90b2abb82f60b3490b3c35a9cbda622d00ad`
- server-wiring test: `96794da5a6942547fadb6770f80ab49ba06a09f4`
- CRM runtime source comment: `1d906f6daec858048f0d3b739a3592ebab7d3708`
- login handler source comment: `ad97d597ce04a6e2d74f12be20b0190440155442`

**Verification boundary**
- The isolated `employee-auth-config.test.mjs` passed locally **4/4** against the exact committed source and test blobs (`employee-auth-config.mjs` `de828298c0d9ddc9e11903a755b2190f5222cd5b`; test `843a90b2abb82f60b3490b3c35a9cbda622d00ad`). Exact-blob `node --check` passed for `employee-auth-config.mjs` and `server.mjs` (`04bd258849342d9d217c51efe3b3f39297c588bb`).
- `server-wiring.test.mjs` and broader Event Core tests remain `AUTHORED_NOT_RUN`. No local test command, syntax check, GitHub Actions, database migration, server start, browser acceptance, deployment or real-data operation was performed.
- `KEY_OS_AUTH_ENABLED` must remain unset/false until Argon2 parameters are benchmarked and approved, rate/session values and secrets are provisioned, migration history is reconciled, activation/reset delivery is available, route × role × record authorization is accepted, and disposable-PostgreSQL plus actual HTTP/browser acceptance is complete.
- This closes the source-level gap “auth/CRM factories exist but the active server has no conditional composition path.” It does not certify operational readiness or close RC-0.3/WP-0.4. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 47.44 RC-0.3 — remove deferred MFA routes from the browser BFF — 2026-12-12

The owner-approved first-slice policy is password-only. The Event Core server composition already omitted MFA, but the Local Admin BFF still allowlisted three MFA endpoints and Local Admin still classified them as auth routes. This mismatch has been removed.

- `event-core-auth-proxy.mjs` now allowlists only `POST /api/auth/login` and `POST /api/auth/logout`.
- Local Admin `server.mjs` now forwards only those two auth routes; MFA paths do not enter the upstream proxy path.
- Proxy test now verifies password login preserves the HTTPS Origin rewrite and secure cookie, and that `POST /api/auth/mfa/verify` returns 404 without an upstream call.
- Removed the obsolete MFA challenge fixture from the login-service dependency test. Updated the first-manager bootstrap success message to the password-only policy; bootstrap itself remains disabled until the required common/compromised-password checker is selected and wired.

**Current source SHAs**
- BFF proxy: `33c6e948da7a404cd8b16139232a1fed413c3ff3`
- Local Admin server: `1b362c1522b86ecf837adac6486fe7994ada31a8`
- BFF proxy test: `60b4d9603c91fbde945b446341dbb91500f3cfb5`
- Login-service test: `5a1af4ddf14ec0ea61bf70f97a64682cff610906`
- First-manager bootstrap script: `958969590d53ba7a68f8f162cb8c991f859ddb35`

**Verification:** source re-fetched and static route/test changes inspected. The BFF proxy suite and login-service suite remain `AUTHORED_NOT_RUN`; no GitHub Actions were started. This does not implement activation/reset HTTP routes or select a password-compromise checker. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 47.45 RC-0.3 — privacy-preserving compromised-password screening for bootstrap — 2026-12-12

The first-manager bootstrap previously stopped unconditionally because its common/compromised-password checker was a hard-coded placeholder. Replaced that placeholder with a concrete Pwned Passwords range adapter and wired it into the local-only bootstrap command.

**Implementation**
- Added `apps/event-core/server/src/pwned-password-range-checker.mjs`.
- SHA-1 is calculated locally. The adapter sends only the first five hexadecimal characters to `api.pwnedpasswords.com/range/{prefix}`; the raw password and full digest are never sent. It requests padded responses, rejects redirects, bounds response size, validates every response line and uses a four-second abort timeout.
- The existing password policy still enforces 12 Unicode code points for all four roles. A compromised match, malformed response, HTTP error, network failure or timeout fails closed.
- `scripts/bootstrap-first-manager.mjs` now injects this checker into the existing password policy and into `bootstrapFirstManager`. The bootstrap remains local-only, interactive, requires explicit database confirmation, and does not open a DB connection before password collection/confirmation and policy validation.

**Source SHAs**
- Range checker: `4811ee6e0d4dff386f0bad35b38193030f693297`
- Range-checker tests: `520c4ca5fc9f6d50774ff0b4cb17070ec9ae68c4`
- Bootstrap script: `4db26d3fd7553334ad3fb6bc0663caa81ded15ce`

**Verification**
- Range-checker test suite: **4/4 passed** in an isolated Node test directory using the same implementation and test cases; `node --check` passed for the isolated checker source.
- This was not a full repository checkout/test run. The bootstrap integration, Argon2 native package, PostgreSQL transaction, actual Pwned Passwords network call and first-manager creation were not executed. No GitHub Actions or migrations were run.
- External dependency: bootstrap now requires outbound HTTPS access to `api.pwnedpasswords.com`; unavailable service intentionally blocks bootstrap. This provider choice is recorded for owner review before production use.

This removes the unconditional checker placeholder from the local bootstrap path, but does not implement employee activation/reset delivery or admin-issued token HTTP routes. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 47.46 RC-0.3 — public activation and password-reset HTTP handler boundary — 2026-12-12

Added framework-neutral public completion handlers for:
- `POST /api/auth/activate`
- `POST /api/auth/password-reset`

The handler accepts exactly `{ token, password }`, validates exact HTTPS Origin allowlist membership, JSON content type, request ID, body byte count and UTF-8 password byte ceiling. It requires a host-supplied rate-limit function before invoking the repository. It returns generic invalid/expired-link errors, never returns account details, and applies `no-store`, `no-referrer`, and `nosniff` response headers. Repository calls use the existing one-time-token transaction methods, which store token hashes, consume tokens once, update the Argon2id credential and revoke active sessions.

**Source**
- `apps/event-core/server/src/employee-credential-public-http.mjs`: `0eea24fa161a8837bc58fabf8a3c15a0999dfc34`
- `apps/event-core/server/tests/employee-credential-public-http.test.mjs`: `d1402cca4f3eff9307e5ce629de4f6d581fffbd3`

**Verification**
- Six focused handler tests passed in an isolated Node test directory; syntax check passed for the isolated handler source.
- The full repository test suite and live HTTP server were not run. No migrations, GitHub Actions, or deployments were run.

**Not mounted / remaining blockers**
- The new handler is deliberately not wired into `http-server.mjs`. Its required rate-limit dependency has no approved distributed implementation yet.
- Manager-authorized token issuance still needs a delivery adapter and verified recipient-address policy. No email/SMS provider was selected or configured. Raw tokens must never be returned to a browser or logged.
- Server composition must wire the credential repository and role/action policies only after the above dependencies and runtime configuration are approved.
- Consequently employee activation/reset is not end-to-end usable, and release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 47.47 RC-0.3 — manager-issued activation/reset links and optional HTTP dispatch — 2026-12-12

Added the manager/admin token-issuance path and a vendor-neutral email delivery boundary.

**Implementation**
- `apps/event-core/server/src/employee-credential-issue-http.mjs`: authenticated manager/admin issuance handler for activation and password-reset links. It resolves the server-side principal, verifies session-bound mutation integrity, checks named action permission, applies a mandatory injected rate limiter, issues a short-lived one-time token and delivers it only through the server-side delivery adapter. The browser receives only `{ ok: true }`; the token is never returned.
- Delivery failure triggers a repository operation that revokes the exact newly issued token, scoped to the issuing actor, target user and purpose.
- `apps/event-core/server/src/credential-link-email-delivery.mjs`: vendor-neutral email adapter. It resolves the recipient from a server-side user lookup and passes a text-only message to a host-owned provider. The one-time token is placed in the URL fragment (not query/path), keeping it out of HTTP request paths and Referer headers.
- Added first-slice action permissions for manager/admin activation and password-reset issuance.
- `http-server.mjs` now supports optional dispatch for issuance and completion handlers, with zero-byte issuance requests and a bounded JSON completion body. These handlers remain optional and are not mounted by the active server composition.

**Focused tests authored**
- `tests/employee-credential-issue-http.test.mjs`
- `tests/credential-link-email-delivery.test.mjs`

These tests have not been executed. No claim of passing integration or live provider acceptance is made.

**Still not end-to-end / release blockers**
- No email provider is selected or configured. The adapter requires an owner-supplied provider `sendEmail` implementation and canonical user-email lookup. No provider credentials or recipient data are stored in this repository.
- The issuance handler requires a distributed rate limiter; no implementation has been provisioned for credential issuance.
- The active `server.mjs` does not yet compose the credential runtime, delivery adapter or lifecycle handlers. No activation/reset endpoint is currently live.
- The activation/reset frontend screens must read the token from the URL fragment and submit it in the JSON body; the existing frontend has not been changed in this slice.
- The new code has not had a full Node test run, real email send, real PostgreSQL transaction, or HTTP/browser acceptance.

MFA remains deferred. Password minimum remains 12 characters for every role. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 47.48 WP-0.4 — password-only authentication UI and BFF lifecycle routing — 2026-12-12

Aligned the existing Local Admin authentication surface with the owner-approved first slice: password-only, minimum 12 characters for every role, MFA deferred.

**Frontend**
- Removed the obsolete TOTP enrollment and verification panels and all MFA calls from `public/auth-ui.js`.
- Login now expects a direct successful password-auth response; it does not accept or initiate an MFA challenge.
- Added activation/password-reset form handling. The page reads the one-time token from the URL fragment, immediately removes the fragment from browser history/address bar, keeps the token only in page memory, and submits it in the JSON body. No localStorage/sessionStorage persistence.
- Preserved the existing auth card and application shell; no CRM layout redesign.
- Local Admin serves `/activate` and `/password-reset` through the existing index page.

**BFF and Event Core HTTP**
- BFF allowlist now includes public activation/reset completion and manager/admin activation/reset issuance routes. Issuance requires session cookie + CSRF; public completion does not require an existing session.
- Event Core HTTP server has optional dispatch for completion and issuance handlers, with bounded JSON request bodies.
- Removed the dormant MFA route dispatch and MFA handler dependency from the Event Core HTTP server itself. MFA remains unavailable in this slice.

**Verification status**
- Confirmed by fetching the saved branch blobs that the updated auth UI, index markup, Local Admin BFF proxy and Local Admin server contain no MFA/TOTP references. This is a source inspection, not browser acceptance.
- BFF route tests were added/extended but have not been executed. No browser run, full Node suite, real email send, live HTTP server, database transaction, migration, GitHub Actions or deployment was performed.
- Activation/reset endpoints remain unavailable in runtime until server composition supplies the credential repository, approved distributed rate limiter, and configured email provider. The frontend and route plumbing are ready to connect, not yet live.


## 47.49 RC-0.3 — credential completion runtime composed over canonical auth/session runtime — 2026-12-12

The activation/reset completion path is now composed in Event Core when `KEY_OS_AUTH_ENABLED=true`:

- `createEmployeeCredentialRuntime` uses the same canonical PostgreSQL pool and explicit Argon2id parameters as login.
- Repository authorization policies adapt to the canonical first-slice action authorizer. Provision/deactivate are admin-only; activation/reset link issuance actions are manager/admin.
- The Pwned Passwords range checker is wired into the credential password policy for both activation and reset; provider/network errors fail closed.
- The public completion handler is mounted only inside the same explicit auth opt-in. It uses the existing PostgreSQL login limiter with a SHA-256 token-derived synthetic subject and trusted socket peer. It never trusts forwarding headers.
- Required explicit settings added: `AUTH_CREDENTIAL_COMPLETION_MAX_BODY_BYTES` and `AUTH_CREDENTIAL_TOKEN_TTL_SECONDS`. The latter prepares the issuance boundary; no token issuance endpoint is mounted yet.
- Event Core completion routes are dispatched by the HTTP server and proxied through Local Admin BFF.

**Not complete:** email provider selection/configuration, recipient lookup adapter in the live server composition, issuance handler composition, and distributed rate limiting for manager issuance. Therefore no manager can yet issue a working email link from the running app. Completion endpoints are wired but cannot be used end-to-end until a valid one-time token is delivered. Browser acceptance and full Node tests remain unrun.


## 47.50 RC-0.3 — manager credential issuance and mail-relay contract — 2026-12-12

The manager-issued activation/reset path is now implemented through the server boundary, with delivery explicitly gated by deployment configuration:

- Event Core conditionally composes `createEmployeeCredentialIssueHttpHandler` only when all three mail-relay settings are present: `AUTH_CREDENTIAL_MAIL_RELAY_URL`, `AUTH_CREDENTIAL_MAIL_RELAY_TOKEN`, and `AUTH_PUBLIC_APP_ORIGIN`. Partial configuration fails closed; with no relay configuration, the issue handler remains unmounted and the HTTP boundary returns an explicit 503 `credential_delivery_unavailable`, while password login and public completion composition can still be enabled.
- The mail adapter is provider-neutral and sends one JSON request to an explicitly configured HTTPS relay using a bearer token, redirect rejection, no-store, and an 8-second timeout. The relay contract is `{to, subject, text}`; it does not select or claim a vendor integration.
- The credential repository resolves the target employee email inside the token-issuance transaction and returns it only to the server-side issue handler. Missing email blocks issuance. The raw token remains transient and is delivered only to the relay; the DB stores the SHA-256 token digest. The email link places the token in the URL fragment, not a query string, so it is not sent in the initial HTTP request.
- Manager employee access panel added to the authenticated CRM header. It lists existing active agents and selects activation versus reset using the employee credential's `activated_at` state. Actions are CSRF-protected BFF POSTs; no token is returned to the browser.
- Both public completion and manager issuance rate-limit subjects now use the login limiter's accepted username format with a bounded token/target-derived synthetic subject and trusted socket peer. This corrects the earlier completion composition, where a full 64-character hex digest did not satisfy the limiter's username contract and would have been rejected.

**Remaining external dependency / acceptance:** no relay provider or endpoint has been selected/configured in this repository. A deployment owner must provision a trusted HTTPS mail relay implementing the documented JSON contract and supply its endpoint, bearer secret and public app origin. The application cannot send a real email until that is done. No real mail send, browser acceptance, live PostgreSQL run, full Node test suite, migration, GitHub Actions or deployment was performed. Focused tests were added/updated but not executed.


## 47.51 Credential route fail-closed behavior — 2026-12-12

A follow-up consistency correction was applied to the HTTP server: when the manager credential issuance handler is not composed (the normal state until the three mail-relay settings are explicitly supplied), activation-link and password-reset-link issue routes now return the same generic `404 not_found` as other unmounted auth routes. They no longer disclose relay availability with a `503`. A focused HTTP-server test was added for this disabled state. This is a route-hardening correction; it does not change the provider/owner dependency or constitute runtime acceptance.

The public credential completion page is already present in the existing Local Admin `index.html` + `auth-ui.js`: `/activate#token=...` and `/password-reset#token=...` read the fragment token, immediately remove it from browser history, enforce matching passwords and the 12-character minimum, and POST to the public completion endpoints. The manager UI added in §47.50 uses the existing manager-only `/api/crm/agents` feed, which now includes `activated_at`; its buttons call the BFF allowlisted protected issue routes.

Focused tests added/updated in this continuation: disabled issuance route returns 404; actual HTTP server dispatches bounded issuance requests; mail relay validates HTTPS configuration and delivery contract; manager issuance passes the resolved email only to server-side delivery; directory query includes activation state; UI contract checks manager actions. These tests remain authored but not executed. No GitHub Actions were run.

## 47.52 Credential email origin consistency — 2026-12-12

The fail-closed auth config now requires `AUTH_PUBLIC_APP_ORIGIN` to be an exact member of `AUTH_ALLOWED_ORIGINS` whenever the mail relay is configured. This prevents a relay from sending activation/reset links to an origin that the public completion handler would reject. A configuration test covers an out-of-allowlist origin. The setting remains optional as a complete three-value relay unit; partial configuration or a mismatched public origin prevents auth startup rather than silently enabling unusable credential delivery. Test added, not executed.

## 47.53 Runtime configuration and relay resource handling — 2026-12-12

The Event Core server `.env.example` now documents the opt-in employee-auth configuration as commented values, including the mandatory Argon2, PostgreSQL limiter, session, origin, body-size and token-TTL settings. It also documents the optional mail-relay trio and its exact JSON contract; the public origin must be included verbatim in `AUTH_ALLOWED_ORIGINS`. No example secret is a live credential and the feature remains disabled by default.

The provider-neutral mail relay now explicitly cancels/discards unused response bodies on both success and failure. The app does not parse provider response content or expose it to clients. Relay tests now assert body disposal. The manager issuance test expiry fixture was changed from a fixed calendar date to a relative future timestamp, avoiding a test that would silently begin failing after the fixture date. These focused tests are authored but not executed.

## 47.54 BFF-forwarded Origin deployment invariant — 2026-12-12

The Local Admin auth proxy deliberately replaces the browser's loopback Origin with the exact configured `KEY_EVENT_CORE_ORIGIN` before forwarding to Event Core. Therefore a deployment enabling auth must include that exact HTTPS origin in Event Core's `AUTH_ALLOWED_ORIGINS`, in addition to `AUTH_PUBLIC_APP_ORIGIN` (which must also be allowed when the relay is configured). The Event Core `.env.example` now calls out this cross-process requirement. This is a deployment configuration prerequisite; no cross-process env consistency can be proven by the Event Core config parser alone.

## 47.55 WP-0.4 — prevent stale object-history restoration after workspace navigation — 2026-12-12

Static UI request-sequence review found a stale continuation in the initial authenticated workspace bootstrap. When a deep-linked object workspace was loading, the user could navigate to another workspace/object/record before the request completed. The nested object loader already suppressed its own stale response, but the outer bootstrap then unconditionally restored the earlier history snapshot and could overwrite the newer record-browser selection.

**Implementation**
- After awaiting the initial object collection load, the bootstrap now re-reads the current object URL state.
- It stops the old continuation unless the active workspace is still `objects`, the record browser still targets the originally requested object, and both the current URL object key and record ID still match the captured route.
- Only a still-current bootstrap may restore the captured object history state or issue the follow-up deep-linked record load.
- Added a focused static regression assertion to `apps/local-admin/tests/crm-ui-request-sequence.test.mjs`.

**Source commits**
- UI fix: `f774b5e6d17f60042ee58e37d56358866f2cda2e`
- Regression assertion: `f14fd322629859329037410e86e4fc559b8c1068`

**Verification**
- Both updated files were re-fetched from the active branch after the commits; the guard and regression assertion are present.
- Regression test is `AUTHORED_NOT_RUN`. No local test command, syntax check, GitHub Actions, browser, PostgreSQL, migration, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; this closes one source-level stale-UI continuation only and does not complete WP-0.4 or RC-0.3.

## 47.56 WP-0.4 — prevent stale related-object navigation from overriding a newer CRM selection — 2026-12-12

A further asynchronous continuation was identified in `openCrmRelatedObject`. The function awaited the target object's collection load and then unconditionally opened the related record. If another object navigation, workspace transition, or record selection superseded that operation while the collection request was pending, the old continuation could reopen the stale related record.

**Implementation**
- `loadCrmObjectRecords` now returns its load sequence and the selected record ID produced by that collection load.
- `openCrmRelatedObject` now uses a monotonic open sequence and, after the await, verifies that the related-object operation is still newest, its collection sequence remains current, the workspace and object are unchanged, and the selected record still matches the collection result.
- The requested related record is opened only after all guards pass.
- Added a focused static regression test for stale collection loads and intervening record selection.

**Source commits**
- UI fix: `121817a884bd5f018e465adc06ba0eb42d8ca251`
- Regression assertion: `efa1f261ad08983fa42a23c4bcee1d1ca741e5f4`

**Verification**
- Updated application and test files were re-fetched from the active branch; the return value, guards and regression assertion are present.
- Regression test is `AUTHORED_NOT_RUN`. No local test command, syntax check, GitHub Actions, browser, PostgreSQL, migration, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; this closes one additional source-level stale-navigation continuation only and does not complete WP-0.4 or RC-0.3.

## 47.57 WP-0.4 — prevent stale browser-history object restoration after a newer CRM route — 2026-12-12

Static review of the CRM `popstate` handler found that its object-route continuation restored the captured history snapshot after awaiting `loadCrmObjectRecords` without confirming that the browser was still on that route. A later navigation could therefore be overwritten by an older history continuation; the old continuation could also surface an obsolete error.

**Implementation**
- The popstate continuation now checks the returned collection load sequence, active workspace, object key, selected record, and current URL route (including record ID) before restoring history state.
- It re-checks route and load sequence after history restoration before opening a deep-linked record.
- Its error handler only publishes an error while the original object route remains active.
- Added a focused static regression test for stale popstate object restoration.

**Source commits**
- UI fix: `67681d024654ec20396a1a49a0c1f249ff0ab122`
- Regression assertion: `1c37c191819110af9618f69c40292875b2200cf0`

**Verification**
- Updated application and test files were re-fetched from the active branch; route guards and the regression assertion are present.
- Regression test is `AUTHORED_NOT_RUN`. No local test command, syntax check, GitHub Actions, browser, PostgreSQL, migration, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; this closes one additional source-level stale-history continuation only and does not complete WP-0.4 or RC-0.3.

## 47.58 WP-0.4 — handle rejected record-widget refresh requests — 2026-12-12

Static review found that `refreshKeyOsRecordWidget` awaited the widget data-source loader without a rejection handler. A rejected request could escape as an unhandled promise rejection and leave the widget's visible state stuck at `loading`.

**Implementation**
- The refresh now catches rejected data-source loads and, if the record/widget request is still current, publishes a widget-local `error` state with the failure message.
- Stale failures remain ignored using the existing record/object/widget sequence guard.
- The lifecycle loading indicator is cleared on either fulfilled or rejected current requests.
- Added a focused static regression assertion.

**Source commits**
- UI fix: `b351d9f3972bc7a8b2ebbcdbf5ce6fb4b636cbb5`
- Regression assertion: `c196ba6fefb4b2510bfd33bba7c6da6d439fc02f`

**Verification**
- Application and test files are re-fetched from the active branch after the commits; the catch path and regression assertion are present.
- Regression test is `AUTHORED_NOT_RUN`. No local test command, syntax check, GitHub Actions, browser, PostgreSQL, migration, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; this closes one widget-refresh failure-handling gap only and does not complete WP-0.4 or RC-0.3.


## 47.59 WP-0.4 — prevent stale saved-view completion from overriding a newer CRM route — 2026-12-12

Static UI request-sequence review found that `saveCrmObjectView` applied its response unconditionally after awaiting the saved-view API. If the user navigated to another object while the save was pending, the old continuation could write the saved view into the shared record-browser state and rewrite the URL for the newer object. A view selection changed during the same-object request could also be overwritten by the older save completion.

**Implementation**
- Added a monotonic saved-view save sequence and a post-await guard requiring the same current save, the objects workspace, and the original object key.
- Stale completions and stale errors no longer mutate or report against the newer route.
- The response still refreshes the saved-view collection when its object route remains current, but it changes the selected view and URL only if the user has not changed the selection since the save began.
- Added a focused static regression assertion covering route guards and selection preservation.

**Source commits**
- UI fix: `636bb22375ced88228be0251ef25512953196fc2`
- Regression assertion: `1ab01de85bf97c3e32ef4a4c1c0f0a3e0f01ad8f`

**Verification**
- Re-fetch verification is recorded after the documentation commit below; source presence is not runtime acceptance.
- Regression test is `AUTHORED_NOT_RUN`. No local test command, syntax check, GitHub Actions, browser, PostgreSQL, migration, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; this closes one source-level stale saved-view continuation only and does not complete WP-0.4 or RC-0.3.


## 47.60 WP-0.4 — ignore stale widget-configuration save completions — 2026-12-12

Static CRM UI review found that the delegated widget-config `PUT` handler applied successful responses and conflict/error state without checking whether the user was still viewing the same object and record. A delayed response could therefore overwrite the currently visible record-browser widget configuration after navigation.

**Implementation**
- Capture the original object key and selected record ID before sending the write.
- Add a monotonically increasing save sequence per widget instance.
- Apply successful config/version updates only while the same object workspace, object key, record ID, and latest instance save remain active.
- Ignore stale conflict and error responses under the same guard.
- Preserve the existing unapproved-write gate for widget configuration; this change does not enable writes or alter authorization policy.
- Add a focused static regression assertion for stale success, conflict, and error handling.

**Source commits**
- UI fix: `0a30b4e139840f2c3fbc507027032aef748d8fe3`
- Regression assertion: `4a11374a6ee2f80583af3e43edbeaf6cec947cfb`

**Verification**
- Re-fetch verification is recorded after the documentation commit below; source presence is not runtime acceptance.
- Regression test is `AUTHORED_NOT_RUN`. No local test command, syntax check, GitHub Actions, browser, PostgreSQL, migration, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


## 47.61 WP-0.4 — ignore stale widget-configuration reload completions — 2026-12-12

Static review of the widget `reload-config` action found that its asynchronous GET response unconditionally replaced the widget configuration and version in the shared record-browser state. A response arriving after record navigation or after a newer reload could therefore overwrite the currently relevant widget state. Its error toast could also surface in the wrong record context.

**Implementation**
- Capture the original object key and selected record ID before starting the reload.
- Add a monotonically increasing load sequence per widget instance, so only the newest reload can apply.
- Guard successful configuration/version updates, error notifications, and button re-enablement against the current workspace, object, record, and request sequence.
- Add a focused static regression assertion covering stale success, stale error, and overlapping reload behavior.

**Source commits**
- UI fix: `4f5b1cb71240e4b6938e3c5f28b2f2856c831830`
- Regression assertion: `9479cc729d028e17a24f99eb7061145ba28ffff1`

**Verification**
- Re-fetch verification is recorded after the documentation commit below; source presence is not runtime acceptance.
- Regression test is `AUTHORED_NOT_RUN`. No local test command, syntax check, GitHub Actions, browser, PostgreSQL, migration, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


## 47.62 WP-0.4 — protect page-layout save and reload from stale completions — 2026-12-12

Static inspection found that the manager page-layout `reload-latest` and `save` actions applied asynchronous responses without checking whether the user had navigated to another object or started a newer layout request. Reload could also discard draft edits made while its request was pending; save could clear a draft that had changed during the request.

**Implementation**
- Use one monotonically increasing request sequence shared by page-layout save and reload, preventing an older operation from overwriting a newer operation of either type.
- Guard response and error handling against the active CRM objects workspace, original object key, and latest request sequence.
- Reload additionally verifies that the draft has not changed since reload began.
- Save sends a snapshot of the draft and only clears edit state if the current draft still matches that snapshot; edits made while saving remain in place.
- Added focused static regression coverage for route changes, overlapping requests, draft edits, and stale failures.

**Source commits**
- UI fix: `319a0a42deafe36346f9f57aa2f076e12a5ebced`
- Shared request-sequence refinement: `00a84abad2ff5353619a5c53e91c2a0f4d86f891`
- Regression assertions: `dc370e879b721b20d1ca4bd5dbdae25e426d8a30`

**Verification**
- Regression tests are `AUTHORED_NOT_RUN`; no local tests, syntax check, GitHub Actions, browser, PostgreSQL, migration, server start or deployment was run.
- GitHub re-fetch verification is performed after this documentation commit. Code presence is not runtime acceptance.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


## 47.63 WP-0.4 — clear deal lifecycle loading after record-load failure — 2026-12-12

Static inspection of `loadCrmObjectRecord` found that opening a deal sets `lifecycleLoading=true`, but a rejected record/detail or subsequent widget bootstrap request entered the catch branch without clearing that flag. The page could therefore retain a permanent lifecycle loading indicator despite already displaying a record-load error.

**Implementation**
- In the current-request catch branch, clear `state.lifecycleLoading` together with setting the record error and clearing the failed detail.
- Preserve the existing stale-request guard: an obsolete request still cannot change the active record's loading state.
- Add a focused static regression assertion for the deal loading initialization and failure cleanup.

**Source commits**
- UI fix: `7a520f89d70042fa3d9cff73df4f4ee76c1bdc9e`
- Regression assertion: `a70ee55723eb7b70ff20ea24ad775c62a383ae5d`

**Verification**
- GitHub re-fetch verification is performed after this documentation commit. Static source checks are not runtime acceptance.
- Regression test is `AUTHORED_NOT_RUN`. No local tests, syntax check, GitHub Actions, browser, PostgreSQL, migration, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


## 47.64 WP-0.4 — reject empty CRM record-detail responses — 2026-12-12

Static inspection of `loadCrmObjectRecord` found that a successful HTTP response with a missing or non-object `item` was silently accepted as `state.detail=null`. The loader then continued bootstrapping attachments, layout, widgets, and related sources as though a valid record had been loaded, leaving the UI without a meaningful record-level error.

**Implementation**
- Validate the response item immediately after the current-request guard.
- Treat a missing or non-object item as an unavailable record and route it through the existing guarded error path.
- Preserve the existing stale-request behavior and deal lifecycle loading cleanup.
- Add a focused static regression assertion for response validation and the guarded error state.

**Source commits**
- UI fix: `15f6f6164b32fd483ece36e2a3760ca43449193a`
- Regression assertion: `716b5ff96e7444a72d5d1d1cd965ae65483ae371`

**Verification**
- GitHub re-fetch verification is performed after this documentation commit. Static source checks are not runtime acceptance.
- Regression test is `AUTHORED_NOT_RUN`. No local tests, syntax check, GitHub Actions, browser, PostgreSQL, migration, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.

 
### WP-0.4t — route-bound authenticated workspace bootstrap

Static UI review found that the outer authenticated workspace bootstrap could continue after browser navigation superseded its original route. Nested list/detail loaders already had request-sequence guards, but the outer bootstrap could still apply late lead/agent/task/metadata state or publish an obsolete error.

Source correction on the active feature branch:
- Capture the browser URL before the initial identity request and check it after each awaited bootstrap stage.
- Reset the captured route after intentional history/URL restoration.
- Guard both success and rejection of the deep-linked lead lookup, and guard subsequent metadata, object collection, analytics, finance and catalogue loads.
- Suppress obsolete bootstrap errors while retaining the existing nested request guards.
- No API, permission, write-gate or Event Core server-composition behavior changed.

Evidence:
- app.js commit 8af8c977d84095be7253ac6921687c6d338d2743.
- crm-ui-request-sequence.test.mjs commit 91bfc233a5fe90bec13adcf83d21d2c22e16b960.

Status: SOURCE_PRESENT / STATICALLY_REFETCHED / REGRESSION_TEST_AUTHORED_NOT_RUN. No test command, syntax check, Actions, browser, server, database, migration or deployment was run. This closes one stale-bootstrap continuation only; WP-0.4 and RC-0.3 remain open, and product remains INTERNAL_ONLY / NOT_RELEASE_READY.

 
### WP-0.4u — BFF proxy source-integrity restoration

The active feature branch contained a corrupted Local Admin BFF proxy file: repeated createEventCoreAuthProxy declarations and route fragments interleaved with function bodies (1,425,409 bytes / 20,610 lines; 84 export declarations). Restored the validated single-definition proxy implementation, then reapplied the feature-branch contract additions required by existing regression coverage: activation/password-reset public completion, employee provisioning and credential issuance protected by session+CSRF, assignment GET/POST, attachment upload-intent/completion. MFA and unapproved attachment/automation mutations remain blocked.

Evidence: source commit ede5351f6ed2c532cd5ca3f812c18d3e634612c5; blob d1a4bb71cc8c13d71c1550f00c5ebbb5640e1989. Re-fetched source is 18,960 bytes / 268 lines with one proxy export, one CRM route table and 79 explicit route entries. Existing proxy regression tests were preserved.

Status: SOURCE_RESTORED / STRUCTURALLY_REFETCHED / TESTS_NOT_RUN. No runtime, syntax, Actions, browser, database, migration or deployment verification performed. WP-0.4 and RC-0.3 remain open; INTERNAL_ONLY / NOT_RELEASE_READY.

 
### WP-0.4v — authenticated UI/BFF/Event Core contract reconciliation

Static source mapping confirms: UI crmRequest attaches CSRF to every non-GET and same-origin credentials; Local Admin routes auth/CRM through the BFF in proxy mode; BFF applies exact path/method/query allowlists, cookie/CSRF checks, canonical raw-path checks and body limits; Event Core mounts CRM only with validated employee-auth configuration and composes the first-slice repositories through createCrmHttpHandler. Lead assignment is explicitly mapped by crm-http through the trusted runtime; stale comments claiming it was not wired to HTTP have been corrected (commit 7cc1d35d862891d0c54b5e19c5dc8ed01f3c9ab6).

Unapproved writes (automation, saved views, attachment review/delete, catalog and other gated operations) remain blocked. Existing proxy unit tests and Local Admin HTTP integration tests are authored, but the latter uses a stub upstream and does not prove a real Event Core/PostgreSQL E2E path.

Remaining gate: real Local Admin BFF → Event Core HTTP → disposable PostgreSQL acceptance under validated auth configuration. NOT_RUN. No tests, syntax checks, Actions, browser, server, DB, migration or deployment executed. WP-0.4 and RC-0.3 remain open; INTERNAL_ONLY / NOT_RELEASE_READY.

 
### WP-0.4w — Local Admin ↔ Event Core HTTP bridge contract test

Added apps/local-admin/tests/event-core-bff-http-contract.test.mjs (commit 07f724c287d0615c15bb047a4fe84d70f040a19f). It starts the actual Event Core createKeyHttpServer plus Local Admin in proxy mode, with deterministic login/CRM handler doubles. It covers session-cookie forwarding, Origin replacement, JSON preservation, CSRF rejection before upstream forwarding and the cross-server HTTP response contract. It is intentionally not a PostgreSQL/domain-runtime acceptance test.

Source re-fetched and statically inspected; test NOT_RUN. The existing Local Admin package test glob includes it. No syntax/test/Actions/browser/server/database/migration/deployment command was executed. Real PostgreSQL-backed E2E remains open; WP-0.4 and RC-0.3 remain open; INTERNAL_ONLY / NOT_RELEASE_READY.


### WP-0.4ay — isolate legacy commission-refund history from commission accounting — 2026-12-12

The CFO prototype's adapter correctly keeps historical `commission_refund` rows readable, but the kernel still mixed those rows into commission-ledger exception classification and deal/agent currency checks. That could make a legacy row appear as an unallocated commission receipt or block a valid commission calculation despite not changing the earned commission.

**Implementation**
- Historical `commission_refund` rows remain accepted for reading only; this does not authorize new writes or revive the retired movement type.
- Cash summary continues to count a reconciled legacy refund as a historical cash outflow, because it is a recorded movement, and now exposes its amount and count separately.
- Deal commission receivable and received totals are calculated only from `commission_receipt` rows. Legacy refund rows are returned separately and do not create an unallocated-commission exception.
- Agent compensation currency validation now checks commission receipts only; a legacy refund row cannot change earned commission or block the calculation.
- CFO view model and status panel explicitly disclose the count and amount of archived legacy refund movements.
- Added focused kernel and view-model regression tests for historical cash visibility, non-netting, non-misclassification and compensation isolation.

**Source commits**
- Kernel: `7c6fd8081dedf4b3a9772b8e16e0f1e838e56ca2`
- View model: `1a6d73448996660e2fb76cf16b21e7a85c88fc6e`
- CFO UI: `db85dc4590b31688e86049d2ddc16d0dc097e2d8`
- Kernel regression tests: `d5372069fb023e676e95dc87597699cea51b7d18`
- View-model regression tests: `aa6c84d6e123ee6d50d2f3bad4b71dd858d54bcb`

**Verification**
- All five changed files were re-fetched from the active branch after the commits; the new fields, calculations, UI disclosure and regression assertions are present.
- Tests are `AUTHORED / NOT_RUN`. No local test command, syntax check, GitHub Actions, PostgreSQL, browser, migration apply, server start or deployment was run.
- No historical rows, schema or migrations were changed. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


### WP-0.4az — expose the complete reconciled cash-flow breakdown — 2026-12-12

The CFO status panel previously showed commission receipts, agent payouts, expense payments and net movement, but omitted tax payments, owner distributions, other inflows/outflows and the amount of internal transfers excluded from net cash movement. The kernel calculated most of these components, but the view model/UI did not expose them consistently.

**Implementation**
- Cash summary and view model now expose other inflows, other outflows, tax payments, owner distributions, internal transfers excluded from net movement, and opening balance.
- CFO status panel displays each component separately, alongside agent payouts, expense payments, net movement and closing balance.
- Internal transfers remain visible as a separate informational amount and are not counted as income or expense in net cash movement.
- Added kernel and view-model regression assertions for the full cash-flow breakdown.

**Source commits**
- Kernel: `6e670d6f3070f560aa2ba107aa36b8c4abc9b4ee`
- View model: `a4ca0e1080196875f0e119037b722f7f00d77f9e`
- CFO UI: `4f81189665ea44b0662e668c70eabdc51de1d093`
- Kernel regression tests: `b90b6a3e7b12c07b630448c0bb47601d458f2785`
- View-model regression tests: `0f425c3d2d88355d33774186b66128bd73dfe9be`

**Verification**
- Tests are `AUTHORED / NOT_RUN`. No local test command, syntax check, GitHub Actions, PostgreSQL, browser, migration apply, server start or deployment was run.
- Source changes are limited to the CFO calculation/view-model/presentation and focused tests. No financial records or database schema were changed.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


### WP-0.4ba — prevent false zero-payable status for cross-month commission receipts — 2026-12-12

A focused review of the monthly agent-compensation kernel found an ambiguous case: a deal's full confirmed commission could be received in multiple months, while each monthly calculation considered only that month's receipts. The deal was neither eligible for a monthly allocation nor necessarily marked for review; a month could therefore look `calculated` with zero payable despite the missing allocation policy.

**Implementation**
- When lifetime reconciled receipts equal the confirmed commission basis but those receipts span more than one calendar month, monthly agent compensation now returns `review_required`.
- The review reason explicitly states that a monthly allocation policy is required.
- The calculation does not invent a split, move receipt dates, rewrite prior months, or create/alter a financial movement.
- Fully received commissions whose receipts all fall within one month retain the existing tier/rate calculation.
- Added regression coverage for both sides of the boundary: cross-month receipts require review; same-month partial receipts that sum to the confirmed amount remain eligible.

**Source commits**
- Kernel: `3c0fc58dcc6eb3e83e93848fa064f57dcad7601b`
- Kernel regression tests: `a22b23d3f6dc98cbec67b2cb418d9d8d5e1b477f`

**Verification**
- Tests are `AUTHORED / NOT_RUN`. No local test command, syntax check, GitHub Actions, PostgreSQL, browser, migration apply, server start or deployment was run.
- No historical financial movements or database schema were changed.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


### WP-0.4bb — add an as-of cumulative agent compensation balance — 2026-12-12

The monthly compensation kernel correctly attributes an agent payout to its declared `compensationMonth`, but there was no dedicated cumulative balance function to present accruals and later actual payments together over an explicit reporting range.

**Implementation**
- Added `calculateAgentCompensationBalance` with mandatory `fromMonth` and `throughMonth` bounds.
- It calculates each month's accrual using the existing monthly compensation rules, then applies confirmed agent-payout movements by their `compensationMonth` only when the actual payout date is on or before the through-month cutoff.
- The result reports month rows, total accrued, total paid and remaining outstanding. It does not rewrite a prior month's accrual or mutate any financial movement.
- A payout exceeding that month's accrued amount, a currency mismatch, or an unresolved monthly calculation makes the cumulative result `review_required` rather than silently netting or hiding the difference.
- Added regression coverage for a December payout allocated to November, exclusion of a payout dated after the as-of month, and overpayment requiring review.

**Source commits**
- Kernel: `d2b25118c5ab28bf9205ec6cbaf06e3fad7d13f9`
- Kernel regression tests: `de1627dec05d116b7a7c61349eb7bb83bcfb454c`

**Scope and verification**
- This is a calculation-kernel capability; the CFO UI/read-model wiring is not yet implemented.
- Tests are `AUTHORED / NOT_RUN`. No local test command, syntax check, GitHub Actions, PostgreSQL, browser, migration apply, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


### WP-0.4bc — wire cumulative agent compensation into CFO Cockpit — 2026-12-12

**Implementation**
- Added an optional canonical agent register adapter: `agent_id`, optional display name, currency (defaults to RUB), and explicit `guarantee_eligible` boolean.
- CFO finance view model now derives the cumulative month range from historical commission receipt dates and payout compensation months through the as-of month, then invokes the cumulative kernel per agent.
- CFO register status panel now displays per-agent accrued, actually paid and outstanding amounts, with the month range and review status.
- Later payouts reduce only the original compensation month's outstanding amount; the historical accrual remains unchanged.
- Missing agent register or missing as-of date yields `not_available`, not fabricated zeros.
- Aggregate totals are withheld when any agent is under review or when agent currencies differ from the selected CFO summary currency. Per-agent rows retain their own currency.
- Added adapter, view-model, and kernel regression cases, including cross-currency aggregate protection and missing payout attribution.

**Source commits**
- Agent adapter: `f37df02204c3554788f98101e5813f3360de78ea`
- CFO view model: `3979a07630f074a340ad952e6f9629a3aef6f92f`
- CFO panel: `febc4aa520931801535031d2488cd2bdfba27e57`
- Adapter tests: `7a5f1dc5988da9315331d708c1be79dc741f99a4`
- View-model tests: `d56666e9656d29a53a26e763212145fffa8679a6`
- Kernel attribution guard: `1304e9e7e23db1a88b0e5a2d555c783846ccb0ab`
- Kernel tests: `298a0c0faa2dce5cf1e7c845bc06d74993ebf455`

**Scope and verification**
- UI wiring is source-level only. A real agent register still must be supplied through `financeRegisters.agents`; absent register is shown as unavailable.
- Tests are `AUTHORED / NOT_RUN`. No local test command, syntax check, GitHub Actions, PostgreSQL, browser, migration apply, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


**Follow-through correction — as-of cutoff and currency safety**
- The cumulative kernel now filters commission receipts and payout movements by the actual movement date through the requested month-end before calculating each month's accrual. Future-dated receipts cannot inflate an earlier as-of balance.
- The CFO aggregate is withheld if any agent currency differs from the selected summary currency; no cross-currency addition is performed.
- Additional source commits: kernel cutoff `3ab90e231db9c2e6fc4c2198d772f9e79c8ff59a`; cutoff regression test `e3dfd638af7ab2cb9579f31269f422abfb39db6d`; currency-safe view model `b0688450adaeda7c10615a6b2f30a477923d8e16`; currency guard test `feb75402f699beb0ff02eeaa7354251ed99c85b6`.


### WP-0.4bd — include the optional agent register in CFO snapshot v1 — 2026-12-13

- Extended the existing snapshot v1 parser and schema with optional `registers.agents`; old v1 snapshots remain valid without it.
- Empty template now includes an empty agent collection.
- Added parser regression cases for mapped agent identity, backward compatibility, and duplicate agent IDs.
- The canonical agent record is an existing KEY OS user with the agent identity supplied by a trusted export. Snapshot parsing does not query the database, create users, or infer guarantee eligibility.
- This closes the missing snapshot-contract path for passing the agent register into the CFO view-model. It does **not** create a production financial read API or a live source: repository evidence still shows no active backend read endpoint/export and no production persistence integration for the CFO registers. A separate owner-approved finance read-source decision and implementation remain required.
- Tests: `AUTHORED / NOT_RUN`; no Actions, local tests, DB, browser, migration, server or deployment.


### WP-0.4be — expose canonical agent identities through a finance-scoped read path — 2026-12-13

- Added `financeReadModel.listAgents()` using the canonical Event Core `key_users.id`; it includes current agent-role users and historical payees referenced by commission allocations or agent-payout movements, including inactive/former-role accounts.
- Added read-only `GET /api/crm/finance/agents`, guarded by the same manager-only `finance.read` permission as other finance reads, with bounded pagination and strict query allowlist.
- Added source-level regression tests for historical payee retention, canonical ID lookup, read-only route, and fail-closed permission.
- No second agent directory, new user fields, guarantee eligibility inference, finance writes, or movement mutations.
- This is an isolated Event Core candidate route. The active server remains gated by the authenticated runtime/security release controls; no route was enabled or deployed.
- Tests: `AUTHORED / NOT_RUN`; no Actions, local tests, PostgreSQL, browser, migration or deployment.


### WP-0.4bf — unified CFO register snapshot endpoint — 2026-12-13
- Added a finance-scoped, manager-authorized Event Core snapshot read and authenticated Local Admin BFF route.
- Agents, deals, all movements and all expenses are read from one REPEATABLE READ READ ONLY transaction; full cumulative collections are returned, with a 20,000-row cap per collection and HTTP 413 on overflow.
- Snapshot opening balance remains null. Deals without a commission basis remain explicitly unclassified with null type/currency; references are preserved without invented financial basis.
- Tests are AUTHORED / NOT_RUN. No Actions, PostgreSQL, browser, migration apply, server start or deployment.

## Finance scope clarification — management control, no payment rails

The owner clarified that every real financial operation is performed through the banking system. KEY OS Finance is exclusively the management-accounting, reconciliation and analytical control layer; it is not responsible for transferring or executing money.

- Allowed: read/import bank statements, preserve bank source-row references, reconcile factual movements, track obligations and settlements, calculate management reports and marketing attribution.
- Out of scope/prohibited: initiate/approve/schedule/execute payments, bank-write API credentials, payment gateway behavior, or any UI that implies KEY OS has sent money.
- A calculated agent payable, supplier payable or tax amount is a control/reporting figure only. It must never be treated as an executed payout.
- ДДС, management P&L, receivables/payables, budgets and forecasts must remain separate report concepts.
- Marketing spend entries are not proof of bank payment. Actual marketing cash outflow must link to reconciled movements; recognized marketing cost must follow the approved accrual policy.
- Campaign ROI/ROMI must not be calculated from leads, bookings or gross commission alone. It requires explicit attribution rules and attributed contribution margin. Missing attribution and unmatched costs stay visible.

Current source gap identified during static review: key_marketing_spend_entries records append-only spend using source/channel/campaign text fields, while marketing analytics reconciles those strings to source/UTM cohorts. This does not yet link canonical expense obligations, reconciled bank movements, stable campaign IDs or realized contribution margin. Treat current spend reconciliation as provisional, not verified ROMI. The finance contract section 7 is the detailed semantic boundary.

Acceptance must verify that no finance UI or API can initiate payments, that bank import is read-only/idempotent, that planned/owed/paid states remain distinct, and that ДДС/P&L/marketing performance use their respective recognition bases. Runtime acceptance remains NOT_RUN.


### Marketing spend to expense linkage — source-level only

The Event Core candidate now contains an append-only allocation bridge from marketing spend records to canonical `key_finance_expenses`. It validates currency and available allocation balances, emits an audit event, and reports settlement separately using reconciled expense-payment movements. It never writes a bank movement or marks an expense paid.

Migration 077 is authored but NOT_APPLIED. API/BFF source and regression tests are authored; tests are NOT_RUN. The candidate runtime is not activated or deployed. Marketing campaign identity/attribution and contribution-margin ROMI remain separate open work; this allocation bridge alone does not establish campaign ROI.


### Stable marketing campaign identity — source-level only

Candidate migration 078 adds stable internal campaign identity and provider/account-scoped external IDs, plus nullable `campaign_id` on new marketing spend records. Spend repository/API and analytics include the explicit ID while preserving raw labels. Historical spend rows are not remapped. UTM-to-campaign attribution, campaign registry UI/CRUD and campaign-level financial ROI remain open. Migration NOT_APPLIED; tests AUTHORED / NOT_RUN; runtime not activated.


Campaign registry API is wired in the isolated Event Core candidate and authenticated Local Admin BFF. Campaign creation is manager-only, idempotent and audited. Spend registration can explicitly reference a campaign UUID, and analytics returns that ID alongside raw spend labels. No UTM auto-resolution, lead attribution, historical backfill or ROMI calculation was introduced. Source-level only; migration NOT_APPLIED; tests AUTHORED / NOT_RUN.


### WP-0.4bi — UTM review mapping status

Source-level candidate implementation includes migration 079, exact complete UTM tuple -> campaign mapping, manager review endpoints, observed-UTM candidate listing, explicit UTC effective date, idempotency and append-only database protection. Analytics exposes canonical campaign cohorts and joins spend to leads by campaign UUID only; no free-text joins remain in spend reconciliation. Existing leads, UTM metadata and financial records are untouched. Not a first/last-touch attribution model. Migration NOT_APPLIED; tests AUTHORED / NOT_RUN; runtime not activated. ROMI remains NOT_CALCULATED.


The analytics response labels raw UTM presence as `utm_observed_leads`; legacy `utm_attributed_leads` is retained only as a compatibility alias and is not verified attribution.


The Local Admin marketing workspace now includes the canonical campaign registry, observed-UTM review queue, explicit campaign creation and UTM mapping forms, mapping history, and Campaign ID-based spend association. UI contract tests are authored / NOT_RUN. Mapping correction/reassignment workflow remains open; current mapping rows are append-only and each exact tuple is unique. Runtime remains inactive.


### WP-0.4bj — campaign finance component status

Source-level analytics now exposes campaign-linked reconciled commission receipts, accrued direct-deal expenses and derived agent commission share separately, grouped by currency. Receipts are reconciled-only; direct costs are accrued obligations; agent allocation completeness is surfaced. These values are not contribution margin or profit. No refund netting. ROMI NOT_CALCULATED. Tests AUTHORED / NOT_RUN; runtime not activated.


### WP-0.4bk — marketing cash allocation status

Source-level campaign analytics allocates only reconciled expense-payment movements through explicit marketing-spend-to-expense links. It computes the incremental settlement amount within the report period from capped cumulative payment totals; unreconciled movements are separate, and overpayments trigger review instead of inflating marketing cost. No second payable register, no payment rails, no financial record mutation. ROMI remains NOT_CALCULATED. Tests AUTHORED / NOT_RUN; migration/runtime unchanged.

Spend reconciliation reports allocated and unallocated recorded spend separately. Expense allocation is not bank-payment evidence; only reconciled expense-payment movements contribute to campaign cash cost.


### WP-0.4bl — attribution completeness status

Source-level read model now exposes campaign/deal financial completeness diagnostics and unassigned spend/direct-cost evidence. These are period-scoped gaps only: no inferred receivable, agent debt, payment failure, or automatic campaign assignment. Tests AUTHORED / NOT_RUN; no migration/runtime/deployment.


### WP-0.4bm — campaign performance status

Unified campaign/currency performance read model is authored with funnel, spend, reconciled cash, commission and cost components. Currency aggregation is prohibited; budget remains unavailable/null; contribution margin and ROMI remain not calculated. Tests AUTHORED / NOT_RUN. No runtime, migration, database or deployment activity.


### WP-0.4bn — margin/ROMI recognition policy gate

A draft-only management margin and ROMI policy exists at docs/finance/KEY_OS_MANAGEMENT_MARGIN_AND_ROMI_POLICY_DRAFT_2026-12-13.md. Status NOT_APPROVED. It explicitly prevents treating cash receipts as earned P&L revenue, requires eligible accrued direct costs and agent compensation basis, keeps overhead separate absent a governed allocator, and blocks ROMI until attribution/cost coverage/maturity prerequisites are met. No calculation, migration, API or runtime behavior was changed. Owner approval and accounting/legal review remain mandatory.


### WP-0.4bo — commission recognition and agent accrual gate

Draft policy added at docs/finance/KEY_OS_COMMISSION_RECOGNITION_AND_AGENT_ACCRUAL_POLICY_DRAFT_2026-12-13.md. NOT APPROVED. No universal DDU/act recognition trigger inferred; partner terms/evidence required. Agent-month retroactive tier, own-client evidence, explicit guarantee eligibility and cross-month partial receipts are called out. Campaign-level agent share remains blocked where final month calculation or guarantee allocation is unavailable. No runtime, migration, test or payment execution changes.

### WP-0.4bp — agent month-close gate (2026-12-13)

Draft specification: `docs/finance/KEY_OS_MONTH_END_AGENT_COMPENSATION_CLOSE_DRAFT_2026-12-13.md`. Status: DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR RUNTIME. It defines immutable versioned month-close snapshots and strict separation between calculation, approved accrual, and reconciled bank payout. No production accrual, actual period close, schema/migration/runtime change or payment execution is authorized. Cross-month partial receipts and guarantee allocation remain unresolved; approved snapshot revision governance and payout allocation need owner decisions. No tests run; no Actions, DB, migration, runtime, browser or deployment.


### WP-0.4bq — agent obligation register and payout allocation gate (2026-12-13)

Draft design: `docs/finance/KEY_OS_AGENT_COMPENSATION_OBLIGATION_AND_PAYOUT_ALLOCATION_DESIGN_DRAFT_2026-12-13.md`. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME. Static source review found no canonical agent-compensation obligation and no explicit payout-to-obligation allocation bridge. Current expense register semantics do not safely accept agent compensation, and payout movement currently requires a deal reference. Do not create a second payable ledger or force fake deal-linked expense rows. Owner decision is required on canonical obligation register evolution and nullable deal reference for agent payout. No migration, source, test, Actions, DB, runtime, browser or deployment activity.


### WP-0.4br — unified obligation register design gate (2026-12-13)

Draft: `docs/finance/KEY_OS_UNIFIED_OBLIGATION_REGISTER_DESIGN_DRAFT_2026-12-13.md`. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME. Recommendation is to evolve existing `key_finance_expenses` as the sole operational obligation register, not create parallel payable ledgers. New obligation taxonomy, separate accounting treatment, canonical counterparty identity and append-only payout allocation bridge require owner approval. Legacy `movement.expense_id` compatibility and duplicate-settlement preflight are mandatory. No schema, source, migration, test, Actions, DB, runtime, browser or deployment activity.


### WP-0.4bs — obligation lifecycle and approval workflow (2026-12-13)

Draft: `docs/finance/KEY_OS_OBLIGATION_LIFECYCLE_AND_APPROVAL_DESIGN_DRAFT_2026-12-13.md`. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME. Current inspected source exposes planned/accrued/cancelled only and lacks a separate approval/accrual command workflow. Proposed lifecycle distinguishes planning, submission, approval, recognition/accrual, cancellation before accrual, computed settlement and overdue. Accrued obligations remain immutable pending a separately approved correction policy. No schema/source/migration/test/Actions/DB/runtime/browser/deployment activity.


### WP-0.4bt — CFO financial calendar and liquidity forecast (2026-12-13)

Draft: `docs/finance/KEY_OS_CFO_FINANCIAL_CALENDAR_AND_LIQUIDITY_FORECAST_DESIGN_DRAFT_2026-12-13.md`. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME. The calendar distinguishes reconciled actual cash, accrued obligation outstanding, approved/planned commitments and forecast inflows; account/currency-separated forecasts; evidence-based scenarios; cash-shortfall warnings; as-of cutoffs and immutable forecast snapshots. No inferred opening balance, FX, probabilities or liquidity buffer. No payment execution. No schema/source/migration/tests/Actions/DB/runtime/browser/deployment activity.


### WP-0.4bu — budgeting and plan-fact control (2026-12-13)

Draft: `docs/finance/KEY_OS_BUDGETING_AND_PLAN_FACT_CONTROL_DESIGN_DRAFT_2026-12-13.md`. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME. Single versioned hierarchical budget model; explicit P&L/cash/commitment/forecast basis; plan-fact only on comparable basis; immutable approved versions; no parent/child double count; marketing spend/ROMI and agent compensation gates retained. Budget overrun creates review, never changes posted money movement or blocks bank execution. No schema/source/migration/tests/Actions/DB/runtime/browser/deployment activity.


### WP-0.4bv — management analytics and KPI framework (2026-12-13)

Design: `docs/analytics/KEY_OS_MANAGEMENT_ANALYTICS_AND_KPI_FRAMEWORK_DRAFT_2026-12-13.md`. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR NEW SCHEMA OR RUNTIME. Reuses existing candidate sales, agent KPI and marketing read models conceptually; no parallel analytics engine approved. Explicitly separates activity, sales outcomes and financial outcomes; cohort vs event-time metrics; signed/won vs completed; cash receipts vs earned revenue/margin. Historical agent conversion needs ownership-at-event evidence; qualification lifecycle and task completion timestamp semantics remain gates. Composite score disabled by default. Tests NOT_RUN; no Actions, DB, browser, runtime, migrations or deployment.


### WP-0.4bw — lead qualification and loss reason lifecycle (2026-12-13)

Design: `docs/operations/KEY_OS_LEAD_QUALIFICATION_AND_LOSS_REASON_DESIGN_DRAFT_2026-12-13.md`. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME. Qualification is separate from operational status, journey stage, lead close reason and deal loss. Candidate `qualification_status` / `disqualification_reason` fields and read model exist, but no verified write/UI/audit lifecycle. Dedicated command, reason taxonomy, evidence/provenance, requalification authority, audit storage and deal-loss contract remain open. No schema/source/API/UI/tests/runtime changes; tests NOT_RUN.


### WP-0.4bx — manager lead dispatch and agent workload view (2026-12-13)

Design: `docs/operations/KEY_OS_MANAGER_LEAD_DISPATCH_AND_CAPACITY_DESIGN_DRAFT_2026-12-13.md`. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR RUNTIME. Reuses candidate manager assignment/reassignment, task handoff, existing SLA preview and canonical CRM records. No new queue/worker/SLA engine, no automatic distribution/capacity score, and no agent self-claim. Inactive exchange remains manager-only. Workload is descriptive counts; SLA depends on unresolved work calendar and qualifying event policy. No source/schema/API/UI/tests/runtime changes; tests NOT_RUN. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.
### WP-0.4bq — canonical obligation register design gate (2026-12-13)

Draft design: `docs/finance/KEY_OS_AGENT_COMPENSATION_OBLIGATION_AND_PAYOUT_ALLOCATION_DESIGN_DRAFT_2026-12-13.md`. Target is one canonical typed obligations source; do not create a second agent payable ledger or insert agent compensation into current expense API as a fake deal cost. Existing payout deal_id requirement is application-level, not the migration 012 SQL check. Explicit payout-to-obligation allocation must be append-only and reference reconciled bank movements. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED. No schema, migration, tests, Actions, DB, runtime, browser or deployment.

### WP-0.4br — bank statement import/reconciliation gate (2026-12-13)

Design draft: `docs/finance/KEY_OS_BANK_STATEMENT_IMPORT_AND_RECONCILIATION_DESIGN_DRAFT_2026-12-13.md`. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED / NO REAL BANK DATA OR RUNTIME. Current candidate source supports one-way movement reconciliation, not a complete bank statement import subsystem. No statement parser, upload endpoint/UI, staging tables, bank connector, migration or runtime activation is authorized. Exact matching only; unresolved rows remain exceptions; historical movement evidence is not overwritten. No tests/Actions/DB/browser/deployment run.

### WP-0.4by — unified financial journal and traceability gate (2026-12-13)

Design: `docs/finance/KEY_OS_UNIFIED_FINANCIAL_JOURNAL_AND_TRACEABILITY_DESIGN_DRAFT_2026-12-13.md`. Status: DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA/API/RUNTIME. The journal is a read-only projection over canonical records, not a duplicate ledger. Current candidate read models remain split across finance overview, deal finance, agent compensation, CFO snapshot and marketing analytics; cross-register provenance/timeline and completeness contract are missing. Draft defines event layers, traceability chains, source identity, date/basis/as-of semantics, anti-double-counting, access checks and staged read-model delivery. No new generic event store, schema/source/API/UI/migration/test/runtime behavior is approved. Profit/margin/ROMI stay gated. No tests/Actions/DB/browser/deployment run.

### WP-0.4bz — financial source-to-API map gate (2026-12-13)

Inventory: `docs/finance/KEY_OS_FINANCIAL_SOURCE_TO_API_MAP_DESIGN_DRAFT_2026-12-13.md`. Status: STATIC SOURCE INVENTORY / DESIGN INPUT / NOT A PRODUCTION READINESS CERTIFICATION. It maps finance/marketing tables and migrations, Event Core repositories/read models, CRM HTTP handlers and Local Admin BFF allowlist. It identifies route-forwarding gaps, a stale payout-reversal allowlist entry, missing statement/journal/settlement/month-close models, deal-centric payout constraints and CFO snapshot date/size limitations. No code/schema/API/UI behavior was changed. Do not treat inspected candidate source as deployed runtime. No tests/Actions/DB/migration/browser/deployment run.

### WP-0.4ca — BFF route parity / journal API contract gate (2026-12-13)

Source changes: Local Admin BFF allowlist now forwards implemented finance account-balance/history reads, account/transfer writes and marketing spend POST; stale payout-reversal route removed. Regression test source updated for route/query/CSRF boundaries and reversal-route rejection. Status: SOURCE UPDATED / TESTS AUTHORED-NOT_RUN / NOT RUNTIME VERIFIED.

Design draft: `docs/finance/KEY_OS_FINANCIAL_JOURNAL_API_CONTRACT_DRAFT_2026-12-13.md`. Proposed read-only journal GET envelope is not implemented or approved for runtime. Current agent payout remains deal-linked at repository boundary; canonical monthly obligation/settlement model remains a separate prerequisite. No database, migrations, Actions, runtime, browser or deployment run.

### WP-0.4cb — first financial journal query gate (2026-12-13)

Status: SOURCE IMPLEMENTED / TESTS AUTHORED-NOT_RUN / NOT RUNTIME VERIFIED. Read-only `GET /api/crm/finance/journal` is backed by four independent canonical-source projections (movements, expenses, commission bases, recorded marketing spend) with `UNION ALL`, stable namespaced source IDs, bounded offset pagination, explicit filters and partial-completeness diagnostics. Local Admin BFF allowlist is updated. No cross-register amount multiplication; no P&L/ROMI calculation; no payment execution. Historical as-of/cursor omitted because source-state history/cursor support is not ready. Missing sources are explicit. No database, migrations, Actions, runtime, browser or deployment run.
### WP-0.4cc — bank movement traceability diagnostic (2026-12-13)

Status: SOURCE IMPLEMENTED / TESTS AUTHORED-NOT_RUN / NOT RUNTIME VERIFIED. Journal adds a bounded 200-group diagnostic over existing canonical movement/account aliases: account-link status, reconciled/unreconciled counts, evidence-ref presence and separate inflow/outflow totals. It does not import statements, identify statement lines, prove provenance or calculate bank reconciliation coverage. `statement_provenance_status=not_available`; opaque `evidence_ref` is not a statement-line ID. Actual bank ingestion/provenance remains owner-approval gated. No schema, migration, DB, Actions, runtime, browser, deployment or real bank files.

### WP-0.4cd — bank statement owner decision pack (2026-12-13)

Status: DESIGN-ONLY / OWNER APPROVAL REQUIRED. Proposed safe defaults for all nine bank import decisions are recorded in the bank statement design. No decision is approved by implication. No sample or real bank files received; no storage or bank format selected; no roles, schema, endpoints, parser or upload UI implemented. Existing movement evidence and one-way reconciliation are unchanged. Implementation gate remains blocked pending explicit approval. No tests, Actions, DB, migrations, runtime, browser or deployment.

WP-0.4cd provider note: Tochka Bank identified by owner as likely first provider, not fully approved. Public docs reviewed for statement API shape only. No account alias/currency, auth mode, scopes, secret storage, sample, date mapping or secure storage decision approved. No connection or code integration. Payment capabilities remain excluded.


### WP-0.4ce — single-account Tochka scope (2026-12-13)

Status: OWNER CONFIRMED SCOPE / DESIGN-ONLY / ACTIVATION BLOCKED. The first Tochka integration targets one settlement account, with one fixed provider account binding mapped to one canonical KEY OS finance account alias and currency. No account switcher, multi-account orchestration or multi-tenant onboarding in the first slice. Exact account ID, legal account owner, currency, auth mode, credential handling and secure storage remain unresolved prerequisites. Statement-read only; no bank-write permissions. No connector, credentials, schema, migration, parser, API/UI, tests, Actions, DB, runtime, browser or deployment. Existing movement/evidence policy is unchanged.


### WP-0.4cf — Tochka adapter scaffold

Status: SOURCE SCAFFOLD IMPLEMENTED / TESTS AUTHORED-NOT_RUN / NOT LIVE-CONNECTED. Event Core runtime exposes `bankIntegrations.tochka` as a disabled-by-default, single-account, read-only adapter. The transport contract models asynchronous statement initialization and retrieval; normalized statements are strictly validated, transaction IDs are namespaced, and booking/value dates plus `amount`/`amountNat` are preserved separately. Candidate rows are not persisted and do not create or reconcile finance movements. No payment methods or bank-write permissions exist. Exact provider raw-JSON mapping, API client, JWT/token management, secure secret storage, retry/rate limits, account ID and live provider test remain pending. Tests authored, NOT_RUN. No Actions, DB, migration, deployment, runtime activation or bank requests.


### WP-0.4cg — private statement archive scaffold

Status: SOURCE SCAFFOLD IMPLEMENTED / TESTS AUTHORED-NOT_RUN / STORAGE NOT ENABLED. Event Core runtime exposes disabled bankIntegrations.tochkaStatementArchive. Adapter uses opaque deterministic SHA-256-derived keys, bounded JSON payloads, server-side encryption request and conditional create-only write; exposes only put/head/read and no delete/list/public URL. Deployment requires owner/security approval of region, encryption, IAM, retention, backup and audit. No bucket, credentials, live object storage, raw statement data, database metadata, migration, import endpoint, bank API or runtime activation. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


### WP-0.4ch — statement import pipeline

Status: SOURCE SCAFFOLD IMPLEMENTED / TESTS AUTHORED-NOT_RUN / NOT RUNTIME VERIFIED. Pipeline is composed in Event Core and remains disabled by default. It requires original provider bytes, archives them before candidate generation, runs exact identity duplicate lookup and exact-only movement matching, and checks statement balance arithmetic. Single exact movement candidates are still review-required; ambiguous and unmatched rows remain exceptions. Conditional archive conflicts stop for identity review. All results are in-memory; no database persistence, cash movement creation or reconciliation. No API, scheduler, credentials, bank API, live storage or deployment. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


WP-0.4ch runtime configuration: the isolated Event Core factory now accepts explicit future injection seams for the fixed Tochka account ID, read-only transport, private archive storage, exact source identity lookup and exact movement matcher. Defaults remain disabled; no credentials, bank client, database persistence, reconciliation or deployment.


WP-0.4ch validation refinement: pipeline checks statement period, account/statement identity, currency, exact source-identity composition, line dates/direction and positive transaction amounts before archive/matching. Opening/closing balances may be negative and are compared using integer micros, not floating-point arithmetic. Tests remain AUTHORED / NOT_RUN; no runtime verification.


WP-0.4ch safety refinement: pipeline stays disabled unless both exact duplicate-identity and exact movement-matcher read contracts are supplied. Conditional archive retry compares existing object content digest: same digest safely resumes; different or unverifiable digest blocks for identity review. Opening/closing balance validation runs before archive write. No database or financial movement changes. Tests AUTHORED / NOT_RUN; no Actions or runtime verification.


### WP-0.4ci — statement registry and provenance

Status: DESIGN DRAFT + PURE CONTRACT BUILDER ADDED / TESTS AUTHORED-NOT_RUN / NOT PERSISTED. Draft covers immutable statement import batches, line occurrences, provider transaction identity handling across overlapping statements and append-only provenance decisions. Sensitive provider IDs use deployment-keyed HMAC fingerprints; raw statement documents remain in private archive. Provenance is not reconciliation and cannot mutate cash movements. Added metadata-only contract builder; no database, SQL migration, repository, API, scheduler or runtime activation. Owner/security approval still required for HMAC key lifecycle, account mapping, cardinality, roles, retention and conflict policy. Product remains INTERNAL_ONLY / NOT RELEASE_READY.


WP-0.4ci runtime composition: `bankIntegrations.tochkaStatementRegistry.buildDraft` exposes the pure metadata contract. No HMAC key or persistence implementation is injected; no bank integration is activated. Tests AUTHORED / NOT_RUN.


### WP-0.4cj — statement registry persistence

Status: PURE TRANSACTION PLAN + NON-RUNNABLE SQL DRAFT / TESTS AUTHORED-NOT_RUN / NOT PERSISTED. Deterministic sorted advisory locks; same identity + same digest returns existing records without writes; changed/unverifiable digest is a hard conflict. Atomic future insert sequence covers batch, line occurrences, account-scoped transaction observations and candidate-only provenance events. Added `.sql.draft` outside migration discovery with append-only UPDATE/DELETE/TRUNCATE guards. Fingerprint key version is explicit; HMAC rotation and cross-version identity remain owner/security gates. No DB writer, migration, endpoint or runtime activation. Product remains INTERNAL_ONLY / NOT RELEASE_READY.


WP-0.4cj integrity refinement: the pure transaction plan revalidates batch/line consistency and recomputes line digests bound to provider transaction identity. Actor mismatch, malformed candidate UUIDs and pre-confirmed provenance are rejected. Tests remain AUTHORED / NOT_RUN.


### WP-0.4ck — Working Product First: финансовый контур

**Приоритет изменён:** после WP-0.4cj остановить развитие инфраструктуры постоянного statement registry. Writer, миграция 080, HMAC rotation и расширение provenance отложены. Создана продуктовая переоценка `docs/finance/KEY_OS_WORKING_PRODUCT_FIRST_FINANCE_REASSESSMENT_2026-12-13.md`.

В candidate source уже есть Local Admin finance workspace, finance repository/read model/routes, остатки, движения, сверка, расходы/обязательства, агентские начисления/выплаты и marketing campaign financial components. Это SOURCE_PRESENT, не runtime acceptance. Отдельный root CFO Cockpit не считать интегрированным.

P0 — ежедневный управленческий обзор и корректность обязательств/остатков/ДДС/агентского carry-forward, затем разрешённая интеграционная и браузерная приёмка. P1 — минимальная read-only Точка интеграция одного счёта с простым импортом и ручными исключениями. P2 — P&L/ROMI/бюджеты/прогнозы после утверждения политик.

UI wording исправлен так, чтобы формы только регистрировали уже совершённые в банке/кассе платежи. Test AUTHORED / NOT_RUN. Никаких тестов, Actions, DB, миграций, browser, bank API или deployment не запускалось. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


### WP-0.4cl — executive management finance summary

The existing Local Admin Finance workspace now includes an executive summary: per-account confirmed balances, period reconciled external inflows/outflows/net by currency, pending amounts separately, internal transfers separately, accrued expense obligations with registered/reconciled/pending payments and remaining balance, and agent payout totals separating registered, bank-reconciled and pending amounts. Agent calculated share and provisional availability are clearly labelled as provisional deal-level figures, not final month-close accrual; retroactive tiers/guarantees remain outside this view and no automatic agent debt is created. Event Core overview excludes internal-transfer legs from external movement totals and exposes a separate internal-transfer breakdown. UI aggregation uses exact decimal arithmetic and never combines currencies. Expense totals are withheld when the register is truncated. Tests AUTHORED / NOT_RUN; no runtime, browser, DB, migration, Actions, bank or deployment acceptance. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


**WP-0.4cl clarification:** the management summary's agent totals are lifetime/cumulative across all counted movement history as of the data snapshot; they are not limited to the selected cash-flow period. The monthly statement remains period-bounded (up to the preceding 12-month window). The UI labels this distinction explicitly. Tests AUTHORED / NOT_RUN.


### WP-0.4cm — cash aggregate integrity

Static source review found that the executive period cash-flow UI used a zero fallback when an exact decimal aggregation returned `null` (invalid/unavailable input), conflating unavailable data with a true zero. The fallback was removed: a missing/invalid aggregate now remains unavailable (`—`), and net movement also remains unavailable when either side cannot be calculated. A Local Admin source-contract test was authored to guard this distinction. No change to financial records, reconciliation semantics, bank integration, or schema. Test `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### WP-0.4cn — lifetime agent totals: independent movement aggregates

Static review found a join-multiplication defect in the lifetime agent totals query: commission receipt rows and agent payout rows were joined together before aggregation, so multiple receipts and multiple payouts on one deal could multiply both totals. The query now aggregates reconciled commission receipts and agent payouts independently with separate lateral aggregates, then combines the per-deal results. This preserves the existing agent allocation owner, currency grouping, reconciliation statuses and immutable movement history. A source-contract test guards the independent aggregates and rejects the former combined movement join. Test `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### WP-0.4co — agent payout attribution month versus cash month

Static source review confirms two distinct month dimensions in the agent statement: `compensation_month` attributes a payout to the remuneration period it settles; `movement_date` records when the cash outflow actually occurred. Monthly `paid_total` / reconciliation status are grouped by the compensation month, while `cash_paid_out` / pending cash outflow are grouped by actual movement month. The payout history UI now labels these columns explicitly as “Дата фактической выплаты” and “Месяц вознаграждения”. Source-contract assertions guard both SQL date bases and UI labels. This is reporting clarification only: no carry-forward balance is inferred from period `net_due`, no movement facts are edited, and no debt is created. Tests `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### WP-0.4cp — cumulative agent balances at month-end

The existing agent monthly summary now returns `balancesByMonth`: one cumulative snapshot per agent/currency for each month in the requested (maximum 366-day) window. Historical reconciled commission receipts and payout movements are accumulated independently through each month-end (`movement_date <= as_of_date`); the current partial month is cut off at the requested `toDate`. `compensation_month` remains the remuneration-period attribution dimension for the monthly payout statement and is deliberately not used to determine when cash reduced the cumulative balance.

Each snapshot separates earned-to-date, evidence-eligible earned-to-date, all registered payouts, reconciled payouts, payouts pending reconciliation, earned-minus-reconciled-payout difference, and provisional available amount (evidence-eligible earned less all registered payouts, floored at zero). The historical difference is informational, not an automatically created agent debt; pending payouts reserve provisional availability but do not count as reconciled cash. Currency partitions remain separate. Existing movement history is read-only and unchanged. Local Admin now renders month-end snapshots in the existing management summary; no parallel ledger or new payment workflow was added. Source-contract tests `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

Evidence eligibility caveat: the evidence gate in these historical cash-date snapshots reflects the currently active/valid evidence state at report time. The existing evidence model does not provide a complete dated history from which prior-month evidence eligibility can be reconstructed as it was known at each historical month-end. UI/API labels therefore explicitly say “under current evidence state”; do not interpret this component as a historically frozen month-close approval.

Reconciliation timing: the month-end snapshot uses `movement_date <= as_of_date` and also applies the immutable `reconciled_at` timestamp against the exclusive UTC start of the following day. A movement reconciled after the snapshot cutoff is treated as pending in that earlier snapshot, even if its current row status is now reconciled. The current-month snapshot is date-based through the supplied `toDate`; this is not a formal accounting close or a frozen ledger extract.

Timezone decision still required before formal month-close: the current read model uses an explicit UTC end-of-day cutoff for `reconciled_at` to avoid dependence on PostgreSQL session timezone. This is a deterministic source-level convention, not an owner-approved agency accounting timezone. Before treating snapshots as official closed periods, configure and approve the agency timezone; no such configuration is introduced in this package.

Verified opening-balance / history-coverage gate: the present schema has no approved history-coverage marker or independently verified opening agent balance. Therefore the month-end query may expose cumulative totals of recorded movements as diagnostic history only; `recorded_history_difference` is not an outstanding balance, debt or payable. API `balance_status` is `not_available` and `outstanding_as_of` is `NULL` until an explicit, owner-approved coverage/opening-balance source exists. UI labels this as unavailable and does not render a fabricated zero. No migration or opening-balance registry is introduced in this package.

Confirmed carry-forward remains deliberately `not_available` (`outstanding_as_of = null`) until the complete historical movement set and opening balance are verified. The month-end query returns analytical cumulative components and an explicitly labelled recorded-history difference, but it does not promote that difference into a confirmed balance, debt, or payable. The UI shows the confirmed balance as unavailable rather than substituting zero or presenting an unverified calculation as authoritative.


Balance availability decision: the API returns `balance_status='not_available'` and `outstanding_as_of=null` for these snapshots. This is intentional: the available source does not establish a validated opening balance or prove completeness of the full historical movement population. `recorded_history_difference` is only a comparison across records currently available; it must never be labelled or consumed as the agent's payable balance. `provisional_available_under_current_evidence_state` is a planning indicator only, not an approved payable or payment instruction. The Local Admin explicitly displays the unavailable balance as `—`, not zero.


### WP-0.4cq — prerequisite for a real agent payable balance (design only)

Static schema review confirms that `key_finance_accounts.opening_balance` is an evidence-backed baseline for bank/cash account funds only. It is not an agent-compensation opening balance and must never be reused for that purpose. The current schema has no equivalent validated opening payable baseline per agent/currency, and the available movement history has not been proven complete from inception.

A future real `outstanding_as_of` calculation requires, at minimum: (1) a separately defined immutable opening compensation baseline per agent and currency, effective from a stated date and supported by evidence; (2) an explicit rule distinguishing amounts owed to the agent from any prior advances, without silently converting an overpayment into an agent debt; (3) complete post-baseline commission-receipt and payout movement history, with movement-date and reconciliation-time cutoffs; and (4) a documented close policy for retroactive allocation/evidence changes. The bank-account opening baseline, monthly `net_due`, current document eligibility, and an unverified historical difference are not substitutes. Until these prerequisites and an authorized append-only correction policy are designed and approved, keep `balance_status='not_available'` and `outstanding_as_of=null`. No schema change or migration is part of this design note.


## Current-main product-status precedence — 2026-12-24

The many dated WP-0.4* and historical readiness sections above preserve their original status at the time of each proposal/review. Their `INTERNAL_ONLY / NOT_RELEASE_READY` labels must not be read as the current repository visibility or product-status string. Current repository visibility is `PUBLIC`; current product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

The current Implementation Catalog and Release Control determine which source is mounted and which acceptance gates remain open. No historical WP row, UI screenshot, test source, isolated calculation module or donor branch establishes current runtime availability. This status correction does not change owner policy, authorize tests/Actions, activate Finance/Marketing/Analytics, or permit production deployment or real customer data.


## Current-main notification and reminder composition correction — 2026-12-24

The historical readiness sections above that state the notification repository is injected into the current CRM HTTP runtime are superseded by direct current-main source inspection.

- `crm-notification-repository.mjs` and its actor-scoped query/read-receipt logic remain source-present, but `first-slice-crm-runtime.mjs` does not construct or inject it. Current `crm-http.mjs` has no notification GET/POST route.
- Current Local Admin BFF and app.js have no notification inbox route/UI. Therefore no current-main user-facing notification list or read-receipt flow is mounted.
- `key_notification_receipts` is not defined in active migrations 001–025. The notification read model also queries deferred workflow/calendar tables, including workflow notifications and calendar event/reminder tables.
- The worker does register `calendar.meeting_reminder.v1`, but its schema dependencies (calendar migration 035 and reminder migration 036) are deferred. The handler inserts an in-app database row only; no external email/push provider delivery is implemented.
- Current CRM task/assignment producers write selected audit events, but no current route invokes the notification read model. Do not equate audit/outbox production with user-visible notifications.

**Correct current-main status:** notification repository = SOURCE ONLY / NOT_MOUNTED; inbox/read receipts = NOT_AVAILABLE_ON_CURRENT_MAIN; meeting reminder handler = SOURCE_REGISTERED / SCHEMA_NOT_ACTIVE; external notification delivery = NOT_IMPLEMENTED. The first-automation and first-response SLA design notes have separate current-main corrections and remain proposals, not operational inbox acceptance.

No source, route, repository composition, schema, migration, permission, test, Actions, worker, scheduler, provider, email, push, database or deployment was changed or executed.


## Current-main first-manager bootstrap security correction — 2026-12-25

The historical 47.45 verification statement is superseded for the current candidate branch by the following executed evidence:

- `scripts/bootstrap-first-manager.mjs` now validates the database URL before prompting: only PostgreSQL on `localhost`, `127.0.0.1` or `::1` is accepted. A remote host, non-PostgreSQL scheme or malformed URL is rejected before a database connection can be opened.
- The CLI wires the shared `createEmployeePasswordPolicy` to `createPwnedPasswordChecker`, with role `manager` and purpose `activation`. The checker uses the Pwned Passwords range/k-anonymity protocol; a compromised match or checker failure rejects the password.
- `bootstrapFirstManager` now requires an explicit policy callback. False or thrown results fail closed before `pool.connect()`; callers cannot omit the common/compromised-password decision.
- Focused first-manager tests cover policy injection and compromised/unavailable checker rejection. PostgreSQL assertions use an explicit test policy while verifying the one-time bootstrap transaction, activation and audit events.

**Executed evidence:** GitHub Actions run #51838923037. The focused provisioning/bootstrap suite passed 32/32 on Node 22.23.4, 24 and 26; first-manager CLI syntax checks passed; Event Core PostgreSQL 16 acceptance passed on all three Node versions, including first-manager bootstrap and one-time guard. The separate ten-agent PostgreSQL-backed Chromium journey also passed in the same run.

**Boundary:** CI tests use a controlled checker fixture; no live Pwned Passwords network request or real first-manager creation was performed. The bootstrap remains an owner-operated local TTY command. This does not close D-03 credential-delivery policy, mount public activation/reset/provisioning routes, or authorize production use. PR #219 remains Draft; product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
