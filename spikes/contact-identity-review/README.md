# KEY OS — contact identity review spike

**Status:** INTERNAL_ONLY / isolated proof / no CRM runtime wiring.

This package proves the owner-approved intake invariant: a matching normalized phone or email is evidence for manual review, not proof of identity. A new enquiry is never silently attached to an existing contact and contacts are never automatically merged.

## Included

- Separate contact-point records for phone and email.
- Multiple contacts may share the same normalized phone or email.
- Every intake creates a new contact and lead; the lead remains linked to its own provisional contact.
- Any phone/email collision creates one durable review case with all matching contacts and matched key types.
- Phone-to-contact-A plus email-to-contact-B creates one review case with both candidates.
- Submission and identity keys are serialized with transaction-scoped advisory locks.
- Normalization functions are injected; the spike does not silently approve a national phone-number normalization policy.
- Raw lead metadata and review summaries contain no copied name, phone or email values.
- Exact duplicate provider submissions replay the original lead/review case.

## Deliberate boundaries

- No contact merge/unmerge command; survivor selection, relationship reassignment and compensating rollback remain open.
- No review queue route/UI; reviewer permissions and minimum visible fields remain open.
- No CRM runtime, production migration, real client data or deployment.
- The package does not modify the canonical candidate source tree or checksum-controlled release archive.

See [DESIGN.md](./DESIGN.md) for the model, transaction contract and unresolved gates.

## Run

```sh
npm ci
npm test
KEY_OS_TEST_DATABASE_URL=postgres://... KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 npm run test:postgres
```

PostgreSQL acceptance refuses to run without an explicit disposable database URL and destructive-test opt-in.