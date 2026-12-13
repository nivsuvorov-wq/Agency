import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createJobSchedulerRepository } from '../src/job-scheduler-repository.mjs';

export async function assertJobScheduler(client, pool) {
  const queueMigration = await readFile(new URL('../sql/020_background_job_queue.sql', import.meta.url), 'utf8');
  const schedulerMigration = await readFile(new URL('../sql/021_job_scheduler.sql', import.meta.url), 'utf8');
  await client.query(queueMigration);
  await client.query(schedulerMigration);
  await client.query(schedulerMigration);

  const scheduler = createJobSchedulerRepository(pool);
  const once = await scheduler.create({
    name: 'acceptance one-shot',
    jobType: 'test.scheduler.once.v1',
    payload: { kind: 'once' },
    firstRunAt: new Date(Date.now() - 1000),
    idempotencyKey: 'acceptance-one-shot'
  });

  // Competing scheduler instances must serialize on the schedule row.
  const concurrent = await Promise.all([
    scheduler.materializeDue({ limit: 10 }),
    scheduler.materializeDue({ limit: 10 })
  ]);
  assert.equal(concurrent.reduce((sum, item) => sum + item.enqueued, 0), 1);
  const onceState = await client.query(
    'SELECT enabled,last_job_id FROM key_job_schedules WHERE id=$1', [once.id]
  );
  assert.equal(onceState.rows[0].enabled, false);
  assert.ok(onceState.rows[0].last_job_id);
  const onceOccurrences = await client.query(
    'SELECT count(*)::int AS n FROM key_job_schedule_occurrences WHERE schedule_id=$1', [once.id]
  );
  assert.equal(onceOccurrences.rows[0].n, 1);
  const onceJob = await client.query(
    'SELECT status,job_type,payload FROM key_background_jobs WHERE id=$1',
    [onceState.rows[0].last_job_id]
  );
  assert.equal(onceJob.rows[0].status, 'queued');
  assert.equal(onceJob.rows[0].job_type, 'test.scheduler.once.v1');
  assert.deepEqual(onceJob.rows[0].payload, { kind: 'once' });

  // Recurring intervals coalesce missed ticks rather than creating a catch-up storm.
  const recurring = await scheduler.create({
    name: 'acceptance interval',
    jobType: 'test.scheduler.interval.v1',
    payload: { kind: 'interval' },
    intervalSeconds: 3600,
    firstRunAt: new Date(Date.now() - 3 * 3600 * 1000),
    idempotencyKey: 'acceptance-interval'
  });
  const result = await scheduler.materializeDue({ limit: 10 });
  assert.equal(result.enqueued, 1);
  const recurringState = await client.query(
    'SELECT enabled,next_run_at,last_job_id FROM key_job_schedules WHERE id=$1', [recurring.id]
  );
  assert.equal(recurringState.rows[0].enabled, true);
  assert.ok(new Date(recurringState.rows[0].next_run_at).getTime() > Date.now());
  const recurringOccurrences = await client.query(
    'SELECT count(*)::int AS n FROM key_job_schedule_occurrences WHERE schedule_id=$1', [recurring.id]
  );
  assert.equal(recurringOccurrences.rows[0].n, 1);

  // Pause prevents materialization; resume can explicitly reset the next due time.
  const paused = await scheduler.create({
    name: 'acceptance paused',
    jobType: 'test.scheduler.paused.v1',
    firstRunAt: new Date(Date.now() - 1000),
    idempotencyKey: 'acceptance-paused'
  });
  assert.equal(await scheduler.pause({ scheduleId: paused.id }), true);
  assert.equal(await scheduler.pause({ scheduleId: paused.id }), false);
  const pausedResult = await scheduler.materializeDue({ limit: 10 });
  assert.equal(pausedResult.scanned, 0);
  assert.equal(await scheduler.resume({ scheduleId: paused.id, nextRunAt: new Date(Date.now() - 1000) }), true);
  assert.equal((await scheduler.materializeDue({ limit: 10 })).enqueued, 1);

  // Cancellation disables future runs while preserving the schedule and occurrence audit trail.
  assert.equal(await scheduler.cancel({ scheduleId: recurring.id }), true);
  assert.equal(await scheduler.cancel({ scheduleId: recurring.id }), false);
  const cancelledState = await client.query('SELECT enabled,cancelled_at FROM key_job_schedules WHERE id=$1', [recurring.id]);
  assert.equal(cancelledState.rows[0].enabled, false);
  assert.ok(cancelledState.rows[0].cancelled_at);
  assert.equal((await client.query('SELECT count(*)::int AS n FROM key_job_schedule_occurrences WHERE schedule_id=$1', [recurring.id])).rows[0].n, 1);
  assert.equal(await scheduler.resume({ scheduleId: recurring.id }), false);
  const preservedJob = await client.query(
    'SELECT count(*)::int AS n FROM key_background_jobs WHERE id=$1',
    [recurringState.rows[0].last_job_id]
  );
  assert.equal(preservedJob.rows[0].n, 1);

  await assert.rejects(scheduler.create({
    name: 'invalid interval', jobType: 'test.scheduler.invalid.v1',
    intervalSeconds: 10, idempotencyKey: 'invalid-interval'
  }), error => error?.code === 'invalid_interval_seconds');

  console.log('PASS: scheduler one-shot, concurrent materialization, idempotent occurrence ledger, recurring interval coalescing, pause/resume, cancellation and input validation');
}
