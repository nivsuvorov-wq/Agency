import { setTimeout as sleep } from 'node:timers/promises';
import { Pool } from 'pg';
import { registerPoolErrorHandler } from './runtime-error-logging.mjs';
import { createJobSchedulerRepository } from './job-scheduler-repository.mjs';

function boundedInt(raw, fallback, min, max, code) {
  const value = raw == null || raw === '' ? fallback : Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(code);
  return value;
}

const pollMs = boundedInt(process.env.KEY_SCHEDULER_POLL_MS, 5000, 500, 60000, 'invalid_scheduler_poll_ms');
const batchSize = boundedInt(process.env.KEY_SCHEDULER_BATCH_SIZE, 25, 1, 100, 'invalid_scheduler_batch_size');
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true },
  max: 3,
  application_name: 'key-os-job-scheduler'
});
registerPoolErrorHandler(pool);
const scheduler = createJobSchedulerRepository(pool);
let stopping = false;

async function run() {
  process.stdout.write(JSON.stringify({ event: 'scheduler_started', pollMs, batchSize }) + '\n');
  while (!stopping) {
    try {
      const result = await scheduler.materializeDue({ limit: batchSize });
      if (result.enqueued > 0) {
        process.stdout.write(JSON.stringify({ event: 'scheduler_materialized', ...result }) + '\n');
      }
    } catch {
      process.stderr.write(JSON.stringify({ event: 'scheduler_poll_failed' }) + '\n');
    }
    if (!stopping) await sleep(pollMs);
  }
}

function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  process.stdout.write(JSON.stringify({ event: 'scheduler_shutdown', signal }) + '\n');
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

try {
  await run();
} finally {
  await pool.end();
}
