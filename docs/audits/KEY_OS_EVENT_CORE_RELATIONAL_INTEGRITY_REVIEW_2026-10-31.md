# KEY OS — Event Core relational-integrity review

**Date:** 2026-10-31  
**Status:** STATIC REVIEW + PROPOSED CANDIDATE IMPLEMENTATION / INTERNAL_ONLY  
**Reviewed baseline:** `main`, source snapshot `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`  
**Scope:** PostgreSQL DDL, CRM repository write path and PostgreSQL acceptance tests.  
**Not in scope:** production deployment, penetration testing, canonical backend selection, legal/privacy opinion or data migration approval.

This review records database-level invariants that are or are not enforced by the current Event Core candidate. It does not approve Event Core as the canonical backend. Event Core and Local Admin remain separate candidates; no production migration is authorized.

## 1. Executive conclusion

The Event Core PostgreSQL acceptance suite proves several useful properties of its current repository path: idempotent lead ingress, contact identity conflict handling, atomic interaction-plus-task creation, scoped task access, audited task status changes and append-only behavior of the audit table.

However, the schema does not enforce all relationships that the repository currently constructs consistently. In particular, `key_interactions` and `key_tasks` store both `contact_id` and optional `lead_id`, while the foreign keys validate those references independently. The task also stores an `interaction_id` independently of its `contact_id`. A direct SQL writer or a future write path can therefore create cross-contact relationships that the current repository method itself avoids.

This is a database-integrity gap, not evidence that the current repository method is already producing corrupt records. The current repository checks lead/contact consistency before inserting the interaction and then writes matching contact/lead values into the task. The gap is that the invariant is not protected at the persistence boundary.

## 2. Observed Event Core constraints

Source files:
- `apps/event-core/server/sql/001_init.sql`
- `apps/event-core/server/sql/003_crm_interactions_tasks.sql`
- `apps/event-core/server/sql/004_responsible_user_fk.sql`
- `apps/event-core/server/sql/005_crm_audit_events.sql`
- `apps/event-core/server/sql/006_audit_append_only.sql`
- `apps/event-core/server/sql/007_phone_key_ru_normalization.sql`
- `apps/event-core/server/src/crm-repository.mjs`
- `apps/event-core/server/tests/postgres-acceptance.mjs`

### 2.1 Contacts and leads

| Relation | Current database rule | Limitation |
|---|---|---|
| `key_leads.contact_id` | FK to `key_contacts(id)`, NOT NULL | Correctly requires a contact, but no organization scope exists |
| `key_contacts.phone_key` | Generated normalized digits; unique partial index | Collision must be surfaced for manual review; automatic merge is prohibited. Current unique index may reject a second record and therefore does not yet implement the approved warning/review workflow |
| `key_contacts.email` | Unique index on `lower(email)` for non-empty email | Collision must be surfaced for manual review; automatic merge is prohibited. Current unique index may reject a second record and therefore does not yet implement the approved warning/review workflow |
| `key_leads(provider, submission_id)` | Unique constraint | Idempotency namespace is global because provider-to-organization mapping does not exist |

The Russian phone normalization migration intentionally fails on collisions rather than merging or deleting contacts. That is a useful safety property. It does not resolve the separate question of whether identity uniqueness should be global or organization-scoped.

### 2.2 Interaction-to-lead relationship

`key_interactions` contains:
- `contact_id NOT NULL REFERENCES key_contacts(id)`;
- nullable `lead_id REFERENCES key_leads(lead_id) ON DELETE SET NULL`.

The two foreign keys are independent. The database does not require the referenced lead's `contact_id` to equal the interaction's `contact_id`.

The current `createCrmRepository().recordInteractionAndCreateTask()` method checks that a supplied lead belongs to the supplied contact before inserting. That protects this specific application command. It does not protect direct SQL writes, future repository methods or a different service using the same database role.

### 2.3 Task-to-interaction and task-to-lead relationships

`key_tasks` contains:
- `contact_id NOT NULL REFERENCES key_contacts(id)`;
- nullable `lead_id REFERENCES key_leads(lead_id) ON DELETE SET NULL`;
- `interaction_id NOT NULL UNIQUE REFERENCES key_interactions(id) ON DELETE RESTRICT`.

These constraints establish that each referenced row exists and that one interaction can be linked to at most one task. They do not establish that:
- the task's contact is the same contact as the interaction's contact;
- the task's lead belongs to the task's contact;
- the task's lead, when present, is the same lead as the interaction's lead.

The current repository writes matching values in its interaction-plus-task transaction. The schema does not independently enforce the same invariant.

