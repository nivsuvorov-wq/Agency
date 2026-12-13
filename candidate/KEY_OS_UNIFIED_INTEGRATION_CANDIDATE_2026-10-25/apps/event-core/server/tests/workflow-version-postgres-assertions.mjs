import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createWorkflowVersionRepository } from '../src/crm-workflow-version-repository.mjs';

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

/** PostgreSQL acceptance assertions; caller supplies a disposable migrated schema. */
export async function assertWorkflowVersionRepository(client, pool, actorId) {
  const migration = await readFile(new URL('../sql/041_crm_workflow_versions.sql', import.meta.url), 'utf8');
  await client.query(migration);
  await client.query(migration);

  await client.query('BEGIN');
  const workflowId = randomUUID();
  await client.query(
    `INSERT INTO key_crm_workflows
       (id, name, trigger_event_type, action_type, notification_title,
        notification_message, created_by, updated_by, idempotency_key)
     VALUES ($1::uuid, 'Version Repository Test', 'lead.created.manual',
             'notify_manager', 'New lead', 'A lead was created',
             $2::uuid, $2::uuid, $3)`,
    [workflowId, actorId, `workflow-${randomUUID()}`]
  );

  const repository = createWorkflowVersionRepository(pool);
  const transactionClient = { query: client.query.bind(client) };
  const firstVersionId = randomUUID();
  const firstInput = {
    workflowId,
    workflowVersionId: firstVersionId,
    graph: graph(),
    expectedRevision: 0,
    idempotencyKey: `version-create-${randomUUID()}`,
    actorId,
    transactionClient
  };

  const first = await repository.createVersion(firstInput);
  assert.equal(first.created, true);
  assert.equal(first.versionNumber, 1);
  assert.equal(first.artifact.workflowVersionId, firstVersionId);
  assert.equal(first.artifact.workflowId, workflowId);

  const replay = await repository.createVersion(firstInput);
  assert.equal(replay.created, false, 'idempotent replay must return the original immutable version');
  assert.equal(replay.artifact.workflowVersionId, firstVersionId);
  assert.equal(replay.versionNumber, first.versionNumber);

  await assert.rejects(
    repository.createVersion({ ...firstInput, graph: graph('Changed payload') }),
    error => error?.code === 'workflow_version_idempotency_conflict'
  );
  await assert.rejects(
    repository.createVersion({ ...firstInput, workflowVersionId: randomUUID() }),
    error => error?.code === 'workflow_version_idempotency_conflict'
  );
  await assert.rejects(
    repository.createVersion({ ...firstInput, expectedRevision: 1 }),
    error => error?.code === 'workflow_version_idempotency_conflict'
  );
  await assert.rejects(
    repository.createVersion({
      ...firstInput,
      workflowVersionId: randomUUID(),
      expectedRevision: 0,
      idempotencyKey: `stale-${randomUUID()}`
    }),
    error => error?.code === 'workflow_version_revision_conflict'
  );

  const secondVersionId = randomUUID();
  const second = await repository.createVersion({
    ...firstInput,
    workflowVersionId: secondVersionId,
    graph: graph('Updated immutable message'),
    expectedRevision: 1,
    idempotencyKey: `version-create-${randomUUID()}`
  });
  assert.equal(second.created, true);
  assert.equal(second.versionNumber, 2);

  const loaded = await repository.getVersionById({ workflowVersionId: secondVersionId, queryable: transactionClient });
  assert.equal(loaded.versionNumber, 2);
  assert.equal(loaded.artifact.planFingerprint, second.artifact.planFingerprint);
  assert.equal(loaded.artifact.graph.nodes[1].config.notificationMessage, 'Updated immutable message');

  const listed = await repository.listVersions({ workflowId, limit: 10, queryable: transactionClient });
  assert.deepEqual(listed.map(item => item.versionNumber), [2, 1]);

  await client.query('SAVEPOINT workflow_version_immutable_update');
  await assert.rejects(
    client.query(`UPDATE key_crm_workflow_versions SET version_number=99 WHERE id=$1::uuid`, [firstVersionId]),
    error => error?.code === '55000'
  );
  await client.query('ROLLBACK TO SAVEPOINT workflow_version_immutable_update');

  await client.query('SAVEPOINT workflow_version_immutable_delete');
  await assert.rejects(
    client.query(`DELETE FROM key_crm_workflow_versions WHERE id=$1::uuid`, [firstVersionId]),
    error => error?.code === '55000'
  );
  await client.query('ROLLBACK TO SAVEPOINT workflow_version_immutable_delete');

  await client.query('SAVEPOINT workflow_version_immutable_truncate');
  await assert.rejects(
    client.query('TRUNCATE key_crm_workflow_versions'),
    error => error?.code === '55000'
  );
  await client.query('ROLLBACK TO SAVEPOINT workflow_version_immutable_truncate');

  const audit = await client.query(
    `SELECT count(*)::int AS n FROM key_audit_events
     WHERE entity_type='workflow_version' AND entity_id = ANY($1::uuid[])`,
    [[firstVersionId, secondVersionId]]
  );
  assert.equal(audit.rows[0].n, 2, 'one append-only audit event must exist per committed version');

  const rollbackVersionId = randomUUID();
  await client.query('SAVEPOINT workflow_version_create_rollback');
  await repository.createVersion({
    ...firstInput,
    workflowVersionId: rollbackVersionId,
    graph: graph('Must roll back'),
    expectedRevision: 2,
    idempotencyKey: `rollback-${randomUUID()}`
  });
  await client.query('ROLLBACK TO SAVEPOINT workflow_version_create_rollback');

  const afterRollback = await client.query(
    `SELECT version_revision FROM key_crm_workflows WHERE id=$1::uuid`,
    [workflowId]
  );
  assert.equal(Number(afterRollback.rows[0].version_revision), 2,
    'version revision must roll back with the snapshot and audit event');
  const absent = await repository.getVersionById({ workflowVersionId: rollbackVersionId, queryable: transactionClient });
  assert.equal(absent, null, 'rolled-back immutable version must not remain visible');
  const rollbackAudit = await client.query(
    `SELECT count(*)::int AS n FROM key_audit_events
     WHERE entity_type='workflow_version' AND entity_id=$1::uuid`,
    [rollbackVersionId]
  );
  assert.equal(rollbackAudit.rows[0].n, 0, 'rolled-back snapshot must not leave an audit event');
  await client.query('ROLLBACK');

  // Recreate a clean workflow outside the rollback-only assertion transaction.
  await client.query(
    `INSERT INTO key_crm_workflows
       (id, name, trigger_event_type, action_type, notification_title,
        notification_message, created_by, updated_by, idempotency_key)
     VALUES ($1::uuid, 'Concurrent Version Test', 'lead.created.manual',
             'notify_manager', 'New lead', 'A lead was created',
             $2::uuid, $2::uuid, $3)`,
    [workflowId, actorId, `concurrent-workflow-${randomUUID()}`]
  );

  // Two writers with the same expected revision must serialize on the
  // workflow row: one commits version 1, the other observes a stale revision.
  const firstWriter = await pool.connect();
  const secondWriter = await pool.connect();
  let competingWrite;
  try {
    await firstWriter.query('BEGIN');
    const concurrentVersionId = randomUUID();
    const winner = await repository.createVersion({
      ...firstInput,
      workflowVersionId: concurrentVersionId,
      graph: graph('Concurrent winner'),
      expectedRevision: 0,
      idempotencyKey: `concurrent-winner-${randomUUID()}`,
      transactionClient: firstWriter
    });
    assert.equal(winner.versionNumber, 1);

    await secondWriter.query('BEGIN');
    competingWrite = repository.createVersion({
      ...firstInput,
      workflowVersionId: randomUUID(),
      graph: graph('Concurrent stale writer'),
      expectedRevision: 0,
      idempotencyKey: `concurrent-loser-${randomUUID()}`,
      transactionClient: secondWriter
    });
    await firstWriter.query('COMMIT');
    await assert.rejects(
      competingWrite,
      error => error?.code === 'workflow_version_revision_conflict'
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
}
