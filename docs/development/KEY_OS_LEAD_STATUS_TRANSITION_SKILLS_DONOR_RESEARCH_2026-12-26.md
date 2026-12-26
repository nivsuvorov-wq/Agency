# KEY OS operational lead status transitions — skills and donor research

Date: 2026-12-26  
Scope: first-agency MVP next gap after qualification and contact identity preflight.  
Status: OWNER POLICY APPROVED / IMPLEMENTED ON CANDIDATE / FOCUSED ACCEPTANCE VERIFIED; BROAD RELEASE GATE OPEN.  
Repository: `nivsuvorov-wq/Agency`, candidate branch only.

## 1. Concrete problem

The first-agency workflow can create, assign, qualify, read and follow up leads, but it has no command to change the operational work status after creation. New leads are created as `new`; the approved qualification command changes only `qualification_status`. An agent cannot explicitly mark that work has started or finished, and a manager cannot explicitly reopen finished agency work.

This is not a request to add a sales pipeline stage. The owner-approved model keeps four dimensions independent:

1. **Operational work status** — whether the agency is actively working the lead; `closed` means agency work is finished, regardless of sale result.
2. **Qualification** — `pending / qualified / disqualified`; the separate command is already implemented and accepted.
3. **Commercial outcome** — `won / lost`, recorded separately in deal lifecycle.
4. **Archive state** — separate history-retention state; not implemented.

The gap identified by the original research was the transition command and its owner-approved transition/authorization/task-disposition policy. The original pre-decision status below is historical; §8 records the later owner approval and candidate implementation.

## 2. Current candidate source evidence

Pinned candidate branch source inspection:

| Surface | Evidence | Finding |
|---|---|---|
| Event Core HTTP | `src/crm-http.mjs`, blob `0890a8f81d213a9eabf46e5600395a30a35aa6d6` | `PATCH /api/crm/leads/:id/qualification` exists; no operational lead-status transition route is mounted |
| CRM repository | `src/crm-repository.mjs`, blob `428f720ff03a1802c9ffc479b5e30eddc6f7c31f` | `updateLeadQualification` locks/rechecks/audits only qualification fields; no work-status command |
| Manual lead writer | `src/manual-lead-repository.mjs`, blob `863fefc862b0a926919299962454628369f49088` | Creates leads with operational status hard-coded to `new`; does not accept a caller-selected initial status |
| First-slice runtime | `src/first-slice-crm-runtime.mjs`, blob `c86e4663618bb48519ed4fb0397c5236093d2d3e` | Qualification repository/HTTP composition is active; no separate status-transition repository |
| Local Admin UI | `public/crm-ui.js`, blob `83c9357e963669c76a63cfdb773d6a737dba7450` | Shows operational status and qualification separately; exposes qualification editing, no work-status transition control |
| HTTP/PG acceptance | `tests/event-core-http-postgres-acceptance.mjs`, blob `c542c6c417b8fda2af735a25b0914e179fd333ff` | Explicitly asserts qualification changes do not mutate operational status |
| Owner contract | `KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md`, blob `8b325076952ee2736deff73c3d14c5e10104e830` | Four-dimension model and meaning of `closed` are approved; transition graph, permissions, close reason and open-task policy remain unapproved |

Historical note (superseded by §8): at the time of this source inspection, the candidate contract's §9 graph was only a design proposal. The later owner decision and approved transition graph are recorded in §8 and Release Control G407–G409.

## 3. Skills review

Skills repository: `wshobson/agents`, MIT root license, pinned at `6bd882757248cbe78282d8625b61fec169bf3045`.

