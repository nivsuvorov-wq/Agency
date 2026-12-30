# KEY OS — Donor Evaluation Register

**Purpose:** evidence register for external repositories, packages, standards and reference implementations.  
**Authority:** research register only; Release Control determines implementation order.

## Decision vocabulary

- DISCOVERED — candidate found, not verified.
- PROVENANCE_CHECKED — upstream identity, license and maintainer signals inspected.
- TECHNICALLY_REVIEWED — architecture, tests, security and integration model reviewed.
- POC_REQUIRED — plausible fit, isolated proof needed.
- ADOPT — approved for bounded integration under an explicit Release Control item.
- ADAPT — selected patterns or a small component will be adapted.
- DEFER — useful possibility, not justified by current scope.
- REJECT — unsuitable, with rationale.
- REPLACED — superseded by a better candidate or decision.

## Required candidate record

| Field | Evidence required |
|---|---|
| Capability/problem | Exact requirement and current canonical owner |
| Upstream | Project URL and exact identity |
| Version/revision | Release, tag or commit and review date |
| License | SPDX identifier and compatibility analysis |
| Provenance | Maintainers, organization, release history, security policy |
| Health | Maintenance, issue/PR responsiveness, bus-factor signals |
| Security | Advisories/CVEs, dependency scan, threat model, permissions |
| Architecture | Runtime, data model, APIs, extension points |
| Tests | Test types, quality signals, reproducibility, known limits |
| Fit | Functional, technical and operational fit |
| Integration | Dependency, adapter, service, pattern-only or code-port |
| Data impact | Schema, migration, export, retention, privacy, residency |
| Exit strategy | Rollback, data portability, replacement path |
| Cost | Hosting, support, upgrades, engineering and operations |
| Decision | Adopt/adapt/defer/reject, rationale and approver |
| Evidence | Links, exact files, PoC branch/commit and test results |

## Scoring rubric

Score each category 0–5 with rationale. A score is not automatic approval.

- Functional fit (20%)
- Security and supply-chain posture (20%)
- Maintainability and project health (15%)
- Architectural compatibility (15%)
- Test and verification quality (10%)
- Operational/total cost (10%)
- Reversibility and exit cost (10%)

Hard rejection: incompatible or unclear license; untrusted provenance; unmitigated critical vulnerability; unsafe credential/data handling; no viable update/exit strategy; incompatible data residency; unacceptable operational dependency.

## Initial research domains

Identity; CRM; backend/API; workflow; tasks/Kanban; finance/ledger; documents; security; testing; operations/observability.

## Initial candidates

No candidate is approved for adoption by this register. These are research leads, not endorsements or implementation decisions.

| Project / standard | Area | Status | Verify |
|---|---|---|---|
| Keycloak | Identity and access | DISCOVERED | OIDC fit, deployment/upgrades, user lifecycle, MFA, revocation, residency |
| Ory ecosystem | Identity components | DISCOVERED | Component boundaries, licensing, operational complexity |
| Authentik | Identity and SSO | DISCOVERED | OIDC fit, self-hosting, MFA and user lifecycle |
| Twenty CRM | CRM architecture | DISCOVERED | Data model, license, extension points, role scoping, migration |
| ERPNext / Frappe | ERP/CRM patterns | DISCOVERED | Scope, license, domain fit, code vs pattern reuse |
| Plane | Task/project management | DISCOVERED | License, task model, RBAC, API and embedding |
| Temporal | Durable workflows | DISCOVERED | Need threshold, operations, retry semantics, versioning, cost |
| Camunda / Zeebe | Workflow orchestration | DISCOVERED | License/edition, footprint, operational fit |
| TigerBeetle | Financial ledger engine | DISCOVERED | Double-entry semantics, integration and operational fit |
| OpenTelemetry | Observability | DISCOVERED | Minimum instrumentation and export/storage path |
| OWASP ASVS / SAMM | Security standards | DISCOVERED | Mapping to current threat model and acceptance tests |

