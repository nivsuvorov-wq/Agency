import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createBackgroundJobRepository } from '../src/background-job-repository.mjs';

export async function assertBackgroundJobQueue(client, pool) {
  const migration = await readFile(new URL('../sql/020_background_job_queue.sql', import.meta.url), 'utf8');
  await client.query(migration);
  await client.query(migration);

  const repo = createBackgroundJobRepository(pool);
  const suffix = randomUUID();
  const idempotencyKey = \`queue-test-\${suffix}\`;

  const first = await repo.enqueue({ jobType: 'test.concurrent.v1', payload: { marker: 'same' }, idempotencyKey });
  assert.equal(first.created, true);
  const duplicate = await repo.enqueue({ jobType: 'test.concurrent.v1', payload: { marker: 'same' }, idempotencyKey });
  assert.equal(duplicate.created, false);
  assert.equal(duplicate.job.id, first.job.id);
  await assert.rejects(repo.enqueue({
    jobType: 'test.concurrent.v1', payload: { marker: 'different' }, idempotencyKey
  }), error => error?.code === 'job_idempotency_conflict');

  const second = await repo.enqueue({ jobType: 'test.concurrent.v1', payload: { marker: 'second' }, idempotencyKey: \`\${idempotencyKey}-2\` });
  const third = await repo.enqueue({ jobType: 'test.concurrent.v1', payload: { marker: 'third' }, idempotencyKey: \`\${idempotencyKey}-3\` });
  const claims = await Promise.all([
    repo.claim({ workerId: \`worker-a-\${suffix}\`, limit: 2, leaseSeconds: 30 }),
    repo.claim({ workerId: \`worker-b-\${suffix}\`, limit: 2, leaseSeconds: 30 })
  ]);
  const claimedIds = claims.flat().map(job => job.id);
  assert.equal(new Set(claimedIds).size, claimedIds.length);
  assert.equal(claimedIds.length, 3);
  assert.ok([first.job.id, second.job.id, third.job.id].every(id => claimedIds.includes(id)));

  const owner = claims[0].some(job => job.id === first.job.id) ? \`worker-a-\${suffix}\` : \`worker-b-\${suffix}\`;
  assert.equal(await repo.heartbeat({ jobId: first.job.id, workerId: owner, leaseSeconds: 30 }), true);
  assert.equal(await repo.heartbeat({ jobId: first.job.id, workerId: \`wrong-\${suffix}\`, leaseSeconds: 30 }), false);
  assert.equal(await repo.complete({ jobId: first.job.id, workerId: \`wrong-\${suffix}\` }), false);
  assert.equal(await repo.complete({ jobId: first.job.id, workerId: owner }), true);
  assert.equal(await repo.complete({ jobId: first.job.id, workerId: owner }), false);

  const crashJob = await repo.enqueue({
    jobType: 'test.lease.v1', payload: { marker: 'worker-crash' }, maxAttempts: 3,
    idempotencyKey: \`\${idempotencyKey}-crash\`
  });
  const crashWorker = \`worker-crash-\${suffix}\`;
  const crashClaim = await repo.claim({ workerId: crashWorker, limit: 1, leaseSeconds: 30 });
  assert.ok(crashClaim.some(job => job.id === crashJob.job.id));
  await client.query(\`UPDATE key_background_jobs SET locked_until=now()-interval '1 second' WHERE id=$1\`, [crashJob.job.id]);
  assert.equal(await repo.recoverExpiredLeases({ limit: 10 }), 1);
  const recoveredState = await client.query('SELECT status,locked_by FROM key_background_jobs WHERE id=$1', [crashJob.job.id]);
  assert.equal(recoveredState.rows[0].status, 'queued');
  assert.equal(recoveredState.rows[0].locked_by, null);

  const retryWorker = \`worker-retry-\${suffix}\`;
  const retryClaim = await repo.claim({ workerId: retryWorker, limit: 1, leaseSeconds: 30 });
  assert.ok(retryClaim.some(job => job.id === crashJob.job.id));
  assert.deepEqual(await repo.fail({
    jobId: crashJob.job.id, workerId: retryWorker, errorCode: 'temporary_test_failure',
    retryAt: new Date(Date.now() + 60_000)
  }), { retry: true, dead: false });
  const retryState = await client.query('SELECT status,attempts FROM key_background_jobs WHERE id=$1', [crashJob.job.id]);
  assert.equal(retryState.rows[0].status, 'retry_wait');
  assert.equal(retryState.rows[0].attempts, 2);

  await client.query(\`UPDATE key_background_jobs SET status='queued',run_at=now() WHERE id=$1\`, [crashJob.job.id]);
  const finalWorker = \`worker-final-\${suffix}\`;
  const finalClaim = await repo.claim({ workerId: finalWorker, limit: 1, leaseSeconds: 30 });
  assert.ok(finalClaim.some(job => job.id === crashJob.job.id));
  assert.deepEqual(await repo.fail({
    jobId: crashJob.job.id, workerId: finalWorker, errorCode: 'retry_budget_exhausted',
    retryAt: new Date(Date.now() + 60_000)
  }), { retry: false, dead: true });
  const deadState = await client.query('SELECT status,finished_at FROM key_background_jobs WHERE id=$1', [crashJob.job.id]);
  assert.equal(deadState.rows[0].status, 'dead');
  assert.ok(deadState.rows[0].finished_at);
  const attempts = await client.query('SELECT outcome FROM key_background_job_attempts WHERE job_id=$1 ORDER BY attempt_number', [crashJob.job.id]);
  assert.deepEqual(attempts.rows.map(row => row.outcome), ['lease_expired', 'retry', 'dead']);

  const rollbackKey = \`queue-rollback-\${suffix}\`;
  const tx = await pool.connect();
  try {
    await tx.query('BEGIN');
    await repo.enqueue({
      jobType: 'test.transaction.v1', payload: { marker: 'rollback' },
      idempotencyKey: rollbackKey, queryable: tx
    });
    await tx.query('ROLLBACK');
  } finally { tx.release(); }
  const rolledBack = await client.query(
    'SELECT count(*)::int AS n FROM key_background_jobs WHERE job_type=$1 AND idempotency_key=$2',
    ['test.transaction.v1', rollbackKey]
  );
  assert.equal(rolledBack.rows[0].n, 0);

  await assert.rejects(repo.enqueue({
    jobType: '../arbitrary-module', payload: {}, idempotencyKey: \`invalid-\${suffix}\`
  }), error => error?.code === 'invalid_job_type');
  await assert.rejects(repo.enqueue({
    jobType: 'test.invalid.v1', payload: { data: 'x'.repeat(40_000) },
    idempotencyKey: \`oversized-\${suffix}\`
  }), error => error?.code === 'job_payload_too_large');

  console.log('PASS: background queue migration replay, idempotent enqueue, concurrent SKIP LOCKED claims, lease fencing, crash recovery, retry budget, dead-letter history, transaction rollback and input bounds');
}