| Skill | Source | Decision | Application |
|---|---|---|---|
| `api-design-principles` | `plugins/backend-development/skills/api-design-principles/SKILL.md`, blob `e914fb423af914a6213a72ea537df179a7768233`; detail blob `ba9a03432c900d1349ea87e846304e014c1e7533` | **ADAPT** | Resource-oriented PATCH, closed payload, explicit HTTP errors, validate at HTTP and domain boundaries; do not copy Python/FastAPI examples |
| `workflow-orchestration-patterns` | `plugins/backend-development/skills/workflow-orchestration-patterns/SKILL.md`, blob `efae8b9e9241d581614dc9cf909a26995d25387e`; detail blob `c548d7c0ce1c95e2026e30082e56e89cede202bf` | **REJECT Temporal / ADAPT idempotency** | The skill explicitly says not to use a workflow engine for simple CRUD or stateless request/response. A lead status change is one PostgreSQL transaction, not a long-running distributed workflow |
| Superpowers `writing-plans`, `test-driven-development`, `systematic-debugging`, `verification-before-completion` | Previously source-reviewed at pinned upstream commit in the donor/skills register | **ADOPT methods** | Transition matrix first, RED test per allowed/denied edge, transaction/audit rollback, exact-head verification |

No dedicated state-machine skill with evidence of a compatible runtime was found in the pinned skill set. No skill/plugin was installed; no dependency is proposed.

## 4. Donor review

### 4.1 NextCRM — MIT — ADAPT authorization wrapper; REJECT as a transition-graph donor

Repository: `pdovhomilja/nextcrm-app`, pinned at `b3526aa76e131fe8fef21591b62799d55483f79f`.

Reviewed source:
- `actions/crm/leads/update-lead.ts`, blob `b6a08ae59c0027f35a4594ad6a376aefc1a92faa`;
- `actions/crm/leads/__tests__/leads-write-scope.test.ts`, blob `11d618053438994fa502c720793c701cc1e3de51`;
- `actions/crm/leads/run.ts`, blob `5d9039f4e12e519c7ac47e49971ba14d0f68626d`;
- `app/[locale]/(routes)/crm/leads/components/UpdateLeadForm.tsx`, blob `6a881a109427aec69c54ddbe2659c5e7cab5772a`;
- `actions/crm/opportunities/update-opportunity.ts`, blob `0e5e47585a12191d32f5c16039a33252596d54e2`.

Useful: owner-scoped write authorization is enforced in the service boundary; tests prove a non-owner is denied before mutation; shared action wrapper centralizes auth/error handling.

Not suitable as the KEY OS transition model: the lead update action accepts a `lead_status_id` and delegates to a generic update service; the inspected test proves object-level write scope and existence of a status ID, not a legal transition graph. The opportunity update action writes `status: "ACTIVE"` on every save, so it can reactivate an opportunity as a side effect of editing. Do not copy this behavior into operational lead status.

Decision: **ADAPT** role/scope guard placement and negative-path test style; **REJECT** generic status-ID update as sufficient state-machine enforcement and reject implicit reactivation semantics. No code copied.

### 4.2 Twenty CRM — license metadata NOASSERTION — REJECT as this pilot's status donor

Repository pinned at `b2182fd7938659c5678b0affb13f76d403f9684c`. Earlier source review found its generic record engine and merge workflow useful for other domains, but no native sales opportunity/lead operational status transition module in the inspected tree. License compatibility is not established. Do not copy code or infer KEY OS operational semantics from a generic record framework.

### 4.3 Frappe CRM — AGPL-3.0 — NOT ADOPTED / SOURCE REVIEW INSUFFICIENT

Public project documentation describes status master data with types such as Open/Ongoing/On Hold/Won/Lost and status-change logs. This is a useful candidate for a future source review, but its AGPL-3.0 license and lack of pinned source/test review in this pass mean it is not an adopted donor. Its Won/Lost status types also combine operational and commercial dimensions that KEY OS deliberately separates.

### 4.4 NOIR — Apache-2.0 — REJECT at donor screening

Repository README claims a large test suite and Clean Architecture, but the repository reports only six stars and describes itself as 100% AI-coded. This is insufficient independent maturity/adoption evidence for a high-impact lifecycle donor. No source was copied and no runtime was adopted.