**Domain question — OPEN:** does one interaction always produce at most one next task? The unique constraint currently says yes. This may be intentional for the vertical slice, but it should be explicit before the model is generalized.

**Domain question — OPEN:** may a task created from an interaction target a different lead belonging to the same contact, or must it inherit the interaction's lead? The current repository uses the same lead for both records; the database does not enforce that equality.

### 2.4 Actor and assignee references

- `key_interactions.actor_id`, `key_tasks.assigned_to` and `key_tasks.created_by` reference `key_users(id)`.
- The CRM repository checks that the actor and assignee are active before creating the command.
- The database foreign keys do not require the referenced user to remain active or to hold a particular role.
- `key_leads.responsible_user_id` references a user, while the legacy `responsible_id` text field is retained for unresolved values.

This is partly an application-policy question. The canonical role/assignment policy remains OPEN; do not infer that every task assignee must be an agent solely from the current schema.

### 2.5 Audit and event relations

- `key_audit_events.entity_id` is a generic UUID with `entity_type`; it is not a foreign key to each business table.
- `key_lead_events.actor_id` is free text, not a verified user/service identity.
- Migration 006 blocks UPDATE/DELETE/TRUNCATE on `key_audit_events`, but the source comments correctly state that a table owner/superuser can alter or disable the trigger.
- Production DB-role separation, grants, audit read policy, retention, backup and restore are not proven by the current acceptance suite.

These limitations are already consistent with the broader architecture audit: a trigger is an accidental-mutation guard, not a complete immutability boundary.

## 3. Observed Local Admin draft differences

Source files:
- `apps/local-admin/docs/db/migrations/001_team_scaling_schema_draft.sql`
- `apps/local-admin/docs/db/migrations/002_auth_credentials_sessions_draft.sql`
- `apps/local-admin/src/repositories/postgres-repository.mjs`

The Local Admin SQL is explicitly a design draft, not the active server persistence path.

| Relation | Current draft rule | Limitation / unresolved policy |
|---|---|---|
| Lead assignee | Composite FK to membership in the same organization | FK proves membership row exists, not that membership is active or has the agent role |
| Task assignee | Composite FK to membership in the same organization | Same active-status/role limitation |
| Task lead | Composite FK to lead in same organization | Tenant relationship is stronger than Event Core; owner-approved assignee/visibility/handoff rules still require explicit repository and transaction enforcement |
| Audit actor | Nullable actor membership FK in same organization | Does not by itself provide append-only grants or complete actor attribution |
| Session | References global user only | Does not bind a selected active membership/organization in the draft schema |

Application checks and transaction policy must enforce active membership and allowed role. A foreign key alone cannot prove those mutable authorization conditions.

## 4. Risk register

**Follow-up implementation branch:** `fix/event-core-relational-integrity-2026-10-31`. Candidate migration `009_relational_integrity_constraints.sql` and identifier-only preflight `009_relational_integrity_preflight.sql` have been added on that branch. They are not merged; committed-source CI run #57 passed 3/3 jobs. Owner review remains open.

| ID | Finding | Severity for future shared runtime | Current mitigation | Required closure |
|---|---|---|---|---|
| RI-01 | Interaction lead can belong to a different contact | High | Current CRM repository validates before insert | Proposed migration 009 adds a composite lead/contact FK; direct-SQL acceptance is pending CI |
| RI-02 | Task lead can belong to a different contact | High | Current repository supplies a previously validated contact/lead pair | Proposed migration 009 adds a composite lead/contact FK; direct-SQL acceptance is pending CI |
| RI-03 | Task contact can differ from interaction contact | High | Current repository writes the same contact ID | Proposed migration 009 adds a composite interaction/contact FK; direct-SQL acceptance is pending CI |
| RI-04 | Task lead may differ from interaction lead | Medium / policy-dependent | Current repository writes the same lead ID | Owner decision on task context before enforcing equality |
| RI-05 | One-task-per-interaction is implicit in UNIQUE | Medium / policy-dependent | Database enforces one-to-one relation | Confirm intended cardinality |
| RI-06 | Actor/assignee FKs do not enforce active status or role | Medium / policy-dependent | Current command checks active user | Define role and reassignment policy; revalidate at write time |
| RI-07 | Event Core phone/email identity indexes enforce hard uniqueness and do not provide a warning/review workflow | Medium / implementation gap | Database rejects collisions; no automatic merge occurs | Owner decision: warn on normalized phone/email collision, route for manual review, never auto-merge. Redesign intake/identity flow so legitimate shared family values can be recorded without destructive merging; define duplicate-review state and constraints |
| RI-08 | Generic audit entity references and free-text event actor | Medium | Application contract and tests | Define actor/service identity and audit envelope |
| RI-09 | Local Admin membership FKs do not encode active/role checks | Medium / policy-dependent | Application layer is expected to validate | Add negative tests at service/transaction boundary |

