import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { Pool } from 'pg';
import { registerPoolErrorHandler } from './runtime-error-logging.mjs';
import { createBackgroundJobRepository } from './background-job-repository.mjs';
import { createMeetingReminderHandler } from './meeting-reminder-handler.mjs';
import { createAttachmentScanRecovery } from './attachment-scan-recovery.mjs';

const workerId = process.env.KEY_JOB_WORKER_ID || `key-worker:${randomUUID()}`;
const pollMs = boundedInt(process.env.KEY_JOB_POLL_MS, 1000, 100, 30000);
const batchSize = boundedInt(process.env.KEY_JOB_BATCH_SIZE, 10, 1, 50);
const leaseSeconds = boundedInt(process.env.KEY_JOB_LEASE_SECONDS, 60, 10, 900);
const concurrency = boundedInt(process.env.KEY_JOB_CONCURRENCY, 4, 1, 20);
const maxBackoffMs = boundedInt(process.env.KEY_JOB_MAX_BACKOFF_MS, 15 * 60 * 1000, 1000, 24 * 60 * 60 * 1000);
const attachmentRecoveryIntervalMs = boundedInt(process.env.KEY_ATTACHMENT_RECOVERY_INTERVAL_MS, 60000, 5000, 300000);
const attachmentScanStaleAfterSeconds = boundedInt(process.env.KEY_ATTACHMENT_SCAN_STALE_AFTER_SECONDS, 900, 60, 86400);
const catalogRetentionIntervalMs = 60 * 1000;

function boundedInt(raw, fallback, min, max) {
  const value = raw == null || raw === '' ? fallback : Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error('invalid_worker_configuration');
  return value;
}

function retryDelayMs(attempt) {
  const base = Math.min(maxBackoffMs, 1000 * (2 ** Math.min(attempt - 1, 16)));
  return Math.max(500, Math.floor(base * (0.75 + Math.random() * 0.5)));
}

function permanentFailure(code) {
  const error = new Error(code);
  error.permanent = true;
  error.code = code;
  return error;
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true },
  max: Math.max(2, concurrency + 2),
  application_name: 'key-os-background-worker'
});
registerPoolErrorHandler(pool);
const repository = createBackgroundJobRepository(pool);
const attachmentScanRecovery = createAttachmentScanRecovery(pool);
let nextAttachmentRecoveryAt = 0;
let nextCatalogRetentionAt = 0;
const handlers = new Map([
  ['system.noop.v1', { async handle() { return; } }],
  ['calendar.meeting_reminder.v1', { handle: createMeetingReminderHandler(pool) }]
]);
let stopping = false;
const active = new Set();

async function execute(job) {
  const registered = handlers.get(job.job_type);
  if (!registered) {
    await repository.fail({
      jobId: job.id, workerId, errorCode: 'unknown_job_handler', retryAt: null
    });
    return;
  }
  if (job.payload_version !== 1) {
    await repository.fail({
      jobId: job.id, workerId, errorCode: 'unsupported_payload_version', retryAt: null
    });
    return;
  }

  let heartbeatBusy = false;
  const heartbeat = setInterval(async () => {
    if (heartbeatBusy) return;
    heartbeatBusy = true;
    try {
      const owned = await repository.heartbeat({ jobId: job.id, workerId, leaseSeconds });
      if (!owned) clearInterval(heartbeat);
    } catch {
      // If the database is temporarily unavailable, do not claim lease ownership.
      // Completion is still guarded by the repository's lease-owner check.
    } finally { heartbeatBusy = false; }
  }, Math.max(3000, Math.floor(leaseSeconds * 1000 / 3)));
  heartbeat.unref?.();

  try {
    const outcome = await registered.handle(job.payload, {
      jobId: job.id,
      workerId,
      idempotencyKey: job.idempotency_key,
      correlationId: job.correlation_id,
      attempt: job.attempts,
      attemptNumber: job.attempts
    });
    // Specialized handlers may atomically complete their queue job together with
    // their domain aggregate. They must opt in only after that transaction commits.
    if (outcome?.queueJobCompleted !== true) {
      const completed = await repository.complete({ jobId: job.id, workerId });
      if (!completed) {
        // Lease was lost. Another worker may be executing this job; never overwrite it.
        process.stderr.write(JSON.stringify({ event: 'job_lease_lost_before_completion', jobId: job.id }) + '\\n');
      }
    }
  } catch (error) {
    const code = typeof error?.code === 'string' && /^[a-z][a-z0-9_.-]{0,119}$/.test(error.code)
      ? error.code : 'handler_error';
    const retryAt = error?.permanent
      ? null
      : new Date(Date.now() + retryDelayMs(job.attempts));
    await repository.fail({ jobId: job.id, workerId, errorCode: code, retryAt });
  } finally {
    clearInterval(heartbeat);
  }
}

async function run() {
  process.stdout.write(JSON.stringify({ event: 'worker_started', workerId, concurrency }) + '\\n');
  while (!stopping) {
    try {
      await repository.recoverExpiredLeases({ limit: 100 });
      if (Date.now() >= nextCatalogRetentionAt) {
        nextCatalogRetentionAt = Date.now() + catalogRetentionIntervalMs;
        try {
          const pruned = await pool.query('SELECT redacted_count,deleted_count FROM public.key_catalog_command_prune()');
          const redacted = Number(pruned.rows[0]?.redacted_count || 0);
          const deleted = Number(pruned.rows[0]?.deleted_count || 0);
          if (redacted || deleted) {
            process.stdout.write(JSON.stringify({ event: 'catalog_replay_retention_pruned', redacted, deleted }) + '\\n');
          }
        } catch {
          process.stderr.write(JSON.stringify({ event: 'catalog_replay_retention_prune_failed' }) + '\\n');
        }
      }
      if (Date.now() >= nextAttachmentRecoveryAt) {
        const recovered = await attachmentScanRecovery.recoverStaleScans({
          limit: 50, staleAfterSeconds: attachmentScanStaleAfterSeconds
        });
        nextAttachmentRecoveryAt = Date.now() + attachmentRecoveryIntervalMs;
        if (recovered.recovered > 0) {
          process.stdout.write(JSON.stringify({ event: 'attachment_scans_recovered', count: recovered.recovered }) + '\\n');
        }
      }
      while (!stopping && active.size < concurrency) {
        const jobs = await repository.claim({
          workerId, limit: Math.min(batchSize, concurrency - active.size), leaseSeconds
        });
        if (!jobs.length) break;
        for (const job of jobs) {
          const task = execute(job)
            .catch(() => {
              // Avoid logging exception messages because they may contain provider data.
              process.stderr.write(JSON.stringify({ event: 'job_execution_failed_unhandled', jobId: job.id }) + '\\n');
            })
            .finally(() => active.delete(task));
          active.add(task);
        }
      }
      if (!active.size) await sleep(pollMs);
      else await Promise.race([sleep(Math.min(pollMs, 1000)), ...active]);
    } catch {
      process.stderr.write(JSON.stringify({ event: 'worker_poll_failed' }) + '\\n');
      await sleep(Math.min(pollMs * 2, 30000));
    }
  }
  await Promise.allSettled([...active]);
}

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  process.stdout.write(JSON.stringify({ event: 'worker_shutdown', signal, workerId }) + '\\n');
}

process.on('SIGTERM', () => { void shutdown('SIGTERM'); });
process.on('SIGINT', () => { void shutdown('SIGINT'); });

try {
  await run();
} finally {
  await pool.end();
}