## Evaluation workflow

1. Start from an evidenced gap or active Release Control requirement.
2. Search official upstream sources first; search GitHub code after project identity is clear.
3. Review canonical implementation before comparing alternatives.
4. Record exact version, license and evidence links.
5. Reject incompatible or unsafe candidates early.
6. Score only the strongest 2–3 candidates.
7. Create an isolated PoC only when it answers a concrete decision.
8. Record decision and residual risks.
9. If integration is justified, sequence it in Release Control before changing runtime paths.

## Initial guardrail

The first-agency 10-agent MVP is not a mandate to replace authentication, CRM or backend. Preserve green focused acceptance. Research must identify gaps and future options, not manufacture replacement work.

## First-pass upstream inspection (2026-12-26)

This is source-level reconnaissance, not a complete security/license audit or adoption approval.

| Candidate | Source evidence inspected | Preliminary disposition |
|---|---|---|
| Keycloak | Official upstream README at https://github.com/keycloak/keycloak describes user federation, strong authentication, user management and fine-grained authorization. Reviewed upstream README blob: 7fb6e8054e969370aec2e0518be50d2cf06c3947. | Keep as an IAM architecture/integration candidate. Do not replace current employee lifecycle until deployment, licensing, data ownership, session revocation and migration costs are evaluated. |
| Twenty CRM | Official upstream README at https://github.com/twentyhq/twenty describes a customizable open-source CRM. Reviewed README blob: 605057a02b589219b746a371f9f88107feac2658. Its LICENSE states the project is mostly AGPLv3 and identifies some enterprise-marked commercial files; reviewed LICENSE blob: 7f79939e3b656404b49a480db698955b93c7cf37. | High license/architecture review requirement. Prefer studying data model and UI patterns; do not copy code or embed without legal compatibility review. |
| Temporal | Official upstream README at https://github.com/temporalio/temporal describes durable workflow execution, retries and failure handling. Reviewed README blob: d89e30ebb9863ea82c9203e1e696170ea9484af9. LICENSE identifies MIT; reviewed blob: 3349f76795f4409cba6ae18ea56adf9fbd8346f3. | Pattern/service candidate for genuinely long-running workflows only. Evaluate operational footprint and necessity before adoption; likely deferred for current 10-agent MVP. |
| TigerBeetle | Official upstream README at https://github.com/tigerbeetle/tigerbeetle describes a financial transactions database with debit/credit primitives. Reviewed README blob: d0289f7d45e61a1f0a7acb0a97f1008b8104ee8a. LICENSE is Apache-2.0; reviewed blob: f433b1a53f5b830a205fd2df78e2b34974656c7b. | Specialized financial database research lead, not a drop-in accounting module. Defer until finance scope and accounting semantics are approved. |

No donor code was copied, installed or integrated. The inspected README/LICENSE snapshots do not replace a full source, dependency, security, license and operational review. Revalidate upstream revision and license before any later decision.

## Second-pass donor reconnaissance (2026-12-26)

Additional official upstream snapshots inspected. Revisions are recorded so later evaluation can reproduce the review.

