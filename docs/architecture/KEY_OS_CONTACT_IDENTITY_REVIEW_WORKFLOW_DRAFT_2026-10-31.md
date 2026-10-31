# KEY OS — contact identity collision and manual-review workflow

**Status:** DESIGN PROPOSAL / NOT OWNER-APPROVED / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Scope:** single-agency Event Core lead intake and contact identity. This document responds to issue #33.  
**No source, schema, migration, archive, production data or runtime behavior is changed by this proposal.**

## 1. Owner-approved invariants

The owner-approved rule recorded in issue #33 is:

- A match on normalized phone OR normalized email creates a warning and a manual-review candidate.
- A matching identifier is evidence, not proof that two submissions belong to the same person.
- No automatic contact merge.
- No silent attachment of a new lead to an existing contact based only on one matching identifier.
- No deletion of either contact based only on an identifier match.
- Explicit manual, authorized and audited action is required to link/merge records.
- Phone may be shared by family members or other contacts; a shared value must not collapse distinct people.
- If phone matches contact A and email matches contact B, the system must present a conflict for review and must not choose either contact automatically.
- Concurrent and retried submissions must preserve every distinct enquiry and must not bypass review.

## 2. Verified current candidate behavior and gaps

The current candidate source was inspected at:

- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/adapter.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/001_init.sql`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/002_phone_key_normalization.sql`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/007_phone_key_ru_normalization.sql`

Observed facts:

1. `createLeadRepository.acceptLead` looks up normalized phone and email under transaction-scoped advisory locks.
2. If phone and email resolve to different contacts, it throws `KEY_CONTACT_IDENTITY_CONFLICT` and the ingress adapter returns HTTP 409.
3. If only one identifier matches, or both match the same contact, the candidate automatically reuses that contact ID for the new lead. This is a silent attachment and conflicts with the owner-approved rule.
4. When a contact is reused, differing submitted name/phone/email values are copied into `key_leads.raw_metadata.contactConflicts`. That duplicates contact PII in a broad metadata field and is not a suitable review/audit design.
5. `key_contacts.phone_key` currently has a unique partial index. `lower(email)` also has a unique partial index. These constraints prevent a normalized identifier from being shared across distinct contact rows.
6. Russian phone normalization migration #007 deliberately fails and rolls back if two existing contacts normalize to the same key. It preserves rows, but it does not create a review candidate.
7. The current conflict response is non-retryable, but there is no persisted review queue/candidate for a manager to resolve.

**Conclusion:** the current candidate protects against one class of ambiguous two-key conflict, but it does not implement the full owner-approved warning + manual-review workflow. Do not describe issue #33 as implemented.

## 3. Required behavior at intake

### 3.1 Idempotency comes first

- Keep provider + submission ID as the inbound idempotency boundary.
- A repeated identical provider submission returns the original accepted result and must not create another provisional contact, lead or review case.
- A different submission ID is a distinct enquiry even when its phone/email matches an existing contact.
- Keep the existing transaction-scoped submission lock and unique `(provider, submission_id)` constraint as the duplicate-delivery guard.

### 3.2 Identifier matching

Normalize phone and email independently using versioned, deterministic normalization rules. A normalized value is a lookup key, not proof of identity.

For each inbound submission:

- Find every contact matching the normalized phone.
- Find every contact matching the normalized email.
- Do not use `LIMIT 1` as an identity decision when multiple contacts can share a value.
- Deduplicate match candidates by contact ID while retaining which identifier types matched.
- If no match exists, accept the lead under the ordinary new-contact path.
- If one or more matches exist, create a review case and warning. Do not silently attach the lead to any matched contact.

Matching outcomes:

| Phone matches | Email matches | Required result |
|---|---|---|
| none | none | Ordinary new contact; no identity review |
| one contact A | none | Review candidate for A; no automatic attachment |
| none | one contact B | Review candidate for B; no automatic attachment |
| A | A | One review case; retain both match signals |
| A | B, where A differs from B | Conflict review containing both A and B; no automatic selection |
| multiple contacts | any | Review all candidates; do not select the first row |
| any | multiple contacts | Review all candidates; do not select the first row |

### 3.3 Preserve the enquiry before review

The inbound enquiry must not be dropped or held only in an HTTP response.

Proposed safe intake representation:

- Create a provisional contact for the new submission.
- Attach the new lead to that provisional contact so the existing non-null lead/contact relationship remains valid.
- Persist a review case that links the provisional contact and lead to every candidate matched contact.
- Mark the lead as requiring identity review through an explicit workflow field/state, not by putting submitted PII into `raw_metadata`.
- Keep the lead unassigned until the separately approved manager triage/assignment workflow acts; do not use identity matching as an assignment decision.

The provisional-contact approach is a proposal and must be validated against interaction/task creation and retention behavior before implementation. If the team chooses a different representation, it must still preserve the lead and prohibit silent attachment.

## 4. Proposed conceptual data model (not SQL approval)

### 4.1 Contact identifiers

Introduce a normalized identifier relation rather than relying on one unique phone and email value stored on the contact row.

Conceptual fields:

- `id` UUID primary key;
- `contact_id` FK to `key_contacts`;
- `identifier_type` constrained to `phone` or `email`;
- `normalized_value` (or a keyed/HMAC lookup value if the security review requires it);
- `display_value` only if operationally required and protected as PII;
- `normalization_version`;
- `source`, `verified_at`, `created_at`, `updated_at`.

Constraints and indexes:

- Unique only on `(contact_id, identifier_type, normalized_value)` to prevent duplicate copies on one contact.
- A non-unique lookup index on `(identifier_type, normalized_value)`.
- Do not impose global uniqueness on phone/email: shared family values and unresolved identity collisions must be representable.
- Decide whether normalized values are stored directly or as keyed HMACs after a privacy/threat review. Plain SHA-256 is not adequate protection for low-entropy phone/email values against dictionary guessing.
- Preserve raw/display values separately from normalization; never rewrite the display value merely because a new format matched.

### 4.2 Identity review case and match rows

Conceptual review case:

- `id` UUID;
- `lead_id` unique FK (one open intake review case per lead);
- `provisional_contact_id` FK;
- `status`: `pending`, `in_review`, `resolved_same_person`, `resolved_distinct_people`, `dismissed`, `superseded`;
- `created_at`, `updated_at`, `resolved_at`;
- `resolved_by` trusted KEY OS user ID;
- `resolution_code` from a controlled allowlist;
- `normalization_version`.

Conceptual match rows:

- `review_id` FK;
- `matched_contact_id` FK;
- `matched_identifier_type` (`phone` or `email`);
- `identifier_fingerprint` only if needed to explain the match without duplicating raw PII;
- `created_at`.

A review may have multiple match rows, including several contacts for one shared identifier. Do not store raw submitted phone/email values in audit metadata or generic lead JSON. The review UI should retrieve only the minimum PII needed through an authorized, field-allowlisted query.

Exact enums, FK delete behavior, retention, indexes, row-level locking and whether a case may be reopened remain implementation decisions for the migration review.

## 5. Manual review workflow

### 5.1 Queue and access

- Only an explicitly authorized manager/reviewer may list or resolve identity-review cases. Role-name access alone is insufficient; the action must be present in the approved D-05 permission matrix.
- Agents must not receive cross-agent contact details merely because an identity review exists.
- The queue shows minimum information needed to compare candidates and the related lead; it must not become a general contact search endpoint.
- Review access and resolution are audited. Audit payloads contain IDs, action, outcome, actor and timestamps, not raw phone/email, names, notes or full row snapshots.

### 5.2 Allowed decisions

The first implementation must support explicit, auditable outcomes:

1. **Confirm same person / link this lead:** the reviewer explicitly selects one canonical contact. The command validates that the lead and provisional contact still have the expected state/version, reassigns the lead and all permitted linked records according to a reviewed relationship map, marks the provisional contact as superseded without deleting it, and records the before/after mapping.
2. **Confirm distinct people:** keep the provisional contact separate, preserve the match evidence, and record why the collision is not identity.
3. **Shared identifier:** allow the same phone/email identifier to remain linked to multiple contacts when the reviewer determines it is shared (for example, a family phone). Do not force a merge.
4. **Phone/email point to different people:** keep the conflict open until the reviewer explicitly resolves each candidate; do not select one automatically.
5. **Insufficient evidence:** leave pending or escalate. Do not force a decision to clear the queue.

Do not ship physical contact merge/unmerge until the full relationship map and compensating-operation contract are designed. The initial lead-link action and a full contact merge are distinct operations and must not be conflated.

### 5.3 Atomicity and concurrency

- Resolve under one Event Core transaction.
- Lock the review case, lead, provisional contact, selected canonical contact, and all affected relation rows in one documented deterministic order.
- Require expected versions for the review case and lead; stale review state returns a conflict and requires a fresh preview.
- Revalidate reviewer active status and explicit permission inside the transaction.
- Ensure all related record moves, status updates and audit events commit atomically.
- Duplicate resolution requests are idempotent only when the complete normalized command matches; reusing a key with a different target/outcome returns a conflict.
- A failed write, audit insert or idempotency receipt must roll back all changes.
- Preserve the original contact and lead IDs; never delete records to make a uniqueness constraint pass.

## 6. Privacy and audit requirements

- Remove `contactConflicts` containing raw existing/submitted PII from `key_leads.raw_metadata` in the replacement intake design.
- Do not copy phone/email/name into audit events, logs, exception messages, idempotency fingerprints or review comments.
- If a stable identifier fingerprint is required, use a server-held keyed HMAC with rotation/versioning; do not expose it to browser clients.
- Apply field allowlists and role/resource scope to review queue and detail endpoints.
- Define retention and deletion behavior for provisional contacts, review candidates, fingerprints and resolved cases.
- Use synthetic data in tests and fixtures.
- Review access to identity cases as access to sensitive personal data.

## 7. Migration and rollout sequence

No existing unique index may be dropped or weakened until the replacement model and all tests are ready.

1. Inventory all readers/writers of `key_contacts.phone`, `email`, `phone_key`, and normalized email.
2. Run read-only preflight to report duplicate normalized values, phone/email cross-matches, null/empty values and rows that would map to multiple contacts. Output identifiers only, not PII.
3. Design and test the new identifier and review tables in a disposable PostgreSQL 16 schema.
4. Backfill identifiers from existing contacts without merging, deleting or changing lead/contact relationships.
5. Verify that duplicate/shared values are preserved as multiple identifier links and produce review candidates where appropriate.
6. Change intake to create the review case and provisional contact atomically; preserve provider/submission idempotency.
7. Add authorized review queries and commands only after D-03/D-04 and D-05 gates are satisfied.
8. Add rollback/forward-repair procedures and verify all pre-existing contact/lead/task/interaction relationships.
9. Only after all application paths use the new relation, remove old global unique indexes in a separately reviewed migration.
10. Regenerate the candidate archive, checksum and manifest together; CI must prove byte-for-byte source/archive identity.

Rollback must not reintroduce silent attachment or discard review cases. A migration failure must preserve source rows and leave the prior schema usable.

## 8. Acceptance matrix

Use synthetic PostgreSQL 16 fixtures and test the actual Event Core repository/HTTP boundary:

- Exact phone match -> accepted enquiry + warning + persisted review case; no automatic attachment.
- Exact email match -> accepted enquiry + warning + persisted review case; no automatic attachment.
- Phone and email match same contact -> one review case retaining both match signals.
- Phone matches A and email matches B -> both candidates recorded; no automatic choice.
- One identifier matches multiple contacts -> every candidate is recorded; no `LIMIT 1` selection.
- Shared family phone/email -> multiple contacts can retain the identifier without violating constraints.
- No match -> ordinary intake path with no review case.
- Duplicate provider/submission replay -> same original lead/review result; no duplicate provisional contact or review case.
- Two concurrent submissions with same identifier but different submission IDs -> both enquiries persist and each creates the appropriate review case.
- A failure during provisional contact, lead, identifier, review-case, match-row or audit write -> full rollback.
- Unauthorized reviewer cannot enumerate or resolve cases.
- Stale review/lead version returns conflict without writes.
- Same-person resolution links only the explicitly selected lead/contact and preserves the provisional record and audit history.
- Distinct-person resolution leaves both contacts intact.
- No audit/log/raw_metadata field contains raw phone, email or name conflict pairs.
- Existing cross-agent contact/lead/task isolation tests continue to pass.

## 9. Explicitly unresolved before implementation

- Whether the provisional contact is the right representation for all intake channels.
- The exact normalization rules and versioning for international phone numbers and email addresses.
- Whether normalized values are stored directly or as keyed HMACs.
- Reviewer role/capability and queue scope in D-05.
- Full contact merge/unmerge semantics, including all relation types and compensating actions.
- Field-level merge policy when the selected canonical contact has conflicting populated values.
- Retention, deletion, legal/privacy review and access logging.
- Exact state enum, idempotency receipt schema and concurrency/versioning columns.

Do not guess these decisions in code. The safe behavior until the workflow is implemented is to preserve the enquiry, return a reviewable non-retryable business outcome only if the review record was durably created, and never silently attach or merge contacts.

## 10. Release boundary

This is a design-only proposal. It does not authorize source changes, dropping existing indexes, migrations, production data processing, contact cleanup, route activation or deployment. KEY OS remains `INTERNAL_ONLY`.
