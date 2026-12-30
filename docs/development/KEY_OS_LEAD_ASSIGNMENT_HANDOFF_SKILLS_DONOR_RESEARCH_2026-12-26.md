# KEY OS — manager lead assignment and task handoff: skills and donor research

**Date:** 2026-12-26  
**Status:** BOUNDED PILOT SELECTED — ACCEPTANCE GAP CONFIRMED — NO POLICY CHANGE  
**Scope:** first-agency manager assignment/reassignment path on PR #219  
**Authority:** Release Control remains authoritative.

## 1. Problem and source-backed gap

The first-agency candidate already contains the manager assignment path at source level:

- Event Core: `lead-assignment-repository.mjs` owns the transaction, authorization, exact open-task set, recipient revalidation, assignment history, audit and idempotency receipt.
- Event Core HTTP: `GET/POST /api/crm/leads/:id/assignment` applies manager action authorization, mutation-integrity verification and a closed payload contract.
- First-slice runtime: injects the approved active-agent-only recipient policy from Issue #48.
- Local Admin BFF: allowlists the assignment route for GET/POST.
- Authenticated `crm-ui.js`: previews open tasks and requires an explicit recipient for each one; stale responses are guarded by request sequence.

The remaining evidence gap is integration acceptance, not an absent business rule or missing backend implementation:

1. Existing Node HTTP + PostgreSQL acceptance proves manager initial assignment and its audit, but does not exercise the complete reassignment/task-handoff command through HTTP.
2. Existing PostgreSQL repository acceptance proves exact open-task membership, per-task choices, active-agent eligibility, atomic writes, no-op behavior, audit and idempotency, but at repository level.
3. Existing Chromium browser acceptance proves initial assignment through Local Admin BFF, but its fixture returns an empty open-task preview and has only one active agent. It does not prove a manager can reassign an already assigned lead and explicitly transfer an open task through the authenticated UI.
4. `lead-assignment-repository.test.mjs` is not currently included in `scripts/dev/test-fast.sh` CRM lane.

## 2. Governing owner decisions — no new decision required

Issue #34 and Issue #48 provide the approved contract:

