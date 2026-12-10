import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { compileWorkflowGraph } from '../src/crm-workflow-graph-compiler.mjs';
import { createWorkflowVersionRepository } from '../src/crm-workflow-version-repository.mjs';
import { createWorkflowActivationRepository } from '../src/crm-workflow-activation-repository.mjs';
import { createWorkflowExecutionRepository } from '../src/crm-workflow-execution-repository.mjs';
import { createBackgroundJobRepository } from '../src/background-job-repository.mjs';

const graph = () => ({
  schemaVersion: 1,
  nodes: [
    { id: 'trigger-1', type: 'trigger', config: { triggerEventType: 'lead.created.manual' } },
    { id: 'condition-1', type: 'condition', config: { conditions: { source: 'Avito' } } },
    { id: 'action-1', type: 'action', config: {
      actionType: 'notify_manager', notificationTitle: 'New lead', notificationMessage: 'Review lead'
    } }
  ],
  edges: [
    { id: 'edge-1', from: 'trigger-1', to: 'condition-1' },
    { id: 'edge-2', from: 'condition-1', to: 'action-1' }
  ]
});

async function createActivatedWorkflow(client, actorId, versionRepository, activationRepository) {
  const workflowId = randomUUID();
  await client.query(
    `INSERT INTO key_crm_workflows
       (id,name,trigger_event_type,action_type,notification_title,notification_message,
        created_by,updated_by,idempotency_key)
     VALUES ($1,'Execution acceptance','lead.created.manual','notify_manager',
             'New lead','A lead was created',$2,$2,$3)`,
    [workflowId, actorId, `workflow-${randomUUID()}`]
  );
  const transactionClient = { query: client.query.bind(client) };
  const workflowVersionId = randomUUID();
  const version = await versionRepository.createVersion({
    workflowId, workflowVersionId, graph: graph(), expectedRevision: 0,
    idempotencyKey: `version-${randomUUID()}`, actorId, transactionClient
  });
  await activationRepository.setActivation({
    workflowId, operation: 'activate', workflowVersionId,
    expectedRevision: 0, idempotencyKey: `activate-${randomUUID()}`,
    actorId, transactionClient
  });
  return { workflowId, workflowVersionId: version.artifact.workflowVersionId };
}

async function createSourceEvent(client, actorId) {
  const entityId = randomUUID();
  const result = await client.query(
    `INSERT INTO key_audit_events
       (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
     VALUES ($1,'lead.created.manual','lead',$2::uuid,'{}'::jsonb,
             '{"source":"Avito"}'::jsonb,$3,now())
     RETURNING id, occurred_at`,
    [actorId, entityId, `source-${randomUUID()}`]
  );
  return {
    sourceEventId: String(result.rows[0].id),
    entityId,
    occurredAt: result.rows[0].occurred_at instanceof Date
      ? result.rows[0].occurred_at.toISOString()
      : result.rows[0].occurred_at
  };
}

