# Acceptance tests — server ingress candidate

## Automated tests currently included
- Valid HMAC accepted; invalid HMAC rejected.
- Missing submission ID rejected.
- Missing contact channel rejected.
- UTM and click ID preserved.
- Provider identity is taken from the authenticated webhook route, not payload fields.
- Static schema regression verifies the phone normalization expression uses an explicit ASCII digit class.
- Landing URL fragment and obvious PII query keys removed.
- Duplicate webhook contract returns idempotent success without creating a second lead at the repository boundary.
- Identity conflict is returned as HTTP 409 with `retryable: false` (no PII in the response).
- Repository uses transaction-scoped advisory locks for submission identity and sorted contact identity keys.
- Conflicting phone/email matches are rejected; contacts are not automatically merged.
- PostgreSQL acceptance harness includes parallel submissions for one contact, parallel duplicate delivery, cross-contact identity-conflict checks, contact-read scope isolation across two agents, and atomic task-status audit logging (including rollback when audit insertion fails).

## Required staging acceptance (not yet executed)

Run only against a dedicated disposable PostgreSQL database after confirming the target manually:

```sh
cd server
KEY_OS_TEST_DATABASE_URL='postgres://…/key_os_disposable_test' \\
KEY_OS_BOOTSTRAP_DATABASE_URL='postgres://keyos_bootstrap_owner:…@127.0.0.1:5432/key_os_disposable_test' \\
KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 npm run test:postgres
```

Provision the dedicated `keyos_bootstrap_owner` NOINHERIT login before migration 029; it must have no role memberships or elevated attributes. The bootstrap URL must target the same disposable database as the test URL. The harness creates uniquely named temporary schemas and drops those schemas at exit. It does not validate that the database itself is disposable; the operator is responsible for selecting the correct test database. Never point it at production or a database containing real client data.

- [ ] On a disposable PostgreSQL instance, apply `001_init.sql`, verify schema/indexes, and test equivalent phone formats.
- [ ] For an existing database, preflight duplicate normalized phone keys, then apply `002_phone_key_normalization.sql`; verify generated values and the unique index.
- [ ] Confirm migration rollback on duplicate normalized phone keys; do not auto-merge contacts.
- [ ] Deliver same provider submission twice; exactly one lead row exists.
- [ ] Deliver two different submission IDs for same contact; two lead rows link to one contact.
- [ ] Run concurrent submissions through separate PostgreSQL connections; no 503 from a contact-creation race, one contact row and two lead rows.
- [ ] Run concurrent duplicate delivery; exactly one lead row and one response reports duplicate.
- [ ] Send phone matching contact A and email matching contact B; receive non-retryable 409 and preserve both contacts unchanged.
- [ ] On disposable PostgreSQL, verify contact details are returned only when the current agent has an explicitly assigned lead for that contact; another agent gets no record.
- [ ] Verify contact responses omit attribution and raw metadata fields; contact listing/search stays unavailable until separately approved.
- [ ] New direct visit does not erase first touch or last paid touch.
- [ ] New paid touch updates last-paid attribution but preserves first touch.
- [ ] Invalid signature creates no records.
- [ ] Database outage returns retryable 503 and provider retry does not duplicate records.
- [ ] Provider payload with unexpected fields is ignored, not persisted wholesale.
- [ ] CRM sync failure (after CRM connector exists) is retried and visible in monitoring.
- [ ] Metrica conversion is sent once only after confirmed successful submission.
- [ ] No name, phone, email or other PII is sent to analytics or included in URLs/logs.
- [ ] Apply `005_crm_audit_events.sql` after reviewed user/lead migrations; verify task status changes and audit events commit atomically.
- [ ] Force audit insertion to fail and verify the task status change rolls back.
- [ ] Access control, TLS, audit retention/access controls, retention/deletion, backup and restore have been reviewed.