| Candidate | Source-level evidence | Preliminary disposition |
|---|---|---|
| Authentik | https://github.com/goauthentik/authentik README blob 067ed57f7c1190a2cf7961daa86d9069c8aa5c43. LICENSE blob 66089a4c2afa9b024f52507c51e3413975670b3a: core content MIT; website content CC BY-SA 4.0; enterprise directory has a separate license. | IAM candidate alongside Keycloak. Compare operational footprint, OIDC/OAuth fit, MFA, session lifecycle and exact feature/licensing boundaries before considering replacement. |
| OpenFGA | https://github.com/openfga/openfga README blob ec713e65a1d61a8f7c91984aacd7652e0e0c6a75; LICENSE blob 4959a5e50d66e62e675d8d033d66cca0f390458d is Apache-2.0. | Fine-grained relationship authorization candidate. Evaluate whether existing role/ownership checks need graph-based relationships; do not introduce a second policy authority without a proven gap. |
| Open Policy Agent | https://github.com/open-policy-agent/opa README blob 860399b5b7ac265f89508796831990a45eb485c4; LICENSE blob 8f71f43fee3f78649d238238cbde51e6d7055c82 is Apache-2.0. | Policy-as-code candidate for centralized policy evaluation, but only if current Event Core authorization becomes hard to reason about. Avoid duplicate authorization engines. |
| OpenTelemetry Collector | https://github.com/open-telemetry/opentelemetry-collector README blob 314ced10d5ea071a43a294644be2a0ea52d94867; LICENSE blob d645695673349e3947e8e5ae42332d0ac3164cd7 is Apache-2.0. | Observability candidate; first determine the minimum useful traces/metrics/logs and storage/export path. |
| Frappe CRM | https://github.com/frappe/crm README blob 0cd0be6e8f9772445fcdb446cc8b2c7a034b435f. | CRM UX/data-model reference only pending full license and code review. No code reuse authorized. |
| ERPNext | https://github.com/frappe/erpnext README blob bb7a8bc2c33033e506dc5c15469aaacfe31ceee5; license file blob f288702d2fa16d3cdf0035b15a9fcbc552cd88e7 is GPLv3. | Broad ERP reference; GPLv3 and product-scope mismatch make direct embedding a high-cost option. Study patterns only unless legal/architecture review supports more. |
| MinIO | https://github.com/minio/minio README blob 84e49277432b54d5e84de2a5be59c75950746d37 explicitly states the repository is no longer maintained and identifies AGPLv3 licensing. | REJECT as a new upstream dependency. Do not select an archived/unmaintained upstream for a new storage integration. Revisit object storage only against maintained alternatives and actual document requirements. |

This pass remains README/LICENSE reconnaissance, not a full source or dependency audit. Repository health, release cadence, transitive dependencies, security advisories, deployment, data migration and operational costs remain to be checked before any ADOPT decision.



## Third-pass CRM donor reconnaissance — NextCRM and Atomic CRM (2026-12-26)

This pass adds two concrete CRM donors to the existing register. Upstream revisions are pinned below; this is a targeted README/license/architecture reconnaissance, not a complete source, dependency, security or runtime audit.

| Candidate | Pinned upstream revision | License evidence | Relevant capabilities | Preliminary decision |
|---|---|---|---|---|
| NextCRM — https://github.com/pdovhomilja/nextcrm-app | `b3526aa76e131fe8fef21591b62799d55483f79f` | Root `LICENSE` retrieved from upstream states MIT; copyright Pavel Dovhomilja. | PostgreSQL CRM, record-linked activities, audit log, scoped document links, role/permission helpers, plugin SDK, MCP tools, migrations and Playwright tests. | PRIORITY SOURCE REVIEW. Strong candidate for behavior/contracts and selected patterns. Current Next.js 16 / React 19 / Prisma 7 / Better Auth / Inngest architecture is not a drop-in for Event Core + Local Admin. Do not transplant the application or introduce a parallel runtime. |
| Atomic CRM — https://github.com/marmelab/atomic-crm | `7ebab3fdc99f6af907fe228bc5b0f28471747b18` | Root `LICENSE.md` retrieved from upstream states MIT; copyright Francois Zaninotto / Marmelab. | React CRM UI, shadcn-ui components, contacts, tasks/reminders, notes, deals/Kanban, activity history, import/export and API integration patterns. | PRIORITY UI SOURCE REVIEW. Good candidate for isolated component/interaction patterns. Supabase/react-admin-oriented assumptions are not compatible with KEY OS data/auth ownership; do not import backend or replace Local Admin. |

### Pinned source facts and limitations

