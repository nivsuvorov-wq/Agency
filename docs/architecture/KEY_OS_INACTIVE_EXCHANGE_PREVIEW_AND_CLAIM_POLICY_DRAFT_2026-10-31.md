# KEY OS — inactive exchange preview and claim policy

**Status:** DESIGN / DECISION DRAFT / NOT OWNER-APPROVED / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Decision tracker:** [Issue #50](https://github.com/nivsuvorov-wq/Agency/issues/50)  
**Related:** D-05, D-07, Issues #34, #46, #49

> **HISTORICAL CLAIMANT-POLICY DRAFT / SUPERSEDED (2026-12-14).** The older agent-claim model in this document is no longer current. The owner-approved rule is manager-only exchange visibility and manager-directed assignment; agents do not browse or self-claim. Use `docs/operations/KEY_OS_MANAGER_LEAD_DISPATCH_AND_CAPACITY_DESIGN_DRAFT_2026-12-13.md` for current routing. Retain this file only for historical pre-claim privacy analysis; it does not authorize an agent preview or claim route.

## 1. Boundary

This document covers three separate operations:
1. release an active lead into the inactive exchange after the third qualifying unanswered outbound call on a third distinct local calendar day;
2. allow an eligible agent to inspect a bounded pre-claim preview;
3. atomically claim an available exchange lead.

It does not approve a route, migration, claimant policy, pre-claim PII field, or production behavior.

## 2. Owner-approved rules

- The threshold is three qualifying unanswered outbound calls on three distinct local dates, not three calls on one date.
- After the third qualifying day, active handling ends and the lead enters the exchange.
- Contact and historical records are retained.
- Any eligible agent may claim; the exact role/active-state rule is unresolved.
- Claim is an explicit atomic command; first successful claim wins.
- Task visibility remains task assignee OR current responsible agent of the linked lead.
- Task access does not grant full lead/contact context.
- During manager reassignment, every open task gets an explicit manager-selected recipient. This is not approval to apply the same task transfer behavior to exchange claim.

## 3. Pre-claim preview — decision options

| Option | Preview | Benefit | Risk / cost |
|---|---|---|---|
| A — queue metadata only | Lead ID, time in exchange, source category, journey stage, non-sensitive request category | Lowest PII exposure | May not provide enough context for agents to self-select |
| B — redacted request summary | Option A plus reviewed/redacted summary and broad requirement bands | Better fit assessment | Redaction rules, source payload hygiene and leakage tests required |
| C — limited contact identifier | Option A/B plus first name or masked phone | Helps avoid obvious duplicate calls | Still exposes personal data before assignment; requires explicit privacy/legal basis and field-specific approval |

**Conservative recommendation (NOT APPROVED):** start with Option A. Add a field only when a real operational case demonstrates necessity and privacy review confirms it. Do not expose full phone/email, raw inbound payload, free-text notes or full interaction/task history pre-claim by default.

The preview must be consistent across list, detail, search, dashboards, exports, notifications and guessed-ID requests. Hiding a field in the UI is not access control.

## 4. Claimant eligibility

OPEN. A claimant must be validated against authoritative server-side employee state at transaction time. An active account alone does not prove eligibility. Decide:
- allowed role/capability;
- whether former owner may reclaim;
- whether manager may claim or only assign;
- how inactive/suspended employees and concurrent role changes are handled.

Do not reuse the task handoff recipient policy by assumption; the two decisions may ultimately align but govern different actions.

## 5. Claim transaction

Proposed protocol:
1. Resolve actor exclusively from the trusted server principal.
2. Require a named claim capability and active eligible claimant policy.
3. Lock the lead and verify status is inactive_exchange and current assignee is null.
4. Revalidate claimant role/active state in the same transaction.
5. Apply one conditional transition: status active, new assignee, claim timestamp/history and allowlisted audit.
6. Preserve journey stage unless a separately approved stage rule requires a change. Do not reset meaningful buyer progress.
7. Commit once. A second claimant receives a conflict without disclosing protected lead details.
8. Exact retry returns the original committed result only after current actor authorization is revalidated; changed payload with same idempotency key conflicts.

Any audit/history failure rolls back status and owner. A concurrent third-day release and claim must serialize: claim cannot succeed against a lead that has not yet entered the exchange, and a release must not overwrite a successful claim.

## 6. Open tasks during exchange claim

OPEN. The approved task model has two independent access paths: current task assignee OR current lead owner. It does not specify whether a claim changes task assignees.

Options:
- **A — retain current task assignees (recommended, NOT APPROVED):** no task reassignment on claim. The new lead owner gains task visibility via the OR predicate; existing task assignees retain task access. Contact details remain governed by assigned-lead access and are not granted by task visibility.
- **B — claimant explicitly selects each open-task recipient:** additional claim workflow and task-recipient policy; may create friction and requires a separate command contract.
- **C — automatic transfer to claimant:** not recommended; conflicts with explicit per-task handoff principles and silently changes execution ownership.

The recommendation is to keep existing task assignees unchanged on claim until a real service failure justifies a different rule. Do not implement any option until owner decision.

## 7. Third-day release command

When recording a qualifying no-answer call:
- persist the activity with actual occurrence time and actor;
- deduplicate exact retries;
- count distinct local dates in the configured agency timezone;
- on the third distinct qualifying date, atomically set status to inactive_exchange and clear current lead assignee;
- append the required release/assignment history and audit event;
- preserve tasks and all prior history;
- roll back the activity and release if any required write fails.

Timezone and working calendar remain configuration decisions. Europe/Moscow is a recommendation for the Voronezh operation, not a configured fact. The five-minute first-attempt target applies only during configured working hours; do not infer a calendar.

## 8. Acceptance matrix

- Three qualifying calls on three distinct local dates release the lead; three on one date do not.
- Messages, inbound missed calls and invalid-number outcomes do not count.
- Duplicate/retried activity does not increment the count twice.
- Release is atomic with activity, assignment history and audit.
- A concurrent claim and release cannot produce an assigned exchange lead or an active unassigned lead through a lost update.
- Exactly one of two simultaneous eligible claimers succeeds.
- Ineligible, inactive or role-changed claimant is rejected.
- Pre-claim responses across all read paths obey the approved field allowlist.
- Guessed IDs do not expose contact details, raw request, notes, tasks or full history.
- Post-claim contact and task access still obey their independent predicates.
- Task assignees are not silently changed by claim.
- A failed history/audit write rolls back all command state.

Use synthetic fixtures and disposable PostgreSQL 16 only. Add HTTP tests after D-03/D-04/D-05 wiring exists; repository-only tests do not prove route authorization.

## 9. Stop conditions

Do not mount release, preview or claim routes until:
- Issue #46 identity/session and D-05 action wiring are approved and implemented;
- Issue #49 lifecycle state graph and lifecycle action permissions are approved;
- Issue #50 preview fields, claimant eligibility and task-on-claim behavior are decided;
- audit, idempotency, concurrency and timezone/calendar contracts are closed;
- all cross-agent, IDOR, retry and race acceptance tests pass.

No source, SQL, schema, migration, route, production configuration or data is changed by this draft.