Severity is a prioritization for future integration, not a claim of an observed public exploit. The candidate remains internal and its CRM HTTP handler is not wired into the active server.

## 5. Recommended implementation order — not approved

1. The single-agency / single-legal-entity boundary is owner-decided. Resolve backend/domain-write ownership before selecting or applying canonical migrations; do not add tenant migrations.
2. Decide the task cardinality and whether task lead context must equal interaction lead context.
3. The proposed branch now adds an identifier-only read-only preflight and a fail-closed migration that aborts when existing mismatches are found.
4. The proposed migration adds composite foreign keys for interaction→lead/contact and task→lead/contact, plus task→interaction/contact. It does not add tenant scope or select a canonical backend.
5. Direct-SQL negative acceptance cases cover each invalid cross-contact relationship, and a mismatch fixture verifies that migration failure rolls back without altering source rows.
6. Delete acceptance verifies that lead deletion clears only optional lead references while preserving contacts, and that deleting an interaction still referenced by a task is rejected.
7. These changes remain branch-only pending owner review. CI acceptance is evidence for the exact candidate commit and disposable PostgreSQL 16 test environment only. All migration rehearsals use fresh disposable PostgreSQL 16 with synthetic records; no production migration is authorized.

The task-lead-equals-interaction-lead rule remains deliberately unenforced pending the owner decision described in RI-04.

## 6. Proposed acceptance cases and current evidence

The first three relational invariants have implementation and direct-SQL tests in `fix/event-core-relational-integrity-2026-10-31`; the committed-source CI run #57 passed 3/3 jobs, including Event Core PostgreSQL 16 acceptance:

- An interaction whose `lead_id` belongs to another contact is rejected by PostgreSQL.
- A task whose `lead_id` belongs to another contact is rejected by PostgreSQL.
- A task whose `contact_id` differs from its referenced interaction is rejected by PostgreSQL.
- A pre-existing mismatch is returned by the read-only preflight as issue code plus record/related UUIDs only; migration 009 then fails closed and rolls back without modifying the source row or leaving partial constraints.
- Deleting a lead preserves the contact and clears only optional lead references on interaction/task.
- Deleting an interaction referenced by a task is rejected.
- The existing one-task-per-interaction UNIQUE rule is regression-tested; its intended business cardinality remains an owner decision.

Still intentionally **open / not implemented**:
- Whether a task may target a different lead belonging to the same contact than the interaction's lead (RI-04).
- Whether one interaction should always have at most one task (RI-05); current schema still enforces UNIQUE, but this is not owner approval.
- Active-user/role enforcement at the database boundary (RI-06).
- Implementation of the owner-approved phone/email collision warning and manual-review workflow (RI-07), actor/audit contract (RI-08), and Local Admin draft-only membership checks (RI-09; not part of the target model).

All proposed tests use direct SQL against disposable PostgreSQL 16 with synthetic data. They do not prove active HTTP/session security or production readiness.

## 7. Release boundary