- NextCRM's architecture documentation describes a single Next.js App Router application with PostgreSQL/Prisma, Better Auth, Inngest, server actions and API routes. This differs materially from KEY OS's Event Core + Local Admin split. Its docs also describe role/object permission helpers, audit log and plugin/MCP boundaries; inspect their actual source and tests before any transfer.
- Atomic CRM's README describes React, shadcn-admin-kit and Supabase, with contact, task, note, deal pipeline, activity history and API capabilities. Its MIT license permits reuse subject to preserving required notices, but each component's dependency tree, source headers, accessibility and security still require review.
- Both upstream SHAs are mutable-main snapshots at retrieval time; re-pin before a code-level comparison or reuse decision.
- No donor source code has been copied, no dependency added and no adoption approved in this pass.
- The historical file-level comparison proposal is preserved in `archive/KEY_OS_DONOR_SKILL_EXECUTION_PLAN_2026-12-26.md`. It is not an active next action; only a concrete Release Control gap can authorize renewed donor research.



### Source-to-source review — NextCRM and Atomic CRM (2026-12-26)

Pinned revisions are the same as the third-pass reconnaissance above. This is a targeted source review, not an exhaustive audit.

**NextCRM**
- Activity query: `actions/crm/activities/get-activities-by-entity.ts`, blob `cf8233fdd46d97ba17b89701b0be1c97f94347ee`.
- Audit query: `actions/crm/audit-log/get-audit-log-by-entity.ts`, blob `9c192ad6d2e9de257feba10ae5a0441f7c0e7362`.
- CRM scope policy: `lib/authz/scopes/crm.ts`, blob `f077d6fac649eeb5a2e7b9b3f37affa6e7f4d5d6`.
- PostgreSQL cross-account authorization test: `__tests__/authz/partner-read-scope.test.ts`, blob `59e9b383866791fce985fa725850c76a31346459`.

Useful: explicit actor/entity scope checks, read/write policy separation, role-specific field scopes, multi-actor real-PostgreSQL fixtures and literal expected row sets. Caution: the inspected activity action catches broad errors and returns an empty list, and uses untyped Prisma model access; do not copy this error-handling pattern. The Prisma/server-action stack is not compatible with KEY OS's Event Core repository boundary.

**Atomic CRM**
- Activity feed: `src/components/atomic-crm/activity/ActivityLog.tsx`, blob `71a5a5639dc1d537c46652eadb5f6eeb14b14ca3`.
- Task list: `src/components/atomic-crm/tasks/TasksListFilter.tsx`, blob `0b34a83b6aac73388e2958c5e4fc4d0af260e411`.
- Deal stage column: `src/components/atomic-crm/deals/DealColumn.tsx`, blob `4bcbc886cf18b777288841ca0cc102fb60f46ac6`.
- Contact list: `src/components/atomic-crm/contacts/ContactList.tsx`, blob `23010e29c54eb89b5cb8229949e366e177c8256e`.
- Browser task journey: `e2e/userAddingATask.spec.ts`, blob `45e040d9b937fa1940e421f973a889eee2d93dc0`.

Useful: context-aware activity feed, progressive loading, responsive empty/loading states, task creation and browser-level journey assertions. Compatibility limitation: the current KEY OS Local Admin is browser JavaScript (`app.js` + `crm-ui.js`), not React/react-admin. No direct component import is justified; treat as UI interaction reference unless a separately approved modernization decision changes the UI boundary.

**Cross-donor decision:** no donor code, dependency or runtime is approved for adoption. Current KEY OS already has explicit SQL lead scope, manager/agent field separation, task read/mutation policy separation and focused tests. Use the NextCRM fixture style as a coverage checklist, then compare against existing tests before adding any new coverage. Do not build a second permission framework.

## Twenty CRM — contact merge and CRM hygiene review (2026-12-26)

**Upstream snapshot:** `twentyhq/twenty`, `main` commit `1c5b8aebc25416f5490cfecfd816f5ef48e8a400`. Root license is predominantly AGPLv3; separately marked packages may be MIT. The inspected server implementation and merge service are in the AGPLv3 portion. No code copied.

