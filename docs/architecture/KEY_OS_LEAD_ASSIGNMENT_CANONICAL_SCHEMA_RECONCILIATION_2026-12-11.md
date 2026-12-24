# KEY OS — Lead Assignment canonical schema reconciliation

**Date:** 2026-12-11  
**Status:** STATIC SOURCE AUDIT / IMPLEMENTATION BLOCKED  
**Scope:** Event Core candidate source, SQL migrations, isolated lead-assignment spike, and linked GitHub decision records.  
**No database was contacted. No migration, test, workflow, route, or deployment was run.

## 1. Executive conclusion

The canonical Event Core candidate already contains a lead-assignment repository and composes it into the first-slice CRM runtime. It is not merely an isolated spike. However, the canonical SQL chain does not contain the schema required by that repository. The isolated spike SQL contains the missing lead version, assignment history, task assignment history and idempotency receipt structures, but is explicitly not a production migration.

The correct next step is a reviewed schema/contract reconciliation, not copying the spike migration wholesale and not adding a speculative migration. The existing assignment command is not exposed as an HTTP route. The runtime wiring is a composition seam only; it does not establish route-level authorization, CSRF, or production readiness.

## 2. Canonical code already present

### 2.1 Runtime composition

`apps/event-core/server/src/first-slice-crm-runtime.mjs`:
- imports `createLeadAssignmentRuntime` from `lead-assignment-repository.mjs`;
- constructs it with the canonical PostgreSQL pool and authenticated runtime;
- passes the assignment runtime into `createCrmHttpHandler`.

The CRM HTTP handler currently has no dedicated assignment or handoff route. Thus this is a composed internal runtime dependency, not an externally reachable assignment endpoint.

### 2.2 Repository behavior

`lead-assignment-repository.mjs` implements:
- manager-only trusted server-session principal validation;
- explicit injected `authorize` and `isEligibleTaskRecipient` policies;
- actor/request advisory idempotency lock;
- authoritative user-row revalidation;
- lead `FOR UPDATE` and expected owner/version check;
- exact open-task-set comparison and task row locks on reassignment;
- transactional lead/task assignment updates;
- append-only lead/task assignment history writes;
- task and lead audit writes;
- workflow outbox append for the lead audit;
- durable command receipt and same-payload replay behavior.

The repository writes `responsible_user_id`, never the legacy `responsible_id`. It increments `key_leads.assignment_version` and `key_tasks.assignment_version`.

### 2.3 Other active lead writers found

- Inbound ingestion `repository.mjs`: inserts a lead; does not set assignment version explicitly.
- Manual lead creation `manual-lead-repository.mjs`: inserts a lead; does not set assignment version explicitly.
- Lead details `lead-details-command-repository.mjs`: updates descriptive fields and increments `assignment_version`.
- Assignment `lead-assignment-repository.mjs`: updates owner and increments `assignment_version`.
- Interaction/follow-up and deal creation lock/read leads but do not update lead rows.
- Canonical migration 004 backfills `responsible_user_id`; it is a one-time migration update, not an application writer.

No other active Event Core application `UPDATE key_leads` writer was identified in the targeted source search. This is a bounded static search, not proof about external SQL or uninspected scripts.

## 3. Canonical schema gap

The canonical Event Core SQL chain includes:
- `001_init.sql`: creates `key_leads` with legacy `responsible_id`, but no `assignment_version`.
- `003_crm_interactions_tasks.sql`: creates `key_users` and `key_tasks`.
- `004_responsible_user_fk.sql`: adds `responsible_user_id` and its FK.
- `005_crm_audit_events.sql` and `006_audit_append_only.sql`: audit ledger and append-only triggers.
- `010_task_assignment_version.sql`: adds the shared task version only.
- Later migrations extend the Event Core schema through `061_deal_developer_document_handoff.sql`.

No canonical migration through 061 adds `key_leads.assignment_version`, `key_lead_assignments`, `key_task_assignments`, or `key_lead_assignment_commands`.

The isolated `spikes/lead-assignment/sql/001_lead_assignment.sql` adds those lead assignment structures and also redundantly adds the task version. Its header explicitly says it is an isolated proof, not a production migration and not part of the canonical source archive.

**Impact:** on a database created strictly from the documented canonical SQL chain, lead details update and assignment SQL reference a missing `key_leads.assignment_version`; assignment additionally references three missing tables. The actual deployed database state is unknown. This is a source/schema contract mismatch, not a verified production outage.

## 4. Important migration and compatibility boundaries

