import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomUUID, sign as cryptoSign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { compileWorkflowGraph } from '../src/crm-workflow-graph-compiler.mjs';
import { createWorkflowVersionRepository } from '../src/crm-workflow-version-repository.mjs';
import { createWorkflowActivationRepository } from '../src/crm-workflow-activation-repository.mjs';
import { createWorkflowExecutionRepository } from '../src/crm-workflow-execution-repository.mjs';
import { createWorkflowActionEffectRepository } from '../src/crm-workflow-action-effect-repository.mjs';
import { createWorkflowActionProviderRegistry } from '../src/crm-workflow-action-provider-registry.mjs';
import { signWorkflowActionReconciliationEvidence } from '../src/crm-workflow-action-reconciliation-evidence-verifier.mjs';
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
  const stepsMigration = await readFile(new URL('../sql/045_crm_workflow_execution_steps.sql', import.meta.url), 'utf8');
  const completionGuardMigration = await readFile(new URL('../sql/046_crm_workflow_execution_completion_guard.sql', import.meta.url), 'utf8');
  const actionEffectsMigration = await readFile(new URL('../sql/047_crm_workflow_action_effects.sql', import.meta.url), 'utf8');
  const actionEffectRegistryMigration = await readFile(new URL('../sql/048_crm_workflow_action_effect_registry_pin.sql', import.meta.url), 'utf8');
  const executionProviderRegistryMigration = await readFile(new URL('../sql/049_crm_workflow_execution_provider_registry_snapshot.sql', import.meta.url), 'utf8');
  const reconciliationProvenanceMigration = await readFile(new URL('../sql/050_crm_workflow_action_effect_reconciliation_provenance.sql', import.meta.url), 'utf8');
  const reconciliationReceiptsMigration = await readFile(new URL('../sql/051_crm_workflow_reconciliation_evidence_receipts.sql', import.meta.url), 'utf8');
  await client.query(migration);
  await client.query(migration);
  await client.query(stepsMigration);
  await client.query(stepsMigration);
  await client.query(completionGuardMigration);
  await client.query(completionGuardMigration);
  await client.query(actionEffectsMigration);
  await client.query(actionEffectsMigration);
  await client.query(actionEffectRegistryMigration);
  await client.query(actionEffectRegistryMigration);
  await client.query(executionProviderRegistryMigration);
  await client.query(executionProviderRegistryMigration);
  await client.query(reconciliationProvenanceMigration);
  await client.query(reconciliationProvenanceMigration);
  await client.query(reconciliationReceiptsMigration);
  await client.query(reconciliationReceiptsMigration);

  const versionRepository = createWorkflowVersionRepository(pool);
  const activationRepository = createWorkflowActivationRepository(pool, versionRepository);
  const backgroundJobRepository = createBackgroundJobRepository(pool);
  const providerRegistry = createWorkflowActionProviderRegistry({
    schemaVersion: 1, revision: 1,
    providers: [{
      providerKey: 'internal.notifications', enabled: true, idempotency: 'native',
      operations: [{ operationKey: 'notify_manager', reconciliationMode: 'lookup_by_idempotency_key', notFoundIsAuthoritative: true,
        reconciliationAdapter: { adapterKey: 'acceptance.provider-lookup', adapterVersion: '1.0.0',
          contractFingerprint: 'a'.repeat(64), signingKeyId: 'acceptance-key-v1', signingKeyVersion: 'acceptance-kms-v1' } }]
    }],
    actionBindings: [{ actionType: 'notify_manager', providerKey: 'internal.notifications', operationKey: 'notify_manager' }]
  });
  const repository = createWorkflowExecutionRepository(pool, {
    workflowVersionRepository: versionRepository,
    backgroundJobRepository,
    providerRegistry
  });
  const acceptanceSigningKeys = generateKeyPairSync('ed25519');
  const actionEffectRepository = createWorkflowActionEffectRepository(pool, {
    // Test-only public-key resolver. The private key remains on the simulated signer side.
    reconciliationVerificationKeyResolver: async ({ keyId, keyVersion, purpose }) =>
      keyId === 'acceptance-key-v1' && keyVersion === 'acceptance-kms-v1' && purpose === 'workflow_action_reconciliation_evidence'
      ? { publicKey: acceptanceSigningKeys.publicKey, keyVersion: 'acceptance-kms-v1', status: 'active' }
      : null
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
  assert.equal(created.providerRegistryRevision, 1);
  assert.equal(created.providerRegistryFingerprint, providerRegistry.fingerprint);
  assert.equal(created.providerRegistrySnapshot.fingerprint, providerRegistry.fingerprint);
  const pinnedExecution = await client.query(
    'SELECT provider_registry_revision,provider_registry_fingerprint,provider_registry_snapshot FROM key_crm_workflow_executions WHERE id=$1::uuid',
    [created.executionId]
  );
  assert.equal(Number(pinnedExecution.rows[0].provider_registry_revision), providerRegistry.revision);
  assert.equal(pinnedExecution.rows[0].provider_registry_fingerprint, providerRegistry.fingerprint);
  await assert.rejects(
    client.query('UPDATE key_crm_workflow_executions SET provider_registry_fingerprint=$2 WHERE id=$1::uuid',
      [created.executionId, 'f'.repeat(64)]),
    error => error?.code === '55000'
  );
  assert.deepEqual(created.providerRegistrySnapshot.executionBindings['action-1'], {
    actionType: 'notify_manager', providerKey: 'internal.notifications', operationKey: 'notify_manager'
  });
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

  await client.query('BEGIN');
  const triggerStep = await repository.claimNextStep({ lease, transactionClient });
  assert.equal(triggerStep.step.stepId, 'trigger-1');
  assert.equal(triggerStep.executionRevision, 1);
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: triggerStep.executionRevision };

  await client.query('BEGIN');
  const blockedSuccessor = await repository.claimNextStep({ lease, transactionClient });
  assert.equal(blockedSuccessor.step, null);
  assert.equal(blockedSuccessor.blocked, true);
  await client.query('COMMIT');

  await client.query('BEGIN');
  const triggerDone = await repository.transitionStep({
    lease, stepId: 'trigger-1', toStatus: 'completed',
    expectedStepRevision: triggerStep.step.revision, transactionClient
  });
  assert.equal(triggerDone.step.status, 'completed');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: triggerDone.executionRevision };

  await assert.rejects(
    repository.transitionStep({
      lease, stepId: 'trigger-1', toStatus: 'completed',
      expectedStepRevision: triggerStep.step.revision, transactionClient
    }),
    error => error?.code === 'workflow_step_stale_revision'
  );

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

  await assert.rejects(
    repository.transitionExecution({ lease, toStatus: 'completed', transactionClient }),
    error => error?.code === 'workflow_execution_steps_incomplete'
  );
  await assert.rejects(
    client.query(
      'UPDATE key_crm_workflow_executions SET status=\'completed\',revision=revision+1,finished_at=now() WHERE id=$1::uuid',
      [created.executionId]
    ),
    error => error?.code === '23514'
  );

  await client.query('BEGIN');
  const actionStep = await repository.claimNextStep({ lease, transactionClient });
  assert.equal(actionStep.step.stepId, 'action-1');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: actionStep.executionRevision };

  await assert.rejects(
    repository.transitionStep({
      lease, stepId: 'action-1', toStatus: 'completed',
      expectedStepRevision: actionStep.step.revision, transactionClient
    }),
    error => error?.code === 'workflow_action_effect_not_succeeded'
  );
  await assert.rejects(
    client.query(
      "UPDATE key_crm_workflow_execution_steps SET status='completed',revision=revision+1,finished_at=now() WHERE execution_id=$1::uuid AND step_id='action-1'",
      [created.executionId]
    ),
    error => error?.code === '23514'
  );

  // Durable action-effect intent and explicit unknown-outcome reconciliation.
  const effectRequest = {
    effectKey: actionStep.step.effectKey,
    stepId: actionStep.step.stepId,
    providerKey: 'internal.notifications',
    operationKey: 'notify_manager',
    providerSupportsIdempotency: true,
    requestPayload: { title: 'New lead', message: 'Review lead', leadId: randomUUID() }
  };
  await assert.rejects(
    actionEffectRepository.prepareEffect({
      lease, request: { ...effectRequest, providerKey: 'untrusted.provider' }, transactionClient
    }),
    error => error?.code === 'workflow_action_provider_binding_mismatch'
  );
  await client.query('BEGIN');
  const preparedEffect = await actionEffectRepository.prepareEffect({
    lease, request: effectRequest, transactionClient
  });
  assert.equal(preparedEffect.status, 'prepared');
  assert.equal(preparedEffect.providerIdempotencyKey, effectRequest.effectKey);
  assert.equal(preparedEffect.providerRegistryRevision, 1);
  assert.match(preparedEffect.providerRegistryFingerprint, /^[a-f0-9]{64}$/);
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: preparedEffect.executionRevision };

  await client.query('BEGIN');
  const preparedReplay = await actionEffectRepository.prepareEffect({
    lease, request: effectRequest, transactionClient
  });
  assert.equal(preparedReplay.changed, false);
  assert.equal(preparedReplay.id, preparedEffect.id);
  await client.query('COMMIT');

  await client.query('BEGIN');
  const dispatching = await actionEffectRepository.beginDispatch({
    lease, effectKey: preparedEffect.effectKey, transactionClient
  });
  assert.equal(dispatching.status, 'dispatching');
  assert.equal(dispatching.attemptCount, 1);
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: dispatching.executionRevision };

  await client.query('BEGIN');
  const unknown = await actionEffectRepository.recordOutcome({
    lease, effectKey: preparedEffect.effectKey,
    outcome: { outcome: 'unknown', errorCode: 'provider_timeout' },
    transactionClient
  });
  assert.equal(unknown.status, 'unknown');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: unknown.executionRevision };

  await client.query('BEGIN');
  const reconciled = await actionEffectRepository.resolveUnknown({
    lease, effectKey: preparedEffect.effectKey, resolution: 'not_executed',
    evidenceProvenance: await signWorkflowActionReconciliationEvidence({
      evidenceId: randomUUID(),
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      effectKey: preparedEffect.effectKey,
      providerKey: preparedEffect.providerKey,
      operationKey: preparedEffect.operationKey,
      registryRevision: preparedEffect.providerRegistryRevision,
      registryFingerprint: preparedEffect.providerRegistryFingerprint,
      adapterKey: 'acceptance.provider-lookup',
      adapterVersion: '1.0.0',
      adapterContractFingerprint: 'a'.repeat(64),
      lookupMode: 'lookup_by_idempotency_key',
      lookupKeyType: 'idempotency_key',
      lookupKeyFingerprint: createHash('sha256').update(preparedEffect.providerIdempotencyKey).digest('hex'),
      lookupResult: 'not_found',
      outcome: 'not_executed',
      evidenceDigest: 'c'.repeat(64),
      observedAt: '2026-12-11T00:00:00.000Z'
    }, { keyId: 'acceptance-key-v1', keyVersion: 'acceptance-kms-v1', sign: async ({ message }) => cryptoSign(null, message, acceptanceSigningKeys.privateKey) }),
    actorId, transactionClient
  });
  assert.equal(reconciled.status, 'prepared');
  assert.ok(reconciled.resolvedBy);
  assert.equal(reconciled.resolutionProvenance.verified, true);
  assert.equal(reconciled.resolutionProvenance.effectKey, preparedEffect.effectKey);
  assert.ok(reconciled.resolutionProvenance.evidenceId);
  const receiptRows = await client.query(
    'SELECT evidence_id,effect_id,signing_key_id,signature_algorithm,signing_key_version,signature_digest FROM key_crm_workflow_reconciliation_evidence_receipts WHERE effect_id=$1::uuid',
    [preparedEffect.id]
  );
  assert.equal(receiptRows.rowCount, 1);
  assert.equal(receiptRows.rows[0].signing_key_id, 'acceptance-key-v1');
  assert.equal(receiptRows.rows[0].signature_algorithm, 'ed25519');
  assert.equal(receiptRows.rows[0].signing_key_version, 'acceptance-kms-v1');
  await assert.rejects(
    client.query('UPDATE key_crm_workflow_reconciliation_evidence_receipts SET signing_key_id=$2 WHERE evidence_id=$1::uuid',
      [receiptRows.rows[0].evidence_id, 'tampered-key']),
    error => error?.code === '55000'
  );
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: reconciled.executionRevision };

  await client.query('BEGIN');
  const redispatch = await actionEffectRepository.beginDispatch({
    lease, effectKey: preparedEffect.effectKey, transactionClient
  });
  assert.equal(redispatch.status, 'dispatching');
  assert.equal(redispatch.attemptCount, 2);
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: redispatch.executionRevision };

  await client.query('BEGIN');
  const secondUnknown = await actionEffectRepository.recordOutcome({
    lease, effectKey: preparedEffect.effectKey,
    outcome: { outcome: 'unknown', errorCode: 'provider_timeout_again' },
    transactionClient
  });
  assert.equal(secondUnknown.status, 'unknown');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: secondUnknown.executionRevision };

  await client.query('BEGIN');
  const secondReconciled = await actionEffectRepository.resolveUnknown({
    lease, effectKey: preparedEffect.effectKey, resolution: 'not_executed',
    evidenceProvenance: await signWorkflowActionReconciliationEvidence({
      evidenceId: randomUUID(),
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      effectKey: preparedEffect.effectKey,
      providerKey: preparedEffect.providerKey,
      operationKey: preparedEffect.operationKey,
      registryRevision: preparedEffect.providerRegistryRevision,
      registryFingerprint: preparedEffect.providerRegistryFingerprint,
      adapterKey: 'acceptance.provider-lookup',
      adapterVersion: '1.0.0',
      adapterContractFingerprint: 'a'.repeat(64),
      lookupMode: 'lookup_by_idempotency_key',
      lookupKeyType: 'idempotency_key',
      lookupKeyFingerprint: createHash('sha256').update(preparedEffect.providerIdempotencyKey).digest('hex'),
      lookupResult: 'not_found',
      outcome: 'not_executed',
      evidenceDigest: 'd'.repeat(64),
      observedAt: new Date().toISOString()
    }, { keyId: 'acceptance-key-v1', sign: async ({ message }) => cryptoSign(null, message, acceptanceSigningKeys.privateKey) }),
    actorId, transactionClient
  });
  assert.equal(secondReconciled.status, 'prepared');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: secondReconciled.executionRevision };

  const allReceipts = await pool.query(
    'SELECT count(*)::int AS n FROM key_crm_workflow_reconciliation_evidence_receipts WHERE effect_id=$1::uuid',
    [preparedEffect.id]
  );
  assert.equal(allReceipts.rows[0].n, 2);

  await client.query('BEGIN');
  const thirdDispatch = await actionEffectRepository.beginDispatch({
    lease, effectKey: preparedEffect.effectKey, transactionClient
  });
  assert.equal(thirdDispatch.status, 'dispatching');
  assert.equal(thirdDispatch.attemptCount, 3);
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: thirdDispatch.executionRevision };

  await client.query('BEGIN');
  const succeededEffect = await actionEffectRepository.recordOutcome({
    lease, effectKey: preparedEffect.effectKey,
    outcome: { outcome: 'succeeded', providerReference: 'notification-accepted-1',
      responsePayload: { accepted: true } },
    transactionClient
  });
  assert.equal(succeededEffect.status, 'succeeded');
  await client.query('COMMIT');
  lease = { ...lease, expectedRevision: succeededEffect.executionRevision };

  await assert.rejects(
    actionEffectRepository.beginDispatch({ lease, effectKey: preparedEffect.effectKey, transactionClient }),
    error => error?.code === 'workflow_action_effect_transition_rejected'
  );
  await assert.rejects(
    client.query(
      "UPDATE key_crm_workflow_action_effects SET request_payload='{}'::jsonb WHERE effect_key=$1",
      [preparedEffect.effectKey]
    ),
    error => error?.code === '55000'
  );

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

  // A new queue attempt fences the old worker even when it knows the execution ID.
  await client.query('BEGIN');
  await client.query(
    'UPDATE key_background_jobs SET attempts=attempts+1,locked_by=$2,' +
    'locked_until=now()+interval \'2 minutes\',heartbeat_at=now() WHERE id=$1::uuid',
    [lease.jobId, 'workflow-worker-02']
  );
  await client.query(
    'INSERT INTO key_background_job_attempts(job_id,attempt_number,worker_id) VALUES($1::uuid,$2,$3)',
    [lease.jobId, lease.attemptNumber + 1, 'workflow-worker-02']
  );
  await client.query('COMMIT');

  await assert.rejects(
    repository.transitionExecution({ lease, toStatus: 'completed', transactionClient }),
    error => error?.code === 'workflow_execution_lease_lost'
  );
  const currentLease = {
    ...lease, workerId: 'workflow-worker-02', attemptNumber: lease.attemptNumber + 1
  };
  await client.query('BEGIN');
  const executionDone = await repository.transitionExecution({
    lease: currentLease, toStatus: 'completed', transactionClient
  });
  assert.equal(executionDone.status, 'completed');
  assert.equal(executionDone.revision, currentLease.expectedRevision + 1);
  await client.query('COMMIT');

  const queueDone = await client.query(
    `SELECT j.status,a.outcome
     FROM key_background_jobs j
     JOIN key_background_job_attempts a
       ON a.job_id=j.id AND a.attempt_number=$2 AND a.worker_id=$3
     WHERE j.id=$1::uuid`,
    [lease.jobId, currentLease.attemptNumber, currentLease.workerId]
  );
  assert.equal(queueDone.rows[0].status, 'succeeded');
  assert.equal(queueDone.rows[0].outcome, 'succeeded');

  const loaded = await repository.getExecution({ executionId: created.executionId, queryable: pool });
  assert.equal(loaded.executionKey, created.executionKey);
  assert.equal(loaded.planFingerprint, created.planFingerprint);
  assert.equal(loaded.status, 'completed');
  assert.equal(loaded.steps.length, 3);
  assert.ok(loaded.steps.every(step => step.status === 'completed'));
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
    client.query('TRUNCATE key_crm_workflow_execution_steps'),
    error => error?.code === '55000'
  );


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
