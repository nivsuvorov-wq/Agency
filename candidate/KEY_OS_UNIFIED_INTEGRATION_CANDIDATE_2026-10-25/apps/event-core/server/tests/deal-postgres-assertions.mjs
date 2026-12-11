import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDealRepository } from '../src/deal-repository.mjs';
import { createDealLifecycleRepository } from '../src/deal-lifecycle-repository.mjs';
import { createCrmAttachmentRepository } from '../src/crm-attachment-repository.mjs';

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

  const leadId = randomUUID();
  const competingLeadId = randomUUID();
  await client.query(
    "INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id) VALUES ($1, $2, 'deal-acceptance', 'deal-acceptance-lead', now(), $3::text, $3::uuid), ($4, $5, 'deal-acceptance', 'deal-acceptance-competing-lead', now(), $3::text, $3::uuid)",
    [leadId, contact.rows[0].id, bookingAgentId, competingLeadId, secondContact.rows[0].id]
  );

  const developer = await client.query(
    "INSERT INTO key_developers (name, created_by) VALUES ($1, $2::uuid) RETURNING id",
    ['Deal Race Developer ' + randomUUID(), actorId]
  );
  const project = await client.query(
    "INSERT INTO key_projects (developer_id, name, city, created_by) VALUES ($1::uuid, $2, 'Acceptance City', $3::uuid) RETURNING id",
    [developer.rows[0].id, 'Deal Race Project ' + randomUUID(), actorId]
  );
  const property = await client.query(
    "INSERT INTO key_properties (project_id, unit_number, status, created_by) VALUES ($1::uuid, $2, 'available', $3::uuid) RETURNING id",
    [project.rows[0].id, 'RACE-' + randomUUID(), actorId]
  );

  // This fixture uses a narrow test policy for direct repository assertions.
  // The active runtime separately wires the manager/current-responsible-agent policy.
  const repository = createDealRepository(pool, {
    authorizeCreateDeal: ({ actor, lead, bookingAgent }) =>
      actor.role === 'manager' &&
      [leadId, competingLeadId].includes(lead.id) &&
      lead.responsibleUserId === bookingAgent.id &&
      bookingAgent.role === 'agent'
  });
  const firstKey = 'deal-create-acceptance-1';
  const firstCommand = {
    actorId,
    leadId,
    bookingAgentId,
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
  assert.equal(audit.rows[0].after_state.contactId, contact.rows[0].id);
  assert.equal(JSON.stringify(audit.rows[0].after_state).includes('Deal Acceptance Contact'), false,
    'deal audit must not copy client PII');

  const replay = await repository.createDeal(firstCommand);
  assert.equal(replay.duplicate, true, 'same actor/key/payload must return the original deal');
  assert.equal(replay.dealId, first.dealId);

  const agentPrincipal = { userId: bookingAgentId, role: 'agent', active: true };
  const managerPrincipal = { userId: actorId, role: 'manager', active: true };
  const lifecycle = createDealLifecycleRepository(pool, {
    authorizeConfirmSigned: async ({ principal }) => principal.role === 'manager'
  });
  await lifecycle.transition(agentPrincipal, first.dealId, {
    idempotencyKey: 'deal-lifecycle-documents-1', toStatus: 'documents_preparation'
  });
  await lifecycle.transition(agentPrincipal, first.dealId, {
    idempotencyKey: 'deal-lifecycle-contract-preparation-1', toStatus: 'contract_preparation'
  });

  const pendingEvidenceId = randomUUID();
  await client.query(
    `INSERT INTO key_crm_attachments
      (id,parent_type,parent_id,storage_key,original_filename,detected_media_type,byte_size,sha256_hex,state,uploaded_by,idempotency_key,scan_result,scanned_at,review_status)
     VALUES($1::uuid,'deal',$2::uuid,$3,'pending-contract.pdf','application/pdf',1024,$4,'available',$5::uuid,$6,'clean',now(),'pending')`,
    [pendingEvidenceId, first.dealId, 'test-contract/' + pendingEvidenceId, 'b'.repeat(64), bookingAgentId, 'deal-pending-evidence-' + randomUUID()]
  );
  // The pending-review attachment is deliberately retained as optional evidence.
  // The lifecycle transition below verifies it is not blocked by internal review state.
  const evidenceAttachmentId = pendingEvidenceId;
  const signedAt = new Date().toISOString();
  const signedCommand = {
    idempotencyKey: 'deal-contract-signed-manager-1',
    toStatus: 'contract_signed',
    evidenceAttachmentId,
    signedAt
  };
  await assert.rejects(
    lifecycle.transition(agentPrincipal, first.dealId, signedCommand),
    error => error?.status === 403,
    'assigned agent may upload evidence but cannot confirm the signed contract'
  );
  const denyManagerLifecycle = createDealLifecycleRepository(pool, {
    authorizeConfirmSigned: async () => false
  });
  await assert.rejects(
    denyManagerLifecycle.transition(managerPrincipal, first.dealId, {
      ...signedCommand, idempotencyKey: 'deal-contract-signed-denied-1'
    }),
    error => error?.status === 403,
    'manager without the named confirmation permission is denied'
  );
  const signed = await lifecycle.transition(managerPrincipal, first.dealId, signedCommand);
  assert.equal(signed.duplicate, false);
  assert.equal(signed.event.to_status, 'contract_signed');
  assert.equal(signed.event.evidence_attachment_id, evidenceAttachmentId);
  assert.equal(new Date(signed.event.signed_at).toISOString(), signedAt);

  const signedReplay = await lifecycle.transition(managerPrincipal, first.dealId, signedCommand);
  assert.equal(signedReplay.duplicate, true);
  await assert.rejects(
    lifecycle.transition({ ...managerPrincipal, role: 'agent' }, first.dealId, signedCommand),
    error => error?.status === 403,
    'an idempotent replay cannot bypass current manager permission or record scope'
  );
  await assert.rejects(
    lifecycle.transition(managerPrincipal, first.dealId, {
      ...signedCommand, signedAt: new Date(Date.now() - 60000).toISOString()
    }),
    error => error?.status === 409,
    'same idempotency key cannot be reused with a different signed date'
  );

  let storageDeleteCalls = 0;
  const attachmentRepository = createCrmAttachmentRepository(pool, {
    storage: {
      async createUploadUrl(){ throw new Error('not_used'); },
      async createDownloadUrl(){ throw new Error('not_used'); },
      async headObject(){ throw new Error('not_used'); },
      async readObject(){ throw new Error('not_used'); },
      async promoteObject(){ throw new Error('not_used'); },
      async deleteObject(){ storageDeleteCalls += 1; }
    }
  });
  await assert.rejects(
    attachmentRepository.delete(managerPrincipal, evidenceAttachmentId),
    error => error?.status === 409,
    'signed-contract evidence cannot be deleted'
  );
  assert.equal(storageDeleteCalls, 0, 'retention guard runs before object deletion');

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
  await lifecycle.transition(agentPrincipal, second.dealId, {
    idempotencyKey: 'deal-two-documents-1', toStatus: 'documents_preparation'
  });
  await lifecycle.transition(agentPrincipal, second.dealId, {
    idempotencyKey: 'deal-two-contract-preparation-1', toStatus: 'contract_preparation'
  });
  const noFileSigned = await lifecycle.transition(managerPrincipal, second.dealId, {
    idempotencyKey: 'deal-two-contract-signed-no-file', toStatus: 'contract_signed',
    signedAt: new Date().toISOString()
  });
  assert.equal(noFileSigned.event.evidence_attachment_id, null,
    'developer confirmation may mark the deal won without copying the contract into agency storage');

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

  // Two independent leads and two distinct idempotency keys race for one
  // canonical inventory row. The property lock + availability re-check must
  // allow exactly one booking; the loser must leave no deal or audit residue.
  const competingCommands = [
    {
      ...firstCommand,
      leadId,
      propertyId: property.rows[0].id,
      idempotencyKey: 'deal-property-race-first-' + randomUUID(),
      bookedAt: new Date(Date.now() + 259200000).toISOString()
    },
    {
      ...firstCommand,
      leadId: competingLeadId,
      propertyId: property.rows[0].id,
      idempotencyKey: 'deal-property-race-second-' + randomUUID(),
      bookedAt: new Date(Date.now() + 259200000).toISOString()
    }
  ];
  const propertyRace = await Promise.allSettled(
    competingCommands.map(command => repository.createDeal(command))
  );
  const raceWinners = propertyRace.filter(result => result.status === 'fulfilled');
  const raceLosers = propertyRace.filter(result => result.status === 'rejected');
  assert.equal(raceWinners.length, 1,
    'exactly one distinct booking command may reserve a canonical property');
  assert.equal(raceLosers.length, 1,
    'the competing booking command must fail after the winner reserves the property');
  assert.equal(raceLosers[0].reason?.code, 'KEY_CRM_CONFLICT');
  assert.equal(raceLosers[0].reason?.status, 409);

  const propertyDeals = await client.query(
    'SELECT id, lead_id FROM key_deals WHERE property_id=$1::uuid',
    [property.rows[0].id]
  );
  assert.equal(propertyDeals.rowCount, 1,
    'the losing property race must not leave a second canonical deal');
  assert.equal(propertyDeals.rows[0].lead_id, raceWinners[0].value.leadId);

  const winningDealAudit = await client.query(
    "SELECT count(*)::int AS n FROM key_audit_events WHERE event_type='deal.booked' AND entity_type='deal' AND entity_id=$1::uuid",
    [propertyDeals.rows[0].id]
  );
  assert.equal(winningDealAudit.rows[0].n, 1,
    'the winning property booking must have exactly one canonical deal audit');

  const propertyState = await client.query(
    'SELECT status FROM key_properties WHERE id=$1::uuid',
    [property.rows[0].id]
  );
  assert.equal(propertyState.rows[0].status, 'reserved');

  const propertyBookingAudit = await client.query(
    "SELECT count(*)::int AS n FROM key_audit_events WHERE event_type='property.reserved_by_booking' AND entity_type='property' AND entity_id=$1::uuid",
    [property.rows[0].id]
  );
  assert.equal(propertyBookingAudit.rows[0].n, 1,
    'only the winning booking may append the property reservation audit');

  const propertyHistory = await client.query(
    "SELECT count(*)::int AS n FROM key_property_history WHERE property_id=$1::uuid AND event_type='status_changed'",
    [property.rows[0].id]
  );
  assert.equal(propertyHistory.rows[0].n, 1,
    'only the winning booking may append property status history');

  const sameLead = await client.query(
    "SELECT count(*)::int AS n FROM key_deals WHERE lead_id=$1",
    [leadId]
  );
  assert.equal(sameLead.rows[0].n, 3 + (raceWinners[0].value.leadId === leadId ? 1 : 0),
    'one CRM lead may produce multiple distinct bookings, including the winning race command when it targets this lead');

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