## 5. Historical candidate implementation package — superseded by §8

The existing contract draft §9 proposes the following minimal graph for owner discussion:

```text
new ── start work ──> in_progress ── finish agency work ──> closed
                          ^                                  |
                          └──── manager reopen + reason ─────┘
```

This proposal is consistent with the approved meaning of `closed` and keeps qualification/commercial outcome separate. It is not owner-approved.

A conservative candidate package for decision:

- New leads start at `new`; preserve historical `qualified` values unchanged and do not bulk-map them.
- `new → in_progress`: assigned agent or manager.
- `in_progress → closed`: assigned agent or manager, with a required operational close reason that is not the commercial lost-reason taxonomy.
- `closed → in_progress`: manager only, with mandatory reopen reason.
- Reject direct `new → closed`, agent reopen, arbitrary backward transitions and any attempt to write `won/lost` into operational status.
- Qualification changes never mutate operational status, tasks, assignment, deal state or next action.
- Candidate safe task policy: block closing while open tasks remain; do not silently cancel, hide or reassign them. This is a recommendation, not an approved policy.
- No archive/restore command in this slice.

The owner must explicitly decide: transition graph, role permissions, close-reason format/taxonomy, reopen behavior, and whether closing is blocked by open tasks or requires an explicit task disposition. Archive remains a separate future decision.

## 6. Historical implementation plan (approval and implementation are recorded in §8)

1. Freeze the approved transition matrix and legacy compatibility behavior.
2. Write a pure transition-policy table and tests for every allowed/denied edge.
3. Add repository command using existing `assignment_version`/version strategy where appropriate: lock lead, recheck active actor and current assignment/manager agency scope, validate expected version and legal transition, update only `status`, append before/after audit in the same transaction, rollback on audit failure, no-op identical replay.
4. Add exact named action and PATCH route with closed payload, CSRF/Origin, UUID validation and 400/403/404/409 semantics.
5. Add BFF allowlist and Local Admin UI control with stale-response guard.
6. Add real PostgreSQL HTTP acceptance for agent own lead, other-agent 404, manager agency scope, no-op/idempotency, invalid transition, legacy `qualified` preservation, task policy and audit rollback.
7. Run focused CI and full required workflows; do not suppress existing Source Tree failures.

No migration should be added unless the approved graph requires a database constraint or a separate history table. Do not add Temporal, XState or another runtime dependency for this synchronous command.

## 7. Historical pre-decision recommendation (superseded by §8)

**Historical recommendation:** approve the minimal graph only if it matches the agency's actual process; otherwise amend the graph before code. The source findings and status in this section are pre-approval evidence and must not be used as current state. See §8 for the owner decision and candidate implementation.


## 8. Owner decision and implementation status addendum (2026-12-26)

The owner approved the candidate transition model and authorized implementation on PR #219 only. The earlier "NOT APPROVED / OWNER DECISION REQUIRED" wording in §§5–7 is retained as historical research state and is superseded by the approval and implementation record in Release Control G407–G409.

The approved graph is:
- `new → in_progress`: assigned agent or manager.
- `in_progress → closed`: assigned agent or manager, with a required operational close reason.
- `closed → in_progress`: manager only, with a required reopen reason.
- Closing is blocked while any linked task remains open.
- Qualification, commercial outcome and archive remain separate dimensions; no auto-merge or historical status rewrite.

The candidate implementation is now verified on the first-agency path: repository command, HTTP route, BFF allowlist, agent/manager UI, lifecycle version, audit/idempotency receipts, open-task guard, and PostgreSQL 16 HTTP/browser acceptance. Focused CRM fast tests pass on Node 22.23.4, 24 and 26. The broad source-integrity/unit/build matrix remains a release blocker due deferred/legacy contracts; see Release Control G409 for exact workflow runs and outcomes.

No donor source or runtime dependency was copied/adopted for this implementation beyond the documented adapted patterns. PR #219 remains Draft/Open/Unmerged; `main` unchanged.
