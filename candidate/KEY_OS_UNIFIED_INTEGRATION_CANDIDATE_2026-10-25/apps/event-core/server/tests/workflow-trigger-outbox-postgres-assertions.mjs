import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createBackgroundJobRepository } from '../src/background-job-repository.mjs';
import { createWorkflowTriggerOutboxRepository } from '../src/crm-workflow-trigger-outbox-repository.mjs';
import { buildWorkflowTriggerOutboxEvent, buildWorkflowTriggerOutboxDispatchCommand } from '../src/crm-workflow-trigger-outbox-contract.mjs';

/**
 * PostgreSQL integration assertions. Caller supplies a migrated test DB
 * transaction client and an existing active key_users.id. All test rows are
 * rolled back; the migration itself is applied idempotently before BEGIN.
 */
export async function assertWorkflowTriggerOutbox(client, pool, actorId) {
  const migration = await readFile(new URL('../sql/deferred/pr151/040_workflow_trigger_outbox.sql', import.meta.url), 'utf8');
  await client.query(migration);
  await client.query(migration);

  await client.query('BEGIN');
  const transactionClient = { query: client.query.bind(client), release() {} };
  try {
    const entityId = randomUUID();
    const audit = await client.query(
      `INSERT INTO key_audit_events
         (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
       VALUES ($1::uuid, 'lead.created.manual', 'lead', $2::uuid,
               '{}'::jsonb, $3::jsonb, $4, now())
       RETURNING id::text AS id, event_type, entity_type, entity_id::text AS entity_id,
                 occurred_at, after_state`,
      [actorId, entityId, JSON.stringify({ source: 'integration-test', status: 'new' }), `outbox-${randomUUID()}`]
    );

    const outbox = createWorkflowTriggerOutboxRepository();
    const first = await outbox.appendAuditOccurrence({ auditEvent: audit.rows[0], transactionClient });
    assert.equal(first.created, true);
    const duplicate = await outbox.appendAuditOccurrence({ auditEvent: audit.rows[0], transactionClient });
    assert.equal(duplicate.created, false);
    assert.equal(duplicate.outbox.id, first.outbox.id);

    const queue = createBackgroundJobRepository(pool);

    // Hold the first transaction's row lock while a second transaction tries
    // to claim the same pending batch. SKIP LOCKED must keep the second relay
    // from double-enqueueing the occurrence.
    await client.query('SAVEPOINT outbox_concurrent_claim');
    const firstClaim = await outbox.enqueuePending({
      transactionClient, queueRepository: queue, limit: 10
    });
    assert.equal(firstClaim.enqueued, 1);
    const contenderClient = await pool.connect();
    try {
      await contenderClient.query('BEGIN');
      const contenderTx = { query: contenderClient.query.bind(contenderClient), release() {} };
      const secondClaim = await outbox.enqueuePending({
        transactionClient: contenderTx, queueRepository: queue, limit: 10
      });
      assert.equal(secondClaim.scanned, 0,
        'a concurrent relay must skip the outbox row locked by the first transaction');
      await contenderClient.query('COMMIT');
    } catch (error) {
      await contenderClient.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      contenderClient.release();
    }
    await client.query('ROLLBACK TO SAVEPOINT outbox_concurrent_claim');

    // If a matching queue job exists from an earlier compatible handoff,
    // enqueue must verify the exact payload and attach that existing job ID.
    await client.query('SAVEPOINT outbox_existing_queue_idempotency');
    const event = buildWorkflowTriggerOutboxEvent({
      sourceKind: 'audit_event',
      sourceEventId: audit.rows[0].id,
      eventType: audit.rows[0].event_type,
      entityType: audit.rows[0].entity_type,
      entityId: audit.rows[0].entity_id,
      occurredAt: audit.rows[0].occurred_at.toISOString(),
      afterState: audit.rows[0].after_state
    });
    const dispatch = buildWorkflowTriggerOutboxDispatchCommand({
      outboxRowId: first.outbox.id, event
    });
    const preexisting = await queue.enqueue({
      jobType: dispatch.queue.jobType,
      payload: dispatch.queue.payload,
      payloadVersion: dispatch.queue.payloadVersion,
      idempotencyKey: dispatch.queue.idempotencyKey,
      queryable: transactionClient
    });
    assert.equal(preexisting.created, true);
    const replayHandoff = await outbox.enqueuePending({
      transactionClient, queueRepository: queue, limit: 10
    });
    assert.equal(replayHandoff.enqueued, 1);
    assert.equal(replayHandoff.deliveries[0].queueCreated, false);
    assert.equal(replayHandoff.deliveries[0].queueJobId, preexisting.job.id);
    await client.query('ROLLBACK TO SAVEPOINT outbox_existing_queue_idempotency');

    await client.query('SAVEPOINT outbox_queue_handoff_rollback');
    await assert.rejects(
      outbox.enqueuePending({
        transactionClient,
        queueRepository: {
          async enqueue(args) {
            await queue.enqueue(args);
            throw new Error('synthetic_outbox_handoff_failure');
          }
        },
        limit: 10
      }),
      /synthetic_outbox_handoff_failure/
    );
    await client.query('ROLLBACK TO SAVEPOINT outbox_queue_handoff_rollback');
    const pendingAfterRollback = await client.query(
      `SELECT delivery_status FROM key_workflow_trigger_outbox WHERE id=$1::uuid`,
      [first.outbox.id]
    );
    assert.equal(pendingAfterRollback.rows[0].delivery_status, 'pending',
      'queue job and delivery marker must roll back together');
    const queueAfterRollback = await client.query(
      `SELECT count(*)::int AS n FROM key_background_jobs
       WHERE job_type='crm.workflow.trigger.dispatch.v1'
         AND idempotency_key=$1`,
      [`workflow-trigger:audit_event:${audit.rows[0].id}`]
    );
    assert.equal(queueAfterRollback.rows[0].n, 0,
      'failed handoff must not leave a queue job committed');
    const handoff = await outbox.enqueuePending({ transactionClient, queueRepository: queue, limit: 10 });
    assert.equal(handoff.enqueued, 1);
    assert.equal(handoff.deliveries[0].queueCreated, true);

    const state = await client.query(
      `SELECT event_schema_version, delivery_status, queue_job_id, enqueued_at
       FROM key_workflow_trigger_outbox WHERE id=$1::uuid`,
      [first.outbox.id]
    );
    assert.equal(state.rows[0].event_schema_version, 1);
    assert.equal(state.rows[0].delivery_status, 'enqueued');
    assert.ok(state.rows[0].queue_job_id);
    assert.ok(state.rows[0].enqueued_at);

    await client.query('SAVEPOINT outbox_immutable_payload');
    await assert.rejects(
      client.query(
        `UPDATE key_workflow_trigger_outbox SET payload='{"tampered":true}'::jsonb WHERE id=$1::uuid`,
        [first.outbox.id]
      ),
      error => error?.code === '55000'
    );
    await client.query('ROLLBACK TO SAVEPOINT outbox_immutable_payload');

    await client.query('SAVEPOINT outbox_immutable_schema_version');
    await assert.rejects(
      client.query(
        `UPDATE key_workflow_trigger_outbox SET event_schema_version=2 WHERE id=$1::uuid`,
        [first.outbox.id]
      ),
      error => error?.code === '55000'
    );
    await client.query('ROLLBACK TO SAVEPOINT outbox_immutable_schema_version');

    await client.query('SAVEPOINT outbox_terminal_delivery');
    await assert.rejects(
      client.query(
        `UPDATE key_workflow_trigger_outbox
         SET delivery_status='pending', queue_job_id=NULL, enqueued_at=NULL
         WHERE id=$1::uuid`,
        [first.outbox.id]
      ),
      error => error?.code === '55000'
    );
    await client.query('ROLLBACK TO SAVEPOINT outbox_terminal_delivery');

    const invalidTypeAudit = await client.query(
      `INSERT INTO key_audit_events
         (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
       VALUES ($1::uuid, 'lead.created.manual', 'lead', $2::uuid,
               '{}'::jsonb, '{}'::jsonb, $3, now())
       RETURNING id::text AS id, entity_id, occurred_at`,
      [actorId, randomUUID(), `outbox-invalid-type-${randomUUID()}`]
    );
    await client.query('SAVEPOINT outbox_event_type_allowlist');
    await assert.rejects(
      client.query(
        `INSERT INTO key_workflow_trigger_outbox
           (source_event_id, event_type, entity_type, entity_id, occurred_at, payload, event_fingerprint)
         SELECT $1::bigint, 'lead.deleted', 'lead', $2::uuid, now(), '{}'::jsonb, repeat('a', 64)`,
        [invalidTypeAudit.rows[0].id, invalidTypeAudit.rows[0].entity_id]
      ),
      error => error?.code === '23514'
    );
    await client.query('ROLLBACK TO SAVEPOINT outbox_event_type_allowlist');

    const invalidEntityAudit = await client.query(
      `INSERT INTO key_audit_events
         (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
       VALUES ($1::uuid, 'lead.created.manual', 'lead', $2::uuid,
               '{}'::jsonb, '{}'::jsonb, $3, now())
       RETURNING id::text AS id, entity_id`,
      [actorId, randomUUID(), `outbox-invalid-entity-${randomUUID()}`]
    );
    await client.query('SAVEPOINT outbox_entity_pairing');
    await assert.rejects(
      client.query(
        `INSERT INTO key_workflow_trigger_outbox
           (source_event_id, event_type, entity_type, entity_id, occurred_at, payload, event_fingerprint)
         SELECT $1::bigint, 'lead.created.manual', 'interaction', $2::uuid, now(), '{}'::jsonb, repeat('b', 64)`,
        [invalidEntityAudit.rows[0].id, invalidEntityAudit.rows[0].entity_id]
      ),
      error => error?.code === '23514'
    );
    await client.query('ROLLBACK TO SAVEPOINT outbox_entity_pairing');

    await client.query('SAVEPOINT outbox_no_delete');
    await assert.rejects(
      client.query('DELETE FROM key_workflow_trigger_outbox WHERE id=$1::uuid', [first.outbox.id]),
      error => error?.code === '55000'
    );
    await client.query('ROLLBACK TO SAVEPOINT outbox_no_delete');

    await client.query('SAVEPOINT outbox_no_truncate');
    await assert.rejects(
      client.query('TRUNCATE key_workflow_trigger_outbox'),
      error => error?.code === '55000'
    );
    await client.query('ROLLBACK TO SAVEPOINT outbox_no_truncate');
  } finally {
    await client.query('ROLLBACK').catch(() => {});
  }
}
