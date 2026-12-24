# KEY OS — worksheet for external consumers of legacy responsible_id

**Status:** COLLECTION TEMPLATE / NOT EVIDENCE OF COMPLETION  
**Date:** 2026-10-31  
**Related:** Issue #45, Issue #34  
**Safety:** Do not place credentials, client PII, raw production extracts or sensitive query results in GitHub. Record references, owners and redacted evidence only.

## 1. Purpose and stop rule

The Event Core source audit found no application runtime reads/writes of `key_leads.responsible_id` after lead creation in the reviewed server tree. That does not establish that the column has no consumers outside the repository.

Until this worksheet is completed and reviewed, preserve `responsible_id` unchanged: no dual-write, type/default/nullability change, backfill, repurposing or drop.

## 2. Consumer register

Create one row for every known or suspected consumer. If none exists in a category, record who checked, which system boundary was checked and the date; do not leave a blank that could be mistaken for “none”.

| Consumer ID | Category | System / report / process | Accountable operator | Source reference (table/column/query/API) | Current representation | Current vs historical | Refresh / execution frequency | Business criticality | Evidence reference | Result / follow-up |
|---|---|---|---|---|---|---|---|---|---|---|
| | BI / dashboard | | | | | | | | | |
| | Scheduled report | | | | | | | | | |
| | Spreadsheet / manual import | | | | | | | | | |
| | CSV / XLSX export | | | | | | | | | |
| | Data warehouse / mart | | | | | | | | | |
| | Integration / webhook | | | | | | | | | |
| | Script / automation | | | | | | | | | |
| | Ad-hoc SQL / saved query | | | | | | | | | |
| | Operator procedure | | | | | | | | | |

## 3. Representation mapping

For every consumer, document how it interprets the legacy value. Do not assume the same semantics across systems.

| Observed legacy value pattern | Consumer interpretation | Canonical UUID mapping needed? | Unassigned / invalid behavior | Historical snapshot impact | Owner / validation |
|---|---|---|---|---|---|
| UUID-shaped value | | | | | |
| Display name / employee label | | | | | |
| Empty string / blank | | | | | |
| Null (if any source permits it) | | | | | |
| Other / malformed value | | | | | |

## 4. Verification questions for each operator

- Does the consumer read the live database, a replica, export, warehouse table or a periodic snapshot?
- Does it read `responsible_id` directly or a view/alias derived from it?
- Does it interpret the field as a user ID, display name, text label, or “unassigned” marker?
- Does it join to another table or parse the value as a UUID?
- Does it include historical records, cached snapshots or only current ownership?
- Does it run unattended (scheduled jobs, integrations, service accounts)?
- Who receives an alert if the data shape changes?
- What evidence proves the consumer was tested against a proposed canonical UUID source?
- Is a dual-read compatibility period actually required? If yes, define it without authorizing dual-write or changing the legacy field prematurely.

## 5. Proposed compatibility plan — fill only after inventory

| Consumer ID | Change required | New canonical source | Mapping / transformation | Parallel validation | Cutover owner | Rollback trigger | Evidence |
|---|---|---|---|---|---|---|---|
| | | `responsible_user_id` only after approved migration gate | | | | | |

A compatibility plan must not expose unauthorized client data or employee identifiers beyond the consumer's legitimate scope. Any display-name resolution should occur through an approved employee directory/access boundary, not by writing names into the legacy field.

## 6. Completion checklist

- [ ] Each consumer category has an accountable checker and a dated result.
- [ ] Every known consumer has an owner and exact source/query/API reference.
- [ ] Unknown/unowned consumers are listed as residual risk.
- [ ] Current-state and historical-snapshot semantics are understood.
- [ ] Empty, malformed and unassigned values are mapped explicitly.
- [ ] Compatibility and rollback plans are validated with synthetic fixtures.
- [ ] Issue #34 and the assignment command contract reference the completed inventory.
- [ ] Owner reviews the residual risk before any legacy-field change is proposed.

**Closure rule:** repository grep/search alone is insufficient. Issue #45 can close only after the real reporting, export, integration and operator environment has been checked by its accountable operators. This worksheet does not authorize any schema or production change.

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

### External consumer category status as of 2026-12-24

