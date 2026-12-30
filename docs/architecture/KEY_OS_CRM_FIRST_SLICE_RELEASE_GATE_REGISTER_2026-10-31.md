# KEY OS — first CRM slice: decision and release-gate register

**Status:** CONSOLIDATED DESIGN CONTROL / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Scope:** one agency, one legal entity; Event Core is the sole CRM backend/API/persistence owner (D-01 approved); Local Admin is client-only.  
**Purpose:** prevent a technically plausible repository change from being mistaken for an approved business rule or a releasable CRM workflow.

> **HISTORICAL GATE SNAPSHOT / NOT CURRENT CONTROL (2026-12-14).** This 2026-10-31 register predates the current Event Core/Local Admin integration and current Release Control. Do not use its open gates or exchange claimant language as current instructions. Current work order is `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md`; current lifecycle and manager-only exchange rules are in the 2026-12-13 lifecycle and manager-dispatch contracts. Retain this register for historical decision provenance.

This register consolidates the current decision boundary across Issues #33, #34, #45–#50 and the buyer lifecycle/permission drafts. It is a planning and review artifact, not authorization to implement, migrate, mount routes, deploy, or use production personal data.

## 1. Executive assessment

The repository has useful, tested primitives, but there is no end-to-end protected buyer CRM workflow ready for release. In particular, manager lead-read and agent-scoped read primitives, interaction/task/audit repository atomicity, relational constraints, task visibility, and an isolated opaque-session resolver are not equivalent to a complete authenticated and authorized CRM application.

**Current release state remains INTERNAL_ONLY.** Do not mount protected CRM routes or enable lifecycle, assignment, task-status, exchange, contact-merge or export mutations until their respective gates are closed and HTTP-level acceptance passes.

The correct next step is not broad implementation. It is to close a small set of explicit policy decisions and verify the trusted server boundary, then implement one narrow command at a time with repository and actual-server tests.

## 2. What is established versus what remains open

### Owner-decided architecture and operating invariants

- D-01: Event Core is the only CRM backend/API/persistence owner; Local Admin is client-only.
- D-02: one agency / one legal entity; no organization/membership or multi-tenant model in the canonical first slice.
- New inbound leads enter the shared unassigned queue; a manager manually assigns an active agent.
- Manager alone assigns/reassigns. Initial assignment reason is optional; reassignment reason is mandatory and nonblank after server normalization.
- Same-agent assignment is a no-op: no lead/task mutation, history or audit.
- A real reassignment requires the manager to select the recipient of every currently open task individually; lead owner and task executor changes are atomic.
- Task assignee is independent of lead owner. Task visibility is current task assignee OR current owner of the linked lead. Visibility does not imply mutation.
- One shared contact may link to multiple leads. An agent may read the contact only if at least one linked lead is currently assigned to that agent. A contact-level single owner is not part of the model.
- Three qualifying unanswered outbound calls on three distinct local calendar days move the lead out of active handling into the non-terminal inactive exchange; history and contact are retained.
- Any eligible agent may claim an exchange item; first successful claim wins. The exact eligibility, preview and task behavior remain open.

These decisions do not establish that the current candidate implements every rule.

### Candidate repository facts already documented

- Manager agency-wide lead read, including unassigned leads, is merged; it is read scope only.
- Agent lead/contact/task read scopes are narrow and do not imply broad linked-record access.
- Interaction + next-task + audit atomicity and idempotent replay are merged repository behavior; the protected CRM handler remains unmounted.
- Opaque-session resolution exists as an isolated proof, not a complete login/session lifecycle or production HTTP integration.
- The CRM handler does not demonstrate complete D-05 permission wiring.
- No manager assignment/reassignment command or assignment-history relations exist in the reviewed candidate.
- Task status repository accepts enum-to-enum changes without an approved transition graph; this is not an approved business policy.
- Interaction repository currently checks actor activity and lead/contact consistency, but does not itself prove that the actor is the current responsible agent of that lead. The proposed agent interaction action must add this check inside the same transaction before a route is enabled.
- The assignment/concurrency designs are proposals; row-version columns/triggers, receipts and assignment history have not been migrated.

## 3. Gate register and dependency order

