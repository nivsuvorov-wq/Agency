# KEY OS — Gate A acceptance matrix (reference only)

> **REFERENCE MATRIX ONLY — PREPARED / NOT EXECUTED.** “Gate A” is a legacy label used by this acceptance matrix, not the current Release Control gate or task order. Do not run its commands, migrations, browser checks or CI until Release Control explicitly authorizes that exact work. The sole active work order is [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Code baseline `f725d9b932b00126ba36fc9d2db1870830186aaf` is unchanged in application source through main merge commit `374fd99797cc529fe2400143d2f97049061972bf`; intervening changes are documentation and repository cleanup. The earlier `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` remains the source snapshot used to prepare this matrix. No PASS is claimed.

**Date:** 2026-12-14  
**Scope:** current first-slice baseline only; capability IDs `auth_sessions`, `crm_leads_tasks_assignment_interactions`, `buyer_purchase_manual_intake`, `developer_project_property_catalogue`, `buyer_requirements_matching` from the Implementation Catalog/Source Manifest. Event Core auth/CRM, Local Admin, developer catalogue and Buyer Matching V2. Calendar/showing, deal lifecycle, Finance Core, background workers and isolated platform modules are outside this matrix scope and remain separately NOT_ACCEPTED/NOT_RUN.  
**Matrix preparation baseline:** `f725d9b932b00126ba36fc9d2db1870830186aaf`; **historical main checkpoint at matrix preparation:** `374fd99797cc529fe2400143d2f97049061972bf`. These are provenance SHAs, not a claim that the matrix has been rerun on later main.  
**Architecture reference:** `docs/audits/KEY_OS_END_TO_END_ARCHITECTURE_AUDIT_2026-12-14.md`.  
**Status:** PREPARED / NOT EXECUTED. No test, database migration, browser flow or CI job is claimed as passed.



> **Authority reconciliation (2026-12-14):** this is a prepared test/acceptance specification only. It is not the capability catalog, active backlog or permission to execute. The active task order is [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md); current source/wiring status is in [Implementation Catalog](../architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md), mirrored by [Source Manifest](../architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json). The matrix's older code baseline `f725d9b932b00126ba36fc9d2db1870830186aaf` is historical preparation provenance; use the catalog's `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` as the application-source baseline. All rows remain NOT RUN unless a later exact-SHA execution record says otherwise. No Actions/tests may be run until separate explicit owner authorization.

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
| Candidate SHA | Exact full SHA and clean working tree | NOT RUN |
| Node runtimes | Node 22.23.4, 24 and 26 as CI matrix | NOT RUN |
| PostgreSQL | Disposable PostgreSQL 16.15; record image digest and server version | NOT RUN |
| Dependencies | `npm ci --ignore-scripts --no-audit --no-fund` succeeds using committed lockfiles | NOT RUN |
| Environment | Test-only URLs/secrets; production/provider integrations absent | NOT RUN |
| Migration baseline | Manifest and checksums captured; clean database has no pre-existing app schema | NOT RUN |
| Test artifacts | Logs, exit codes, job URLs, DB migration ledger snapshot | NOT RUN |

Before execution, reconfirm that the source tree is still the expected baseline. If main has advanced from `f725d9b932b00126ba36fc9d2db1870830186aaf`, do not silently reuse this matrix: record the new SHA and compare the changed files, migration manifest, package scripts and runtime composition.

## 4. Test sequence and acceptance matrix

### A. Source integrity, build and package regressions

| ID | Surface | Execution | Acceptance criteria | Severity if failed | Status |
|---|---|---|---|---|---|
| A-01 | Release/source integrity | Existing source-tree CI integrity step | All referenced archive hashes, ZIP checks, lockfile hashes, package metadata and expected scripts validate | P1 | NOT RUN |
| A-02 | Event Core app regression | From `apps/event-core`: `npm ci --ignore-scripts --no-audit --no-fund`; `npm test`; `npm run build` | All existing regression tests and build pass; no generated source drift | P1 | NOT RUN |
| A-03 | Event Core server tests | From `apps/event-core/server`: `npm ci --ignore-scripts --no-audit --no-fund`; `npm test` | All server unit/contract tests pass | P1 | NOT RUN |
| A-04 | Local Admin tests | From `apps/local-admin`: `npm ci --ignore-scripts --no-audit --no-fund`; `npm test` | All UI/BFF/auth-proxy and contract tests pass | P1 | NOT RUN |
| A-05 | Runtime composition smoke | Start Event Core using test config and inspect health/startup logs | One canonical Event Core runtime starts; required repositories and routes are composed; no accidental Local JSON/demo backend in proxy mode | P0 | NOT RUN |

### B. PostgreSQL schema and migration safety

| ID | Surface | Execution | Acceptance criteria | Severity if failed | Status |
|---|---|---|---|---|---|
| A-06 | Clean install | Guarded Event Core PostgreSQL acceptance on a fresh disposable PostgreSQL 16 DB | Manifest migrations 001–025 apply in declared order; schema constraints/indexes exist; migration ledger/checksums match | P0 | NOT RUN |
| A-07 | Migration runner integrity | `npm run test:migrations:postgres` in server package, using disposable DB only | Checksum mismatch, duplicate application, unknown ledger entries and invalid ordering fail closed; repeat run is safe | P0 | NOT RUN |
| A-08 | Upgrade path | Restore/use a disposable DB at the documented supported pre-current state, then run guarded upgrade | Upgrade reaches same schema/ledger as clean install; no destructive loss outside documented migration contract | P0 | NOT RUN |
| A-09 | DB isolation | Inspect test DB identity and ensure no shared/prod URL can be selected | Every destructive test connects only to the explicitly created disposable database | P0 | NOT RUN |

Migration manifest membership is not proof of application. Record the exact migration names, checksums, applied timestamps and final schema version. If a supported upgrade fixture is not documented or cannot be produced, mark A-08 BLOCKED and do not invent a baseline.

### C. Employee authentication and authorization

Create synthetic manager, agent A, agent B and one explicitly unauthorized/disabled principal. Use separate sessions and isolated browser contexts.

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-10 | Valid employee login | Valid test credentials establish authenticated employee principal and session | P0 | NOT RUN |
| A-11 | Invalid credentials | Generic denial; no session created; no sensitive account disclosure | P0 | NOT RUN |
| A-12 | Session expiry/revocation | Expired/revoked/disabled principal cannot access protected routes | P0 | NOT RUN |
| A-13 | CSRF/mutation integrity | State-changing request without valid required CSRF/origin/integrity proof is rejected | P0 | NOT RUN |
| A-14 | Manager scope | Manager can read agency-wide purchase leads and assign work within policy | P0 | NOT RUN |
| A-15 | Agent A scope | Agent A can access only assigned lead records and permitted related tasks/interactions | P0 | NOT RUN |
| A-16 | Agent B isolation | Agent B cannot read, update, enumerate or infer Agent A's restricted lead data by ID, filter, pagination or related resource | P0 | NOT RUN |
| A-17 | Unauthorized role | Unsupported, disabled or insufficient role receives deny-by-default response | P0 | NOT RUN |
| A-18 | Audit atomicity | Authorized mutation and its audit evidence commit together; failed mutation leaves no false success audit | P1 | NOT RUN |

For every negative authorization case, test both direct HTTP calls and UI navigation. Hiding a button is not authorization. Verify status code and response shape without leaking restricted record existence or personal data.

### D. Buyer intake, CRM and assignment

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-19 | Manual purchase lead intake | Manager/authorized intake creates a purchase-only lead with normalized contact identity and required provenance | P0 | NOT RUN |
| A-20 | Invalid/incomplete intake | Missing or invalid required fields rejected with actionable validation; no partial lead | P1 | NOT RUN |
| A-21 | Duplicate/idempotent intake | Replaying the same idempotency key does not create duplicate leads or duplicate side effects | P0 | NOT RUN |
| A-22 | Contact identity normalization | Equivalent supported phone/contact formats resolve according to canonical normalization without accidental cross-person merge | P1 | NOT RUN |
| A-23 | Assignment | Manager assigns lead to Agent A; assignment history/audit is preserved | P0 | NOT RUN |
| A-24 | Reassignment | Manager reassigns lead to Agent B; scope changes correctly and history remains auditable | P0 | NOT RUN |
| A-25 | Agent self-escalation | Agent cannot assign/reassign outside explicit permission policy | P0 | NOT RUN |
| A-26 | Task creation/completion | Authorized employee creates and completes a next task; task remains linked to the correct lead and actor | P1 | NOT RUN |
| A-27 | Interaction history | Calls/notes/interactions append to the correct lead with actor/time and do not overwrite history | P1 | NOT RUN |
| A-28 | Provider ingress boundary | No provider/webhook path is treated as accepted unless a separate provider contract test exists; manual intake remains distinct | P1 | NOT RUN |

Do not claim provider webhook E2E is covered by manual intake tests. If provider ingress is not part of this main-baseline Gate A execution, record it as outside scope and preserve the blocker.

### E. Developer/project/property catalogue

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-29 | Catalogue read | Authorized user reads developer → project → property hierarchy through Event Core | P1 | NOT RUN |
| A-30 | Catalogue role scope | Unauthorized/agent write attempts are denied; manager-only controls match documented policy | P0 | NOT RUN |
| A-31 | Property provenance | External availability/price observation retains source and observation/check timestamps | P1 | NOT RUN |
| A-32 | Staleness semantics | Stale or missing observation is not presented as guaranteed live availability or reservation | P1 | NOT RUN |
| A-33 | BFF route allowlist | Only explicitly allowed method/path/query combinations reach Event Core | P0 | NOT RUN |
| A-34 | Demo backend isolation | When Event Core proxy mode is active, Local Admin does not silently serve synthetic Local JSON data as canonical CRM/catalogue data | P0 | NOT RUN |

No real developer inventory or external reservation should be modified during these tests.

### F. Buyer Matching V2 and shortlist

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-35 | Buyer requirements create/update | Authorized manager/assigned agent updates only allowed requirement fields | P0 | NOT RUN |
| A-36 | Matching ranking | SQL computes canonical criterion metrics/disposition and ranking before LIMIT; no JS post-limit re-ranking | P0 | NOT RUN |
| A-37 | SQL/JS parity | SQL and explainability evaluator agree on fixtures for supported criteria, boundary values and dispositions | P0 | NOT RUN |
| A-38 | Unknown/unsupported criteria | Unknown criteria fail closed or produce documented unsupported disposition; no silent permissive match | P1 | NOT RUN |
| A-39 | Scope isolation | Agent sees only eligible assigned-lead matches/shortlists; manager scope follows agency policy | P0 | NOT RUN |
| A-40 | Shortlist add/update | Only owner-approved capabilities `buyer_requirement.update`, `buyer_shortlist.add`, `buyer_shortlist.update` are exposed and enforced | P0 | NOT RUN |
| A-41 | Duplicate shortlist operation | Repeated add/update request is idempotent or returns documented conflict without duplicate rows | P1 | NOT RUN |
| A-42 | Presented fail-closed guard | A shortlist item cannot be marked `presented` without accepted held-showing evidence for the same lead/property | P0 | NOT RUN |
| A-43 | Calendar absence behavior | Until Gate B is accepted, the held-showing guard rejects presentation; tests must not bypass it | P0 | NOT RUN |

Use fixed synthetic fixtures that cover exact matches, partial matches, excluded criteria, unavailable/stale properties, no-result cases, ranking ties, pagination/limit boundaries and cross-agent access. Record fixture IDs and expected ordering. Do not tune scoring thresholds during the test run.

### G. Local Admin browser acceptance

Run against Event Core proxy mode and disposable test database, with separate browser contexts for manager, Agent A and Agent B.

| ID | Scenario | Expected result | Severity | Status |
|---|---|---|---|---|
| A-44 | Login/logout navigation | Correct authenticated state and session teardown; no stale privileged UI after logout | P0 | NOT RUN |
| A-45 | Manager workflow | Manager can intake, inspect, assign and review permitted purchase lead activity | P1 | NOT RUN |
| A-46 | Agent A workflow | Agent A sees assigned lead, requirements, matching results and shortlist controls permitted by policy | P1 | NOT RUN |
| A-47 | Agent B isolation | Agent B cannot access Agent A's record by UI navigation, copied URL or direct API request | P0 | NOT RUN |
| A-48 | Error/empty/loading states | API errors, no matches, stale catalogue and denied actions are explicit; no fake success | P1 | NOT RUN |
| A-49 | Refresh/session behavior | Refresh and navigation preserve valid session state; expired session returns to safe login state | P1 | NOT RUN |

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
The owner-approved first-slice D-05 action policy explicitly names `lead.read.agency` for managers and `lead.read.assigned` for agents. The HTTP collection and item handlers must invoke the matching named action before repository access; SQL record scope remains an independent defense-in-depth requirement. Current main has the SQL scopes and named actions in the policy map, but the lead GET handlers do not invoke the action authorizer. This is an implementation gap to resolve before Gate A acceptance.

### A-15–A-16 — contact detail boundary
D-08 owner policy permits an agent to read contact details only when at least one linked lead is assigned to that agent. Manager-wide lead visibility does not grant contact details. The current contact repository enforces the agent/assigned-lead predicate; the HTTP detail handler delegates to it. The standalone contact route remains denied by the Local Admin BFF and has no current UI caller. A standalone browser contact workflow is not an additional Gate A acceptance requirement; keep it unexposed unless a concrete first-slice user path and its minimal response contract are approved.

### D-07 — task read and reassignment handoff
Task visibility is owner-decided as task assignee OR current responsible agent of the linked lead. The repository SQL predicate and tests enforce this boundary. The owner-approved D-05 named-action map does not currently define a separate task-read action. Do not invent `task.read.visible` as an approved capability; any expansion of the named-action matrix requires an owner decision. Manager reassignment handoff is narrow: the manager may preview and explicitly select recipients for open tasks on the lead being reassigned, not gain general task access.

### A-24 — manager reassignment
A-24 requires manager reassignment with correct scope change and auditable history. Read together with D-06/D-07, the command must require a reason, use concurrency/version checks, preserve assignment history/audit, and explicitly choose each open-task recipient in one atomic operation. Current main has backend support but no reassignment UI. PR #216 is a candidate UI implementation; it is not integrated or accepted. The stale main test in `lead-list-request-sequence.test.mjs` that expects `data-crm-reassign` belongs with this candidate feature; it must not be weakened to match the missing UI.

### A-27 — interaction write vs interaction-history read
A-27's current Gate A acceptance is append semantics for the interaction write path: the interaction is associated with the correct lead and trusted actor/time, and a repeat does not overwrite prior records. Current main's POST interaction + next-task transaction and repository tests are the relevant source contracts. A-27 does not by itself approve a GET timeline/read-history feature. D-09 activity/external-event/audit read, projection and retention policy remains open; PR #215's interaction-history GET/UI must remain parked pending that decision.

### Candidate scope boundary
PR #213 adds owner-approved lead-read action enforcement, but its same patch also introduces new `contact.read.via_assigned_lead`, `task.read.visible` and calendar action names. Those additions are not all part of the owner-approved D-05 first-slice map; calendar actions belong to the separately gated calendar/showing scope. Do not merge the complete PR as-is. Rework/split it so the lead-read fix can be reviewed independently, and park the new task/contact/calendar named actions until their policy and release scope are explicitly approved.

All rows remain `NOT RUN`. No test, CI, browser, runtime, PostgreSQL, migration or deployment execution occurred as part of this clarification.

## 10. Current-main static blockers and candidate status — G244 (2026-12-25)

This addendum records source/document reconciliation only. It does not execute or upgrade any acceptance row.

- **Buyer Matching A-35–A-43:** current-main migration 023 defines key_properties.external_availability but not key_properties.status. Current-main Buyer Matching repository queries status and its PostgreSQL assertion fixture inserts/updates status. A clean database built from active migrations 001–025 therefore cannot satisfy that fixture as written. D-11 remains OPEN; do not silently substitute external_availability for a separately owned lifecycle state or add a new column without owner approval. Keep Buyer Matching PostgreSQL acceptance BLOCKED; all rows remain NOT RUN.
- **CRM lead reads A-14–A-16:** the owner-approved D-05 actions remain required before repository access. Current main still has SQL scope predicates and policy-map entries but the lead GET handlers do not invoke the named-action authorizer. PR #213 carries a candidate read-policy revision but is 70 ahead / 25 behind / 58 changed paths at G244 comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4 and GitHub mergeable=false; it is not integrated or accepted.
- **Interaction history A-27:** PR #215 is an OPEN/DRAFT candidate for a bounded agent-only history projection (1 ahead / 25 behind / 8 changed paths; GitHub mergeable=false at G244 comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4). It excludes free-text notes/outcome pending field-visibility approval. It is not in main and is not accepted.
- **Manager reassignment A-24:** PR #216 is an OPEN/DRAFT UI candidate using the existing backend command and explicit open-task handoff (8 ahead / 25 behind / 2 changed paths; GitHub mergeable=false at G244 comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4). Its focused tests passed in the reported CI run, but the full Local Admin suite reported 64 failures; exact-base comparison and browser acceptance remain outstanding. Keep Draft; no merge decision.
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
- Manual intake A-19–A-22 is blocked by the invalid test fixture until the test contract is corrected; do not weaken repository validation to make the stale fixture pass.
- Buyer Matching A-35–A-43 remains independently blocked by the D-11 `key_properties.status` vs migration-023 `external_availability` mismatch. The current candidate PostgreSQL run fails earlier at manual lead creation and therefore does not reach Buyer Matching assertions.
- Argon2/session narrow passes do not accept the complete auth/session Gate A boundary.
- Links: [#213 workflow run](https://github.com/nivsuvorov-wq/Agency/actions/runs/51771869891), [#213 spike proof](https://github.com/nivsuvorov-wq/Agency/actions/runs/51771870026), [#215 workflow run](https://github.com/nivsuvorov-wq/Agency/actions/runs/51772010863), [#215 auth/UI run](https://github.com/nivsuvorov-wq/Agency/actions/runs/51772010822), [#216 workflow run](https://github.com/nivsuvorov-wq/Agency/actions/runs/51772471925), [#216 auth/UI run](https://github.com/nivsuvorov-wq/Agency/actions/runs/51772471918).

## G249 — Catalogue and Local Admin workflow evidence map (2026-12-25)

Static evidence map only; all rows A-29–A-34 and A-45–A-48 remain **NOT RUN**. Reviewed exact blobs are recorded in Release Control G249. Key findings:
- A-29: catalogue repository, Event Core routes and UI are source-wired; repository test suite has five read-focused tests and its first test uses invalid `status: 'available'` for properties instead of `externalAvailability`. UI requests at most 100 records without page navigation.
- A-30: repository manager-only write and active agent/manager read guards plus Event Core named actions exist. BFF CSRF/allowlist test exists; focused Event Core HTTP and repository role-denial tests were not found.
- A-31/A-32: provenance and observation timestamps are persisted; UI warns that availability is only a source observation and KEY OS does not reserve inventory. UI does not classify stale observations by age.
- A-33: collection/item BFF patterns and method/query allowlists exist; focused BFF test covers collection GET, query rejection, CSRF create and DELETE denial, but not item PATCH.
- A-34: LocalJsonRepository is initialized only outside Event Core proxy mode; proxy mode disables demo API. Dedicated server-mode integration test was not found.
- A-45–A-48: manager/agent flows and basic loading/error/empty branches are source-wired; browser acceptance, Agent B negative isolation and stale-data/error-state acceptance are absent.
- New fixture defect: correct the catalogue property filter test to use `externalAvailability`; do not weaken domain validation.
- No source test was run and no acceptance status is upgraded. Gate A remains PREPARED / NOT EXECUTED / RELEASE BLOCKED.

## 12. SYNC-06 owner-approval and execution prerequisites — G250 (2026-12-25)

This checklist separates policy decisions, engineering repairs and execution authorization. It does not change any Gate A row status. All 49 rows remain NOT RUN.

### Owner / policy decisions required
| Item | Decision required | Current disposition |
|---|---|---|
| D-09 / A-27 | Whether an agent interaction-history GET/timeline is in first-slice scope; permitted fields (especially notes/outcome), visibility and retention. | OPEN; PR #215 PARKED. Append-only interaction POST remains the accepted scope. |
| D-10 / A-18, A-06–A-09 | Audit ownership, role-level read/write privileges, retention and separation of migration/runtime DB roles. | OPEN; effective grants and target DB history UNKNOWN_NOT_VERIFIED. |
| D-11 / A-35–A-43 | Whether property lifecycle status is a distinct field from external availability, and the allowed lifecycle transitions/semantics. | OPEN; do not map external_availability onto status or add a column without approval. |
| A-28 | Explicitly keep provider/webhook ingress outside this manual-intake Gate A scope or approve a separate provider contract. | NOT ACCEPTED; manual intake is not provider acceptance. |
| A-24 / D-06 / D-07 | Confirm the manager reassignment UI behavior represented by PR #216; the backend policy is already bounded to explicit open-task recipients and audit/version controls. | Candidate only; PR #216 remains OPEN/DRAFT and browser acceptance is absent. |

### Engineering / source-test prerequisites
| Item | Required work | Evidence required before acceptance |
|---|---|---|
| A-01 | Reconcile `apps/event-core/server/package-lock.json` against the 2026-11-01 lockfile checksum manifest. Determine whether the lockfile or manifest is authoritative; do not update dependencies merely to silence CI. | Exact SHA-256 agreement and green source-integrity check on the tested SHA. |
| A-04 | Reconcile the 64 Local Admin test failures against current-main source. Several auth/catalog/finance/lead assertions are visibly stale or inconsistent; no exact-base main run exists, so do not attribute all failures to candidate PRs. | Exact-main test result, categorized failures, corrected source/test contracts and rerun evidence. |
| A-12 / A-44 / A-49 | Wire the existing logout handler through Event Core runtime, HTTP, Local Admin BFF and UI; define safe session restore/CSRF rehydration after browser refresh without exposing session tokens to JavaScript. | Exact-SHA HTTP and browser tests for login, refresh, expiry, logout and no stale privileged UI. |
| A-14–A-16 | Invoke the owner-approved `lead.read.agency` / `lead.read.assigned` action authorizer in lead collection/item GET handlers before repository access; preserve independent SQL scope. | Positive manager/assigned-agent tests plus negative missing/denied-action tests proving no repository access. |
| A-19–A-22 | Correct the manual-lead PostgreSQL fixture to match the accepted purchase-only repository contract (`requestType='purchase'`); remove unsupported `property`, `interestType`, `status` unless a separately approved contract adds them. Do not weaken repository validation. | Passing manual-intake PostgreSQL assertions on disposable DB, with idempotency and identity-conflict cases. |
| A-24 / A-45 | Reconcile PR #216 against current main, preserve D-06/D-07 constraints, and add manager browser acceptance for explicit per-task recipients, reason, version and idempotency. | Exact tested candidate SHA, full Local Admin suite and browser trace; no independent merge of overlapping UI branches. |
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

## 12. Catalogue and browser workflow source/test reconciliation — G249 (2026-12-25)

Baseline: application source remains on `f70a8094ca0e18c2755ce65b504c9c53c90cd872`; the G249 review baseline main is `46f9df61b44d4b256ac7651a6949423700bba159` and has zero check runs. All source/test statements below are static; all A-29–A-34 and A-45–A-48 rows remain NOT RUN.

**A-29 — catalogue read**
- Current `crm-http.mjs` `78342539c6dfb989189b54251260a24f052ea433` mounts GET `/api/crm/catalog/{developers,projects,properties}`, requires `catalog.read`, validates the allowlisted query set, and delegates to `real-estate-catalog-repository.mjs` `c38551a3b3eca2f28321aec28105c1ce346ba8d3`. BFF allowlist is in `event-core-auth-proxy.mjs` `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da`.
- Authored tests: `real-estate-catalog-http.test.mjs` `a99553f4d00243f78c10fb8bb06a62b5d30a51ca`, repository test `83062a04bbb90afe41e41ec001625ee0118a0e68`, BFF test `9c9cc1ba914ee269252b4feae928bd08dc862e0b`. They are not executed on main; the BFF test uses a stub upstream.

**A-30 — catalogue role scope**
- Server requires `catalog.manage` for POST/PATCH; repository write methods are manager-only; authorized agents can read the shared catalogue. HTTP tests explicitly deny agent create/update and DELETE (405). PostgreSQL assertions also author manager/agent role checks.
- Status: AUTHORED_NOT_RUN. No live role/DB acceptance.

**A-31 / A-32 — property provenance and freshness semantics**
- Migration 023 `d85a834704bb060cba9e57fa787198914e629091` stores `external_availability`, `source_kind`, source label/note, availability/price check timestamps, version, append-only property history and audit. Repository requires a check timestamp for known availability and non-null price; `unknown` clears stale verification time. Contract tests `5964071c23e71b48ae83bacd9dd36fdbda8e0a64` reject numeric money values, missing timestamps and `reserved` as external availability; PostgreSQL assertion source `73d93156bc7daf9b6fcc222b2e5834c543b7651b` covers exact decimal and history semantics.
- UI header explicitly describes external availability as an observation from a named source, not a reservation. The UI displays source/check metadata. No accepted freshness TTL or live availability guarantee is claimed.
- Status: AUTHORED_NOT_RUN; migration 023 is registered but not verified against a database.

**A-33 / A-34 — BFF allowlist and demo isolation**
- BFF explicitly permits catalogue collection GET/POST and item PATCH with a restricted query set; unknown paths/methods/duplicate or unknown query parameters fail closed. `event-core-auth-proxy.test.mjs` `11237bca97315dd386e1d9dc2b84a44ff498cd44` tests route/method/query/CSRF boundaries. `catalogue-bff-http-integration.test.mjs` exercises Local Admin against a stub upstream, not the real Event Core.
- `server.mjs` `c8ed169b618a1cb29562671b5e221e1fff5419f5` creates LocalJsonRepository only when Event Core proxy mode is absent and returns `demo_api_disabled` for demo APIs in proxy mode. `auth-proxy-mode.integration.test.mjs` `4650ff75223191043d2fcda081aad76f9fe7f66a` asserts `/api/leads` returns 404 in Event Core mode.
- Status: AUTHORED_NOT_RUN on main. These are unit/source integration contracts, not production-mode acceptance.

**A-45 — manager workflow**
- Main UI supports manager manual purchase-lead intake, lead inspection, and initial assignment. Manager contact fields remain masked. Manager reassignment with explicit per-open-task handoff is only in PR #216; it is not main functionality. Manager interaction-history GET is not approved/wired. D-05 lead GET named-action invocation remains a blocker.
- `lead-list-request-sequence.test.mjs` `24e5038b2746f4ca060d4c0d12e1d23eba13d178` and `crm-http.test.mjs` author source-contract tests; candidate Local Admin CI fails at the lead-list test module and broader UI suite. No browser workflow acceptance.

**A-46 — Agent A workflow**
- Main UI renders assigned-lead requirements, Buyer Matching suggestions, shortlist and empty-state messaging; server/repository scope restricts agents to assigned purchase leads. Backend tests: `buyer-matching-repository.test.mjs` `c36e1af0dc02a3226f1afbc5fc7779d7399770cb`, V2 evaluator `170bee7d50a6b70cf27c0752fdbea17631ab01dc`, SQL/JS parity `b04c5648e2f145337d7870848f2b7fac564e15c0`, PostgreSQL assertions `de9818aaa0e710cb6536ec7bc9fe7e74ff123281`.
- No dedicated Buyer Matching UI contract test exists. D-11 mismatch (`p.status` vs migration-023 `external_availability`) blocks clean-database suggestion/shortlist acceptance. Candidate PostgreSQL CI fails earlier at manual-lead fixture setup and does not reach Buyer Matching assertions.

**A-47 — Agent B isolation**
- Lead/task SQL scope and role-aware UI projection exist; `crm-record-tab-deep-link.test.mjs` `3ca02903929a4d233a8aa354146afe7370af0a64` attempts to assert role-specific tab visibility, and repository tests assert assigned-lead scope.
- Candidate Local Admin CI shows this record-tab test is stale: it expects `writeCrmUrlState`, `readCrmUrlState` and `restoreCrmWorkspaceUrlState` markers that do not exist in current source. No browser automation suite is present. Contact API remains intentionally 404/out of scope.

**A-48 — error, empty and loading states**
- Current UI has explicit loading/error state and empty messages for no selected lead, no shortlist, no suggestions and catalogue empty selection. However `loadRealEstateCatalog` has no request-sequence token/guard around its awaited dependency and collection reads; stale responses can overwrite a newer catalogue view.
- `catalog-ui-request-sequence.test.mjs` `6c15589b97314e25edcf2ecc8347227e46a1ee98` expects an obsolete `renderRealEstateCatalogPanel` marker and a request-sequence snapshot that current `renderRealEstateCatalogWorkspace`/loader do not provide. Candidate CI fails this test. Treat as a confirmed source/test drift plus an unimplemented stale-response guard, not a passing resilience test.

**SYNC-06 disposition at G249**
- Gate A source/test mapping is now complete across A-01–A-49, including catalogue and browser workflow rows. Every current-main Gate A row remains NOT RUN; test source existence and candidate CI results are not PASS.
- Confirmed open implementation/data blockers: D-05 lead GET action invocation; A-24 manager reassignment UI only in #216; D-09 interaction-history visibility decision; D-11 Buyer Matching property-state mismatch; A-28 provider ingress not accepted; A-48 catalogue stale-response guard absent; Local Admin test/source drift and package-lock checksum mismatch; DB role/ledger and runtime/browser acceptance remain unverified.
- No browser automation, current-main CI, PostgreSQL, migration execution, runtime or deployment acceptance was performed.