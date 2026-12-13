import { randomUUID } from 'node:crypto';
import { createBackgroundJobRepository } from './background-job-repository.mjs';

const JOB_TYPE = /^[a-z][a-z0-9_.-]{1,119}$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KEY = /^[\s\S]{1,160}$/;

function invalid(code) { const error = new Error(code); error.code = code; return error; }
function positiveInt(value, min, max, code) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw invalid(code);
  return value;
}
function jsonObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid('invalid_schedule_payload');
  const encoded = JSON.stringify(value);
  if (Buffer.byteLength(encoded, 'utf8') > 32768) throw invalid('schedule_payload_too_large');
  return encoded;
}
function isoDate(value, code) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) throw invalid(code);
  return date.toISOString();
}

export function createJobSchedulerRepository(pool) {
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('postgres_pool_required');
  const jobs = createBackgroundJobRepository(pool);

  return {
    async create({
      name, jobType, payload = {}, payloadVersion = 1, priority = 0,
      maxAttempts = 5, intervalSeconds = null, firstRunAt = new Date(),
      idempotencyKey, createdBy = null
    }) {
      if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 160) throw invalid('invalid_schedule_name');
      if (typeof jobType !== 'string' || !JOB_TYPE.test(jobType)) throw invalid('invalid_job_type');
      if (typeof idempotencyKey !== 'string' || !KEY.test(idempotencyKey)) throw invalid('invalid_schedule_idempotency_key');
      const body = jsonObject(payload);
      positiveInt(payloadVersion, 1, 1000, 'invalid_payload_version');
      positiveInt(priority, -100, 100, 'invalid_priority');
      positiveInt(maxAttempts, 1, 25, 'invalid_max_attempts');
      if (intervalSeconds !== null) positiveInt(intervalSeconds, 60, 31536000, 'invalid_interval_seconds');
      if (createdBy !== null && !ID.test(createdBy)) throw invalid('invalid_created_by');
      const runAt = isoDate(firstRunAt, 'invalid_first_run_at');
      const result = await pool.query(
        `INSERT INTO key_job_schedules
          (name,job_type,payload,payload_version,priority,max_attempts,interval_seconds,
           next_run_at,idempotency_key,created_by)
         VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10)
         RETURNING *`,
        [name.trim(),jobType,body,payloadVersion,priority,maxAttempts,intervalSeconds,runAt,idempotencyKey,createdBy]
      );
      return result.rows[0];
    },

    async pause({ scheduleId }) {
      if (typeof scheduleId !== 'string' || !ID.test(scheduleId)) throw invalid('invalid_schedule_id');
      const result = await pool.query(
        `UPDATE key_job_schedules SET enabled=false WHERE id=$1 AND enabled=true RETURNING id`,
        [scheduleId]
      );
      return result.rowCount === 1;
    },

    async resume({ scheduleId, nextRunAt = new Date() }) {
      if (typeof scheduleId !== 'string' || !ID.test(scheduleId)) throw invalid('invalid_schedule_id');
      const runAt = isoDate(nextRunAt, 'invalid_next_run_at');
      const result = await pool.query(
        `UPDATE key_job_schedules SET enabled=true,next_run_at=$2
         WHERE id=$1 AND enabled=false AND cancelled_at IS NULL RETURNING id`,
        [scheduleId,runAt]
      );
      return result.rowCount === 1;
    },

    async cancel({ scheduleId }) {
      if (typeof scheduleId !== 'string' || !ID.test(scheduleId)) throw invalid('invalid_schedule_id');
      const result = await pool.query(
        `UPDATE key_job_schedules SET enabled=false,cancelled_at=now() WHERE id=$1 AND cancelled_at IS NULL RETURNING id`, [scheduleId]
      );
      return result.rowCount === 1;
    },

    async materializeDue({ limit = 25 } = {}) {
      positiveInt(limit, 1, 100, 'invalid_scheduler_batch_size');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const due = await client.query(
          `SELECT id,name,job_type,payload,payload_version,priority,max_attempts,
                  interval_seconds,next_run_at
           FROM key_job_schedules
           WHERE enabled=true AND next_run_at <= now()
           ORDER BY next_run_at ASC,id ASC
           LIMIT $1
           FOR UPDATE SKIP LOCKED`,
          [limit]
        );
        let enqueued = 0;
        for (const schedule of due.rows) {
          const scheduledFor = new Date(schedule.next_run_at).toISOString();
          const job = await jobs.enqueue({
            jobType: schedule.job_type,
            payload: schedule.payload,
            payloadVersion: schedule.payload_version,
            priority: schedule.priority,
            maxAttempts: schedule.max_attempts,
            runAt: scheduledFor,
            idempotencyKey: `schedule:${schedule.id}:${scheduledFor}`,
            queryable: client
          });
          await client.query(
            `INSERT INTO key_job_schedule_occurrences(schedule_id,scheduled_for,job_id)
             VALUES($1,$2,$3)
             ON CONFLICT(schedule_id,scheduled_for) DO NOTHING`,
            [schedule.id,scheduledFor,job.job.id]
          );

          if (schedule.interval_seconds === null) {
            await client.query(
              `UPDATE key_job_schedules SET enabled=false,last_enqueued_at=now(),last_job_id=$2
               WHERE id=$1`,
              [schedule.id,job.job.id]
            );
          } else {
            // Coalesce missed intervals: enqueue one occurrence, then advance to the
            // first future tick. This avoids a thundering herd after scheduler downtime.
            await client.query(
              `UPDATE key_job_schedules
               SET next_run_at = $2::timestamptz +
                   (((floor(extract(epoch FROM (now()-$2::timestamptz)) / interval_seconds)::bigint)+1)
                     * interval_seconds) * interval '1 second',
                   last_enqueued_at=now(),last_job_id=$3
               WHERE id=$1`,
              [schedule.id,scheduledFor,job.job.id]
            );
          }
          enqueued += job.created ? 1 : 0;
        }
        await client.query('COMMIT');
        return { scanned: due.rowCount, enqueued };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  };
}
