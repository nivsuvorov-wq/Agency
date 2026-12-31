import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDealRepository } from '../src/deal-repository.mjs';

export async function assertCanonicalDealEntity(client, pool) {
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

  const developer = await client.query(
    "INSERT INTO key_developers(name,created_by,updated_by) VALUES ('Deal Acceptance Developer',$1,$1) RETURNING id",
    [actorId]
  );
  const project = await client.query(
    "INSERT INTO key_projects(developer_id,name,created_by,updated_by) VALUES ($1,'Deal Acceptance Project',$2,$2) RETURNING id",
    [developer.rows[0].id, actorId]
  );
  const property = await client.query(
    "INSERT INTO key_properties(project_id,unit_number,created_by,updated_by) VALUES ($1,'DEAL-UNIT-1',$2,$2) RETURNING id",
    [project.rows[0].id, actorId]
  );

  const leadId = randomUUID();
  await client.query(
    "INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id) VALUES ($1, $2, 'deal-acceptance', 'deal-acceptance-lead', now(), $3::text, $3::uuid)",
    [leadId, contact.rows[0].id, bookingAgentId]
  );

  // This test-only policy explicitly permits this manager/agent pairing. No
  // production policy is implied; active HTTP routes remain unmounted.
  const repository = createDealRepository(pool, {
    authorizeCreateDeal: ({ actor, lead, bookingAgent }) =>
      actor.role === 'manager' &&
      lead.id === leadId &&
      lead.responsibleUserId === bookingAgent.id &&
      bookingAgent.role === 'agent'
  });
  const firstKey = 'deal-create-acceptance-1';
  const firstCommand = {
    actorId,
    leadId,
    bookingAgentId,
    propertyId: property.rows[0].id,
    idempotencyKey: firstKey,
    bookedAt: new Date().toISOString(),
    projectRef: 'project-ref-1',
    propertyRef: 'unit-ref-1'
  };
  const first = await repository.createDeal(firstCommand);
  assert.equal(first.duplicate, false);
  assert.equal(first.leadId, leadId);
  assert.equal(first.contactId, contact.rows[0].id);
  assert.equal(first.bookingAgentId, bookingAgentId);
  assert.equal(first.projectId, project.rows[0].id);
  assert.equal(first.propertyId, property.rows[0].id);

  const audit = await client.query(
    "SELECT actor_id, event_type, entity_type, entity_id, after_state, request_id FROM key_audit_events WHERE entity_type='deal' AND entity_id=$1",
    [first.dealId]
  );
  assert.equal(audit.rowCount, 1, 'deal insert must append exactly one audit event');
  assert.equal(audit.rows[0].actor_id, actorId, 'audit actor is the trusted recorder, not the booking beneficiary');
  assert.equal(audit.rows[0].event_type, 'deal.booked');
  assert.equal(audit.rows[0].entity_type, 'deal');
  assert.equal(audit.rows[0].request_id, firstKey);
  assert.equal(audit.rows[0].after_state.bookingAgentId, bookingAgentId);
  assert.equal(audit.rows[0].after_state.propertyId, property.rows[0].id);
  const availabilityAfterBooking = await client.query('SELECT external_availability FROM key_properties WHERE id=$1',[property.rows[0].id]);
  assert.equal(availabilityAfterBooking.rows[0].external_availability, 'unknown', 'booking record must not mutate external inventory availability');
  const alternateProject = await client.query(
    "INSERT INTO key_projects(developer_id,name,created_by,updated_by) VALUES ($1,'Deal Acceptance Alternate Project',$2,$2) RETURNING id",
    [developer.rows[0].id, actorId]
  );
  await assert.rejects(
    client.query("INSERT INTO key_deals (lead_id,contact_id,booking_agent_id,booked_at,project_id,property_id,created_by,idempotency_key) VALUES ($1,$2,$3,now(),$4,$5,$6,'deal-wrong-property-project')",
      [leadId,contact.rows[0].id,bookingAgentId,alternateProject.rows[0].id,property.rows[0].id,actorId]),
    error => error?.code === '23503'
  );
  assert.equal(audit.rows[0].after_state.contactId, contact.rows[0].id);
  assert.equal(JSON.stringify(audit.rows[0].after_state).includes('Deal Acceptance Contact'), false,
    'deal audit must not copy client PII');

  const replay = await repository.createDeal(firstCommand);
  assert.equal(replay.duplicate, true, 'same actor/key/payload must return the original deal');
  assert.equal(replay.dealId, first.dealId);

  await assert.rejects(
    repository.createDeal({ ...firstCommand, projectRef: 'different-project' }),
    error => error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' && error.status === 409
  );

  const second = await repository.createDeal({
    ...firstCommand,
    idempotencyKey: 'deal-create-acceptance-2',
    bookedAt: new Date(Date.now() + 86400000).toISOString(),
    projectRef: null,
    propertyRef: null
  });
  assert.equal(second.duplicate, false);
  assert.notEqual(second.dealId, first.dealId);

  const concurrentCommand = {
    ...firstCommand,
    idempotencyKey: 'deal-create-concurrent-acceptance',
    bookedAt: new Date(Date.now() + 172800000).toISOString(),
    projectRef: null,
    propertyRef: null
  };
  const concurrent = await Promise.all([
    repository.createDeal(concurrentCommand),
    repository.createDeal(concurrentCommand)
  ]);
  assert.equal(concurrent.filter(result => result.duplicate).length, 1,
    'concurrent retries must produce exactly one new deal and one replay');
  assert.equal(concurrent[0].dealId, concurrent[1].dealId);

  const sameLead = await client.query(
    "SELECT count(*)::int AS n FROM key_deals WHERE lead_id=$1",
    [leadId]
  );
  assert.equal(sameLead.rows[0].n, 3, 'one CRM lead may produce multiple distinct bookings');

  await assert.rejects(
    client.query(
      "INSERT INTO key_deals (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key) VALUES ($1, $2, $3, now(), $4, 'deal-contact-mismatch')",
      [leadId, secondContact.rows[0].id, bookingAgentId, actorId]
    ),
    error => error?.code === '23503'
  );

  await assert.rejects(
    client.query("UPDATE key_deals SET booked_at=now() WHERE id=$1", [first.dealId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query("DELETE FROM key_deals WHERE id=$1", [first.dealId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query("TRUNCATE TABLE key_deals CASCADE"),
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
  assert.equal(afterAuditFailure.rows[0].n, 3,
    'deal insert must roll back when its audit event cannot be committed');
  return { dealId: first.dealId, actorId, bookingAgentId, leadId };
}