| Category | Status | Evidence required to close |
|---|---|---|
| BI / dashboards | NOT CHECKED OUTSIDE REPOSITORY | Named BI owner, semantic model/query and field representation. |
| Scheduled reports | NOT CHECKED OUTSIDE REPOSITORY | Named report owner, schedule, source query and current/historical semantics. |
| Spreadsheet / manual import | NOT CHECKED OUTSIDE REPOSITORY | Named process/operator, workbook mapping and refresh procedure. |
| CSV / XLSX export | NOT CHECKED OUTSIDE REPOSITORY | Named exporter/consumer, exported columns and downstream handling. |
| Data warehouse / mart | NOT CHECKED OUTSIDE REPOSITORY | Named data owner, lineage, model/query and snapshot cadence. |
| Integration / webhook | NOT CHECKED OUTSIDE REPOSITORY | Provider/system owner, payload contract and field mapping. |
| Script / automation | NOT CHECKED OUTSIDE REPOSITORY | Operator/service owner, script source and execution schedule. |
| Ad-hoc SQL / saved query | NOT CHECKED OUTSIDE REPOSITORY | DBA/analyst owner, saved query inventory and dependencies. |
| Operator procedure | NOT CHECKED OUTSIDE REPOSITORY | Process owner, runbook and manual field interpretation. |

These are explicit unknowns, not evidence that a consumer exists or does not exist. Issue #45 remains OPEN; repository source search cannot satisfy its external acceptance criteria.


## 7. Repository-only evidence update — 2026-12-24

**Scope:** current-main source/schema recheck only. This section does not complete the external-consumer inventory and does not change Issue #45's open status.

### Repository-local findings

The following current-main runtime files were re-fetched and contain no reference to the legacy field name:

| File | Current blob |
|---|---|
| Event Core ingress repository | `c512fb845d9ba6d7d9ba67f5a06d5c37389742bf` |
| CRM interaction repository | `39028217b20dcda1c09f322b386bb96c74c72fc1` |
| Manual lead repository | `b5538af87fc2a8c50d901fa1c3fca3f4de2ce596` |
| Lead assignment repository | `cacab263dd9ba89d8081f885ced565c4d26e40ba` |
| Lead scope repository | `3e0a04ee8895fc141017c0f616c7e9b1f84f9a73` |
| Contact scope repository | `f38cd2706bc135202a717a52a73814ac5be762f8` |
| Task scope repository | `3f636b3876635db22982fa0a597e3a2db3e7e253` |
| CRM HTTP handler | `78342539c6dfb989189b54251260a24f052ea433` |
| Local Admin Event Core proxy | `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` |
| Local Admin app | `6d307723149e45587b94b9a38478612254d819e3` |
| Event Core server composition | `92da6c7c5535bd75a90c0d3ae30365bcc936d84a` |

Schema evidence:
- Migration 001 defines `key_leads.responsible_id text NOT NULL DEFAULT ''` (blob `6df653ed637988a958fd6bd32c424352bd6d041a`).
- Migration 004 adds `responsible_user_id uuid` and performs a one-time best-effort backfill only for UUID-shaped legacy values that resolve to an existing `key_users` row (blob `70dde8109e95cff5bed7988ede8aad48f3484051`). It reads the legacy field and writes the canonical UUID field; it does not rewrite the legacy field.
- Current assignment and lead/contact scope source uses `responsible_user_id`; task scope uses `assigned_to`. No application dual-write or ongoing synchronization was found in the reviewed current-main runtime files.
- This is a static repository finding. It does not prove that migration 004 was applied to any production database.

### External consumer register — not verified

The following categories remain **NOT CHECKED OUTSIDE THE REPOSITORY**. Blank system/owner/evidence cells above must not be interpreted as “no consumer”.

| Category | Status | Required evidence |
|---|---|---|
| BI / dashboards / semantic models | NOT VERIFIED | Named operator, report/model inventory and exact source query |
| Scheduled reports | NOT VERIFIED | Scheduler owner, job definitions and SQL/API references |
| Spreadsheets / manual imports | NOT VERIFIED | Business owner and workbook/query mapping |
| CSV/XLSX exports | NOT VERIFIED | Export owner, saved report definitions and downstream field mapping |
| Data warehouse / marts | NOT VERIFIED | Data platform owner, ingestion model and refresh lineage |
| Integrations / webhooks | NOT VERIFIED | Integration owner, payload schema and field mapping |
| Scripts / automations | NOT VERIFIED | Operator and repository/job inventory |
| Ad-hoc SQL / saved queries | NOT VERIFIED | DBA/reporting owner and query catalogue |
| Operator procedures | NOT VERIFIED | Responsible operations owner and documented procedures |

No external system owner, BI/warehouse connection, report catalogue, spreadsheet inventory, integration configuration or operator evidence was supplied in this repository review. Do not record “none” for any category until the accountable operator has checked it.

### Stop rule remains unchanged

Issue #45 was re-fetched on 2026-12-24 and remains OPEN. Its body and sole comment explicitly state that repository-only search cannot close the external-consumer gate. Issue #34 also remains OPEN and continues to preserve the same compatibility gate. Keep `responsible_id` byte-for-byte unchanged: no dual-write, type/default/nullability change, repurposing, backfill, nulling or drop. Do not close Issue #45 or mark this worksheet complete from repository evidence alone.