Reviewed source:
- `packages/twenty-server/src/engine/core-modules/record-crud/services/merge-many-records.service.ts`, blob `995e2e7094d263ab88183968c38d6f5da2c13a3e`.
- `packages/twenty-server/test/integration/graphql/suites/object-generated/people-merge-many.integration-spec.ts`, blob `dd70ce6628512463f221e972a9b3e9e87f0fe15f`.
- `packages/twenty-server/test/integration/graphql/utils/merge-many-operation-factory.util.ts`, blob `7a14993fe6da9e5cf1f02e338b819db987916f4f`.
- `packages/twenty-server/src/database/commands/upgrade-version-command/2-54/constants/crm-hygiene-skill-content-before-merge-tool.constant.ts`, blob `b8a46ff48fe79422c49bc869dd52695f760e6a30`.

Findings:
- Merge UI supports preview/dry-run and explicit conflict-priority selection; integration tests cover linked records and field conflict handling.
- Generic merge is gated by both update and destroy permissions and operates through a generic record merge runner. It is not KEY OS's non-destructive alias/compensating-unmerge contract.
- CRM hygiene guidance says to show findings, fix only what the user approves, and not simulate a merge by copying fields and deleting a record.
- **ADAPT:** preview-before-commit, explicit survivor/conflict choice, linked-record integration fixtures, negative permission tests and human approval.
- **REJECT:** destructive merge/deletion semantics, generic object merge framework and direct source reuse. Licensing and stack also make import inappropriate for the current KEY OS runtime.
- No dependency, skill or runtime code adopted.

**Cross-donor decision:** contact identity is not a reason to import a full CRM merge subsystem. Keep KEY OS's provisional-contact, immutable relationship and alias-history design; complete source-writer/reader convergence before any route or cutover.


## Atomic CRM — contact merge implementation review (2026-12-26)

**Upstream snapshot:** `marmelab/atomic-crm`, commit `7ebab3fdc99f6af907fe228bc5b0f28471747b18`; 1,529 stars / 954 forks at review; TypeScript; MIT; active upstream push 2026-12-23. This is a source-level review of the merge path, not a complete security audit.

Reviewed:
- `supabase/functions/merge_contacts/index.ts`, blob `aa56ca16af00c92c388fd16c379e94a862990511`.
- `supabase/functions/merge_contacts/replaceContactId.ts`, blob `173e4822fd583e6501939856e99e2c862823d8c3`.
- `supabase/functions/merge_contacts/replaceContactId.test.ts`, blob `30a823dfdb69bf393b422d8a24a7dcf8515f37c3`.
- `src/components/atomic-crm/providers/commons/mergeContacts.ts`, blob `5de5b5352d7e9e752a68251bfd922c5619eb7b9e`.
- `supabase/migrations/20251204172855_merge_contacts_function.sql`, blob `81ffd928014ad7970f4bfef9fda70505c0561c7e` (SQL function implementation).
- `supabase/migrations/20251204201317_drop_merge_contacts_function.sql`, blob `80da0658467036aa84c67673d3982aac1699f631`.
- `.claude/skills/backend-dev/SKILL.md`, blob `b6cbf6841fdf64115d164ec56ff27b6e6c369e73`.
- `.claude/skills/writing-migrations/SKILL.md`, blob `d444085ec52904b688bb33a09374c4491887dc86`.

**Useful (ADAPT):**
- Complex related-record movement is kept server-side and wrapped in one database transaction in the Edge Function version.
- The mutation explicitly moves task/note references, rewrites many-to-many deal contact arrays, deduplicates array values, then applies field precedence to the survivor.
- The narrow bigint/number normalization helper has focused regression tests for relation-array rewriting.
- Backend skill guidance insists on authentication middleware before handlers and explicit RLS context. These are sound checks, but the Supabase/Deno/RLS implementation is not the KEY OS runtime.

