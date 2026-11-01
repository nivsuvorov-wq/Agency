import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function assertCanonicalDealEntity(client) {
  // Use synthetic, per-run phone values so this fixture cannot collide with other CRM tests.
  const firstPhone = 'deal-test-' + randomUUID();
  const secondPhone = 'deal-test-' + randomUUID();
  const contact = await client.query(
    "INSERT INTO key_contacts (name, phone, email) VALUES ('Deal Acceptance Contact', $1, 'deal-contact@example.test') RETURNING id",
    [firstPhone]
  );
  const secondContact = await client.query(
    "INSERT INTO key_contacts (name, phone, email) VALUES ('Mismatched Deal Contact', $1, 'deal-contact-mismatch@example.test') RETURNING id",
    [secondPhone]
  );
  const bookingAgentId = randomUUID();
  const actorId = randomUUID();
  await client.query(
    "INSERT INTO key_users (id, email, display_name, role) VALUES ($1, 'deal-booking-agent@example.test', 'Booking Agent', 'agent'), ($2, 'deal-recording-manager@example.test', 'Recording Manager', 'manager')",
    [bookingAgentId, actorId]
  );

  const leadId = randomUUID();
  await client.query(
    "INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id) VALUES ($1, $2, 'deal-acceptance', 'deal-acceptance-lead', now(), $3::text, $3::uuid)",
    [leadId, contact.rows[0].id, bookingAgentId]
  );

  const firstKey = 'deal-create-acceptance-1';
  const first = await client.query(
    "INSERT INTO key_deals (lead_id, contact_id, booking_agent_id, booked_at, project_ref, property_ref, created_by, idempotency_key) VALUES ($1, $2, $3, now(), 'project-ref-1', 'unit-ref-1', $4, $5) RETURNING id",
    [leadId, contact.rows[0].id, bookingAgentId, actorId, firstKey]
  );
  const dealId = first.rows[0].id;

  const audit = await client.query(
    "SELECT actor_id, event_type, entity_type, entity_id, after_state, request_id FROM key_audit_events WHERE entity_type='deal' AND entity_id=$1",
    [dealId]
  );
  assert.equal(audit.rowCount, 1, 'deal insert must append exactly one audit event');
  assert.equal(audit.rows[0].actor_id, actorId, 'audit actor is the trusted recorder, not the booking beneficiary');
  assert.equal(audit.rows[0].event_type, 'deal.booked');
  assert.equal(audit.rows[0].entity_type, 'deal');
  assert.equal(audit.rows[0].request_id, firstKey);
  assert.equal(audit.rows[0].after_state.bookingAgentId, bookingAgentId);
  assert.equal(audit.rows[0].after_state.contactId, contact.rows[0].id);
  assert.equal(JSON.stringify(audit.rows[0].after_state).includes('Deal Acceptance Contact'), false,
    'deal audit must not copy client PII');

  await assert.rejects(
    client.query(
      "INSERT INTO key_deals (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key) VALUES ($1, $2, $3, now(), $4, $5)",
      [leadId, contact.rows[0].id, bookingAgentId, actorId, firstKey]
    ),
    error => error?.code === '23505'
  );

  const second = await client.query(
    "INSERT INTO key_deals (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key) VALUES ($1, $2, $3, now() + interval '1 day', $4, $5) RETURNING id",
    [leadId, contact.rows[0].id, bookingAgentId, actorId, 'deal-create-acceptance-2']
  );
  assert.notEqual(second.rows[0].id, dealId);
  const sameLead = await client.query(
    "SELECT count(*)::int AS n FROM key_deals WHERE lead_id=$1",
    [leadId]
  );
  assert.equal(sameLead.rows[0].n, 2, 'one CRM lead may produce multiple distinct bookings');

  await assert.rejects(
    client.query(
      "INSERT INTO key_deals (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key) VALUES ($1, $2, $3, now(), $4, 'deal-contact-mismatch')",
      [leadId, secondContact.rows[0].id, bookingAgentId, actorId]
    ),
    error => error?.code === '23503'
  );

  await assert.rejects(
    client.query("UPDATE key_deals SET booked_at=now() WHERE id=$1", [dealId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query("DELETE FROM key_deals WHERE id=$1", [dealId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query("TRUNCATE TABLE key_deals"),
    error => error?.code === '55000'
  );

  await client.query(
    "CREATE FUNCTION test_reject_deal_booked_audit() RETURNS trigger LANGUAGE plpgsql AS $deal_test$ BEGIN IF NEW.event_type = 'deal.booked' THEN RAISE EXCEPTION 'simulated_deal_audit_insert_failure'; END IF; RETURN NEW; END; $deal_test$"
  );
  await client.query(
    "CREATE TRIGGER test_reject_deal_booked_audit BEFORE INSERT ON key_audit_events FOR EACH ROW EXECUTE FUNCTION test_reject_deal_booked_audit()"
  );
  try {
    await assert.rejects(
      client.query(
        "INSERT INTO key_deals (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key) VALUES ($1, $2, $3, now(), $4, 'deal-audit-failure')",
        [leadId, contact.rows[0].id, bookingAgentId, actorId]
      ),
      /simulated_deal_audit_insert_failure/
    );
  } finally {
    await client.query("DROP TRIGGER test_reject_deal_booked_audit ON key_audit_events");
    await client.query("DROP FUNCTION test_reject_deal_booked_audit()");
  }

  const afterAuditFailure = await client.query(
    "SELECT count(*)::int AS n FROM key_deals WHERE lead_id=$1",
    [leadId]
  );
  assert.equal(afterAuditFailure.rows[0].n, 2,
    'deal insert must roll back when its audit event cannot be committed');
}
