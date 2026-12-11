# KEY OS — developer document handoff V1

**Status:** implementation slice on `feature/key-os-developer-handoff-v1-current`; tests authored but not executed; migration not applied to any database.

## Product boundary

KEY OS serves one agency. The developer's legal team remains responsible for legal review, contract preparation, signing arrangements and registration. KEY OS records only the agency's operational handoff and commercial progress. It is not a legal case-management system.

## Reuse decision

Use the existing canonical `key_deals` record and append-only `key_deal_lifecycle_events` history. Each milestone already records the actor, timestamp, note and idempotency key. Existing deal attachments remain the only file mechanism and are optional; uploading a file is not required to advance a deal or confirm signing.

No new table, document aggregate, queue, workflow engine, storage service or approval process is introduced.

## V1 milestone sequence

```text
booking_confirmed
  → documents_requested
  → documents_received
  → [mortgage_approval, when applicable]
  → documents_handed_to_developer
  → contract_preparation (developer legal team processing)
  → contract_signed (manager confirms developer-reported signing)
  → registration
  → completed
```

The previous `documents_preparation` state remains readable. Deals already at that state continue by entering the explicit request/receipt/handoff sequence. Existing deals already at `contract_preparation` or later are unaffected. A deal at `mortgage_approval` proceeds to handoff before developer contract preparation.

## Operational rules

- The agent records each handoff milestone and may add a short operational note.
- The event actor and `created_at` are the responsible employee and timestamp; no duplicate checklist table is needed.
- Do not put passport numbers, bank details, income data or document contents in lifecycle notes.
- Upload only files the agency has a legitimate operational reason to retain. The existing private attachment pipeline, malware scanning, integrity checks and record-scoped access remain mandatory.
- The optional attachment manager-review queue is not part of this handoff and cannot block a milestone.
- Only an authorized manager can confirm `contract_signed`. The required signed date is the date reported by the developer; the optional attachment is not a legal-review prerequisite.
- Registration is tracked as a subsequent operational status, not as the agency performing registration.

## Compatibility and migration

Migration `061_deal_developer_document_handoff.sql` extends the allowed status values on the existing append-only lifecycle table. It preserves all existing status values and historical rows. The repository and deal-card UI expose the new milestones while retaining compatibility for deals already at `documents_preparation`.

## Acceptance gates

1. An agent can record requested, received and handed-over milestones on an accessible deal.
2. Every milestone is appended once with actor, timestamp and note; retries with the same idempotency key remain idempotent.
3. Every path to new developer contract preparation requires a recorded handoff; mortgage approval is optional and, when present, occurs before handoff.
4. Existing in-flight deals using `documents_preparation` can continue without data rewriting.
5. The manager-only `contract_signed` rule and optional evidence semantics remain unchanged.
6. Unit tests, migration/schema tests and PostgreSQL acceptance pass before merge or deployment.

## Verification boundary

Source changes and tests are committed to a dedicated branch stacked on PR #151. No tests, GitHub Actions, database migrations, staging verification or deployment were run. PR #151 remains the prerequisite integration baseline.
