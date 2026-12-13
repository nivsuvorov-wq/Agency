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
  const stepsMigration = await readFile(new URL('../sql/044_crm_workflow_execution_steps.sql', import.meta.url), 'utf8');
  await client.query(migration);
  await client.query(migration);
  await client.query(stepsMigration);
  await client.query(stepsMigration);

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

  await assert.rejects(
    repository.createExecutionAndEnqueue({ workflowId: first.workflowId, occurrence, transactionClient: pool }),
    error => error?.code === 'workflow_execution_transaction_required'
  );
  await client.query('BEGIN');
  const created = await repository.createExecutionAndEnqueue({
    workflowId: first.workflowId, occurrence, transactionClient
  });
  assert.equal(created.created, true);
  assert.equal(created.status, 'queued');
  assert.equal(created.workflowVersionId, first.workflowVersionId);
  assert.equal(created.triggerOccurrenceId, `audit_event:${source.sourceEventId}`);
  const seededSteps = await client.query(
    'SELECT step_id,step_order,operation,effect_key,status FROM key_crm_workflow_execution_steps ' +
    'WHERE execution_id=$1::uuid ORDER BY step_order',
    [created.executionId]
  );
  assert.equal(seededSteps.rowCount, 3);
  assert.deepEqual(seededSteps.rows.map(row => row.step_id), ['trigger-1','condition-1','action-1']);
  assert.equal(new Set(seededSteps.rows.map(row => row.effect_key)).size, 3);
  assert.ok(seededSteps.rows.every(row => row.status === 'pending'));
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


  // Lease-fenced sequential step lifecycle over the existing execution queue job.
  const claimedJobs = await backgroundJobRepository.claim({
    workerId: 'workflow-worker-01', limit: 50, leaseSeconds: 120
  });
  const claimedJob = claimedJobs.find(job => job.id === created.initialJobId);
  assert.ok(claimedJob);
  let lease = {
    jobId: claimedJob.id,
    workerId: 'workflow-worker-01',
    attemptNumber: claimedJob.attempts,
    executionId: created.executionId,
    executionKey: created.executionKey,
    expectedRevision: 0
  };

  await assert.rejects(
    repository.claimNextStep({ lease, transactionClient: pool }),
    error => error?.code === 'workflow_execution_transaction_required'
  );
  await client.query('BEGIN');
  await assert.rejects(
    repository.transitionStep({
      lease, stepId: 'action-1', toStatus: 'running',
      expectedStepRevision: 0, transactionClient
    }),
    error => error?.code === 'workflow_step_must_be_claimed_in_order'
  );

  await client.query('BEGIN');
  const triggerStep = await repository.claimNextStep({ lease, transactionClient });
  assert.equal(triggerStep.step.stepId, 'trigger-1');
  assert.equal(triggerStep.executionRevision, 2);
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: triggerStep.executionRevision };
  await client.query('BEGIN');
  const blockedByRunningPredecessor = await repository.claimNextStep({ lease, transactionClient });
  assert.equal(blockedByRunningPredecessor.step, null);
  assert.equal(blockedByRunningPredecessor.blocked, true);
  await client.query('COMMIT');

  // An expired lease cannot write, even before a takeover increments attempts.
  await client.query('BEGIN');
  await client.query(
    'UPDATE key_background_jobs SET locked_until=now()-interval \'1 second\' WHERE id=$1::uuid',
    [lease.jobId]
  );
  await client.query('COMMIT');
  await client.query('BEGIN');
  await assert.rejects(
    repository.transitionStep({
      lease, stepId: 'trigger-1', toStatus: 'completed',
      expectedStepRevision: triggerStep.step.revision, transactionClient
    }),
    error => error?.code === 'workflow_execution_lease_lost'
  );
  await client.query('ROLLBACK');
  await client.query('BEGIN');
  await client.query(
    'UPDATE key_background_jobs SET locked_until=now()+interval \'2 minutes\' WHERE id=$1::uuid',
    [lease.jobId]
  );
  await client.query('COMMIT');

  await client.query('BEGIN');
  const triggerDone = await repository.transitionStep({
    lease, stepId: 'trigger-1', toStatus: 'completed',
    expectedStepRevision: triggerStep.step.revision, transactionClient
  });
  assert.equal(triggerDone.step.status, 'completed');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: triggerDone.executionRevision };

  await client.query('BEGIN');
  await assert.rejects(
    repository.transitionStep({
      lease, stepId: 'trigger-1', toStatus: 'completed',
      expectedStepRevision: triggerStep.step.revision, transactionClient
    }),
    error => error?.code === 'workflow_step_stale_revision'
  );
  await client.query('ROLLBACK');

  await client.query('BEGIN');
  const conditionStep = await repository.claimNextStep({ lease, transactionClient });
  assert.equal(conditionStep.step.stepId, 'condition-1');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: conditionStep.executionRevision };

  await client.query('BEGIN');
  const conditionDone = await repository.transitionStep({
    lease, stepId: 'condition-1', toStatus: 'completed',
    expectedStepRevision: conditionStep.step.revision,
    result: { matched: true }, transactionClient
  });
  assert.equal(conditionDone.step.status, 'completed');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: conditionDone.executionRevision };

  await client.query('BEGIN');
  await assert.rejects(
    repository.transitionExecution({ lease, toStatus: 'completed', transactionClient }),
    error => error?.code === 'workflow_execution_steps_incomplete'
  );
  await client.query('ROLLBACK');
  await assert.rejects(
    client.query(
      'UPDATE key_crm_workflow_executions SET status=\'completed\',revision=revision+1,finished_at=now() WHERE id=$1::uuid',
      [created.executionId]
    ),
    error => error?.code === '23514'
  );
  await assert.rejects(
    client.query(
      'UPDATE key_crm_workflow_execution_steps SET status=\'completed\',revision=revision+1,finished_at=now() ' +
      'WHERE execution_id=$1::uuid AND step_id=\'action-1\'',
      [created.executionId]
    ),
    error => error?.code === '23514'
  );

  await client.query('BEGIN');
  const actionStep = await repository.claimNextStep({ lease, transactionClient });
  assert.equal(actionStep.step.stepId, 'action-1');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: actionStep.executionRevision };

  await client.query('BEGIN');
  const actionDone = await repository.transitionStep({
    lease, stepId: 'action-1', toStatus: 'completed',
    expectedStepRevision: actionStep.step.revision,
    result: { accepted: true }, transactionClient
  });
  assert.equal(actionDone.step.status, 'completed');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: actionDone.executionRevision };

  await client.query('BEGIN');
  const noMoreSteps = await repository.claimNextStep({ lease, transactionClient });
  assert.equal(noMoreSteps.step, null);
  assert.equal(noMoreSteps.blocked, false);
  await client.query('COMMIT');

  // Expired queue lease is recovered by the existing queue repository.
  await client.query('BEGIN');
  await client.query(
    'UPDATE key_background_jobs SET locked_until=now()-interval \'1 second\' WHERE id=$1::uuid',
    [lease.jobId]
  );
  await client.query('COMMIT');
  assert.equal(await backgroundJobRepository.recoverExpiredLeases({ limit: 10 }), 1);
  const reclaimedJobs = await backgroundJobRepository.claim({
    workerId: 'workflow-worker-02', limit: 50, leaseSeconds: 120
  });
  const reclaimedJob = reclaimedJobs.find(job => job.id === lease.jobId);
  assert.ok(reclaimedJob);
  assert.equal(reclaimedJob.attempts, lease.attemptNumber + 1);
  const currentLease = {
    ...lease, workerId: 'workflow-worker-02', attemptNumber: reclaimedJob.attempts
  };

  await client.query('BEGIN');
  await assert.rejects(
    repository.transitionExecution({ lease, toStatus: 'completed', transactionClient }),
    error => error?.code === 'workflow_execution_lease_lost'
  );
  await client.query('ROLLBACK');
  await client.query('BEGIN');
  const executionDone = await repository.transitionExecution({
    lease: currentLease, toStatus: 'completed', transactionClient
  });
  assert.equal(executionDone.status, 'completed');
  assert.equal(executionDone.revision, currentLease.expectedRevision + 1);
  await client.query('COMMIT');
  assert.equal(await backgroundJobRepository.complete({
    jobId: lease.jobId, workerId: lease.workerId
  }), false);
  assert.equal(await backgroundJobRepository.complete({
    jobId: currentLease.jobId, workerId: currentLease.workerId
  }), true);

  const loaded = await repository.getExecution({ executionId: created.executionId, queryable: pool });
  assert.equal(loaded.executionKey, created.executionKey);
  assert.equal(loaded.planFingerprint, created.planFingerprint);
  assert.equal(loaded.status, 'completed');
  assert.ok(loaded.startedAt);
  assert.ok(loaded.finishedAt);
  assert.equal(loaded.failureCode, null);
  assert.equal(loaded.steps.length, 3);
  assert.ok(loaded.steps.every(step => step.status === 'completed'));
  assert.ok(loaded.steps.every(step => /^[a-f0-9]{64}$/.test(step.effectKey)));
  await assert.rejects(
    client.query(
      'UPDATE key_crm_workflow_execution_steps SET config=\'{}\'::jsonb ' +
      'WHERE execution_id=$1::uuid AND step_id=\'action-1\'',
      [created.executionId]
    ),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query(
      'DELETE FROM key_crm_workflow_execution_steps WHERE execution_id=$1::uuid AND step_id=$2',
      [created.executionId, 'action-1']
    ),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query('TRUNCATE TABLE key_crm_workflow_execution_steps'),
    error => error?.code === '55000'
  );


  await client.query('BEGIN');
  await assert.rejects(
    repository.createExecutionAndEnqueue({
      workflowId: first.workflowId,
      occurrence: { ...occurrence, entityId: randomUUID() },
      transactionClient
    }),
    error => error?.code === 'workflow_trigger_source_event_mismatch'
  );
  await client.query('ROLLBACK');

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
  const afterRollbackSteps = await client.query(
    'SELECT count(*)::int AS n FROM key_crm_workflow_execution_steps WHERE execution_id=$1::uuid',
    [rolledBack.executionId]
  );
  assert.equal(afterRollbackSteps.rows[0].n, 0);

}
