import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createWorkflowVersionRepository } from '../src/crm-workflow-version-repository.mjs';
import { createWorkflowActivationRepository } from '../src/crm-workflow-activation-repository.mjs';
import { buildWorkflowTriggerDispatchCommand } from '../src/crm-workflow-trigger-dispatch-contract.mjs';

function graph(message = 'A lead was created') {
  return {
    schemaVersion: 1,
    nodes: [
      { id: 'trigger-1', type: 'trigger', config: { triggerEventType: 'lead.created.manual' } },
      { id: 'action-1', type: 'action', config: {
        actionType: 'notify_manager',
        notificationTitle: 'New lead',
        notificationMessage: message
      } }
    ],
    edges: [{ id: 'edge-1', from: 'trigger-1', to: 'action-1' }]
  };
}

async function createWorkflow(client, actorId, name = 'Activation Repository Test') {
  const workflowId = randomUUID();
  await client.query(
    `INSERT INTO key_crm_workflows
       (id, name, trigger_event_type, action_type, notification_title,
        notification_message, created_by, updated_by, idempotency_key)
     VALUES ($1::uuid, $2, 'lead.created.manual', 'notify_manager',
             'New lead', 'A lead was created', $3::uuid, $3::uuid, $4)`,
    [workflowId, name, actorId, `workflow-${randomUUID()}`]
  );
  return workflowId;
}

async function createVersion(repository, transactionClient, workflowId, actorId, expectedRevision, message) {
  const workflowVersionId = randomUUID();
  const result = await repository.createVersion({
    workflowId,
    workflowVersionId,
    graph: graph(message),
    expectedRevision,
    idempotencyKey: `version-${randomUUID()}`,
    actorId,
    transactionClient
  });
  return result.artifact.workflowVersionId;
}

