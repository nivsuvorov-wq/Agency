# Contact identity migration and writer cutover plan

**Status:** INTERNAL_ONLY / technical proposal / not approved for production migration or cutover.  
**Owner gate:** Issue #33.  
**Scope:** schema compatibility, data preflight, backfill, ingress writer cutover and rollback. This document does not decide reviewer permissions, contact merge policy or production normalization rules.

## 1. Verified current-state facts

### Canonical Event Core

- Canonical migrations 001–009 create the existing `key_contacts` and `key_leads` model.
- `key_contacts.phone_key` is a generated normalized value. Migration 007 strips non-digits; an 11-digit value beginning with 7 or 8 loses its first digit. The migration recreates a global unique partial index on non-null phone keys.
- The canonical schema also has a global unique partial index for non-empty email values.
- The legacy `src/repository.mjs::acceptLead` writer searches `key_contacts.phone_key` and `lower(email)`, then either attaches to one existing contact or inserts a new contact with phone/email in the legacy columns.
- When phone and email resolve to different contacts, the legacy writer raises an identity conflict. It does not create a multi-candidate review case.
- The canonical writer stores field conflicts in lead `raw_metadata`.

### Contact identity review proof

- The proof adds `key_contact_points` with uniqueness only within one contact: `(contact_id, kind, normalized_value)`. It deliberately has no global unique phone/email index.
- The proof DDL uses `CREATE TABLE IF NOT EXISTS`; applied over the canonical schema, it does not transform the existing `key_contacts` table, retire its indexes or backfill old values.
- The proof writer reads identity matches from `key_contact_points`, creates a new provisional contact and lead for each new provider submission, and creates a review case with all matched contacts as candidates.
- Phone and email normalizers are injected dependencies. The test fixture normalizer is not a production normalization contract.
- The proof writer leaves canonical legacy phone/email columns at their defaults when inserting a provisional contact; it does not maintain a dual-write bridge for the old writer.

### Reproduced integration finding

The combined PostgreSQL 16 audit applies canonical migrations 001–009, then the contact proof DDL. It seeds a legacy contact and sends the same synthetic phone/email through the contact-point writer and the legacy ingress writer. The two writers resolve that identity to different contact rows. This is a confirmed split-writer incompatibility, not a theoretical concern.

## 2. Non-negotiable migration invariants

1. A phone/email match is a review signal, not proof that two enquiries belong to one person.
2. Never merge or delete contacts during normalization or backfill.
3. Preserve every existing contact ID, lead-to-contact relationship, attribution field, interaction, task and audit record.
4. Do not allow the legacy and contact-point writers to operate as competing authoritative identity systems.
5. Do not retire global unique indexes until every ingress writer that depends on them is disabled or migrated.
6. Do not expose raw phone/email values in preflight output, lock keys, logs, review summaries or general lead metadata.
7. A rollback plan must account for one-to-many identifiers. Restoring global uniqueness after shared identifiers have been accepted is not a safe automatic rollback.

## 3. Proposed phased sequence

### Phase 0 — inventory every read and write path

Produce a complete, owner-reviewed inventory of:
- every provider webhook, form handler, import, manual creation path and retry worker that can create/update a contact or lead;
- every reader that expects phone/email on `key_contacts`;
- exports, reports, deduplication scripts and operator workflows that depend on legacy columns;
- idempotency keys and replay semantics for each provider.

Acceptance: each path has an owner, code location/system name, current writer version, read dependencies, retry behavior and a cutover/disable method. Unknown paths remain explicit residual risk.

### Phase 1 — freeze a versioned normalization contract

Before migration, approve one normalizer contract used by preflight, backfill, the new writer and any compatibility readers.

Required test vectors include:
- Russian 10-digit and 11-digit forms, including leading 7/8;
- international country codes and numbers outside the Russian pattern;
- extensions and numbers containing service digits;
- blank, malformed and partially entered values;
- email whitespace, case, invalid syntax and Unicode behavior;
- whether aliases or provider-specific transformations are equivalent (default: do not infer equivalence).

For each vector, record raw input category, expected normalized output or rejection, policy version and rationale. Do not copy the spike's test normalizer into production by assumption.

### Phase 2 — read-only preflight against the exact canonical schema

Run against a read-only snapshot or a restored copy of production data, using the approved normalizer version.

The report should contain counts and opaque row references only:
- contacts with a usable phone/email identifier;
- contacts with blank or invalid identifiers;
- proposed normalized-key groups with more than one contact;
- phone/email cross-contact disagreement groups;
- records that would produce multiple review candidates;
- contacts requiring manual data correction before backfill.