- `INTERNAL_ONLY` remains unchanged.
- This review does not approve Event Core as the canonical backend.
- No production database, credentials, real client PII or production migration is used or authorized.
- The proposed RI-01–RI-03 relational-integrity cases passed in [committed-source CI run #57](https://github.com/nivsuvorov-wq/Agency/actions/runs/41180474993), but this does not imply active HTTP/session security or production readiness.


## 8. Owner decision — duplicate contact identity (2026-10-31)

**OWNER-DECIDED:** a matching normalized phone number or email address must produce a warning and a manual-review candidate. The system must not automatically merge contacts, delete a record, or silently attach a new enquiry to an existing contact solely because one identifier matches. A merge is a separate, explicit manual operation with audit history and relationship validation.

**Gap against current candidate:** the inspected Event Core schema has a unique partial index for normalized `phone_key` and a unique case-insensitive index for non-empty email. Those constraints reject a second matching value; they do not implement a warning/manual-review workflow and may block legitimate shared family phone/email values. Do not remove or weaken constraints ad hoc. Before changing schema, design a safe review state/identity matching model, determine how to retain multiple contacts with shared identifiers, and add intake, concurrency and manual-merge acceptance tests. No automatic merge is permitted.

This is a confirmed product rule, not evidence that the candidate already supports it. No schema or runtime change is authorized by this documentation update.


## 5. Main-branch follow-up — CRM history chain and deletion safety (2026-12-13)

This addendum supersedes the earlier branch-only status in §4 for the specific integrity controls described below. It does not change the overall INTERNAL_ONLY / NOT PRODUCTION APPROVED boundary.

### Existing composite relationship controls confirmed

Migration `009_relational_integrity_constraints.sql` is now in the maintained candidate migration chain and is invoked by the guarded PostgreSQL acceptance harness. It enforces:
- interaction lead/contact equality;
- task lead/contact equality;
- task interaction/contact equality;
- one task per interaction (the existing UNIQUE rule remains the first-slice cardinality).

The canonical `assertCrmRelationalIntegrity()` acceptance specification exercises mismatched direct-SQL inserts and checks that lead/contact references remain consistent.

### Additional gap found: task assignment history can name a different lead

Migration `017_lead_assignment.sql` independently references `key_task_assignments.task_id` and `key_task_assignments.lead_id`. Before this follow-up, the database did not enforce that the referenced task actually belonged to the history row's lead. The repository currently writes the command's lead ID consistently, but a direct SQL writer or future path could produce a false historical association.

Migration `020_crm_history_integrity.sql` adds:
- unique `key_tasks(id, lead_id)`;
- composite FK `key_task_assignments(task_id, lead_id)` → `key_tasks(id, lead_id)`, with RESTRICT;
- an identifier-only preflight `020_crm_history_integrity_preflight.sql` that blocks migration when existing history mismatches are present.

### Hard-delete behavior and archive boundary

The prior 009 composite interaction/task FKs used `ON DELETE SET NULL (lead_id)`. That preserved interaction/task rows but could detach them from their lead. Since lead-scoped task reads intentionally join the lead, an open task could then remain in storage while disappearing from the normal lead-scoped task views.

Migration 020 replaces those lead references with composite `ON DELETE RESTRICT` constraints and removes the old single-column SET NULL FKs. A lead referenced by an interaction or task can no longer be hard-deleted; a contact remains protected by its existing RESTRICT references. The acceptance specification now expects deletion to fail and verifies the lead, interaction, contact and open task remain linked.

**Archive is not implemented.** There is no canonical `archived_at` lifecycle field or archive HTTP command in this slice. Migration 020 intentionally does not invent one. A future archive workflow must be a separate soft-state command with explicit handling of open tasks, assignees, visibility and audit events. Until then, hard deletion is not an acceptable substitute for archiving.

### Acceptance additions and evidence boundary

The guarded PostgreSQL harness now applies migration 020 twice in the fresh-schema path to specify rerun safety. It also has:
- direct-SQL rejection for task-assignment history pointing to another lead;
- hard-delete rejection for a lead with interaction/task history;
- contact-delete rejection while CRM history references it;
- an isolated legacy mismatch fixture proving the 020 preflight reports identifiers only, migration fails closed, source rows remain and no partial constraint is installed.

These are **AUTHORED / NOT RUN**. No Node test runner, PostgreSQL, HTTP, browser or CI acceptance was executed. CI quota remains exhausted. No production database or real client data was contacted or changed. Status remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


## Current-main reconciliation — 2026-12-24

This document records a 2026-10-31 candidate snapshot and later branch-local SQL assertions. Current main has active migrations 001–025, including 020_crm_history_integrity.sql; the alternate real-estate catalogue migration 020 from PR168 is deferred under sql/deferred/pr168/ and is not active. The Event Core CRM HTTP handler and first-slice runtime are now mounted, unlike the snapshot described in the original executive conclusion.

Contact identity remains a hard conflict/manual-review boundary on main: normalized phone/email uniqueness rejects collisions and no automatic contact merge occurs. The alternative fix/contact-identity-warning branch changes this policy and reuses migration number 010, which conflicts with active main migration 010_task_assignment_version.sql; it is not safe to merge. The owner decision on legitimate shared family values remains a separate domain decision. The branch-local PostgreSQL assertions in this audit remain authored/not-run; no production schema or data was changed.


## Current-main product-status precedence — 2026-12-24

The `INTERNAL_ONLY / NOT PRODUCTION APPROVED` wording in the 2026-10-31 and 2026-12-13 historical sections describes those earlier snapshots. Current repository visibility is `PUBLIC`; current product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Current main has migrations 001–025 and source-mounted first-slice CRM/auth as stated in the current-main reconciliation above, but the relational-integrity assertions remain authored/not-run unless an exact later execution record proves otherwise. No production schema, data or release authorization is implied.