**Reject direct reuse:**
- The older React dataProvider implementation launches independent updates with `Promise.all` and deletes the loser afterwards; it has no encompassing transaction, so partial relationship movement is possible.
- The Edge Function improves atomicity but does not show a dry-run preview, optimistic version check, deterministic row locking, append-only merge audit, idempotency key, or compensating unmerge journal in the reviewed path.
- It hard-deletes the losing contact. That conflicts with KEY OS's proposed tombstone/redirect and reversible relationship-journal requirements.
- The SQL function was explicitly dropped in a later migration in favor of the Edge Function approach; do not infer why from the migration name alone.
- The `writing-migrations` skill is a Supabase-specific deploy-time session-branch workflow, not a general PostgreSQL migration method. Do not apply its worktree/migration-regeneration rules to KEY OS's migration runner.

**Decision:** ADAPT only the server-side transaction boundary, explicit related-table inventory, field-level merge review and focused array-rewrite test idea. REJECT the implementation and its destructive semantics. No code, package, Supabase runtime, Edge Function, or external skill installed/copied. Contact merge remains out of Pilot 4D and blocked by Issue #33.



## Operating integration — owner-approved reuse-first workflow (2026-12-30)

This register is now used as a decision record for concrete implementation gaps, not as a catalogue that automatically authorizes dependencies or code imports. The matching procedure is .agents/skills/donor-reuse/SKILL.md. For each substantial vertical slice, record the gap, current KOS owner inspected, donor evidence, disposition and acceptance result. A justified NO_ADOPTION is a valid outcome; skipping the comparison without recording why is not.

### Existing donor map and current boundaries

| Capability / donor | Reusable value | Current disposition | Guardrail |
|---|---|---|---|
| Existing KOS modules and tests | Canonical auth, role scope, repository transactions, audit/idempotency, UI and acceptance patterns | REUSE_KOS — first choice | Preserve one KOS owner; inspect live main and mounted composition |
| Twenty CRM | Record model, views, filters, relation and merge UX/architecture patterns | REFERENCE_ONLY unless a separately approved license review clears code use | Reviewed license metadata is NOASSERTION / compatibility not established; no code import or whole-app transplant |
| NextCRM (MIT, pinned in third-pass research) | Resource-scoped authorization wrappers, explicit write boundaries, negative-path tests, record-linked activity/document patterns | ADAPT_PATTERN; bounded code port only after exact file/dependency review | Next.js/Prisma/Better Auth/Inngest stack is not a drop-in; reject generic status updates that bypass KOS transition policy |
| Atomic CRM (MIT, pinned in third-pass research) | React interaction patterns, contact/task/deal views, activity UI and isolated components | ADAPT_PATTERN / candidate PORT_COMPONENT | Supabase/react-admin assumptions do not own KOS persistence/auth; review each component's dependency graph and preserve notices |
| Topnlab / real-estate products | Agency workflow and domain-process reference | REFERENCE_ONLY | No proprietary source-code reuse; translate only owner-approved workflows into KOS contracts |
| Superpowers / Trail of Bits / wshobson skills | Debugging, TDD, security review, migration and browser acceptance methods | ADAPT_METHOD | Repository-owned skills are independently authored; external text/code is not copied wholesale and cannot override KOS policy |

### Adoption record template

For each candidate used on a real gap, add a row or focused subsection with: KOS journey and current owner; upstream repository + exact commit; exact source/test paths; license and notice; dependencies/security/maintenance; compatibility and trust assumptions; smallest unit selected; canonical KOS destination; acceptance evidence; rollback/exit; estimated vs observed net time/rework. If no donor improves the outcome, record NO_ADOPTION with the reason and continue delivery.

No new external runtime, framework, package, managed service or donor application is authorized by this process update. Existing $0 spend and no-live-deployment boundaries remain unchanged.