1. Preserve `responsible_id` byte-for-byte. Issue #45 remains open because external BI, exports, spreadsheets, reports, integrations and operator SQL have not been inventoried. Do not dual-write, reinterpret, backfill, null or drop it.
2. Keep `responsible_user_id` as the sole new authorization/assignment field. Migration 004's one-time backfill is not an ongoing synchronization rule.
3. `key_audit_events` already has append-only guards. Assignment-history tables need their own append-only triggers; command receipts are operational idempotency records, not business history.
4. Do not copy the spike migration wholesale. Canonical migration must be reviewed against existing 004/005/006/009/010/011+ constraints, current canonical naming, migration ordering, fresh-schema harness and any upgrade/backfill requirements.
5. The Event Core README migration list is stale: it still describes the chain only through 012, while active schema tests and PostgreSQL acceptance reference later migrations through 061. Migration documentation itself needs a controlled refresh, but this audit does not rewrite it.
6. No canonical production migration runner or production database state was established by this inspection. The PostgreSQL acceptance harness is not a production migration orchestrator.

## 5. Lock-order and writer compatibility

The spike assignment command takes:
1. transaction-scoped actor/request advisory lock;
2. one UUID-sorted `FOR SHARE` lock over actor and all proposed recipients;
3. lead `FOR UPDATE`;
4. the exact open-task set `FOR UPDATE`, sorted by task UUID.

The spike's Issue #48 discussion records this as a deliberate alternative to a lead-first-then-recipient lock order, partly to avoid actor/recipient inversion if future recipient policy permits managers. The active runtime recipient callback only accepts active agents, which are disjoint from manager actors, but the callback choice itself is not a substitute for an approved shared lock contract.

The interaction/follow-up writer locks the lead before creating the interaction and task and checks current lead ownership for the ordinary non-calendar path. This serializes the ordinary follow-up against lead assignment. Calendar showing outcomes use the event's responsible agent and a separate event validation path; do not casually rewrite that path as part of assignment schema work.

Task status mutation locks task rows and writes audit. Any future change to the shared lock order must be reconciled across assignment, task status, and interaction/task creation before route exposure.

## 6. Recipient-policy decision is not cleanly reconciled

Evidence conflicts:
- Issue #48 contains an owner-decision comment dated 2026-11-01 accepting Option A (active agents only).
- The same issue remains open, its issue body still describes the recipient set as open/not approved, and a later comment explicitly asks to reconcile the conflict between the decision record and issue status.
- The active first-slice runtime injects an active-agent-only callback directly into `createLeadAssignmentRuntime`.
- The assignment repository itself correctly requires an injected policy and has no default.

Therefore the active-agent-only rule appears in runtime code, but the canonical decision record is inconsistent. Do not treat the runtime callback as proof that the decision gate is formally closed. Reconcile Issue #48 and the decision register before exposing assignment/handoff through HTTP.

## 7. Other release gates remain

- Issue #45: external consumers of legacy `responsible_id`.
- Issue #46: D-03/D-04/D-05 credential, principal, session and action/HTTP gates.
- Issue #47: task status transition policy remains unresolved.
- Issue #48: recipient decision record reconciliation and final gate state.
- Issue #34: broader lead assignment/handoff acceptance and compatibility gate.
- Manager handoff preview fields need explicit review before UI/route exposure.
- Assignment command idempotency receipt retention policy remains open in the related design history.
- Assignment HTTP route, CSRF/Origin enforcement, Local Admin integration and real server acceptance are not complete.

## 8. Recommended implementation sequence

1. Reconcile decision records and issue state for Issue #48; preserve active-agent-only only if the owner decision is confirmed as current.
2. Close or explicitly retain each Issue #34/#45/#46/#47/#48 gate; do not imply source presence closes an owner decision.
3. Publish one canonical assignment transaction/lock-order contract shared by assignment, task status and interaction/follow-up commands.
4. Design a canonical forward migration for lead version + lead/task assignment history + command receipts. Keep task version migration 010 authoritative; do not duplicate it.
5. Add schema tests and fresh/upgrade PostgreSQL acceptance coverage, including append-only behavior, foreign keys, uniqueness, rollback and idempotent replay.
6. Reconcile Event Core README migration list and migration application documentation.
7. Only after schema and security gates are closed, expose the manager assignment/preview routes, test BFF proxy and Local Admin UI, and consider release.
8. Implement Lead Lifecycle status transitions only after the shared lead version contract is valid.

## 9. Execution record

- Static source and GitHub issue/comment inspection only.
- No code or SQL changed by this audit.
- No unit tests, PostgreSQL, browser, worker, scheduler or GitHub Actions run.
- No PR opened.


## 10. Correction — canonical migration 017 was missed in the initial inspection

