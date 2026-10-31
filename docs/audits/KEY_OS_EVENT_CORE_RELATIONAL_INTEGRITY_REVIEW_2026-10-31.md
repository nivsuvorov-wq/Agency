# KEY OS — Event Core relational-integrity review

**Date:** 2026-10-31  
**Status:** STATIC REVIEW / PROPOSAL / INTERNAL_ONLY  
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
| `key_contacts.phone_key` | Generated normalized digits; unique partial index | Global uniqueness, not organization-scoped |
| `key_contacts.email` | Unique index on `lower(email)` for non-empty email | Global uniqueness, not organization-scoped |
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
| Task lead | Composite FK to lead in same organization | Tenant relationship is stronger than Event Core, but task ownership semantics remain unresolved |
| Audit actor | Nullable actor membership FK in same organization | Does not by itself provide append-only grants or complete actor attribution |
| Session | References global user only | Does not bind a selected active membership/organization in the draft schema |

Application checks and transaction policy must enforce active membership and allowed role. A foreign key alone cannot prove those mutable authorization conditions.

## 4. Risk register

| ID | Finding | Severity for future shared runtime | Current mitigation | Required closure |
|---|---|---|---|---|
| RI-01 | Interaction lead can belong to a different contact | High | Current CRM repository validates before insert | DB-level composite relation or equivalent tested constraint |
| RI-02 | Task lead can belong to a different contact | High | Current repository supplies a previously validated contact/lead pair | DB-level composite relation or equivalent tested constraint |
| RI-03 | Task contact can differ from interaction contact | High | Current repository writes the same contact ID | DB-level composite relation or equivalent tested constraint |
| RI-04 | Task lead may differ from interaction lead | Medium / policy-dependent | Current repository writes the same lead ID | Owner decision on task context before enforcing equality |
| RI-05 | One-task-per-interaction is implicit in UNIQUE | Medium / policy-dependent | Database enforces one-to-one relation | Confirm intended cardinality |
| RI-06 | Actor/assignee FKs do not enforce active status or role | Medium / policy-dependent | Current command checks active user | Define role and reassignment policy; revalidate at write time |
| RI-07 | Event Core identity indexes are global | Critical for multi-organization use | Current candidate is not tenant-aware | Resolve tenant model and uniqueness namespace before shared use |
| RI-08 | Generic audit entity references and free-text event actor | Medium | Application contract and tests | Define actor/service identity and audit envelope |
| RI-09 | Local Admin membership FKs do not encode active/role checks | Medium / policy-dependent | Application layer is expected to validate | Add negative tests at service/transaction boundary |

Severity is a prioritization for future integration, not a claim of an observed public exploit. The candidate remains internal and its CRM HTTP handler is not wired into the active server.

## 5. Recommended implementation order — not approved

1. Resolve backend/domain-write ownership and tenant boundary first. Do not add tenant migrations to Event Core before those decisions.
2. Decide the task cardinality and whether task lead context must equal interaction lead context.
3. Add a read-only preflight that reports existing mismatched pairs before any constraint is introduced.
4. Add a forward-only, transaction-wrapped migration with composite foreign keys (or a reviewed equivalent) for contact/lead and task/interaction relationships.
5. Add negative PostgreSQL tests that attempt each invalid cross-contact relationship directly through SQL, not only through the repository method.
6. Verify delete behavior: removing a lead must null only the optional lead reference while preserving the contact; deleting an interaction with a task must remain restricted.
7. Keep all migration rehearsals on a fresh disposable PostgreSQL 16 database with synthetic records. Do not apply the draft to production.

No migration is included in this review because the Event Core backend and its tenant model have not been selected.

## 6. Proposed acceptance cases

The following are **not yet implemented or passed**. They define the evidence required if this candidate is later selected:

- An interaction whose `lead_id` belongs to another contact is rejected by PostgreSQL.
- A task whose `lead_id` belongs to another contact is rejected by PostgreSQL.
- A task whose `contact_id` differs from its referenced interaction is rejected by PostgreSQL.
- A task with a lead context that violates the approved interaction/task lead policy is rejected.
- A second task for one interaction is accepted or rejected according to the explicitly approved cardinality.
- Deleting a lead preserves the contact and safely clears only optional lead references.
- Deleting an interaction referenced by a task is rejected.
- Existing mismatches are reported by preflight with IDs only; no contact data is copied into diagnostics.
- All negative cases are tested using direct SQL as well as repository-level commands.

## 7. Release boundary

- `INTERNAL_ONLY` remains unchanged.
- This review does not approve Event Core as the canonical backend.
- No production database, credentials, real client PII or production migration is used or authorized.
- Passing the existing PostgreSQL acceptance suite does not imply the proposed relational-integrity cases have passed.