export async function assertWorkflowExecutionRepository(client, pool, actorId) {
  const migration = await readFile(new URL('../sql/043_crm_workflow_executions.sql', import.meta.url), 'utf8');
  await client.query(migration);
  await client.query(migration);

  const versionRepository = createWorkflowVersionRepository(pool);
  const activationRepository = createWorkflowActivationRepository(pool, versionRepository);
  const backgroundJobRepository = createBackgroundJobRepository(pool);
  const repository = createWorkflowExecutionRepository(pool, {
    workflowVersionRepository: versionRepository,
    backgroundJobRepository
  });
  const transactionClient = { query: client.query.bind(client) };

  await client.query('BEGIN');
  const first = await createActivatedWorkflow(client, actorId, versionRepository, activationRepository);
  const source = await createSourceEvent(client, actorId);
  await client.query('COMMIT');

  const occurrence = {
    sourceKind: 'audit_event',
    sourceEventId: source.sourceEventId,
    eventType: 'lead.created.manual',
    entityType: 'lead',
    entityId: source.entityId,
    occurredAt: source.occurredAt,
    afterState: { source: 'Avito' }
  };

  await client.query('BEGIN');
  const created = await repository.createExecutionAndEnqueue({
    workflowId: first.workflowId, occurrence, transactionClient
  });
  assert.equal(created.created, true);
  assert.equal(created.status, 'queued');
  assert.equal(created.workflowVersionId, first.workflowVersionId);
  assert.equal(created.triggerOccurrenceId, `audit_event:${source.sourceEventId}`);
  const jobCount = await client.query(
    `SELECT count(*)::int AS n FROM key_background_jobs
     WHERE job_type='crm.workflow.execute.v1' AND idempotency_key=$1`,
    [created.executionKey]
  );
  assert.equal(jobCount.rows[0].n, 1);
  await client.query('COMMIT');

  await client.query('BEGIN');
  const replay = await repository.createExecutionAndEnqueue({
    workflowId: first.workflowId, occurrence, transactionClient
  });
  assert.equal(replay.created, false);
  assert.equal(replay.executionId, created.executionId);
  assert.equal(replay.initialJobId, created.initialJobId);
  await client.query('COMMIT');

  // Caller snapshots are never authoritative: replay uses the canonical audit row.
  await client.query('BEGIN');
  const forgedSnapshotReplay = await repository.createExecutionAndEnqueue({
    workflowId: first.workflowId,
    occurrence: { ...occurrence, afterState: { source: 'Forged caller value' } },
    transactionClient
  });
  assert.equal(forgedSnapshotReplay.created, false);
  assert.equal(forgedSnapshotReplay.executionId, created.executionId);
  assert.deepEqual(forgedSnapshotReplay.plan, created.plan);
  await client.query('COMMIT');

  const loaded = await repository.getExecution({ executionId: created.executionId, queryable: pool });
  assert.equal(loaded.executionKey, created.executionKey);
  assert.equal(loaded.planFingerprint, created.planFingerprint);

  await assert.rejects(
    repository.createExecutionAndEnqueue({
      workflowId: first.workflowId,
      occurrence: { ...occurrence, entityId: randomUUID() },
      transactionClient
    }),
    error => error?.code === 'workflow_trigger_source_event_mismatch'
  );

  // A second workflow may independently process the same source occurrence.
  await client.query('BEGIN');
  const second = await createActivatedWorkflow(client, actorId, versionRepository, activationRepository);
  await client.query('COMMIT');
  await client.query('BEGIN');
  const secondExecution = await repository.createExecutionAndEnqueue({
    workflowId: second.workflowId, occurrence, transactionClient
  });
  assert.equal(secondExecution.created, true);
  assert.notEqual(secondExecution.executionKey, created.executionKey);
  await client.query('COMMIT');

  // Concurrent delivery of one occurrence must converge on one execution and one queue job.
  const concurrentSource = await createSourceEvent(client, actorId);
  const concurrentOccurrence = {
    ...occurrence,
    sourceEventId: concurrentSource.sourceEventId,
    entityId: concurrentSource.entityId,
    occurredAt: concurrentSource.occurredAt
  };
  const connectionA = await pool.connect();
  const connectionB = await pool.connect();
  try {
    await Promise.all([connectionA.query('BEGIN'), connectionB.query('BEGIN')]);
    const [concurrentA, concurrentB] = await Promise.all([
      repository.createExecutionAndEnqueue({
        workflowId: first.workflowId, occurrence: concurrentOccurrence,
        transactionClient: connectionA
      }),
      repository.createExecutionAndEnqueue({
        workflowId: first.workflowId, occurrence: concurrentOccurrence,
        transactionClient: connectionB
      })
    ]);
    await Promise.all([connectionA.query('COMMIT'), connectionB.query('COMMIT')]);
    assert.equal(concurrentA.executionId, concurrentB.executionId);
    assert.equal([concurrentA.created, concurrentB.created].filter(Boolean).length, 1);
    const concurrentCounts = await client.query(
      `SELECT
         (SELECT count(*)::int FROM key_crm_workflow_executions WHERE execution_key=$1) AS executions,
         (SELECT count(*)::int FROM key_background_jobs WHERE job_type='crm.workflow.execute.v1' AND idempotency_key=$1) AS jobs`,
      [concurrentA.executionKey]
    );
    assert.equal(concurrentCounts.rows[0].executions, 1);
    assert.equal(concurrentCounts.rows[0].jobs, 1);
  } catch (error) {
    await Promise.all([
      connectionA.query('ROLLBACK').catch(() => {}),
      connectionB.query('ROLLBACK').catch(() => {})
    ]);
    throw error;
  } finally {
    connectionA.release();
    connectionB.release();
  }

  // Queue and execution inserts are one caller-owned transaction: rollback leaves neither.
  const rollbackSource = await createSourceEvent(client, actorId);
  const rollbackOccurrence = { ...occurrence, sourceEventId: rollbackSource.sourceEventId,
    entityId: rollbackSource.entityId, occurredAt: rollbackSource.occurredAt };
  await client.query('BEGIN');
  const rolledBack = await repository.createExecutionAndEnqueue({
    workflowId: first.workflowId, occurrence: rollbackOccurrence, transactionClient
  });
  await client.query('ROLLBACK');
  const afterRollback = await client.query(
    `SELECT
       (SELECT count(*)::int FROM key_crm_workflow_executions WHERE id=$1::uuid) AS executions,
       (SELECT count(*)::int FROM key_background_jobs WHERE job_type='crm.workflow.execute.v1' AND idempotency_key=$2) AS jobs`,
    [rolledBack.executionId, rolledBack.executionKey]
  );
  assert.equal(afterRollback.rows[0].executions, 0);
  assert.equal(afterRollback.rows[0].jobs, 0);

}