/** PostgreSQL acceptance assertions; caller supplies a disposable migrated schema. */
export async function assertWorkflowActivationRepository(client, pool, actorId) {
  const migration = await readFile(new URL('../sql/042_crm_workflow_activation.sql', import.meta.url), 'utf8');
  await client.query(migration);
  await client.query(migration);

  const versionRepository = createWorkflowVersionRepository(pool);
  const activationRepository = createWorkflowActivationRepository(pool, versionRepository);
  const transactionClient = { query: client.query.bind(client) };

  await client.query('BEGIN');
  const workflowId = await createWorkflow(client, actorId);
  const firstVersionId = await createVersion(versionRepository, transactionClient, workflowId, actorId, 0, 'Version one');
  const secondVersionId = await createVersion(versionRepository, transactionClient, workflowId, actorId, 1, 'Version two');

  const firstInput = {
    workflowId,
    operation: 'activate',
    workflowVersionId: firstVersionId,
    expectedRevision: 0,
    idempotencyKey: `activate-${randomUUID()}`,
    actorId,
    transactionClient
  };
  const activated = await activationRepository.setActivation(firstInput);
  assert.equal(activated.created, true);
  assert.equal(activated.operation, 'activate');
  assert.equal(activated.activationRevision, 1);
  assert.equal(activated.resultingActiveWorkflowVersionId, firstVersionId);

  const replay = await activationRepository.setActivation(firstInput);
  assert.equal(replay.created, false);
  assert.equal(replay.activationEventId, activated.activationEventId);
  assert.equal(replay.resultingActiveWorkflowVersionId, firstVersionId);

  await assert.rejects(
    activationRepository.setActivation({ ...firstInput, workflowVersionId: secondVersionId }),
    error => error?.code === 'workflow_activation_idempotency_conflict'
  );
  await assert.rejects(
    activationRepository.setActivation({ ...firstInput, expectedRevision: 1 }),
    error => error?.code === 'workflow_activation_idempotency_conflict'
  );
  await assert.rejects(
    activationRepository.setActivation({
      ...firstInput,
      idempotencyKey: `stale-${randomUUID()}`
    }),
    error => error?.code === 'workflow_activation_revision_conflict'
  );

  const switched = await activationRepository.setActivation({
    ...firstInput,
    workflowVersionId: secondVersionId,
    expectedRevision: 1,
    idempotencyKey: `switch-${randomUUID()}`
  });
  assert.equal(switched.activationRevision, 2);
  assert.equal(switched.resultingActiveWorkflowVersionId, secondVersionId);

  const current = await activationRepository.getActivationState({ workflowId, queryable: transactionClient });
  assert.equal(current.activationRevision, 2);
  assert.equal(current.activeWorkflowVersionId, secondVersionId);
  const matching = await activationRepository.listActiveVersionsForTrigger({
    triggerEventType: 'lead.created.manual',
    queryable: transactionClient
  });
  assert.equal(matching.length, 1);
  assert.equal(matching[0].workflowId, workflowId);
  assert.equal(matching[0].workflowVersionId, secondVersionId);
  assert.equal(matching[0].workflowVersion, 2);
  assert.deepEqual(Object.keys(matching[0]).sort(), [
    'artifact', 'status', 'workflowId', 'workflowVersion', 'workflowVersionId'
  ]);
  const planned = buildWorkflowTriggerDispatchCommand({
    occurrence: {
      sourceKind: 'audit_event',
      sourceEventId: '9001',
      eventType: 'lead.created.manual',
      entityType: 'lead',
      entityId: randomUUID(),
      occurredAt: '2026-12-10T10:00:00.000Z',
      afterState: { status: 'new' }
    },
    activationResolution: matching[0],
    executionId: randomUUID()
  });
  assert.equal(planned.dispatchable, true);
  assert.equal(planned.execution.workflowVersionId, secondVersionId);

  const deactivated = await activationRepository.setActivation({
    workflowId,
    operation: 'deactivate',
    expectedRevision: 2,
    idempotencyKey: `deactivate-${randomUUID()}`,
    actorId,
    transactionClient
  });
  assert.equal(deactivated.activationRevision, 3);
  assert.equal(deactivated.resultingActiveWorkflowVersionId, null);
  const inactive = await activationRepository.getActivationState({ workflowId, queryable: transactionClient });
  assert.equal(inactive.activationRevision, 3);
  assert.equal(inactive.activeWorkflowVersionId, null);
  const noLongerMatching = await activationRepository.listActiveVersionsForTrigger({
    triggerEventType: 'lead.created.manual',
    queryable: transactionClient
  });
  assert.equal(noLongerMatching.length, 0);

  const otherWorkflowId = await createWorkflow(client, actorId, 'Activation Scope Test');
  await assert.rejects(
    activationRepository.setActivation({
      workflowId: otherWorkflowId,
      operation: 'activate',
      workflowVersionId: firstVersionId,
      expectedRevision: 0,
      idempotencyKey: `wrong-workflow-${randomUUID()}`,
      actorId,
      transactionClient
    }),
    error => error?.code === 'workflow_version_workflow_mismatch'
  );
  await client.query(
    `INSERT INTO key_crm_workflow_activation_state
       (workflow_id, active_workflow_version_id, activation_revision, updated_by)
     VALUES ($1::uuid, NULL, 0, $2::uuid)`,
    [otherWorkflowId, actorId]
  );
  await client.query('SAVEPOINT activation_cross_workflow_fk');
  await assert.rejects(
    client.query(
      `UPDATE key_crm_workflow_activation_state
       SET active_workflow_version_id=$2::uuid WHERE workflow_id=$1::uuid`,
      [otherWorkflowId, firstVersionId]
    ),
    error => error?.code === '23503'
  );
  await client.query('ROLLBACK TO SAVEPOINT activation_cross_workflow_fk');
  await assert.rejects(
    activationRepository.setActivation({
      workflowId,
      operation: 'activate',
      workflowVersionId: randomUUID(),
      expectedRevision: 3,
      idempotencyKey: `missing-version-${randomUUID()}`,
      actorId,
      transactionClient
    }),
    error => error?.code === 'workflow_version_not_found'
  );

  const events = await client.query(
    `SELECT count(*)::int AS n FROM key_crm_workflow_activation_events WHERE workflow_id=$1::uuid`,
    [workflowId]
  );
  assert.equal(events.rows[0].n, 3, 'one immutable history event per committed activation decision');

  const activationAudit = await client.query(
    `SELECT count(*)::int AS n FROM key_audit_events
     WHERE entity_type='workflow' AND entity_id=$1::uuid
       AND event_type IN ('workflow.version.activated','workflow.version.deactivated')`,
    [workflowId]
  );
  assert.equal(activationAudit.rows[0].n, 3, 'activation history and canonical audit must commit together');

  await client.query('SAVEPOINT activation_history_immutable_update');
  await assert.rejects(
    client.query(`UPDATE key_crm_workflow_activation_events SET operation='activate' WHERE workflow_id=$1::uuid`, [workflowId]),
    error => error?.code === '55000'
  );
  await client.query('ROLLBACK TO SAVEPOINT activation_history_immutable_update');

  await client.query('SAVEPOINT activation_history_immutable_delete');
  await assert.rejects(
    client.query(`DELETE FROM key_crm_workflow_activation_events WHERE workflow_id=$1::uuid`, [workflowId]),
    error => error?.code === '55000'
  );
  await client.query('ROLLBACK TO SAVEPOINT activation_history_immutable_delete');

  await client.query('SAVEPOINT activation_history_immutable_truncate');
  await assert.rejects(
    client.query('TRUNCATE key_crm_workflow_activation_events'),
    error => error?.code === '55000'
  );
  await client.query('ROLLBACK TO SAVEPOINT activation_history_immutable_truncate');

  await client.query('SAVEPOINT activation_state_no_delete');
  await assert.rejects(
    client.query(`DELETE FROM key_crm_workflow_activation_state WHERE workflow_id=$1::uuid`, [workflowId]),
    error => error?.code === '55000'
  );
  await client.query('ROLLBACK TO SAVEPOINT activation_state_no_delete');

  await client.query('SAVEPOINT activation_state_no_truncate');
  await assert.rejects(
    client.query('TRUNCATE key_crm_workflow_activation_state'),
    error => error?.code === '55000'
  );
  await client.query('ROLLBACK TO SAVEPOINT activation_state_no_truncate');

  await client.query('SAVEPOINT activation_atomic_rollback');
  await activationRepository.setActivation({
    workflowId,
    operation: 'activate',
    workflowVersionId: firstVersionId,
    expectedRevision: 3,
    idempotencyKey: `rollback-${randomUUID()}`,
    actorId,
    transactionClient
  });
  await client.query('ROLLBACK TO SAVEPOINT activation_atomic_rollback');

  const afterRollback = await activationRepository.getActivationState({ workflowId, queryable: transactionClient });
  assert.equal(afterRollback.activationRevision, 3);
  assert.equal(afterRollback.activeWorkflowVersionId, null);
  const rollbackHistory = await client.query(
    `SELECT count(*)::int AS n FROM key_crm_workflow_activation_events
     WHERE workflow_id=$1::uuid AND activation_revision=4`,
    [workflowId]
  );
  assert.equal(rollbackHistory.rows[0].n, 0);
  const rollbackAudit = await client.query(
    `SELECT count(*)::int AS n FROM key_audit_events
     WHERE entity_type='workflow' AND entity_id=$1::uuid AND request_id LIKE 'rollback-%'`,
    [workflowId]
  );
  assert.equal(rollbackAudit.rows[0].n, 0);
  await client.query('ROLLBACK');

  // Concurrent activations with the same expected revision serialize on the
  // canonical workflow row. Exactly one decision can advance the projection.
  const concurrentWorkflowId = await createWorkflow(client, actorId, 'Concurrent Activation Test');
  const firstWriter = await pool.connect();
  const secondWriter = await pool.connect();
  let competingActivation;
  try {
    await firstWriter.query('BEGIN');
    const concurrentVersionId = await createVersion(
      versionRepository, firstWriter, concurrentWorkflowId, actorId, 0, 'Concurrent version'
    );
    const winner = await activationRepository.setActivation({
      workflowId: concurrentWorkflowId,
      operation: 'activate',
      workflowVersionId: concurrentVersionId,
      expectedRevision: 0,
      idempotencyKey: `concurrent-winner-${randomUUID()}`,
      actorId,
      transactionClient: firstWriter
    });
    assert.equal(winner.activationRevision, 1);

    await secondWriter.query('BEGIN');
    competingActivation = activationRepository.setActivation({
      workflowId: concurrentWorkflowId,
      operation: 'deactivate',
      expectedRevision: 0,
      idempotencyKey: `concurrent-loser-${randomUUID()}`,
      actorId,
      transactionClient: secondWriter
    });
    await firstWriter.query('COMMIT');
    await assert.rejects(
      competingActivation,
      error => error?.code === 'workflow_activation_revision_conflict'
    );
    await secondWriter.query('ROLLBACK');
  } catch (error) {
    await firstWriter.query('ROLLBACK').catch(() => {});
    await secondWriter.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    firstWriter.release();
    secondWriter.release();
  }

  const finalState = await activationRepository.getActivationState({
    workflowId: concurrentWorkflowId,
    queryable: pool
  });
  assert.equal(finalState.activationRevision, 1);
  assert.ok(finalState.activeWorkflowVersionId);
}
