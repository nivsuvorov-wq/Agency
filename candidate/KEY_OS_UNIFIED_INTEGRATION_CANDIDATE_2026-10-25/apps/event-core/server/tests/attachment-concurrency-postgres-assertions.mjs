import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createCrmAttachmentRepository } from '../src/crm-attachment-repository.mjs';
import { createDealLifecycleRepository } from '../src/deal-lifecycle-repository.mjs';
import { createLeadAssignmentRepository } from '../src/lead-assignment-repository.mjs';

const managerPrincipal = userId => ({
  userId, role: 'manager', active: true,
  authMethod: 'server-session', sessionIdHash: 'a'.repeat(64)
});

function storageMetrics() {
  const calls = { downloadUrl: 0, deleteObject: 0 };
  const storage = {
    async createUploadUrl() { return { url: 'https://storage.invalid/upload', expiresIn: 60 }; },
    async createDownloadUrl() {
      calls.downloadUrl += 1;
      return { url: 'https://storage.invalid/download', expiresIn: 60 };
    },
    async headObject() { return {}; },
    async readObject() { return {}; },
    async promoteObject() { return {}; },
    async deleteObject() { calls.deleteObject += 1; return {}; }
  };
  return { storage, calls };
}

async function createFixture(client, pool, label) {
  const suffix = randomUUID();
  const users = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ($1,'Attachment Race Former Owner','agent'),
            ($2,'Attachment Race New Owner','agent'),
            ($3,'Attachment Race Booking Agent','agent'),
            ($4,'Attachment Race Manager','manager')
     RETURNING id,email`,
    [
      `attachment-race-former-${suffix}@example.test`,
      `attachment-race-new-${suffix}@example.test`,
      `attachment-race-booking-${suffix}@example.test`,
      `attachment-race-manager-${suffix}@example.test`
    ]
  );
  const user = part => users.rows.find(row => row.email.includes(part)).id;
  const formerOwnerId = user('former-');
  const newOwnerId = user('new-');
  const bookingAgentId = user('booking-');
  const managerId = user('manager-');
  const phone = '+7 999 ' + String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0');
  const contact = await client.query(
    'INSERT INTO key_contacts (name,phone,email) VALUES ($1,$2,$3) RETURNING id',
    [`Attachment Race ${label}`, phone, `attachment-race-${suffix}@example.test`]
  );
  const leadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id,contact_id,provider,submission_id,received_at,responsible_id,responsible_user_id)
     VALUES ($1,$2,$3,$4,now(),$5::text,$5::uuid)`,
    [leadId, contact.rows[0].id, 'attachment-race', suffix, formerOwnerId]
  );
  const deal = await client.query(
    `INSERT INTO key_deals
       (lead_id,contact_id,booking_agent_id,booked_at,created_by,idempotency_key)
     VALUES ($1,$2,$3,now(),$4,$5) RETURNING id`,
    [leadId, contact.rows[0].id, bookingAgentId, managerId, 'attachment-race-' + suffix]
  );
  const dealId = deal.rows[0].id;

  // Seed a valid path to contract_preparation after the deal's automatic booking_confirmed event.
  const lifecycle = [
    ['booking_confirmed', 'documents_preparation'],
    ['documents_preparation', 'documents_requested'],
    ['documents_requested', 'documents_received'],
    ['documents_received', 'documents_handed_to_developer'],
    ['documents_handed_to_developer', 'contract_preparation']
  ];
  for (const [index, [fromStatus, toStatus]] of lifecycle.entries()) {
    await client.query(
      `INSERT INTO key_deal_lifecycle_events
         (deal_id,sequence_no,actor_id,from_status,to_status,idempotency_key)
       VALUES ($1::uuid,$2,$3::uuid,$4,$5,$6)`,
      [dealId, index + 2, managerId, fromStatus, toStatus, `attachment-race-${suffix}-lifecycle-${index}`]
    );
  }

  const attachmentId = randomUUID();
  await client.query(
    `INSERT INTO key_crm_attachments
       (id,parent_type,parent_id,storage_key,original_filename,detected_media_type,
        byte_size,sha256_hex,state,uploaded_by,idempotency_key,scan_result,scanned_at,verified_at)
     VALUES ($1::uuid,'deal',$2::uuid,$3,'signed-contract.pdf','application/pdf',
        64,$4,'available',$5::uuid,$6,'clean',now(),now())`,
    [attachmentId, dealId, `test/${attachmentId}/blob`, 'a'.repeat(64), managerId, 'attachment-race-' + attachmentId]
  );

  const metrics = storageMetrics();
  return {
    leadId, dealId, attachmentId, formerOwnerId, newOwnerId, bookingAgentId, managerId,
    manager: managerPrincipal(managerId),
    attachments: createCrmAttachmentRepository(pool, { storage: metrics.storage }),
    lifecycle: createDealLifecycleRepository(pool, { authorizeConfirmSigned: async () => true }),
    metrics: metrics.calls
  };
}