| Gate | Decision / workstream | Current state | Required exit evidence | Blocks |
|---|---|---|---|---|
| G0 | Actual employee identity authority and accountable operator (D-03) | OPEN; provider not selected | Inventory the real employee account source, administrator, lifecycle, MFA/recovery and revocation ownership; evaluate only available authorities | Any protected route |
| G1 | Trusted principal and session lifecycle (D-04) | PROPOSED / OPEN | Resolve canonical auth-method semantics; assurance mapping if needed; session issuance/rotation/revocation, cookie, CSRF/Origin, outage and offboarding contract; actual-server tests | Any protected route |
| G2 | Minimum action permission policy (D-05) | PARTIAL / OPEN | Named capability for every mutation; server-injected immutable policy; deny-by-default; no client permissions; actual HTTP positive/negative tests | Any mutation route |
| G3 | Task status lifecycle (Issue #47) | OPEN | Owner-approved transition graph, actor/capability per transition, terminal/correction rules, evidence fields if any; SQL guard and PostgreSQL/HTTP tests | Task status mutation |
| G4 | Handoff recipient eligibility (Issue #48) | OPEN | Explicit eligible role/capability and active-state rules; prove global lock order for chosen recipient set; test role changes and cross-manager race if roles overlap | Manager reassignment command |
| G5 | Buyer lead lifecycle and stage graph (Issue #49) | OPEN | Approved statuses/stages, transitions, actors, close reasons, completion evidence, timezone/calendar, release/retry semantics | Lifecycle mutations and inactive-exchange release |
| G6 | Exchange preview, manager visibility, claimant and claim task behavior (Issue #50) | OPEN | Approved agent preview allowlist; verify whether generic manager list/detail paths include inactive_exchange and which lead fields they expose; decide whether a separate manager exchange queue is needed; no manager claim/override by implication; claimant eligibility, former-owner rules, task-on-claim behavior; IDOR and concurrent-claim acceptance | Exchange preview and claim |
| G7 | Contact collision/manual review (Issue #33) | DESIGN ONLY | Provisional-contact/review ownership, candidate retention, privacy, merge/reversal, duplicate/shared identifiers and migration semantics | Collision workflow/schema changes |
| G8 | Legacy assignee field external consumers (Issue #45) | OPEN | Real-world inventory of BI, reports, exports, warehouse, integrations, SQL/operator use; documented cutover/compatibility plan | Any change to legacy responsible_id |
| G9 | Manager assignment/handoff command (Issue #34) | BUSINESS RULES PARTLY APPROVED; implementation blocked | G0–G2; G4; G8 compatibility; history/idempotency/versioning design finalized; atomic SQL command and HTTP acceptance | Assignment/reassignment route |
| G10 | First agent interaction command | REPOSITORY PRIMITIVE ONLY | G0–G2; enforce current lead ownership in same transaction; trusted actor injection; race test against reassignment; actual-server tests | Interaction route |

### Dependency rules

1. G0 → G1 → G2 are shared security prerequisites, not optional hardening to defer until after UI work.
2. G3 is separate from manager handoff. The fact that reassignment transfers only open tasks does not decide who may complete, cancel or reopen a task.
3. G4 is specifically about manager-selected recipients during lead reassignment. Do not reuse it automatically for exchange claim.
4. G5 defines lifecycle semantics; G6 defines the exchange's privacy/claim sub-boundary. A claim cannot be implemented merely because the status name exists in a draft.
5. G8 must close before changing, dual-writing, backfilling, nulling or dropping legacy `responsible_id`. Preserve it byte-for-byte meanwhile.
6. G7 is independent of assignment and must not be smuggled into a generic CRM launch.
7. No route is releasable on repository tests alone: the actual Event Core server adapter must prove authentication, capability, resource scope, request integrity and non-enumerating failure behavior.

## 4. Decision questions that should be answered narrowly

### Identity and permissions (Issues #46)

- Which employee account authority is actually in use today, if any, and who owns joiner/mover/leaver operations?
- Is `host-session` adapter metadata or should the canonical trusted principal expose a provider-neutral `server-session` value?
- Is assurance metadata required in the first slice? If yes, what verified mapping can the selected authority provide?
- Which exact first-slice mutations are in scope? Do not approve generic manager/admin/operations access.
- Who owns session revocation and how do role/deactivation changes take effect on the next protected request?

No identity provider or assurance level is selected by this register.

### Task policy (Issues #47–#48)

- For task status, is the first release limited to open → completed/cancelled, with corrections handled by separate audited actions? This is a recommendation, not an approved state graph.
- Are task recipients active agents only, or does another employee group genuinely execute client follow-up?
- If managers may be recipients, redesign/prove the actor/recipient lock protocol; actor-row-first plus recipient-row-later is not safe when two managers can select each other.
- Do not make role overlap safe merely by relying on deadlock retries; specify deterministic lock behavior and test it.

### Buyer lifecycle and exchange (Issues #49–#50)

- Approve the exact operational status and journey-stage sets separately.
- Define what evidence means agency completion; reservation, payment and legal completion are distinct milestones.
- Confirm mandatory close reasons and the handling of “other”.
- Configure the actual agency timezone and working calendar before interpreting distinct local dates or the five-minute first-contact target.
- Choose the agent preview allowlist and audit manager generic lead-list/detail behavior for inactive_exchange. Manager agency-wide lead-read remains owner-decided; it does not grant a separate claim/override capability or unrestricted contact, task, note or history fields.
- Decide claimant eligibility, former-owner reclaim and manager override separately.
- Decide whether open task assignees remain unchanged on exchange claim; do not infer that manager reassignment handoff applies.

## 5. Implementation sequence after decisions

1. Close G0–G2 and prove the protected server boundary with synthetic data.
2. Implement one narrow agent interaction command only after adding the current-lead-owner check inside the transaction; test the reassignment race.
3. Close G4/G8 and implement manager assignment/handoff as one atomic Event Core command with exact task-set validation, history, audit, idempotency and version checks.
4. Close G3 before exposing any task status mutation.
5. Close G5, then G6, before lifecycle release/preview/claim work.
6. Address G7 as its own privacy and data-migration project.
7. Add the minimum interface only after the corresponding commands and authorization contracts are stable.
8. Start reporting with simple, auditable counts; do not add AI or deep analytics before the underlying events and definitions are reliable.

## 6. Mandatory command-level acceptance

For every state-changing command, require:

- Actor identity derived only from the trusted server principal; actor status, role and capability revalidated server-side.
- Resource scope checked inside the repository transaction, not inferred from the UI or a prior list response.
- Explicit expected current state/version; stale commands conflict without partial writes.
- Idempotency key bound to the canonical normalized payload; same key/different payload conflicts.
- Domain mutation, history and audit commit atomically; injected audit/history failure rolls back all changes.
- Audit payloads contain identifiers and approved metadata only; no phone, email, raw request, notes, session secret or arbitrary payload snapshot.
- Concurrency tests for duplicate requests and races with all commands that touch the same lead/task rows.
- Actual HTTP tests for capability denial, forged actor fields, CSRF/Origin, IDOR, list/detail/search/count/export leakage and generic dependency failure.
- Synthetic fixtures only; no production personal data.

## 7. Stop conditions

Stop implementation and keep routes unmounted if any of the following is true:

- identity authority, session lifecycle or mutation capability policy is implicit or client-controlled;
- a resource/field scope is enforced only in the UI or handler but not in the repository transaction;
- task recipient roles overlap manager actors without a proven deadlock-safe lock protocol;
- a status/stage/claim transition is inferred from a technical enum or proposed document rather than approved policy;
- the exchange preview exposes more than the approved allowlist;
- legacy `responsible_id` is changed before the external-consumer inventory is complete;
- assignment, activity, history or audit can partially commit;
- actual-server security acceptance has not passed.

**No production deployment, production migration, data mutation or PR merge is authorized by this register.**


### Additional cross-document issue: manager visibility of the inactive exchange

The lifecycle contract's proposed role table says both managers and agents can view the inactive exchange. Issue #50, however, defines pre-claim preview and claimant eligibility primarily for agents and leaves manager override unresolved; the existing manager-wide lead-read primitive is not a decision about exchange-specific preview fields or contact/history access. Reconcile these statements explicitly before implementation:

- Does a manager receive the same minimal exchange preview as an agent, a separate operational view, or no exchange queue view beyond the existing lead-read scope?
- If manager visibility exists, which fields are allowed and which manager actions are permitted (inspect, remove, assign, override claim)?
- Do not infer contact, phone/email, notes, tasks or full history access from manager lead-read scope.

Until decided, do not implement a manager exchange queue or manager claim/override. Update the lifecycle role table and Issue #50 together when the owner decides.

## Current-main assignment and legacy-field gate correction — 2026-12-24 (G128)

- **G8 / Issue #45 remains OPEN.** Current Event Core source uses `responsible_user_id`; targeted application-source search found no runtime reads/writes of legacy `responsible_id` after lead creation. This does not inspect external BI, scheduled reports, spreadsheets, CSV/XLSX exports, warehouses, integrations, scripts, ad-hoc SQL or operator procedures. Preserve the legacy field unchanged until accountable external operators complete the worksheet and owner reviews evidence.
- **G9 / Issue #34 implementation status has advanced.** Migration 017 is in active manifest 001–025 and provides lead/task assignment versions, history and command receipts. `lead-assignment-repository.mjs` is composed by first-slice runtime; CRM HTTP exposes GET/POST assignment route; Local Admin BFF allowlist includes the assignment path. The command writes `responsible_user_id`, assignment history and audit, not legacy `responsible_id` and not workflow outbox.
- Source wiring does not close G9's release acceptance. Keep actual HTTP + PostgreSQL concurrency/rollback, action-policy, CSRF/Origin, idempotency-retention, DB grants and deployment-boundary evidence as separate acceptance gates. Do not infer production readiness from a mounted handler.

This addendum supersedes the older G9 wording that assignment command/schema/route are wholly absent. G8 remains a hard stop for any change to the legacy field. No issue was closed and no schema, route, policy or data was changed by this correction.
\n\n## Superseding owner decision — inbound lead assignment — 2026-12-30\n\nThe earlier statement that every new inbound lead remains unassigned until a manager manually assigns it is superseded for newly accepted signed provider-webhook leads. The owner approved deterministic equal-turn round-robin assignment among active `agent` accounts only. The manager retains protected manual reassignment. The merged trigger currently applies only to signed_provider_webhook intake. Whether manager-created/manual lead intake should also be auto-assigned is not explicitly owner-decided and remains OPEN; do not infer that it is excluded or included. The authoritative decision and implementation evidence are in the Release Control, MVP-06 round-robin addenda. The implementation is merged in PR #479 (merge commit `1e25cfb73952530d5a1d50e90dabac4ed5e6b71f`). This does not enable provider public ingress or change product readiness.\n