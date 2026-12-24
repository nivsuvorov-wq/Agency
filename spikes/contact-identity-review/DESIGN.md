# KEY OS — contact identity review spike design

**Status:** INTERNAL_ONLY / isolated proof / not approved for runtime wiring.  
**Related:** Issue #33 and the identity-model review decisions.

## 1. Safety invariant

A normalized phone or email collision is evidence for human review, not proof that two enquiries belong to the same person.

Therefore this proof:
- never attaches a new lead to an existing contact because of a phone/email match;
- never merges contacts automatically;
- creates a new provisional contact and lead for every new provider submission;
- records every matching existing contact as a review candidate;
- supports one phone matching multiple contacts and phone/email matching different contacts.

## 2. Data model

- `key_contacts`: provisional or confirmed contact record.
- `key_contact_points`: one-to-many phone/email identifiers, with display and normalized values.
- `key_leads`: inbound enquiry linked to the newly created contact.
- `key_contact_identity_review_cases`: one open case per colliding lead.
- `key_contact_identity_review_candidates`: every existing contact that matched, with the exact matched key kinds.

The only uniqueness constraint on a contact point is within one contact: `(contact_id, kind, normalized_value)`. There is intentionally no global unique phone/email constraint; family/shared identifiers remain representable.

## 3. Intake transaction

1. Validate provider submission and contact fields; normalize phone/email through injected functions.
2. Begin a transaction and acquire an opaque advisory lock for provider + submission ID.
3. If that provider submission already exists, compare the stored trimmed name and normalized contact-point set. Exact normalized replay returns the existing lead/case. Changed payload under the same provider submission ID conflicts; it is not silently discarded or used to mutate an existing record.
4. Acquire sorted advisory locks for hashes of each normalized phone/email key. Raw contact identifiers are not embedded in lock-key strings.
5. Query every existing contact matching either identifier, grouping all matched key kinds per contact.
6. Create a new contact and its contact-point rows.
7. Create the new lead linked only to that new contact. `raw_metadata` is an empty object in this proof.
8. If matches exist, create one open review case and one candidate row per matching existing contact. Store only match counts in the summary.
9. Commit once.

If phone matches contact A and email matches contact B, both A and B become candidates. If both match A, A is one candidate with both kinds. If one phone belongs to multiple family members, all matching contacts are candidates.

## 4. Normalization is deliberately injected

This proof does not decide Russian national phone-number normalization, extension handling, international formats, email alias equivalence, or Unicode normalization. Both normalizers are mandatory dependencies; missing or unusable normalizer output fails closed.

The PostgreSQL test fixture uses a simple Russian 10/11-digit test normalizer only to exercise collision cases. It is not a production normalization specification.

## 5. Privacy boundaries

- Name is stored on the provisional contact.
- Phone/email display and normalized values are stored only as contact points.
- Raw lead metadata is not populated with copied contact values.
- Review summary stores counts, not phone/email/name.
- Advisory lock identifiers are SHA-256 hashes of the identity key; raw identifiers are not passed as lock-key text.
- No general review queue or candidate-contact details are exposed by an HTTP endpoint.

This is a minimization boundary, not a substitute for the final retention, access-control and data-protection design.

## 6. Duplicate provider submissions

Provider + submission ID is the idempotency key. The transaction-scoped advisory lock serializes retries. Exact normalized replay returns the original lead and review case. If the same provider submission ID arrives with a changed trimmed name or changed normalized phone/email set, the command returns a conflict rather than overwriting data or silently ignoring the change.

## 7. Remaining gates

- Reviewer role/permission model and review queue minimum fields remain open.
- Manual same-person resolution, distinct-person resolution, merge survivor choice, relationship reassignment and unmerge/compensating rollback are not implemented.
- The system still needs a policy for what happens to leads and tasks during a reviewed merge.
- Contact-point retention, correction, verification and deletion policies remain open.
- Provider-specific payload evolution and late-arriving corrections require a separately approved update workflow.
- No production migration, route, UI, real client data or deployment is included.

The spike is a tested implementation proposal for the intake invariant, not a completed contact-management workflow.

## Current-main precedence — 2026-12-24 (G161)

This design describes an isolated contact-point proof and proposed model, not the canonical main schema or accepted normalization policy. Current main retains its existing contact schema/global phone-email indexes and has not adopted this spike's contact-point model. The spike's uniqueness rules and Russian test normalizer are proposal/test-fixture behavior only. Current CRM-04 remains partial/inconsistent; see Implementation Catalog and Release Control. No production schema, route, writer or permission change is authorized.
