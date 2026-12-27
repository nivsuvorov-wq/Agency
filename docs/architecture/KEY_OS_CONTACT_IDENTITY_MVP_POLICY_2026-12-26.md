# KEY OS — contact identity MVP policy

**Status:** PARTIALLY OWNER-APPROVED (normalization, review access/PII boundary, and merge/unmerge inclusion in MVP-05) / MERGE-UNMERGE SEMANTICS PROPOSED / INTERNAL_PRODUCT / NOT_PRODUCTION_READY  
**Date:** 2026-12-26  
**Scope:** first-agency CRM MVP (up to 10 agents), Event Core only.  
**Authority boundary:** this policy guides isolated candidate implementation and synthetic acceptance. It does not authorize applying migrations to a real database, importing real client PII, deploying, or merging PR #219. The Issue #33 collision-review invariants, Section 2 normalization contract, manager-only review access/PII boundary in Section 4, and inclusion of explicit manager-controlled merge/unmerge in MVP-05 are owner-approved (2026-12-27). The exact merge/unmerge semantics below remain candidate proposals until separately accepted. Retention/deletion/legal-erasure duration is explicitly deferred and is not set by this MVP decision.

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
- Keep legacy `key_contacts.phone/email/phone_key` columns and global indexes intact in this candidate. New intake writers leave legacy phone/email columns empty and write identity only to contact points. This avoids mixed authoritative writers and avoids dropping legacy constraints before every active reader is migrated.
- The active first-slice lead/contact reads project contact values from the canonical contact identity group. Legacy/deferred readers remain outside this MVP contract and must not be newly exposed.
- No raw phone/email/name values are copied into lead `raw_metadata`, review summaries, audit metadata, lock keys or logs.

## 4. Review access and resolution

**Owner-approved access and PII boundary (2026-12-27):**
- The review queue and resolution entry points are manager-only. Enforce server-side through the named permission `contact.identity.review.agency`.
- Agents cannot enumerate review cases or candidate contacts.
- Within the protected review workflow, the manager may see full phone/email only for contacts participating in that specific collision.
- Raw phone/email/name values are excluded from audit metadata, logs, traces and generic review summaries. Do not copy contact values into lock keys or operational telemetry.
- This decision sets no retention/deletion/legal-erasure duration; that policy remains deferred and must not be inferred.

**Merge/unmerge scope — OWNER APPROVED (2026-12-27); operation semantics — PROPOSED / NOT YET APPROVED:**

Explicit manager-controlled merge and unmerge are included in MVP-05 and must be implemented as part of the Issue #33 collision-review workflow. This scope decision does not by itself approve survivor selection, relationship handling, compensation boundaries or audit/history semantics. The following bullets are a candidate design, not an approved contract:
- A manager sees the provisional contact and all candidate contact points only inside the protected review workflow.
- Resolution choices are explicit:
  - `distinct`: retain separate contacts and close the case;
  - `merge`: manager selects the survivor from the recorded candidate set; the provisional contact becomes an alias of that canonical contact.
- PROPOSED: merge is an identity alias, not a destructive row merge. Preserve every contact, lead, interaction, task, deal, attribution value and original foreign key. Resolve the canonical identity through a recursive root mapping. This avoids rewriting immutable deal facts and keeps all historical relationships valid.
- No physical contact deletion, lead reassignment or automatic field overwrite occurs during merge. The selected survivor's display values remain primary; all contact points from merged aliases remain available in the canonical identity group.
- PROPOSED: unmerge is a compensating command: clear the exact source-to-target alias pointer, preserve all rows and relationships, append a separate immutable merge-history event and audit event. New records written to the survivor remain there; the original source's records remain linked to the source contact. The action is manager-only and idempotent (proposal only; not approved).
- Merge/unmerge reasons are bounded reason codes, not free text, to avoid copying PII into audit records.

## 5. Migration and release safety

- Migration 026 is additive and idempotent: add identity/review/merge structures, backfill contact points, and retain legacy columns/indexes.
- The canonical migration runner must include 026 in its fixed contiguous manifest and its rollback/idempotency acceptance.
- Run a read-only identifier-only preflight against any restored dataset before a real cutover. It reports counts and opaque contact IDs only; it never chooses a survivor or merges records.
- Acceptance uses synthetic data and disposable PostgreSQL 16 only. No production database, real client data, index retirement, deployment or PR merge is part of this work.
- The isolated contact identity proof remains provenance; production runtime behavior is accepted only after the canonical Event Core writer, manual intake writer, manager review API/BFF/UI and PostgreSQL migration tests all pass together.

## 6. Explicitly deferred

- Contact-point verification, retention/deletion and legal erasure policy.
- Provider-specific aliases and non-Russian phone equivalence.
- General contact editing and multi-point management UI.
- Bulk merge of pre-existing contact clusters. MVP merge is a separately audited alias operation initiated from a review case; any bulk consolidation requires its own relationship and rollback review.
- Real-data preflight, cutover pause/queue and production deployment.

The inclusion of merge/unmerge in MVP-05 is owner-approved. The specific alias/compensation defaults above remain unapproved candidate behavior until the remaining semantic decisions are settled; this is not production approval. Keep Issue #33 open until the integrated implementation and all synthetic acceptance checks pass and the owner confirms the final policy for real-data use.
