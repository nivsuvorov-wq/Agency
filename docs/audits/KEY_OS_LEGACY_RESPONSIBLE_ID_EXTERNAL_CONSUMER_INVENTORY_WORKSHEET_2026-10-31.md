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
