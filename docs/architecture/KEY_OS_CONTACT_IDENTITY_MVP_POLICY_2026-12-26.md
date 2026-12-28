# KEY OS — contact identity MVP policy

**Status:** OWNER-APPROVED POLICY CONTRACT (normalization, review access/PII boundary, merge/unmerge scope and semantics) / IMPLEMENTED ON MAIN / FOCUSED SYNTHETIC ACCEPTANCE PASS / PR #252 MERGED / ISSUE #33 CLOSED / INTERNAL_PRODUCT / NOT_PRODUCTION_READY  
**Date:** 2026-12-26  
**Scope:** first-agency CRM MVP (up to 10 agents), Event Core only.  
**Authority boundary:** this policy guides isolated candidate implementation and synthetic acceptance. It does not authorize applying migrations to a real database, importing real client PII, deploying, or merging PR #219. The Issue #33 collision-review invariants, Section 2 normalization contract, manager-only review access/PII boundary, and all merge/unmerge semantics in Section 4 are owner-approved (2026-12-27). This is an implementation contract, not production approval. Retention/deletion/legal-erasure duration remains deferred.

## 1. Identity invariant

A normalized phone or email match is evidence for review, not proof of identity. Every distinct intake submission creates its own lead and provisional contact. It never silently attaches to a matched contact and never merges automatically. Every matched canonical contact is recorded as a review candidate, including the case where phone matches A and email matches B.

Shared family phone/email values are valid and must be representable across different contacts.

## 2. Versioned normalization contract — OWNER APPROVED 2026-12-27

Use the existing canonical Event Core phone semantics as version `ru-v1` to avoid changing the established 001–007 contract:

- retain ASCII digits only;
- if the result is exactly 11 digits and starts with 7 or 8, remove the first digit;
- otherwise retain the digits unchanged;
- do not infer international aliases, extensions, service-number equivalence or provider-specific transformations.

Email version `email-v1` is trim + lowercase. Do not infer aliases or provider-specific equivalence. These transforms define matching keys only; they do not validate contact data or establish identity. Do not infer international aliases, extensions, service-number equivalence or provider-specific transformations. Store the normalization version with each contact point so a later policy can be introduced through an explicit re-normalization plan.

## 3. Persistence and compatibility

- Add one-to-many `key_contact_points`; uniqueness is per contact + kind + normalized value, never global across contacts.
- Backfill existing `key_contacts.phone/email` into contact points without changing contact IDs or lead relationships.
- Keep legacy `key_contacts.phone/email/phone_key` columns and global indexes intact. The active provider and manager-manual intake writers on `main` create a provisional contact and write identifiers only to `key_contact_points`; legacy identity columns remain blank for new records.
- The active first-slice `lead-scope-repository.mjs` and `contact-scope-repository.mjs` read through `key_contact_identity_roots` and `key_contact_identity_point_values`. The current `first-slice-crm-runtime.mjs` composes those readers and both active intake writers. Dormant/deferred readers that still reference legacy contact columns remain outside this MVP runtime and must not be activated or exposed without a separately tested adaptation.
- No raw phone/email/name values are copied into lead `raw_metadata`, review summaries, audit metadata, lock keys or logs.

## 4. Review access and resolution

**Owner-approved access and PII boundary (2026-12-27):**
- The review queue and resolution entry points are manager-only. Enforce server-side through the named permission `contact.identity.review.agency`.
- Agents cannot enumerate review cases or candidate contacts.
- Within the protected review workflow, the manager may see full phone/email only for contacts participating in that specific collision.
- Raw phone/email/name values are excluded from audit metadata, logs, traces and generic review summaries. Do not copy contact values into lock keys or operational telemetry.
- This decision sets no retention/deletion/legal-erasure duration; that policy remains deferred and must not be inferred.

**Merge/unmerge — OWNER APPROVED (2026-12-27):**

Explicit manager-controlled merge and unmerge are required parts of the Issue #33 collision-review workflow. The approved operation contract is:
- Only a manager with `contact.identity.review.agency` may execute merge or unmerge. A merge/unmerge must be initiated from a specific review case; bulk consolidation is out of scope.
- The manager explicitly selects the survivor from the contacts participating in that review case. The other contact becomes an alias of the selected survivor; no automatic survivor selection is permitted.
- Merge is non-destructive identity aliasing, not a physical row merge. Preserve every contact row, lead, interaction, task, deal, attribution value and original foreign-key relationship. Resolve canonical identity through the alias relationship without rewriting historical relationships.
- Do not physically delete contacts, reassign leads/records or overwrite contact fields during merge. The selected survivor's display values remain primary; contact points belonging to aliases resolve through the canonical identity group.
- Unmerge is a compensating command that removes only the exact alias relationship created by the referenced merge. Preserve all rows and relationships and append a separate immutable merge-history event and audit event. New records written to the survivor remain there; original records remain linked to their original source contacts.
- Both commands are transactional, manager-only and idempotent. Audit/history contains actor, command/case/relationship references, outcome and timestamps, but no raw phone/email/name values. Merge and unmerge history is append-only; unmerge never erases the original merge event.
- No automatic field reconciliation or contact-data overwrite is part of merge/unmerge. Any later field edits are separate explicit operations.

## 5. Migration and release safety

- The active canonical migration is `028_contact_identity_review.sql` (manifest 001–029; 029 is the separate first-admin audit-actor migration). Migration 028 is additive: it creates contact points, collision review/candidate records, alias/merge history and canonical identity views; backfills existing identifiers without rewriting contact IDs or lead relationships; and retains legacy columns/global indexes.
- The fixed contiguous migration runner includes 028 and 029. PR #252's disposable PostgreSQL 16 acceptance exercised the contact identity migration, legacy compatibility, concurrent identity intake, provider/manual writer paths, canonical projections, rollback and merge/unmerge history. Do not infer a live database migration from this synthetic acceptance.
- The read-only identifier-only preflight remains a separate prerequisite before any real-data cutover. It reports counts and opaque contact IDs only; it never chooses a survivor or merges records.
- PR #252 is merged to `main` at `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`. Its exact tested application/test head was `3c4ac921a63b717bb62b0ca9497ab73434039222`; PR head `e5e60de05d134ffc5466dbb809386c00f77cb501` adds three documentation-only commits. Current `main` `372472ef0c34475a6485a86434b72860bceb7c5e` is 311 commits ahead and contains the merged implementation. This does not authorize production/shared database migration, real client data, legacy index retirement or deployment.
- Current-main runtime acceptance requires the provider writer, manager manual writer, canonical agent lead/contact projections, manager review API/BFF/UI and PostgreSQL migration to remain one integrated vertical slice. Focused exact-tested-head workflows passed; broad Source Tree CI remains red and must not be described as green.

## 6. Explicitly deferred

- Contact-point verification, retention/deletion and legal erasure policy.
- Provider-specific aliases and non-Russian phone equivalence.
- General contact editing and multi-point management UI.
- Bulk merge of pre-existing contact clusters. MVP merge is a separately audited alias operation initiated from a review case; any bulk consolidation requires its own relationship and rollback review.
- Real-data preflight, cutover pause/queue and production deployment.

The merge/unmerge semantics above are owner-approved implementation requirements, not production approval. The implementation and synthetic acceptance are complete in PR #252, merged to `main` at `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`, from exact tested application/test head `3c4ac921a63b717bb62b0ca9497ab73434039222`. The Chromium manager journey verified survivor selection, merge, original-FK preservation, compensating unmerge, reopened review case and append-only PII-free audit. Issue #33 is closed as completed for the approved MVP scope. Any real-data cutover remains separately unauthorized and requires its own approval.
