# KEY OS — Gate A acceptance matrix and execution record

> **OWNER-AUTHORIZED EXECUTION RECORDED — A-01–A-49 executed/assessed against the current application-source tree; A-48 is PASS after PR #470; A-08 is now PASS after PR #471's exact-head and post-merge PostgreSQL 16 upgrade acceptance. A-50–A-52 remain independently PASS. A-03/A-04 FAIL; overall Gate A is NOT ACCEPTED / RELEASE BLOCKED.** “Gate A” is a legacy label used by this acceptance matrix, not the current Release Control task order. Do not run other matrix commands, migrations or browser checks unless Release Control explicitly authorizes that exact work. The sole active work order is [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Code baseline `f725d9b932b00126ba36fc9d2db1870830186aaf` is historical preparation provenance only. PR #465 provides exact-head Chromium/PostgreSQL 16 acceptance for A-50–A-52; the later owner-authorized A-01–A-49 execution and row dispositions are recorded in §16.

**Date:** 2026-12-14  
**Scope:** current first-slice baseline only; capability IDs `auth_sessions`, `crm_leads_tasks_assignment_interactions`, `buyer_purchase_manual_intake`, `developer_project_property_catalogue`, `buyer_requirements_matching` from the Implementation Catalog/Source Manifest. Event Core auth/CRM, Local Admin, developer catalogue and Buyer Matching V2. Calendar/showing, deal lifecycle, Finance Core, background workers and isolated platform modules are outside this matrix scope and remain separately NOT_ACCEPTED/NOT_RUN.  
**Matrix preparation baseline:** `f725d9b932b00126ba36fc9d2db1870830186aaf`; **historical main checkpoint at matrix preparation:** `374fd99797cc529fe2400143d2f97049061972bf`. These are provenance SHAs, not a claim that the matrix has been rerun on later main.  
**Architecture reference:** `docs/audits/KEY_OS_END_TO_END_ARCHITECTURE_AUDIT_2026-12-14.md`.  
**Status:** A-01–A-49 assessed against application/test source checkpoint `882984a16269d86a9c6a11eeb93eca7f1d33894b` (PR #470 post-merge). Existing rows A-01–A-47 and A-49 retain earlier exact-source evidence at `7f8464d480cf823221481f6c6e819d6d946a668f`; the only intervening application/test change is the A-48 Chromium acceptance extension in PR #470. Subsequent `main` commits update only Release Control and this acceptance record; application/test paths remain unchanged. A-01–A-02, A-05–A-27, A-29–A-49 and A-48 PASS; A-03/A-04 FAIL due baseline-red broad suites; A-08 PASS for the bounded 001–032 → 001–033 disposable upgrade; A-28 NOT APPLICABLE (provider ingress excluded). A-50–A-52 remain PASS. Overall Gate A remains NOT ACCEPTED / RELEASE BLOCKED.



> **Authority reconciliation (2026-12-14):** this is a prepared test/acceptance specification only. It is not the capability catalog, active backlog or permission to execute. The active task order is [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md); current source/wiring status is in [Implementation Catalog](../architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md), mirrored by [Source Manifest](../architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json). The matrix's older code baseline `f725d9b932b00126ba36fc9d2db1870830186aaf` is historical preparation provenance; use the catalog's `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` as the application-source baseline. As of this 2026-12-14 reconciliation, A-01–A-49 were NOT RUN; §16 supersedes that historical status with the owner-authorized current-source execution record. A-50–A-52 are the separately owner-authorized and executed exception recorded in §14. No further Actions/tests may be run without separate explicit owner authorization.

## 0A. Capability-to-check crosswalk

The exact machine-readable mapping is maintained in [Source Manifest](../architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) under each capability's `evidence_register.acceptance_matrix_checks`. This table clarifies scope; it does not mark any check as executed.

| Capability ID | Matrix rows | Interpretation |
|---|---|---|
| `auth_sessions` | A-05–A-13, A-44, A-49 | Runtime composition, migration safety, authentication/session and browser behavior |
| `crm_leads_tasks_assignment_interactions` | A-14–A-18, A-23–A-27, A-45, A-47 | Role/scope isolation, assignment, tasks, interactions and manager/agent workflows |
| `buyer_purchase_manual_intake` | A-19–A-22, A-28, A-45 | Manual purchase intake, validation, idempotency and provider boundary |
| `developer_project_property_catalogue` | A-29–A-34 | Catalogue read, role scope, provenance/staleness, BFF allowlist and demo-backend isolation |
| `buyer_requirements_matching` | A-35–A-43, A-46, A-48 | Requirements, SQL ranking/parity, scope, shortlist and held-showing fail-closed guard |
| `calendar_showings_feedback` | A-42–A-43 only | Tests only the Buyer Matching fail-closed dependency while calendar is absent; does not accept calendar/showing functionality |
| `local_admin_postgres_repository_adapter` | A-34 only | A-34 checks that demo Local JSON is not presented as canonical data in proxy mode; it does not accept this adapter |
| Other 11 capability IDs | — | Outside Gate A; remain NOT_RUN / NOT_ACCEPTED unless a separate gate and exact-SHA evidence are recorded |

## 1. Purpose and exit criteria

Gate A answers one question: can the already-integrated main baseline safely support a manager and two agents through employee login, purchase-lead intake, assignment, activity/task handling, developer catalogue and Buyer Matching, using the canonical Event Core backend?

Gate A is PASS only when all mandatory rows below have:
- an executed test or reproducible acceptance record against the exact candidate SHA;
- expected and actual outcomes recorded;
- no unresolved P0/P1 defect;
- test logs and database/migration evidence attached or linked;
- a reviewer-confirmed result.

Source presence, a test file existing, a green unrelated workflow, or a mergeable PR is not acceptance evidence.

Allowed statuses: `NOT RUN`, `RUNNING`, `PASS`, `FAIL`, `BLOCKED`, `NOT APPLICABLE`. Never translate missing logs, runner assignment failures, skipped jobs or unknown results into PASS.

## 2. Safety envelope

1. Use synthetic identities, phone numbers, leads, catalogue records and contracts only. No real buyer/customer personal data.
2. Use a disposable PostgreSQL 16 database created specifically for this run. Never point destructive acceptance scripts at shared, staging-with-real-data, or production databases.
3. Before any destructive DB command, print and verify the database host, database name, user and environment. Abort if any value is unexpected.
4. Keep production credentials, external provider credentials, payment rails, real notifications and reminder delivery disabled.
5. Do not enable migrations automatically on application startup. Apply through the guarded migration/acceptance entrypoint only.
6. Do not edit the migration manifest or allocate new migration IDs as part of Gate A.
7. Do not relax authorization, fail-closed behavior, idempotency, audit, or shortlist-presentation guards to make tests pass.
8. Preserve the exact tested Git SHA. Any code change after testing invalidates the affected results and requires rerunning the impacted rows.
9. Do not merge the calendar PR stack as part of Gate A. Its migration and runtime dependencies belong to Gate B.
10. Stop immediately on data loss, cross-agent access, unexpected external side effect, migration checksum mismatch, or an unexplained schema/ledger discrepancy.

## 3. Execution prerequisites

| Prerequisite | Required evidence | Status |
|---|---|---|
| Candidate SHA | Exact full SHA and clean working tree | PASS — tested source `7f8464d480cf823221481f6c6e819d6d946a668f`; current main `9178ca6d0c1dd4953a0ea2a6c84f669bdd4792f3` is docs-only ahead |
| Node runtimes | Node 22.23.4, 24 and 26 as CI matrix | PASS — source-tree run `52742988484` |
| PostgreSQL | Disposable PostgreSQL 16.15; record image digest and server version | PASS — guarded disposable PG16 jobs; pinned image digest in workflow |
| Dependencies | `npm ci --ignore-scripts --no-audit --no-fund` succeeds using committed lockfiles | PASS — source-tree, PG16 and runtime-role jobs |
| Environment | Test-only URLs/secrets; production/provider integrations absent | PASS — isolated test-only credentials and local disposable DBs; no provider credentials/ingress |
| Migration baseline | Manifest and checksums captured; clean database has no pre-existing app schema | PASS — current manifest 001–033; fresh-schema and migration-runner acceptance |
| Test artifacts | Logs, exit codes, job URLs, DB migration ledger snapshot | PASS — run/job URLs and structured report artifacts; migration/ledger assertions linked in PG16 job outputs |

Before execution, reconfirm that the source tree is still the expected baseline. If main has advanced from `f725d9b932b00126ba36fc9d2db1870830186aaf`, do not silently reuse this matrix: record the new SHA and compare the changed files, migration manifest, package scripts and runtime composition.

## 4. Test sequence and acceptance matrix

### A. Source integrity, build and package regressions

| ID | Surface | Execution | Acceptance criteria | Severity if failed | Status |
|---|---|---|---|---|---|
| A-01 | Release/source integrity | Existing source-tree CI integrity step | All referenced archive hashes, ZIP checks, lockfile hashes, package metadata and expected scripts validate | P1 | PASS — source-tree run `52742988484`, Node 22.23.4 |
| A-02 | Event Core app regression | From `apps/event-core`: `npm ci --ignore-scripts --no-audit --no-fund`; `npm test`; `npm run build` | All existing regression tests and build pass; no generated source drift | P1 | PASS — run `52742988484`, Node 22.23.4/24/26 |
| A-03 | Event Core server tests | From `apps/event-core/server`: `npm ci --ignore-scripts --no-audit --no-fund`; `npm test` | All server unit/contract tests pass | P1 | FAIL — latest main run `52825240660`: 69 persistent baseline identities on Node 22.23.4/24/26; 10 cleared vs pinned baseline 79; 0 new; see §18 |
| A-04 | Local Admin tests | From `apps/local-admin`: `npm ci --ignore-scripts --no-audit --no-fund`; `npm test` | All UI/BFF/auth-proxy and contract tests pass | P1 | FAIL — latest main run `52825240660`: 46 persistent baseline identities on Node 22.23.4/24/26; 2 cleared vs pinned baseline 48; 0 new; see §18 |
| A-05 | Runtime composition smoke | Start Event Core using test config and inspect health/startup logs | One canonical Event Core runtime starts; required repositories and routes are composed; no accidental Local JSON/demo backend in proxy mode | P0 | PASS — HTTP/PostgreSQL acceptance on Node 22.23.4/24/26; Chromium composition on Node 22.23.4 |

### B. PostgreSQL schema and migration safety

| ID | Surface | Execution | Acceptance criteria | Severity if failed | Status |
|---|---|---|---|---|---|
| A-06 | Clean install | Guarded Event Core PostgreSQL acceptance on a fresh disposable PostgreSQL 16 DB | Current manifest migrations 001–033 apply in declared order; schema constraints/indexes exist; migration ledger/checksums match | P0 | PASS — full runtime-role migration acceptance, run `52742988484` |
| A-07 | Migration runner integrity | `npm run test:migrations:postgres` in server package, using disposable DB only | Checksum mismatch, duplicate application, unknown ledger entries and invalid ordering fail closed; repeat run is safe | P0 | PASS — migration runner unit + PostgreSQL 16 acceptance, run `52742988484` |
| A-08 | Upgrade path | Reconstruct the exact documented pre-current 001–032 schema in disposable PostgreSQL 16, then run guarded migration 033 | Upgrade reaches the current 001–033 ledger/schema; pre-existing synthetic data is preserved; no destructive loss outside documented migration contract | P0 | PASS — PR #471 exact-head run `52749784164` and post-merge run `52750501010`; guarded migration/runtime-role acceptance succeeded both times, including the synthetic row/timestamp preservation assertion |
| A-09 | DB isolation | Inspect test DB identity and ensure no shared/prod URL can be selected | Every destructive test connects only to the explicitly created disposable database | P0 | PASS — guarded isolated PostgreSQL 16 targets; no shared/live DB |

Migration manifest membership is not proof of application. Record the exact migration names, checksums, applied timestamps and final schema version. If a supported upgrade fixture is not documented or cannot be produced, mark A-08 BLOCKED and do not invent a baseline.

### C. Employee authentication and authorization

Create synthetic manager, agent A, agent B and one explicitly unauthorized/disabled principal. Use separate sessions and isolated browser contexts.

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-10 | Valid employee login | Valid test credentials establish authenticated employee principal and session | P0 | PASS — HTTP/PostgreSQL + Chromium acceptance |
| A-11 | Invalid credentials | Generic denial; no session created; no sensitive account disclosure | P0 | PASS — generic denial/no session; HTTP/PostgreSQL acceptance |
| A-12 | Session expiry/revocation | Expired/revoked/disabled principal cannot access protected routes | P0 | PASS — expiry/revocation/deactivation; HTTP + Chromium acceptance |
| A-13 | CSRF/mutation integrity | State-changing request without valid required CSRF/origin/integrity proof is rejected | P0 | PASS — missing-CSRF mutation denied without state change; BFF/HTTP tests |
| A-14 | Manager scope | Manager can read agency-wide purchase leads and assign work within policy | P0 | PASS — manager agency scope; HTTP/PostgreSQL acceptance |
| A-15 | Agent A scope | Agent A can access only assigned lead records and permitted related tasks/interactions | P0 | PASS — assigned-agent scope; HTTP/PostgreSQL acceptance |
| A-16 | Agent B isolation | Agent B cannot read, update, enumerate or infer Agent A's restricted lead data by ID, filter, pagination or related resource | P0 | PASS — other-agent direct/API denial; HTTP + Chromium acceptance |
| A-17 | Unauthorized role | Unsupported, disabled or insufficient role receives deny-by-default response | P0 | PASS — deny-by-default role/action tests and runtime-role acceptance |
| A-18 | Audit atomicity | Authorized mutation and its audit evidence commit together; failed mutation leaves no false success audit | P1 | PASS — transactional audit/rollback and append-only PostgreSQL assertions |

For every negative authorization case, test both direct HTTP calls and UI navigation. Hiding a button is not authorization. Verify status code and response shape without leaking restricted record existence or personal data.

### D. Buyer intake, CRM and assignment

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-19 | Manual purchase lead intake | Manager/authorized intake creates a purchase-only lead with normalized contact identity and required provenance | P0 | PASS — manual purchase intake; HTTP/PostgreSQL acceptance |
| A-20 | Invalid/incomplete intake | Missing or invalid required fields rejected with actionable validation; no partial lead | P1 | PASS — invalid intake rollback/validation; PostgreSQL acceptance |
| A-21 | Duplicate/idempotent intake | Replaying the same idempotency key does not create duplicate leads or duplicate side effects | P0 | PASS — idempotent and concurrent replay/conflict; PostgreSQL acceptance |
| A-22 | Contact identity normalization | Equivalent supported phone/contact formats resolve according to canonical normalization without accidental cross-person merge | P1 | PASS — phone/contact normalization and collision-safe migration assertions |
| A-23 | Assignment | Manager assigns lead to Agent A; assignment history/audit is preserved | P0 | PASS — manager assignment and audit; HTTP/PostgreSQL acceptance |
| A-24 | Reassignment | Manager reassigns lead to Agent B; scope changes correctly and history remains auditable | P0 | PASS — reassignment, task handoff, replay and former-owner revocation; HTTP + Chromium |
| A-25 | Agent self-escalation | Agent cannot assign/reassign outside explicit permission policy | P0 | PASS — unauthorized agent assignment denied; PostgreSQL/HTTP assertions |
| A-26 | Task creation/completion | Authorized employee creates and completes a next task; task remains linked to the correct lead and actor | P1 | PASS — task create/complete and atomic interaction follow-up; HTTP/PostgreSQL + Chromium |
| A-27 | Interaction history | Calls/notes/interactions append to the correct lead with actor/time and do not overwrite history | P1 | PASS — append-only interaction/timeline evidence; HTTP/PostgreSQL + Chromium |
| A-28 | Provider ingress boundary | No provider/webhook path is treated as accepted unless a separate provider contract test exists; manual intake remains distinct | P1 | NOT APPLICABLE — provider/webhook ingress is not part of Gate A; manual intake is distinct and no provider E2E is claimed |

Do not claim provider webhook E2E is covered by manual intake tests. If provider ingress is not part of this main-baseline Gate A execution, record it as outside scope and preserve the blocker.

### E. Developer/project/property catalogue

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-29 | Catalogue read | Authorized user reads developer → project → property hierarchy through Event Core | P1 | PASS — developer/project/property reads; PostgreSQL + Chromium |
| A-30 | Catalogue role scope | Unauthorized/agent write attempts are denied; manager-only controls match documented policy | P0 | PASS — agent catalogue write denied; PostgreSQL acceptance |
| A-31 | Property provenance | External availability/price observation retains source and observation/check timestamps | P1 | PASS — source/check timestamps and availability provenance; PostgreSQL + Chromium |
| A-32 | Staleness semantics | Stale or missing observation is not presented as guaranteed live availability or reservation | P1 | PASS — stale/unknown availability is not represented as a reservation; PostgreSQL + UI assertions |
| A-33 | BFF route allowlist | Only explicitly allowed method/path/query combinations reach Event Core | P0 | PASS — explicit BFF method/path/query allowlist and CSRF tests |
| A-34 | Demo backend isolation | When Event Core proxy mode is active, Local Admin does not silently serve synthetic Local JSON data as canonical CRM/catalogue data | P0 | PASS — Event Core proxy mode disables Local JSON demo API; Local Admin BFF integration |

No real developer inventory or external reservation should be modified during these tests.

### F. Buyer Matching V2 and shortlist

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-35 | Buyer requirements create/update | Authorized manager/assigned agent updates only allowed requirement fields | P0 | PASS — buyer requirement save/update; PostgreSQL + HTTP acceptance |
| A-36 | Matching ranking | SQL computes canonical criterion metrics/disposition and ranking before LIMIT; no JS post-limit re-ranking | P0 | PASS — SQL canonical ordering/ranking before result limit; PostgreSQL fixtures |
| A-37 | SQL/JS parity | SQL and explainability evaluator agree on fixtures for supported criteria, boundary values and dispositions | P0 | PASS — independent SQL metrics vs JS evaluator parity; PostgreSQL fixtures |
| A-38 | Unknown/unsupported criteria | Unknown criteria fail closed or produce documented unsupported disposition; no silent permissive match | P1 | PASS — unknown/unsupported evidence disposition; PostgreSQL fixtures |
| A-39 | Scope isolation | Agent sees only eligible assigned-lead matches/shortlists; manager scope follows agency policy | P0 | PASS — assigned-agent scope and reassignment replay revocation; PostgreSQL/HTTP |
| A-40 | Shortlist add/update | Only owner-approved capabilities `buyer_requirement.update`, `buyer_shortlist.add`, `buyer_shortlist.update` are exposed and enforced | P0 | PASS — owner-approved requirement/shortlist command capabilities; PostgreSQL + HTTP |
| A-41 | Duplicate shortlist operation | Repeated add/update request is idempotent or returns documented conflict without duplicate rows | P1 | PASS — buyer command idempotency and changed-payload conflict; PostgreSQL |
| A-42 | Presented fail-closed guard | A shortlist item cannot be marked `presented` without accepted held-showing evidence for the same lead/property | P0 | PASS — presented transition rejected without matching held-showing evidence; PostgreSQL |
| A-43 | Calendar absence behavior | Until Gate B is accepted, the held-showing guard rejects presentation; tests must not bypass it | P0 | PASS — calendar absence keeps presented guard fail-closed; PostgreSQL |

Use fixed synthetic fixtures that cover exact matches, partial matches, excluded criteria, unavailable/stale properties, no-result cases, ranking ties, pagination/limit boundaries and cross-agent access. Record fixture IDs and expected ordering. Do not tune scoring thresholds during the test run.

### G. Local Admin browser acceptance

Run against Event Core proxy mode and disposable test database, with separate browser contexts for manager, Agent A and Agent B.

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-44 | Login/logout navigation | Correct authenticated state and session teardown; no stale privileged UI after logout | P0 | PASS — login/logout/session teardown; Chromium on Node 22.23.4 |
| A-45 | Manager workflow | Manager can intake, inspect, assign and review permitted purchase lead activity | P1 | PASS — manager intake/inspect/assign/activity workflow; Chromium on Node 22.23.4 |
| A-46 | Agent A workflow | Agent A sees assigned lead, requirements, matching results and shortlist controls permitted by policy | P1 | PASS — agent assigned-lead/requirements/matching/shortlist workflow; Chromium on Node 22.23.4 |
| A-47 | Agent B isolation | Agent B cannot access Agent A's record by UI navigation, copied URL or direct API request | P0 | PASS — separate-agent direct/API and UI isolation; Chromium on Node 22.23.4 |
| A-48 | Error/empty/loading states | API errors, no matches, stale catalogue and denied actions are explicit; no fake success | P1 | PASS — PR #470 exact-head and post-merge Chromium acceptance: empty response shows explicit no-candidates state; HTTP 503 shows accessible error alert and clears stale suggestions/shortlist; existing stale-request and denied-action coverage retained |
| A-49 | Refresh/session behavior | Refresh and navigation preserve valid session state; expired session returns to safe login state | P1 | PASS — refresh/session restore/expired and revoked session denial; Chromium on Node 22.23.4 |

Calendar/showing screens are intentionally excluded from Gate A because they are not integrated in main. Do not use prototype-only screens as evidence of canonical backend acceptance.

## 5. CI execution plan

The broad workflow is `.github/workflows/key-os-source-tree-ci.yml`. It includes source integrity, Local Admin tests, Event Core regression/build, Event Core server tests, disposable PostgreSQL 16 acceptance, session resolver spike and Argon2id native runtime. Its Node matrix is 22.23.4, 24 and 26; this expands to 15 jobs before other workflows.

Execution order:

1. Confirm PR/base/head SHA and workflow path filters. Ensure the workflow actually triggers for the tested files.
2. Run package-level Node tests and build once on the exact candidate SHA.
3. Run Local Admin PostgreSQL acceptance against its own disposable database.
4. Run Event Core PostgreSQL acceptance against its own disposable database.
5. Run migration-runner acceptance and preserve ledger/checksum evidence.
6. Run browser acceptance against the same candidate SHA and disposable DB snapshot.
7. Run the required CI matrix. Wait for every required job to finish; inspect logs, not just aggregate status.
8. Record skipped, cancelled, queued, runner-unassigned and no-log jobs as NOT RUN/UNKNOWN.
9. Repeat only failed or invalidated checks after a fix, then rerun the complete required acceptance set on the final candidate SHA.

Do not dispatch the full matrix repeatedly for each stacked PR. Do not treat the standalone session-resolver spike job as proof that the integrated Event Core auth path is accepted. Do not treat the legacy `event-core-unit-tests.yml` workflow as a general PR check; its trigger is limited to a legacy branch push and manual dispatch.

## 6. Defect severity and stop rules

- **P0:** cross-user/role data access, auth/session/CSRF bypass, destructive migration/data loss, duplicate financial/business side effect, unauthorized mutation, false success or bypassed held-showing guard. Stop Gate A; no merge.
- **P1:** core workflow unusable, incorrect ranking, broken audit/assignment, incorrect catalogue provenance, non-idempotent core intake, reproducible build/test failure. Gate A cannot pass.
- **P2:** cosmetic or low-impact usability issue with safe workaround; document owner and due date. May be accepted only by explicit owner review and must not affect data/security correctness.

Never downgrade severity merely to unblock a PR.

## 7. Evidence record template

Complete one record per test ID:

| Field | Value |
|---|---|
| Test ID | A-__ |
| Candidate full SHA | |
| Environment / Node | |
| PostgreSQL image + version | |
| Database identity (no secrets) | |
| Command or browser scenario | |
| Expected result | |
| Actual result | |
| Exit code / HTTP result | |
| Log or Actions URL | |
| Fixture IDs (synthetic only) | |
| Status | NOT RUN |
| Defect link / notes | |
| Reviewer and date | |

At the end, attach:
- test summary by ID and status;
- all failed/skipped/blocked jobs with explanation;
- migration ledger and checksum snapshot;
- synthetic fixture manifest;
- security/authorization negative-path evidence;
- browser screenshots or trace IDs without personal data;
- exact final tested SHA.

## 8. Gate A decision template (reference only)

Gate A may be marked PASS only if A-01 through A-49 are PASS or explicitly NOT APPLICABLE with a written reason approved by the owner. Any P0/P1 failure, unknown job, missing migration evidence or untested cross-agent isolation blocks PASS.

A PASS may be considered evidence in a later Release Control review only; it does not automatically authorize another gate or task. It never authorizes production deployment, real customer data, live developer inventory writes, reminders, payment operations or public release.

**Current decision: PREPARED / NOT EXECUTED / RELEASE BLOCKED.**


## 9. Current-main owner-policy clarification — 2026-12-25

This addendum clarifies existing Gate A acceptance semantics. It does not change the matrix's `PREPARED / NOT EXECUTED` status, authorize execution, or approve any new feature.

### A-14–A-16 — lead read authorization
The owner-approved first-slice D-05 action policy explicitly names `lead.read.agency` for managers and `lead.read.assigned` for agents. The HTTP collection and item handlers must invoke the matching named action before repository access; SQL record scope remains an independent defense-in-depth requirement. Current main now invokes the role-specific named action before lead collection/detail repository access (manager: `lead.read.agency`; agent: `lead.read.assigned`), and fails closed if the policy is absent, denied or throws. Focused tests are authored at current source baseline `50f9e6d4`; they have not been executed. SQL record scope remains an independent defense-in-depth requirement.

### A-15–A-16 — contact detail boundary
D-08 owner policy permits an agent to read contact details only when at least one linked lead is assigned to that agent. Manager-wide lead visibility does not grant contact details. The current contact repository enforces the agent/assigned-lead predicate; the HTTP detail handler delegates to it. The standalone contact route remains denied by the Local Admin BFF and has no current UI caller. A standalone browser contact workflow is not an additional Gate A acceptance requirement; keep it unexposed unless a concrete first-slice user path and its minimal response contract are approved.

### D-07 — task read and reassignment handoff
Task visibility is owner-decided as task assignee OR current responsible agent of the linked lead. The repository SQL predicate and tests enforce this boundary. The owner-approved D-05 named-action map does not currently define a separate task-read action. Do not invent `task.read.visible` as an approved capability; any expansion of the named-action matrix requires an owner decision. Manager reassignment handoff is narrow: the manager may preview and explicitly select recipients for open tasks on the lead being reassigned, not gain general task access.

### A-24 — manager reassignment
A-24 requires manager reassignment with correct scope change and auditable history. Read together with D-06/D-07, the command must require a reason, use concurrency/version checks, preserve assignment history/audit, and explicitly choose each open-task recipient in one atomic operation. Current main now contains the manager reassignment UI: lead-specific preview, mandatory reason, explicit active-agent recipient for every open task, expected lead/task versions, idempotency request ID and conflict refresh. `lead-reassignment-ui-contract.test.mjs` is aligned and authored, NOT_RUN. The older `lead-list-request-sequence.test.mjs` still expects obsolete source markers and is not valid evidence. PR #216 is now an overlapping/superseded candidate; keep Draft, do not merge, and reconcile unique deltas before any close action. A-24 remains NOT RUN.

### A-27 — interaction write vs interaction-history read
A-27's current Gate A acceptance is append semantics for the interaction write path: the interaction is associated with the correct lead and trusted actor/time, and a repeat does not overwrite prior records. Current main's POST interaction + next-task transaction and repository tests are the relevant source contracts. A-27 does not by itself approve a GET timeline/read-history feature. D-09 activity/external-event/audit read, projection and retention policy remains open; PR #215's interaction-history GET/UI must remain parked pending that decision.

### Candidate scope boundary
PR #213 originally carried owner-approved lead-read action enforcement, but that hunk is now implemented on main at `66e6aae4` / `50f9e6d4` and is redundant. Its same patch also introduces new `contact.read.via_assigned_lead`, `task.read.visible` and calendar action names. Those additions are not all part of the owner-approved D-05 first-slice map; calendar actions belong to the separately gated calendar/showing scope. Do not merge the complete PR as-is. Rework/split it and park the new task/contact/calendar named actions until their policy and release scope are explicitly approved.

All rows remain `NOT RUN`. No test, CI, browser, runtime, PostgreSQL, migration or deployment execution occurred as part of this clarification.

## 10. Current-main static blockers and candidate status — G244 (2026-12-25)

This addendum records source/document reconciliation only. It does not execute or upgrade any acceptance row.

- **Buyer Matching A-35–A-43:** current-main migration 023 defines key_properties.external_availability but not key_properties.status. Current-main Buyer Matching repository queries status and its PostgreSQL assertion fixture inserts/updates status. A clean database built from active migrations 001–025 therefore cannot satisfy that fixture as written. D-11 remains OPEN; do not silently substitute external_availability for a separately owned lifecycle state or add a new column without owner approval. Keep Buyer Matching PostgreSQL acceptance BLOCKED; all rows remain NOT RUN.
- **CRM lead reads A-14–A-16:** D-05 source enforcement is now present on main; focused manager/agent and fail-closed tests are authored but not run. PR #213's read-action hunk is redundant; its other unapproved action additions remain a split/rework boundary.
- **Interaction history A-27:** PR #215 is an OPEN/DRAFT candidate for a bounded agent-only history projection (1 ahead / 25 behind / 8 changed paths; GitHub mergeable=false at G244 comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4). It excludes free-text notes/outcome pending field-visibility approval. It is not in main and is not accepted.
- **Manager reassignment A-24:** current main now contains the reassignment UI and a dedicated contract test; both are source-present, NOT_RUN. PR #216 remains OPEN/DRAFT with 8 ahead / 152 behind / 2 changed paths against current main and overlaps the already-present UI; do not merge the stale candidate. Its legacy test markers are mismatched; preserve the PR until unique deltas are reconciled. A-24 remains NOT RUN pending exact-SHA and browser acceptance.
- **AP-01 calendar/showing/attachments:** PR #213 is OPEN/DRAFT, 70 commits ahead / 25 behind / 58 changed paths at G244 comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4, and GitHub reports mergeable=false. Its migrations 028/029/030/032/033/035 remain deferred and unregistered; 031 remains intentionally deferred and 034 intentionally unused. No candidate migration is active.
- **Donor closure:** PRs #180–#209 in the AP-01/Buyer Matching/CRM donor stream have been refreshed against live GitHub as CLOSED / UNMERGED where individually checked. Their branches/provenance remain preserved; closure does not mean unique behavior was discarded.
- **Execution boundary:** no tests, Actions, PostgreSQL, migration execution, runtime, browser or deployment acceptance was performed in G244. The matrix remains PREPARED / NOT EXECUTED / RELEASE BLOCKED; all rows remain NOT RUN unless a later exact-SHA evidence record explicitly changes them.
## 11. Exact candidate CI evidence — G246 (2026-12-25)

These are pre-existing GitHub Actions results read from exact PR head commits; G246 did not trigger or rerun any workflow. They do not change Gate A's current-main acceptance status.

| Candidate | Head SHA | Check runs | Result |
|---|---|---:|---|
| #213 | `413aeeca7bc896b12c6742e08c098a9ac8fed17b` | 17 | 6 success / 11 failure |
| #215 | `ae90513dbd09026f2fe93b0e625da2b9ce878ec9` | 17 | 7 success / 10 failure |
| #216 | `77852b82781767c633c14209470b513eac8a6665` | 16 | 6 success / 10 failure |

**Shared failures and exact causes**
- **Source integrity:** all three candidates fail the checksum check for `apps/event-core/server/package-lock.json`. The workflow uses `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-11-01.sha256`, which expects `5eba221aa282654369f0ae7814c1c0bd817326e1298c5b1d40dbdac9ae8e1263`. The package-lock Git blob is identical on main and all three candidate heads (`a31b86140a89f65c7c7e7a782cf24f432e329867`), so the mismatch is shared with the main baseline. Main itself has no check run; do not claim a main CI failure.
- **Event Core PostgreSQL acceptance:** all three candidates fail at `manual-lead-repository.createLead` with `invalid_unsupported_fields`. The source blob is identical on main and all candidate heads (`b5538af87fc2a8c50d901fa1c3fca3f4de2ce596`). The PostgreSQL fixture sends `property`, `interestType`, and `status`, which the repository rejects, and omits the required `requestType='purchase'`. Main and #215/#216 have the same test-file blob; #213 modifies the file but retains this invalid command. Classify as a shared source/test contract mismatch, not accepted behavior.
- **Local Admin auth/UI:** all three candidate heads report 64 failing tests. Named examples include `lead-list-request-sequence.test.mjs` and marketing UTM/campaign projection assertions. No exact-base main run is available, so whether these failures predate the candidates is unresolved.
- **Spike proof:** PR #213's separate first-crm-cycle-integration workflow fails because a spike query expects `i.calendar_event_id` after applying only legacy 001–009 and assignment proof schema. PR #215's equivalent proof passes. This is a spike acceptance artifact, not proof of failure in the current first-slice runtime.

**Narrow passing checks**
- Native Argon2id runtime on Node 22.23.4, 24 and 26 passes on #213/#215/#216.
- Opaque session resolver unit and PostgreSQL 16 checks pass on #213/#215/#216.
- The canonical Event Core/contact/assignment proof passes on #215; it fails on #213 for the spike-only missing calendar_event_id column. #216 does not run that proof.

**Acceptance interpretation**
- Keep all Gate A matrix rows NOT_RUN for current main. Candidate CI is exact-head evidence, not current-main acceptance or release approval.
- The specific manual-intake PostgreSQL fixture/repository mismatch was corrected on main by test-only commit `f238be1480589d7c6c3572c4c5f1d609fb904371`; A-19–A-22 remain NOT RUN pending authorized exact-SHA disposable-PostgreSQL acceptance. Do not weaken repository validation.
- Buyer Matching A-35–A-43 remains independently blocked by the D-11 `key_properties.status` vs migration-023 `external_availability` mismatch. The current candidate PostgreSQL run fails earlier at manual lead creation and therefore does not reach Buyer Matching assertions.
- Argon2/session narrow passes do not accept the complete auth/session Gate A boundary.
- Links: [#213 workflow run](https://github.com/nivsuvorov-wq/Agency/actions/runs/51771869891), [#213 spike proof](https://github.com/nivsuvorov-wq/Agency/actions/runs/51771870026), [#215 workflow run](https://github.com/nivsuvorov-wq/Agency/actions/runs/51772010863), [#215 auth/UI run](https://github.com/nivsuvorov-wq/Agency/actions/runs/51772010822), [#216 workflow run](https://github.com/nivsuvorov-wq/Agency/actions/runs/51772471925), [#216 auth/UI run](https://github.com/nivsuvorov-wq/Agency/actions/runs/51772471918).

## 12. SYNC-06 owner-approval and execution prerequisites — G250 (2026-12-25)

This checklist separates policy decisions, engineering repairs and execution authorization. It does not change any Gate A row status. All 49 rows remain NOT RUN.

### Owner / policy decisions required
| Item | Decision required | Current disposition |
|---|---|---|
| D-09 / A-27 | Whether an agent interaction-history GET/timeline is in first-slice scope; permitted fields (especially notes/outcome), visibility and retention. | OPEN; PR #215 PARKED. Append-only interaction POST remains the accepted scope. |
| D-10 / A-18, A-06–A-09 | Audit ownership, role-level read/write privileges, retention and separation of migration/runtime DB roles. | OPEN; effective grants and target DB history UNKNOWN_NOT_VERIFIED. |
| D-11 / A-35–A-43 | Whether property lifecycle status is a distinct field from external availability, and the allowed lifecycle transitions/semantics. | OPEN; do not map external_availability onto status or add a column without approval. |
| A-28 | Explicitly keep provider/webhook ingress outside this manual-intake Gate A scope or approve a separate provider contract. | NOT ACCEPTED; manual intake is not provider acceptance. |
| A-24 / D-06 / D-07 | Verify current-main manager reassignment UI: lead preview, required reason, explicit recipient per open task, expected versions and idempotency; retain audit/atomicity invariants. | Source and focused contract test present; NOT_RUN; exact-SHA backend and browser acceptance absent. PR #216 is overlapping/superseded, not a merge candidate. |

### Engineering / source-test prerequisites
| Item | Required work | Evidence required before acceptance |
|---|---|---|
| A-01 | Reconcile `apps/event-core/server/package-lock.json` against the 2026-11-01 lockfile checksum manifest. Determine whether the lockfile or manifest is authoritative; do not update dependencies merely to silence CI. | Exact SHA-256 agreement and green source-integrity check on the tested SHA. |
| A-04 | Reconcile the 64 Local Admin test failures against current-main source. Several auth/catalog/finance/lead assertions are visibly stale or inconsistent; no exact-base main run exists, so do not attribute all failures to candidate PRs. | Exact-main test result, categorized failures, corrected source/test contracts and rerun evidence. |
| A-12 / A-44 / A-49 | Verify the source-wired login/logout/session-restore flow: Event Core logout handler and HTTP route, Local Admin BFF route, UI sign-out, host-only CSRF cookie and `/api/crm/me` restore. | Source and focused contract tests present; NOT_RUN. Exact-SHA HTTP/browser acceptance must cover reload, expiry, revocation, CSRF replay and stale privileged UI. |
| A-14–A-16 | Invoke the owner-approved `lead.read.agency` / `lead.read.assigned` action authorizer in lead collection/item GET handlers before repository access; preserve independent SQL scope. | Positive manager/assigned-agent tests plus negative missing/denied-action tests proving no repository access. |
| A-19–A-22 | Correct the manual-lead PostgreSQL fixture to match the accepted purchase-only repository contract (`requestType='purchase'`); remove unsupported `property`, `interestType`, `status` unless a separately approved contract adds them. Do not weaken repository validation. | Passing manual-intake PostgreSQL assertions on disposable DB, with idempotency and identity-conflict cases. |
| A-24 / A-45 | Verify current-main reassignment UI against D-06/D-07 and run manager/Agent A/B browser workflows for explicit per-task recipients, reason, versions and idempotency. | Exact-SHA tests and browser trace; PR #216 is overlapping/superseded and must not be merged as-is. |
| A-29–A-34 | Keep catalogue schema/repository/HTTP/BFF contracts aligned; execute migration 023 and PostgreSQL assertions only in disposable DB after authorization. | Catalogue CRUD/read-scope, provenance/freshness, BFF allowlist and demo-isolation evidence. |
| A-35–A-43 | After D-11 decision, align Buyer Matching repository, SQL evaluator, migration, fixture and parity assertions as one contract. Keep held-showing guard fail-closed until Gate B evidence exists. | SQL/JS parity, scope/shortlist/unknown criteria and held-showing PostgreSQL assertions on disposable DB. |
| A-45–A-48 | Provide manager and Agent A/B browser workflows; test Agent B using a separate browser context, copied URL and direct API request; verify empty/loading/error/denied states. | Browser screenshots/traces without personal data, cross-agent negative proof and exact tested SHA. |

### Execution authorization and evidence package
1. Owner explicitly authorizes a bounded test window and disposable PostgreSQL 16 target; no shared or production database, credentials or customer data.
2. Before database execution, record DB identity, active migration manifest 001–025, applied migration ledger/checksums, role grants and isolation proof. Keep AP-01 migrations deferred/unregistered.
3. Run deterministic package/unit tests and CI only on a named exact SHA after Actions availability and explicit authorization; do not infer a main PASS from candidate runs.
4. Run PostgreSQL acceptance only on the newly created disposable database; preserve PostgreSQL version, full logs, migration result, fixture manifest and disposal confirmation.
5. Run browser acceptance with separate manager, Agent A and Agent B contexts; preserve sanitized screenshots/traces and direct-API denial evidence.
6. Gate A may be PASS only when A-01–A-49 are PASS or individually owner-approved NOT APPLICABLE, with no unknown job, P0/P1 failure or missing migration/security evidence.

**Current decision remains PREPARED / NOT EXECUTED / RELEASE BLOCKED.** Candidate CI results in G246 are historical exact-head evidence, not current-main acceptance. No test, Actions, PostgreSQL, migration, runtime, browser or deployment execution is authorized by this checklist.

## G252 — current-main test-fixture corrections and catalogue UI boundary (2026-12-25)

- **Manual intake A-19–A-22:** `postgres-acceptance.mjs` fixture correction is on main at commit `f238be1480589d7c6c3572c4c5f1d609fb904371`, blob `03173bac489e8c4d6631dc8692abd5de6ae18b1d`. Both manual `createLead` fixtures now pass `requestType: 'purchase'` and no longer pass unsupported `property`, `interestType` or `status` fields. The previous candidate CI failures are pre-fix exact-head evidence; no current-main rerun occurred.
- **Catalogue A-29:** `real-estate-catalog-repository.test.mjs` correction is on main at commit `3621a3d7330d53f635b8f899aa367306e732937b`, blob `7823b67a119a234cf35f8b100cc3b86fa012fdc0`. All three property query fixtures now use `externalAvailability: 'available'` rather than the invalid `status` property filter. Production repository/schema behavior was not changed.
- These are test-only fixture corrections. No test, Actions workflow or PostgreSQL acceptance was run after either edit. A-19–A-22 and A-29 remain NOT RUN; candidate CI results remain historical and cannot be promoted to current-main PASS.
- **Catalogue UI A-48 source update:** current `app.js` now owns catalogue request sequence and discards stale responses; `catalog-ui-request-sequence.test.mjs` now matches the current renderer/loader. The focused test is authored, NOT_RUN; browser stale-response acceptance is absent. A-48 remains NOT RUN, but the previously recorded source/test mismatch is superseded.
- Gate A remains PREPARED / NOT EXECUTED / RELEASE BLOCKED. No acceptance row is upgraded by these test-source edits.

## G255 — D-05 lead-read source implementation update (2026-12-25)

- Main `crm-http.mjs` blob `e4670d6472adf7686ddc0856ed75f70adf0ee569` now checks `lead.read.agency` for manager and `lead.read.assigned` for agent before both lead collection GET and lead detail repository access. Missing, denied or throwing action policy returns 403 before repository access.
- `crm-http.test.mjs` blob `44867db592dbd2031b43e240f87aaa487f22df92` adds positive role-specific and negative fail-closed/no-repository-call coverage. Implementation commit `66e6aae4b2564fe62f6740de35f2c509735629b7`; test commit `50f9e6d4a81af2b36d3d5bd703442ec271c117de`.
- Status: SOURCE_IMPLEMENTED / TESTS_AUTHORED_NOT_RUN / GATE_A_NOT_RUN. This closes the lead collection/detail named-action source gap only; it does not accept session, browser, SQL scope or production authorization behavior.
- PR #213's corresponding lead-read hunk is now overlapping/redundant. Keep #213 Draft and rework/split its unapproved contact/task/calendar action additions; do not merge the complete PR.


## G256 — owner-authorized source remediation (2026-12-25)

- **A-12 / A-44 / A-49:** source now mounts logout through Event Core and Local Admin BFF, verifies the live-session CSRF/Origin contract, revokes only the current session, clears both cookies, and restores a valid session after reload through a same-origin CSRF bootstrap cookie plus authenticated `GET /api/crm/me`. Cookie serialization, logout HTTP, BFF and UI tests are authored but NOT RUN.
- **A-24:** manager reassignment UI is now in main using the existing preview/command contract. It requires a reason and explicit recipient for each open task, carries expected lead/task versions and idempotency, and forces preview refresh on stale conflicts. PR #216 was not merged; its UI behavior was ported as a bounded source change. Browser/HTTP evidence is absent.
- **A-48:** catalogue loader now owns immutable request snapshots and sequence IDs; stale reads are invalidated on workspace/search changes and cannot publish results/errors/loading cleanup. The focused test is aligned with the actual renderer/loader. Tests are authored but NOT RUN.
- **D-05:** G255 named-action source enforcement remains present; the focused test was strengthened to assert authorization precedes repository access. NOT RUN.
- **Acceptance statuses remain unchanged:** A-01–A-49 are all `NOT RUN`. Source presence and authored tests do not establish HTTP, PostgreSQL, CI, browser or production acceptance. No Gate A row is upgraded.
- Out of scope and unchanged: D-09, D-10, D-11, A-28, package-lock checksum reconciliation, AP-01 migrations, migration ledger/checksums and effective DB-role grants.
- No tests, Actions, PostgreSQL, SQL execution, migrations, runtime, browser, deployment or production data were used. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

## G256 — current-main source reconciliation for auth, lead UI and catalogue (2026-12-25)

Current main snapshot `264d572ede2a8722f5fc7f4377e7b2d6ed9637f4` is 152 commits ahead / 0 behind / 36 changed paths relative to application-source baseline `f70a8094ca0e18c2755ce65b504c9c53c90cd872`. The delta contains 12 runtime/BFF/UI source paths, 12 test paths and 12 documentation/control paths; no SQL migration, workflow or runtime configuration path changed. Tree: 1,039 entries / 919 blobs / 253 docs.

- A-12/A-44/A-49: login/logout/session restore source is wired across Event Core runtime/HTTP, Local Admin BFF and browser UI; CSRF cookie is issued/read/cleared; `/api/crm/me` restore and sign-out control exist. Focused tests are authored, NOT_RUN.
- A-14–A-16: D-05 role-specific lead-read action is enforced before lead list/detail repository access; runtime injects `authRuntime.authorizeAction`; focused positive/negative tests authored, NOT_RUN.
- A-24: manager reassignment UI is source-present with preview, required reason, explicit open-task recipients, expected versions and idempotency; dedicated contract test authored, NOT_RUN. PR #216 overlaps current main and is not to be merged as-is.
- A-48: catalogue request ownership/stale-response guard and aligned focused test are source-present, NOT_RUN. The legacy `lead-list-request-sequence.test.mjs` still contains obsolete reassignment source markers; do not treat it as valid coverage.
- A-19–A-22 and A-29–A-32 test fixture/filter corrections remain authored only; no test execution after the edits.

**Acceptance boundary:** A-01–A-49 remain NOT RUN. No Node test, GitHub Actions, PostgreSQL, SQL migration, runtime, browser, deployment or production acceptance was performed.

## G257 — current-main logout control reconciliation (2026-12-25)

- Current-main `auth-ui.js` (`343fe8b6466583cc62a453a8e5b874819764bfef`) retains password-only login, session restore gated by authenticated `/api/crm/me`, and CSRF-protected logout. Deferred MFA/TOTP and employee activation/reset remain unexposed.
- Current-main `app.js` (`45a50c4b01c8edc274a7b5bf62e00a65843832b9`) renders the shared logout control in both authenticated workspace headers. Current `index.html` (`20a542c8feb50fe803cdbda385d6e4fcd87a1e5f`) loads `auth-ui.js` and does not depend on a hidden `logoutBtn`.
- Current auth UI contract test (`233f84320ebe305e800ed07d4a2a0077a3f974ae`) asserts this UI wiring and deferred-scope boundary. It is authored, NOT RUN.
- This is a source reconciliation only. A-12/A-44/A-49 remain NOT RUN pending exact-SHA tests and HTTP/browser evidence. A-01–A-49 remain NOT RUN; no Gate A row is upgraded.


## G258 — repository provenance refresh (acceptance unchanged, 2026-12-25)

- Current main has advanced from G257 source snapshot `fddd19701a41068b49a26817a152bf54bed7c2a2` through 15 documentation-only commits across 10 paths. No source or test file changed in this delta.
- Live branch census: 243 refs. Open PR comparisons at G258 start: #213 70 ahead / 199 behind / 58 paths; #215 1 / 199 / 8; #216 8 / 199 / 2. All remain OPEN/DRAFT/UNMERGED.
- PR dispositions unchanged: #213 KEEP DRAFT / REWORK-SPLIT; #215 PARK pending D-09; #216 KEEP DRAFT as superseded donor provenance only.
- No test, CI, HTTP, PostgreSQL, browser or deployment evidence was produced. Gate A A-01–A-49 remains NOT RUN; no row is upgraded.


## 13. Owner decision D-11 and Buyer Matching source alignment — 2026-12-27

- **D-11 is CLOSED for MVP-04 by explicit owner approval.** Do not add an internal property lifecycle field. `key_properties.external_availability` is an external observation only; suggestions and shortlist eligibility require the latest value `available` and a non-null `availability_checked_at`. The UI must show source (`source_label`, falling back to `source_kind`) and check timestamp. No numeric freshness TTL is introduced; the timestamp is the freshness context. Availability is not a reservation or guarantee.
- **Implementation candidate:** branch `fix/mvp04-external-availability-contract-2026-12-27` / PR #241 aligns Buyer Matching repository reads, suggestion filters, add/update guards, PostgreSQL fixtures, SQL/JS parity assertions and Local Admin rendering. The schema-only acceptance work from PR #239 is incorporated and expanded to assert the migration-023 observation fields/checks; the PostgreSQL harness now invokes both schema and repository parity assertions.
- **Acceptance remains NOT RUN.** The current main at candidate creation is `932f7ec6904b72190ccaf3aa123b8f8f7de5ec35`; PR #241 is a candidate, not main acceptance. No PostgreSQL 16, Node test, browser acceptance or GitHub Actions run is claimed. Gate A A-35–A-43, A-46 and A-48 remain NOT RUN until exact-head disposable PostgreSQL and browser evidence is recorded.
- **Remaining owner-policy gaps:** Buyer Matching GET named-action mapping and the shortlist predecessor-state transition graph remain OPEN. Existing role/resource checks and held-showing fail-closed guard are preserved; no new grant or transition rule is inferred. Calendar/showing positive path remains outside MVP-04.

## G259 — Buyer Matching read-action and current-main source reconciliation — 2026-12-29

This section supersedes the older §13 carry-forward statement that Buyer Matching GET named-action mapping remains open. The owner resolved this on 2026-12-27 in D-05 policy §20.

- Buyer Matching GET reuses existing role-specific lead-read actions: agent `lead.read.assigned`; manager `lead.read.agency`. No new `buyer_matching.read` action is authorized.
- Current `crm-http.mjs` enforces the mapped action before Buyer Matching repository access; unsupported roles and missing, denied or throwing policies fail closed. `crm-http.test.mjs` covers both role mappings, pre-repository ordering and negative policy cases.
- Buyer Matching repository lead scope remains independently mandatory. This action mapping does not replace purchase-lead validation, assignment/agency scope, or field projection.
- **Acceptance status is unchanged:** Buyer Matching Gate A rows A-35–A-43, A-46 and A-48 remain NOT RUN unless an exact-SHA evidence entry elsewhere in the active Release Control states otherwise. The shortlist predecessor-state transition graph remains an owner-policy gap; do not infer transitions. Calendar/showing positive acceptance remains deferred.
- This is a source/policy correction only. No test execution, Actions rerun, PostgreSQL operation, migration, browser test, deployment or product-scope change occurred.

## 14. Owner-approved Gate A extension — catalogue navigation (2026-12-30)

The owner approved bringing the demonstrated catalogue deep-link/history gap into the active Gate A first-slice journey. This extension covers only the mounted Local Admin catalogue; it does not activate or imply global search, additional backend routes, new catalogue permissions or deferred modules.

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-50 | Direct catalogue deep link and refresh | A valid URL restores catalogue kind, query, supported filters, page offset and selected record after authenticated workspace initialization. Invalid record IDs/filters fail closed to a safe list state. | P1 | PASS — Chromium on Node 22/24/26 |
| A-51 | Record selection and browser history | Manual record selection creates a URL/history entry; Back/Forward restores the prior selection and catalogue state without stale requests overwriting the current view. | P1 | PASS — Chromium on Node 22/24/26 |
| A-52 | Filter and pagination restoration | Search/status/availability/project filters and pagination are reflected in the URL and restored on refresh/history navigation; changing filters resets the page and selection. | P1 | PASS — Chromium on Node 22/24/26 |

Acceptance requires exact-head Local Admin and Event Core navigation contract tests, plus browser verification of direct URL, refresh, selection, filter, pagination and Back/Forward behavior with synthetic data. Existing A-01–A-49 statuses are unchanged. The legacy assertion that assumes global-search catalogue routing is outside this extension because global search is not mounted in the first-slice runtime; do not wire it as part of this work.

### A-50–A-52 evidence — PR #465 — 2026-12-30

- Exact PR head: `dbb8d656991d07facb641be7a44296f4dee8dbd6`; tested merge tree: `b0e122fe8de9872dc983d65696229f958657a933`.
- Chromium acceptance in `employee-first-login-chromium-acceptance.mjs` now drives the actual authenticated manager UI against isolated PostgreSQL 16 + Event Core + Local Admin using synthetic fixtures. It verifies direct catalogue URL with selected property/query/availability/project filter, refresh restoration, filter Back/Forward, two distinct record selections with Back/Forward, a real 51-record project fixture with next-page navigation, pagination Back/Forward and refresh on page two.
- Source-tree PostgreSQL 16/Chromium acceptance passed on Node 22.23.4, 24 and 26. Focused Event Core/PostgreSQL 16/Local Admin acceptance passed; scoped read-route, lead-record URL/BFF/UI and Local Admin auth proxy/UI workflows passed.
- Broad source-tree suites remain baseline-red, but structured exact-head comparison validated all six suite/runtime pairs: 0 new failures; Local Admin 48 persistent per runtime; Event Core 71 persistent per runtime and 8 cleared against pinned baseline. The comparison and cross-runtime validation jobs passed. Do not describe broad suites as green.

## 15. Current execution boundary — 2026-12-30

- **A-50–A-52:** PASS on exact PR #465 code head `dbb8d656991d07facb641be7a44296f4dee8dbd6`, with real Chromium/PostgreSQL 16 synthetic-data acceptance on Node 22.23.4, 24 and 26. PR #465 merged as `1fa7d433c265372375132eaba2932ce8fee05277`; post-merge source-tree run `52733291326` passed the same acceptance on all three runtimes.
- **A-01–A-49:** this older execution-boundary note is superseded by §16. Use the row-level outcomes and exact-source evidence recorded there; do not infer a full Gate A PASS from the passing subset.
- **Overall Gate A:** NOT ACCEPTED / RELEASE BLOCKED. The A-50–A-52 extension is accepted independently; it does not imply completion of the full A-01–A-49 matrix, production readiness or live pilot authorization.


## 16. Owner-authorized A-01–A-49 execution record — 2026-12-30

### Authorization and exact source

- Owner explicitly authorized execution/assessment of A-01–A-49 in the project conversation on 2026-12-30. This authorizes only the Gate A test/acceptance scope; it does not authorize production/shared DB access, provider ingress, external side effects, deployment, paid infrastructure, migrations outside guarded disposable acceptance, or manual Actions dispatch/reruns.
- Exact post-merge application/test source checkpoint: `882984a16269d86a9c6a11eeb93eca7f1d33894b`. PR #470 adds only synthetic Chromium assertions in `employee-first-login-chromium-acceptance.mjs`; no application/runtime, route, policy, schema, migration, package or workflow behavior changed. Subsequent main commits recorded release/acceptance documentation only. Earlier source-tree run `52742988484` at `7f8464d480cf823221481f6c6e819d6d946a668f` remains valid for unchanged A-01–A-47/A-49 paths; PR #470's exact-head run and post-merge run provide the additional A-48 evidence.
- Main push workflow: [run 52742988484](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484). All 15 jobs completed; the report-set validation/baseline comparator job passed. No manual dispatch or rerun was used.

### Results by execution family

- **A-01:** source/archive/lockfile/package integrity step passed on Node 22.23.4.
- **A-02:** Event Core application regression and build passed on Node 22.23.4, 24 and 26.
- **A-03:** Event Core server unit/contract suite failed on all three runtimes with 71 persistent inherited failure identities; 8 identities cleared relative to pinned baseline 79. The structured comparator found zero new failure identities. The 71 identities were previously crosswalked to deferred/unmounted domains or dormant subpaths; this does not change the row's FAIL status because the row's stated acceptance criterion requires the full server suite to pass.
- **A-04:** Local Admin unit/contract suite failed on all three runtimes with 46 persistent inherited identities; 2 cleared relative to pinned baseline 48. The structured comparator found zero new failure identities. The row remains FAIL; a green focused workflow or browser pass does not override the full-suite criterion.
- **A-04 failure crosswalk:** all 46 identities were inspected from the structured Node 22.23.4 report. Forty-two are in `crm-ui-request-sequence.test.mjs` and assert removed/stale helpers or selectors for custom-field values, sales analytics/KPI, deal documents/attachments, generic object metadata/records, saved views, finance, calendar/showing, widgets and page layouts. The remaining four are two finance-file failures and two marketing-attribution UI contract failures. These test targets are not mounted as active first-slice journeys in the current Event Core runtime/BFF. No failure identity names the active lead list, task, assignment/handoff, interaction, catalogue, Buyer Matching or employee-auth browser path. This crosswalk explains scope but does not turn the broad Local Admin suite green; A-04 remains FAIL until the suite is reconciled without skipping or weakening tests.
- **A-05:** actual Event Core + Local Admin proxy/runtime startup and HTTP path were exercised by the PostgreSQL 16 HTTP acceptance; the Node 22.23.4 Chromium job also started both processes and drove authenticated browser workflows.
- **A-06–A-07:** full migration-runner PostgreSQL 16 acceptance used the current manifest (001–033), separate migration/runtime roles, checksum/order/idempotence and deliberate transaction rollback/ACL checks. The old 001–025 range in the original matrix was stale and is superseded by the current manifest. The ordinary PostgreSQL acceptance also exercised fresh isolated schemas and migration-specific rollback assertions.
- **A-08:** PASS for the bounded repository-supported 001–032 → 001–033 upgrade. Prior baseline is pinned to commit `7d549894a68468ba19db8590fb39f6f749b3f136` / manifest blob `bb8332d687c7b3e2a1844af78468cf6ecd016efa`. PR #471 reconstructs the exact prior chain in disposable PostgreSQL 16, injects/rolls back a deliberate migration-033 failure, applies the unmodified migration, verifies the complete ledger and runtime ACL, preserves a synthetic contact row and timestamp, and confirms repeat-run idempotence. Exact-head run `52749784164` and post-merge run `52750501010` both passed the guarded migration/runtime-role acceptance. The minimal migration-002 fixture remains separate.
- **A-09:** destructive tests used only guarded disposable PostgreSQL 16 databases on isolated CI runners. URL, database, role and server target checks passed. No shared/live database was contacted.
- **A-10–A-27:** current Event Core HTTP/PostgreSQL and repository acceptance exercised employee login/session, invalid credential denial, revocation/deactivation, CSRF rejection, manager/agent scope, cross-agent denial, transactional audit, manual purchase intake, validation/idempotency, contact normalization, assignment/reassignment, task completion, interactions and timeline. Chromium acceptance exercised the corresponding manager/agent workflows and handoff.
- **A-28:** NOT APPLICABLE. Provider/webhook ingress is not part of the manual-intake Gate A scope and is not accepted by these tests. No provider E2E claim is made.
- **A-29–A-34:** catalogue read/role/provenance/staleness, manager create/update, audit/history minimization, BFF route allowlist and proxy-mode demo API isolation were exercised by PostgreSQL/HTTP/BFF integration acceptance.
- **A-35–A-43:** Buyer Matching requirement save/replay/conflict, SQL canonical ordering, independent SQL/JS metric parity, unknown evidence handling, scope, shortlist command idempotency and held-showing fail-closed guard were exercised against disposable PostgreSQL 16. Calendar/showing positive workflow remains outside Gate A.
- **A-44–A-47 and A-49:** authenticated Chromium acceptance on Node 22.23.4 exercised login/logout/session restore, manager and agent journeys, separate-agent isolation, direct API denial and revocation behavior. PostgreSQL acceptance ran on Node 22.23.4/24/26; Chromium is intentionally installed/run only in the Node 22.23.4 job.
- **A-48:** PASS after PR #470. The exact-head workflow `52746879612` and post-merge main workflow `52747577735` both passed Event Core PostgreSQL 16 acceptance with Chromium on Node 22.23.4. The browser test intercepts the authenticated Buyer Matching GET with an empty result and verifies the explicit no-candidates state and zero suggestion cards; then intercepts HTTP 503 and verifies an accessible error alert plus no stale suggestion or shortlist cards. Existing stale catalogue sequence and denied BFF/Event Core action tests remain in force. No application behavior changed.

### Workflow and report evidence

- Source-tree baseline jobs: Node 22.23.4 [job 163240621497](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240621497), Node 24 [job 163240621549](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240621549), Node 26 [job 163240621489](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240621489).
- Event Core PostgreSQL 16: Node 22.23.4 [job 163240621384](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240621384), Node 24 [job 163240621398](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240621398), Node 26 [job 163240621283](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240621283).
- Full runtime-role PostgreSQL 16 [job 163240620996](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240620996); migration-runner / least-privilege acceptance [job 163240621359](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240621359).
- Local Admin PostgreSQL 16: [job 163240621349](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240621349), [job 163240621339](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240621339), [job 163240621731](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163240621731).
- Structured report validation and pinned-baseline comparison [job 163241198561](https://github.com/nivsuvorov-wq/Agency/actions/runs/52742988484/job/163241198561): all six suite/runtime report sets validated; **0 new failure identities**. Local Admin: 46 persistent / 2 cleared vs baseline 48. Event Core: 71 persistent / 8 cleared vs baseline 79.
- PR #470 exact-head run `52746879612` and post-merge main run `52747577735` both validated structured reports and compared all six suite/runtime pairs with **0 new failure identities**: Local Admin 46 persistent / 2 cleared vs baseline 48 on each runtime; Event Core 71 persistent / 8 cleared vs baseline 79 on each runtime. The post-merge run's Event Core PostgreSQL 16 acceptance passed on Node 22.23.4/24/26; Local Admin PostgreSQL, full runtime-role/least-privilege, opaque-session and native Argon2id jobs passed. The full source-tree workflow is **not green** because A-03 and A-04 broad unit suites remain baseline-red. No tests were skipped, deleted, weakened or relabeled as passed.

### Gate A decision

- **A-01–A-49:** NOT ACCEPTED as a whole. A-03 and A-04 FAIL; A-08 and A-48 PASS; A-28 is NOT APPLICABLE. Passing individual rows remain valid within their stated scope.
- **A-50–A-52:** remain independently PASS under §14.
- No production readiness, live pilot, provider integration, staging, deployment or Gate B acceptance is implied. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
- **Next:** retain A-03/A-04 as FAIL until the broad suites pass without skipping, deleting or weakening tests. Their remaining failure identities have been crosswalked to deferred/unmounted or stale-contract surfaces; do not reopen unchanged failures without a source-level link to an active first-slice journey. A-08 is PASS for the bounded 001–032 → 001–033 disposable PostgreSQL 16 upgrade; see §17. A-48 is closed by PR #470; no further A-48 work is indicated.

## 17. A-08 supported upgrade baseline — 2026-12-30 (acceptance pending)

- The previous main schema state is now pinned to commit `7d549894a68468ba19db8590fb39f6f749b3f136`, the merge base of PR #468, with exact manifest blob `bb8332d687c7b3e2a1844af78468cf6ecd016efa` containing migrations 001–032.
- PR #468 adds migration 033 and appends it to the manifest; comparison of its merge commit `43c9058098738beec40dc5cc8ab4f54115eda039` to that base shows no change to migration SQL 001–032. The current bounded upgrade is therefore 001–032 → 001–033, not a guessed legacy database state.
- New baseline record: `docs/audits/KEY_OS_GATE_A08_SUPPORTED_UPGRADE_BASELINE_2026-12-30.md`. The minimal migration-002 legacy table fixture remains a separate narrow test and is not the full A-08 baseline.
- The guarded PostgreSQL 16 migration-runner acceptance is extended to pin this 32→33 boundary, seed one synthetic contact before migration 033, and assert exact row/timestamp preservation after upgrade, alongside existing rollback, complete-ledger, ACL, least-privilege, checksum and idempotence checks.
- **A-08 remains BLOCKED pending exact-head and post-merge CI acceptance.** If the workflow passes, the accepted claim is limited to this one disposable 001–032 → 001–033 upgrade path. No shared/live/staging database is inferred or touched.


## 18. A-08 exact-head and post-merge acceptance — PR #471 — 2026-12-30

- PR #471 merged by squash as `e62e5cb5fcd30f3b5f02cafed02c22ebe35e539e` from exact reviewed head `ef2515bf0405ef31ba851d5d393b6c363ee97d7d`.
- Exact-head PR workflow `52749784164`: **Event Core runtime-role least-privilege acceptance (PostgreSQL 16)** completed successfully, including isolated migration-runner unit tests and the guarded `npm run test:migrations:postgres` acceptance.
- Post-merge main workflow `52750501010`: the same migration/runtime-role job and guarded migration acceptance completed successfully. The acceptance script's success JSON is emitted in the job output and includes `upgradeBaseline: 001–032 (main before PR #468)`, `upgradeApplied: 033_minimized_security_audit_events.sql`, and `upgradeDataPreserved: true`. The report file is intentionally failure-only; successful assertions are established by the successful process exit.
- Both runs reconstructed the exact 001–032 schema in disposable PostgreSQL 16, exercised deliberate rollback of migration 033, applied the unmodified migration, verified the full 001–033 ledger and ACL/least-privilege contract, preserved the synthetic contact row including `created_at`, and confirmed second-run idempotence.
- The full source-tree workflow remains baseline-red only in broad suites A-03/A-04. Post-merge structured comparator run `52750501010` reports **0 new failure identities across all six suite/runtime pairs**: Local Admin 46 persistent / 2 cleared vs baseline 48; Event Core 71 persistent / 8 cleared vs baseline 79.
- **A-08: PASS**, strictly for this exact manifest-to-manifest upgrade path in disposable PostgreSQL 16. It does not assert that any shared/live/staging database is at 001–032 or safe to migrate. Overall Gate A remains NOT ACCEPTED / RELEASE BLOCKED due A-03/A-04.


## 18. Latest current-main broad-suite evidence and failure crosswalk — 2026-12-30

- **Exact source under test:** post-merge source-tree run `52825240660`, tested merge SHA `de9be1329d7bc00f1295c85b26471d5415b06df6` (PR #495). The later current-main commits `e3aedf0` and `4316fa6` are Release Control / evidence documentation updates only; no application or test path changed after the tested SHA.
- **Report evidence:** report-set validation artifact `18271089943` = `validated`; baseline comparison = `compared`; six suite/runtime reports complete. The exact baseline is run `52527629421` / SHA `f074dd22672f68e0f45dd39560d200a297f19fbe`. Zero new failure identities in all six suite/runtime pairs. Event Core 69 persistent / 10 cleared vs 79; Local Admin 46 persistent / 2 cleared vs 48, identically on Node 22.23.4/24/26.
- **A-03 file crosswalk:** 69 persistent identities across 35 files: workflow/outbox/execution 11; Tochka statement import/registry 9; deal assignment/document/scope 10; attachment validation/scan 3; calendar/showing/feedback/timeline 12; marketing/KPI 8; object metadata/saved-view/filter-tree/capability/relation/record-page/widget 14; global search/catalogue navigation 2. These are the previously deferred or unmounted domains and dormant subpaths; PRs #493/#495 separately cleared the mounted object-field role-projection and assignment-lock regressions. Detailed per-file counts and test names are in the Release Control's 2026-12-30 exact failure-file inventory.
- **A-04 file crosswalk:** 46 persistent identities across four files: 42 in `crm-ui-request-sequence.test.mjs`, asserting loader/race-guard contracts for custom lead values, analytics/KPI, deal documents/attachments, advanced object/record workspaces, page layouts/widgets, finance and calendar/showing; one each in finance overview and finance payment boundary; two in marketing attribution. These are stale or deferred UI contracts, not the active first-slice lead/task/assignment/interaction/catalogue/Buyer Matching/employee-auth journeys. No tests were removed, skipped, weakened or relabeled.
- **Disposition:** A-03 and A-04 remain **FAIL** because their authored acceptance criteria require the complete broad suites to pass. Baseline identity stability and subsystem deferral explain the current debt but do not satisfy the acceptance criteria. No Gate A status is changed by this crosswalk. The broad source-tree workflow remains failure; focused PG16/runtime-role/opaque-session/Argon2id acceptance checks pass independently. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