Do not output raw identifiers. Do not automatically select a survivor or merge contacts. Reconcile every collision group as shared identifier, duplicate record, bad source data or unresolved.

Acceptance: independent review of counts, sample checks performed in a controlled environment, and a signed-off residual-risk list.

### Phase 3 — additive schema and idempotent backfill

After Phase 1 and Phase 2 are approved:
- add the contact-point tables through a forward migration designed against the exact canonical migration chain;
- backfill one phone/email point per existing contact using the approved normalization version;
- preserve original display values and all source contact IDs;
- use the per-contact uniqueness boundary so retries are idempotent;
- record migration version/progress without copying PII into logs;
- keep legacy columns and global indexes intact during the backfill;
- do not merge or reassign any lead.

The migration must be restartable and tested from a restored canonical snapshot with pre-existing leads, tasks, interactions, audit events and attribution.

### Phase 4 — shadow verification, not mixed authoritative writing

Before cutover, compare the new resolver's candidate set with the read-only preflight and known synthetic cases. The new writer must not silently attach to a candidate.

Do not run the old writer and new writer as equal authoritative writers during a transition window. The integration audit has already shown that the two writers can create different contact identities for the same phone/email. A dual-write slogan does not solve the mismatch while the legacy global unique indexes and old match algorithm remain active.

### Phase 5 — controlled ingress cutover

Only after every ingress path has a tested migration:
- establish a short controlled intake pause or durable queue boundary so no request can be processed by both writer versions;
- switch all ingress handlers and retry workers to one identity/review writer version;
- make the old writer unavailable for new writes before allowing shared identifiers;
- preserve provider/submission idempotency across the cutover boundary;
- monitor collision/review creation, transaction failures, retries and orphan checks using counts and opaque IDs;
- keep client-facing review resolution disabled until its own permissions and workflow are approved.

Acceptance: tests prove that no old writer can bypass the new review model after cutover and that replay across the boundary resolves to one canonical lead.

### Phase 6 — retire legacy uniqueness only as a separate gated change

Do not combine the first writer cutover with automatic contact merging or legacy-column deletion.

Retirement of global phone/email uniqueness is a separate reviewed migration after:
- all writers/readers are inventoried and switched;
- backfill reconciliation is complete;
- the new writer is the sole authoritative intake path;
- shared identifiers and cross-contact matches pass PostgreSQL acceptance;
- read-path compatibility, exports and reports are validated;
- rollback/recovery is reviewed.

Keep legacy display columns unchanged until their downstream consumers and retention purpose are decided. Issue #45 remains an independent gate for external `responsible_id`; it is not the same field as contact phone/email.

## 4. Rollback and recovery boundary

Before the first shared identifier is accepted, a rollback may disable the new writer and return to the legacy writer if the old schema constraints remain intact and all writes are reconciled.

After shared identifiers have been accepted, restoring global unique phone/email indexes may fail or force destructive choices. Therefore:
- do not promise a one-click rollback to the old schema;
- prefer a forward fix while preserving contact IDs and point rows;
- if the new writer must be paused, queue intake rather than re-enable the legacy writer against a split identity state;
- any exceptional data repair must preserve lead/task/history relationships and require a separately reviewed reconciliation plan.

## 5. PostgreSQL acceptance matrix

Run on the exact canonical migration chain plus the proposed forward migration, not only a fresh proof schema.

Required cases:
- legacy phone/email backfill, exact rerun and restart after partial batches;
- same normalized phone on two contacts;
- same normalized email on two contacts;
- phone matches contact A and email matches contact B;
- phone and email both match contact A;
- one identifier matches several family members;
- exact provider replay and changed-payload replay conflict;
- concurrent submissions with shared identifiers;
- failure at contact-point insert, lead insert, review-case insert and candidate insert rolls back all provisional rows;
- old writer cannot accept a submission after cutover;
- all legacy readers/exports either remain compatible or have an explicit approved replacement;
- no raw PII in review summary, raw metadata, logs or lock-key strings.

## 6. Decisions still required

- production phone/email normalization and versioning;
- contact-point correction, verification, retention and deletion rules;
- complete ingress/read-path inventory and owners;
- preflight collision classification and human review ownership;
- cutover pause/queue and operational rollback plan;
- downstream consumers of legacy contact columns;
- review-case permissions, resolution, merge survivor selection, relationship reassignment and unmerge/compensation.

Until these decisions and acceptance checks are complete, this plan authorizes no production migration, index retirement, route activation, real-data import or contact merge.