- New inbound leads are unassigned; manager performs initial assignment; initial reason is optional.
- Reassignment reason is mandatory.
- Same-agent assignment is a no-op with no assignment/task history or audit writes.
- On a real reassignment, the manager explicitly chooses a recipient for every currently open task. No bulk auto-transfer.
- Lead owner and task executor are independent.
- Lead reassignment and all selected task handoffs commit atomically.
- Task recipients are active KEY OS employees with authoritative role `agent` at transaction time (Issue #48 Option A, owner-approved).
- The task recipient may differ from the new lead owner.
- Exact locked open-task set, assignee and version are revalidated. Stale/ineligible input rejects the whole command.
- Completed/cancelled tasks are not transferred.
- Preserve historical activities, tasks, notes and audit history.
- Legacy `responsible_id` must remain byte-for-byte unchanged under Issues #34/#45.

No new status, recipient, visibility, merge, or deployment policy is introduced.

## 3. Skills and engineering methods

Apply the established first-party methods manually (no external skill installation is claimed):

- **TDD / writing-plans:** add the missing failing acceptance first; preserve existing unit, repository and browser assertions.
- **API design principles:** strict command allowlist, named action per command, explicit stale/ineligible errors, no caller-supplied actor identity.
- **Systematic debugging:** trace manager browser → Local Admin BFF → Event Core HTTP → trusted session/action policy → assignment repository transaction → PostgreSQL history/audit/receipt.
- **Differential / risk-first review:** inspect denied actor, CSRF/Origin, stale lead/task version, incomplete task set, inactive/non-agent recipient, replay and privacy projections.
- **Verification before completion:** exact-head fast CRM lane, Event Core PG16 HTTP acceptance, Local Admin PG16 acceptance and Chromium browser acceptance; then read the broad Source Tree result without weakening or suppressing it.

## 4. Donor review and disposition

### NextCRM — ADAPT PATTERNS ONLY

Pinned source review already recorded in `KEY_OS_DONOR_EVALUATION_REGISTER.md` at `pdovhomilja/nextcrm-app` commit `b3526aa76e131fe8fef21591b62799d55483f79f`, root MIT license.

Useful patterns:
- explicit actor/entity scope checks and separate read/write policy;
- role-specific field scopes;
- multi-actor real-PostgreSQL fixtures and literal expected row sets;
- activity/audit paths kept server-side.

Do not copy its Next.js/Prisma/Better Auth stack or broad error handling. KEY OS already has the canonical Event Core command and repository boundary.

### Prior isolated assignment proof — ADAPT TEST ORACLE

Issue #48 comments preserve the earlier PR #51 PostgreSQL lock-order proof: transaction-scoped idempotency lock, UUID-sorted shared locks over actor/target/recipients, lead row lock, then task rows in UUID order. It also includes the concurrent recipient role-change test. Reuse this as an acceptance checklist, not as a second implementation or new lock protocol. The canonical candidate repository already contains the sorted user-row lock.

### Atomic CRM — REJECT AS BACKEND DONOR; UI REFERENCE ONLY

Pinned MIT source review at `marmelab/atomic-crm` commit `7ebab3fdc99f6af907fe228bc5b0f28471747b18` shows React/react-admin/Supabase assumptions. The browser journey is a useful test-coverage reference, but no component or backend code is compatible enough to import into the current browser-JavaScript Local Admin.

### Twenty CRM — PATTERN-ONLY

Prior review identified material AGPLv3 constraints and no matching first-slice manager lead/task handoff contract. No code copy.

**Decision:** no donor code, dependency, UI framework, or alternate data layer is adopted. Reuse the current KEY OS command and strengthen its integration proof.

## 5. Bounded implementation plan

1. Add `lead-assignment-repository.test.mjs` to the CRM fast-feedback lane.
2. Extend the real Node HTTP + PostgreSQL acceptance to:
   - create an assigned lead and one open task using the real HTTP interaction command;
   - GET the manager-only handoff preview and assert allowlisted task fields only;
   - prove incomplete task map and inactive recipient fail without any lead/task/history/audit mutation;
   - perform a valid manager reassignment with an explicit task recipient;
   - assert lead and task versions, assignment history, audit events, idempotent replay and legacy `responsible_id` preservation;
   - prove the former lead owner loses lead/contact access.
3. Extend the Chromium first-agency browser fixture to use two active agents and one open follow-up task; drive the actual authenticated UI through preview, explicit task-recipient selection, reassignment, and new/old agent visibility.
4. Keep production runtime semantics unchanged unless acceptance exposes a real defect. Do not mount new routes or broaden permissions.
5. Update Release Control and this plan with exact commit SHA and workflow IDs.

## 6. Baseline evidence before the pilot

At PR #219 head `ba5e55d196531da9807f74b17d24bcfa785eb518`:

- Fast Feedback run #426 (`51980875774`): **SUCCESS**; CRM and provisioning fast contracts passed on Node 22.23.4, 24 and 26; combined Node 24 runner and developer-container configuration passed.
- Local Admin authentication UI run #2478 (`51980875701`): **SUCCESS**.
- CRM integration compatibility audit run #2415 (`51980875662`): **SUCCESS**.
- Source Tree run #3608 (`51980875683`): Event Core PG16 and Local Admin PG16 acceptance passed on Node 22.23.4, 24 and 26; Chromium, CRM UI/BFF, employee credential lifecycle, migration runner, provisioning, opaque sessions and Argon2id focused jobs passed. Broad source-integrity/unit/build jobs failed on all three Node versions due to inventoried deferred/legacy Event Core and Local Admin contracts.
- The baseline browser/HTTP assignment evidence covers initial assignment only; it is not evidence of full task handoff acceptance.

## 7. Safety and exit criteria

- Candidate-only synthetic fixtures and isolated PostgreSQL 16 schema.
- No production migration, deployment, real customer PII or main-branch change.
- No modification to `responsible_id`; no automatic task transfer; no widened manager task read.
- No tests deleted, skipped, filtered, quarantined or weakened.
- Accept only when HTTP/PostgreSQL and Chromium/BFF flows prove the approved handoff contract on the exact code head.
- Broad Source Tree remains an independent release gate; focused pilot success does not imply production readiness.

**Pilot disposition:** ADAPT EXISTING KEY OS IMPLEMENTATION / ADD END-TO-END ACCEPTANCE / NO NEW POLICY / NO DONOR CODE.

## Superseding assignment scope note — 2026-12-30

The historical statement that all new inbound leads are unassigned and receive manager initial assignment is superseded for signed provider-webhook intake, which now uses the owner-approved round-robin implementation merged in PR #479. Whether manager-created/manual intake is included in the owner decision remains OPEN; do not treat the manual intake path as definitively excluded. Manager reassignment and task handoff rules remain unchanged.