async function waitForLock(client, predicate, message) {
  let waiting = false;
  for (let i = 0; i < 300; i++) {
    const state = await client.query(
      `SELECT 1 FROM pg_stat_activity
       WHERE application_name='key-os-postgres-concurrency-tests'
         AND wait_event_type='Lock' AND ${predicate}
       LIMIT 1`
    );
    if (state.rowCount) { waiting = true; break; }
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.equal(waiting, true, message);
}

async function runAssignmentRace(client, pool, fixture, operation, operationWaitPredicate, barrierKey) {
  const barrier = await pool.connect();
  let barrierHeld = false;
  let triggerInstalled = false;
  let assignmentPromise;
  let assignmentOutcome;
  let operationPromise;
  let operationOutcome;
  const assignmentRepository = createLeadAssignmentRepository(pool, {
    authorize: async ({ actor, action }) => actor.active === true &&
      actor.role === 'manager' && action === 'lead.reassign',
    isEligibleTaskRecipient: async ({ recipient }) =>
      recipient.active === true && recipient.role === 'agent'
  });
  try {
    await barrier.query('SELECT pg_advisory_lock($1::bigint)', [barrierKey]);
    barrierHeld = true;
    await client.query(`
      CREATE FUNCTION key_test_pause_attachment_reassignment() RETURNS trigger
      LANGUAGE plpgsql AS $body$
      BEGIN
        IF NEW.lead_id = '${fixture.leadId}'::uuid THEN
          PERFORM pg_advisory_xact_lock(${barrierKey}::bigint);
        END IF;
        RETURN NEW;
      END; $body$;
      CREATE TRIGGER key_test_pause_attachment_reassignment
      BEFORE UPDATE ON key_leads
      FOR EACH ROW EXECUTE FUNCTION key_test_pause_attachment_reassignment()
    `);
    triggerInstalled = true;

    assignmentPromise = assignmentRepository.assignLead(fixture.manager, {
      leadId: fixture.leadId,
      targetAgentId: fixture.newOwnerId,
      expectedCurrentAssigneeId: fixture.formerOwnerId,
      expectedLeadVersion: 1,
      requestId: 'attachment-race-reassignment-' + randomUUID(),
      reason: 'Coverage change',
      taskHandoffs: []
    });
    assignmentOutcome = assignmentPromise.then(
      value => ({ status: 'fulfilled', value }),
      reason => ({ status: 'rejected', reason })
    );
    await waitForLock(client, "query ILIKE '%UPDATE key_leads%'",
      'assignment must hold the lead row and pause before committing the new owner');

    operationPromise = operation();
    operationOutcome = Promise.resolve(operationPromise).then(
      value => ({ status: 'fulfilled', value }),
      reason => ({ status: 'rejected', reason })
    );
    await waitForLock(client, operationWaitPredicate,
      'the protected repository operation must wait on the assignment-held parent lock');

    await barrier.query('SELECT pg_advisory_unlock($1::bigint)', [barrierKey]);
    barrierHeld = false;
    const assignmentResult = await assignmentOutcome;
    if (assignmentResult.status === 'rejected') throw assignmentResult.reason;
    const operationResult = await operationOutcome;
    assert.equal(assignmentResult.value.assigneeId, fixture.newOwnerId);
    return { assignment: assignmentResult.value, operation: operationResult };
  } finally {
    if (barrierHeld) await barrier.query('SELECT pg_advisory_unlock($1::bigint)').catch(() => {});
    if (assignmentOutcome) await assignmentOutcome;
    else if (assignmentPromise) await Promise.allSettled([assignmentPromise]);
    if (operationOutcome) await operationOutcome;
    else if (operationPromise) await Promise.allSettled([operationPromise]);
    if (triggerInstalled) {
      await client.query('DROP TRIGGER key_test_pause_attachment_reassignment ON key_leads').catch(() => {});
      await client.query('DROP FUNCTION key_test_pause_attachment_reassignment()').catch(() => {});
    }
    barrier.release();
  }
}

export async function assertAttachmentConcurrency(client, pool) {
  // Reassignment wins first: the previous responsible agent must not receive a
  // signed URL after the assignment commits, even if the request began beforehand.
  const downloadFixture = await createFixture(client, pool, 'download');
  const downloadRace = await runAssignmentRace(
    client, pool, downloadFixture,
    () => downloadFixture.attachments.createDownload(
      { userId: downloadFixture.formerOwnerId, role: 'agent', active: true },
      downloadFixture.attachmentId
    ),
    "query ILIKE '%FOR SHARE OF d,l%'",
    843101
  );
  assert.equal(downloadRace.operation.status, 'rejected');
  assert.equal(downloadRace.operation.reason?.status, 404);
  assert.equal(downloadFixture.metrics.downloadUrl, 0,
    'reassigned former owner must not receive a signed download URL');
  const downloadState = await client.query(
    'SELECT state FROM key_crm_attachments WHERE id=$1::uuid', [downloadFixture.attachmentId]
  );
  assert.equal(downloadState.rows[0].state, 'available');

  // The same serialization must protect deletion: reassignment wins, then the
  // former owner is denied before the tombstone or object-storage delete.
  const deleteFixture = await createFixture(client, pool, 'delete');
  const deleteRace = await runAssignmentRace(
    client, pool, deleteFixture,
    () => deleteFixture.attachments.delete(
      { userId: deleteFixture.formerOwnerId, role: 'agent', active: true },
      deleteFixture.attachmentId
    ),
    "query ILIKE '%FOR SHARE OF d,l%'",
    843102
  );
  assert.equal(deleteRace.operation.status, 'rejected');
  assert.equal(deleteRace.operation.reason?.status, 404);
  assert.equal(deleteFixture.metrics.deleteObject, 0,
    'reassigned former owner must not trigger storage deletion');
  const deleteState = await client.query(
    'SELECT state FROM key_crm_attachments WHERE id=$1::uuid', [deleteFixture.attachmentId]
  );
  assert.equal(deleteState.rows[0].state, 'available');

  // Assignment wins before manager contract confirmation: the confirmation waits
  // for the same deal/lead lock, then records evidence against the still-available file.
  const confirmFixture = await createFixture(client, pool, 'confirm-after-assignment');
  const confirmRace = await runAssignmentRace(
    client, pool, confirmFixture,
    () => confirmFixture.lifecycle.transition(confirmFixture.manager, confirmFixture.dealId, {
      idempotencyKey: 'attachment-race-contract-signed-' + randomUUID(),
      toStatus: 'contract_signed',
      signedAt: new Date(Date.now() - 60_000).toISOString(),
      evidenceAttachmentId: confirmFixture.attachmentId
    }),
    "query ILIKE '%FOR UPDATE OF d,l%'",
    843103
  );
  assert.equal(confirmRace.operation.status, 'fulfilled',
    'manager contract confirmation must proceed after reassignment commits');
  const confirmed = await client.query(
    'SELECT to_status,evidence_attachment_id FROM key_deal_lifecycle_events WHERE deal_id=$1::uuid ORDER BY sequence_no DESC LIMIT 1',
    [confirmFixture.dealId]
  );
  assert.equal(confirmed.rows[0].to_status, 'contract_signed');
  assert.equal(confirmed.rows[0].evidence_attachment_id, confirmFixture.attachmentId);
  const reassignedOwner = await client.query(
    'SELECT responsible_user_id FROM key_leads WHERE lead_id=$1::uuid', [confirmFixture.leadId]
  );
  assert.equal(reassignedOwner.rows[0].responsible_user_id, confirmFixture.newOwnerId);
  const confirmedAttachment = await client.query(
    'SELECT state,scan_result FROM key_crm_attachments WHERE id=$1::uuid', [confirmFixture.attachmentId]
  );
  assert.equal(confirmedAttachment.rows[0].state, 'available');
  assert.equal(confirmedAttachment.rows[0].scan_result, 'clean');

  // Confirmation wins before deletion: while the manager authorization callback
  // is paused, the transition holds deal+lead locks. Delete must wait, then reject
  // because the attachment has become immutable signed-contract evidence.
  const retentionFixture = await createFixture(client, pool, 'confirm-before-delete');
  let releaseConfirmation;
  let enteredConfirmation;
  const confirmationGate = new Promise(resolve => { releaseConfirmation = resolve; });
  const confirmationEntered = new Promise(resolve => { enteredConfirmation = resolve; });
  const gatedLifecycle = createDealLifecycleRepository(pool, {
    authorizeConfirmSigned: async () => {
      enteredConfirmation();
      await confirmationGate;
      return true;
    }
  });
  let transitionPromise;
  let deletionPromise;
  try {
    transitionPromise = gatedLifecycle.transition(retentionFixture.manager, retentionFixture.dealId, {
      idempotencyKey: 'attachment-race-contract-retention-' + randomUUID(),
      toStatus: 'contract_signed',
      signedAt: new Date(Date.now() - 60_000).toISOString(),
      evidenceAttachmentId: retentionFixture.attachmentId
    });
    let confirmationTimeout;
    const confirmationState = await Promise.race([
      confirmationEntered.then(() => ({ status: 'entered' })),
      transitionPromise.then(
        value => ({ status: 'finished', value }),
        error => ({ status: 'failed', error })
      ),
      new Promise(resolve => {
        confirmationTimeout = setTimeout(() => resolve({ status: 'timeout' }), 5_000);
      })
    ]);
    clearTimeout(confirmationTimeout);
    assert.equal(confirmationState.status, 'entered',
      confirmationState.error?.message || 'contract confirmation must reach its authorization gate');
    deletionPromise = retentionFixture.attachments.delete(
      retentionFixture.manager, retentionFixture.attachmentId
    );
    await waitForLock(client, "query ILIKE '%FOR SHARE OF d,l%'",
      'delete must wait while contract confirmation owns the deal/lead locks');
    releaseConfirmation();
    await transitionPromise;
    await assert.rejects(
      deletionPromise,
      error => error?.status === 409 && error?.message === 'signed_contract_evidence_retention_required'
    );
  } finally {
    releaseConfirmation?.();
    if (transitionPromise) await Promise.allSettled([transitionPromise]);
    if (deletionPromise) await Promise.allSettled([deletionPromise]);
  }
  const retained = await client.query(
    'SELECT state FROM key_crm_attachments WHERE id=$1::uuid', [retentionFixture.attachmentId]
  );
  assert.equal(retained.rows[0].state, 'available');
  assert.equal(retentionFixture.metrics.deleteObject, 0,
    'signed-contract evidence must never be deleted from object storage');

  console.log('PASS: attachment reassignment/download/delete and signed-contract confirmation PostgreSQL lock races');
}