**This correction supersedes the schema-gap conclusion in Sections 1, 3, 4 and 8 above.**

Canonical `apps/event-core/server/sql/017_lead_assignment.sql` exists. It adds `key_leads.assignment_version`, creates lead/task assignment history and idempotency receipt tables, and installs append-only/receipt triggers. The PostgreSQL acceptance harness applies migration 017 twice and calls `assertLeadAssignmentAtomicity()`.

The prior conclusion that the canonical chain lacked this DDL was incorrect because the initial migration search stopped before checking the actual numbered migration and acceptance runner. Do not create another migration for these structures.

The active schema is therefore present in source. Remaining gates are policy/issue reconciliation, no assignment HTTP route, no end-to-end BFF/UI path, receipt retention, and review of task-history task↔lead relational consistency. See `KEY_OS_LEAD_ASSIGNMENT_MIGRATION_017_REVIEW_2026-12-11.md` for the corrected assessment. PostgreSQL acceptance has not been run.

## Current-main legacy assignee field reconciliation — 2026-12-24 (G128)

**Current source finding:** `key_leads.responsible_id` remains a legacy text column and is not read/written by current Event Core or Local Admin application source after lead creation. The current assignment/authorization path uses `responsible_user_id` exclusively. This is an in-repository source result only; it does not close Issue #45.

- `001_init.sql` creates `responsible_id text NOT NULL DEFAULT ''` as part of the original lead schema.
- `004_responsible_user_preflight.sql` reads legacy values and reports blank, UUID-shaped values matching a current user, unresolved UUIDs and non-UUID values. Its detail query includes lead IDs and legacy values and explicitly warns not to export the output outside the authorized review group.
- `004_responsible_user_fk.sql` adds nullable `responsible_user_id uuid`, FK and index; it performs a one-time backfill only where the legacy value is a syntactically valid UUID matching an existing `key_users.id`. It does not update, normalize, null or drop `responsible_id`.
- Targeted source search under Event Core `server/src` and Local Admin `src` returned no `responsible_id` references. Current lead scope, contact scope, filter/relation scope, deal scope, calendar and operations read models use `responsible_user_id`.
- `lead-assignment-repository.mjs` changes the canonical UUID field `responsible_user_id`, increments `assignment_version`, writes append-only lead/task assignment history, command receipt and audit rows. It does not dual-write `responsible_id` and does not append workflow outbox rows.
- Active migration 017 is present in the current manifest 001–025. It adds lead/task assignment versions, lead/task assignment history, command receipts and append-only guards. It does not alter or retire the legacy text column and does not itself wire an outbox producer.
- Tests and historical spikes/docs retain `responsible_id` references as schema fixtures, migration compatibility evidence and assertions; these are not current application runtime consumers.

### External consumer register remains unverified

The worksheet categories—BI/dashboard, scheduled reports, spreadsheets/manual import, CSV/XLSX exports, warehouse/mart, integrations/webhooks, scripts/automation, ad-hoc SQL/saved queries and operator procedures—remain **NOT CHECKED OUTSIDE THE REPOSITORY**. No accountable external operator, exact query/API, refresh cadence, current-vs-historical representation or validation evidence has been recorded. Do not mark any category “none” based on repository search.

**Issue #45 remains OPEN.** Its acceptance requires checks by the actual reporting/export/integration/operator owners. Until then preserve `responsible_id` byte-for-byte: no dual-write, type/default/nullability change, repurpose, repeat backfill, nulling or drop. Current Event Core may continue to use `responsible_user_id` under its separate approved migration/route gates.

### Assignment schema and outbox correction — 2026-12-24

The earlier sections above are historical and are superseded where they say canonical migration 017 is absent or that `lead-assignment-repository.mjs` appends a workflow outbox event. Current main has migration `017_lead_assignment.sql` in active manifest 001–025. It adds `key_leads.assignment_version`, task assignment version, `key_lead_assignments`, `key_task_assignments`, `key_lead_assignment_commands` and append-only history guards. Current `lead-assignment-repository.mjs` is composed by `first-slice-crm-runtime.mjs` and its command is reachable through the CRM HTTP assignment route/BFF allowlist. It writes assignment history, command receipt and audit events, but no workflow outbox row. Current Event Core server mounts the first-slice CRM handler; this source composition does not prove HTTP/PostgreSQL/security acceptance or production readiness.

The repository updates only `responsible_user_id`; no current application source read/write of legacy `responsible_id` was found. Migration 004's one-time backfill remains the only inspected bridge from legacy text to the UUID field. Preserve `responsible_id` unchanged pending Issue #45 external consumer verification. The external compatibility gate remains OPEN; no migration or schema action is authorized by this correction.
