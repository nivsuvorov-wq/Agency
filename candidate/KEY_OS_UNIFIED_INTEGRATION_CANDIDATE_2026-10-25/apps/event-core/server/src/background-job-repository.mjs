const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const JOB_TYPE = /^[a-z][a-z0-9_.-]{1,119}$/;
const WORKER_ID = /^[a-zA-Z0-9_.:-]{1,120}$/;
const ERROR_CODE = /^[a-z][a-z0-9_.-]{0,119}$/;

function invalid(code) { const e = new Error(code); e.code = code; return e; }
function assertText(value, pattern, code) {
  if (typeof value !== 'string' || !pattern.test(value)) throw invalid(code);
  return value;
}
function assertJsonObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid('invalid_job_payload');
  const encoded = JSON.stringify(value);
  if (Buffer.byteLength(encoded, 'utf8') > 32768) throw invalid('job_payload_too_large');
  return encoded;
}
function assertPositiveInt(value, min, max, code) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw invalid(code);
  return value;
}
function assertDate(value, code) {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) throw invalid(code);
  return d.toISOString();
}
function safeErrorCode(value) {
  return typeof value === 'string' && ERROR_CODE.test(value) ? value : 'handler_error';
}

export function createBackgroundJobRepository(pool) {
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('postgres_pool_required');

  return {
    async enqueue({ jobType, payload = {}, payloadVersion = 1, priority = 0, runAt = new Date(), maxAttempts = 5, idempotencyKey, correlationId = null, queryable = pool }) {
      assertText(jobType, JOB_TYPE, 'invalid_job_type');
      assertText(idempotencyKey, /^[\s\S]{1,200}$/, 'invalid_idempotency_key');
      const body = assertJsonObject(payload);
      assertPositiveInt(payloadVersion, 1, 1000, 'invalid_payload_version');
      assertPositiveInt(priority, -100, 100, 'invalid_priority');
      assertPositiveInt(maxAttempts, 1, 25, 'invalid_max_attempts');
      const scheduledAt = assertDate(runAt, 'invalid_run_at');
      if (correlationId !== null && !JOB_ID.test(correlationId)) throw invalid('invalid_correlation_id');

      if (!queryable || typeof queryable.query !== 'function') throw new TypeError('job_enqueue_queryable_required');
      const result = await queryable.query(
        `INSERT INTO key_background_jobs
          (job_type,payload,payload_version,priority,run_at,max_attempts,idempotency_key,correlation_id)
         VALUES ($1,$2::jsonb,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (job_type,idempotency_key) DO NOTHING
         RETURNING id,job_type,payload,payload_version,status,priority,run_at,attempts,max_attempts,idempotency_key`,
        [jobType, body, payloadVersion, priority, scheduledAt, maxAttempts, idempotencyKey, correlationId]
      );
      if (result.rowCount) return { created: true, job: result.rows[0] };
      const prior = await queryable.query(
        `SELECT id,job_type,payload,payload_version,status,priority,run_at,attempts,max_attempts,idempotency_key,
                (payload = $3::jsonb) AS same_payload
         FROM key_background_jobs WHERE job_type=$1 AND idempotency_key=$2`,
        [jobType, idempotencyKey, body]
      );
      const row = prior.rows[0];
      if (!row || row.payload_version !== payloadVersion || row.same_payload !== true) {
        throw invalid('job_idempotency_conflict');
      }
      return { created: false, job: row };
    },

    async claim({ workerId, limit = 10, leaseSeconds = 60 }) {
      assertText(workerId, WORKER_ID, 'invalid_worker_id');
      assertPositiveInt(limit, 1, 50, 'invalid_claim_limit');
      assertPositiveInt(leaseSeconds, 10, 900, 'invalid_lease_seconds');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await client.query(
          `WITH candidates AS (
             SELECT id FROM key_background_jobs
             WHERE status IN ('queued','retry_wait') AND run_at <= now()
             ORDER BY priority DESC, run_at ASC, created_at ASC
             LIMIT $1
             FOR UPDATE SKIP LOCKED
           )
           UPDATE key_background_jobs j
           SET status='running', locked_by=$2,
               locked_until=now() + ($3::int * interval '1 second'),
               heartbeat_at=now(), started_at=COALESCE(started_at,now()),
               attempts=attempts+1
           FROM candidates c WHERE j.id=c.id
           RETURNING j.id,j.job_type,j.payload,j.payload_version,j.attempts,j.max_attempts,
                     j.idempotency_key,j.correlation_id,j.locked_until`,
          [limit, workerId, leaseSeconds]
        );
        for (const job of result.rows) {
          await client.query(
            `INSERT INTO key_background_job_attempts(job_id,attempt_number,worker_id)
             VALUES($1,$2,$3)`,
            [job.id, job.attempts, workerId]
          );
        }
        await client.query('COMMIT');
        return result.rows;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally { client.release(); }
    },

    async heartbeat({ jobId, workerId, leaseSeconds = 60 }) {
      assertText(jobId, JOB_ID, 'invalid_job_id');
      assertText(workerId, WORKER_ID, 'invalid_worker_id');
      assertPositiveInt(leaseSeconds, 10, 900, 'invalid_lease_seconds');
      const r = await pool.query(
        `UPDATE key_background_jobs SET heartbeat_at=now(),
           locked_until=now()+($3::int * interval '1 second')
         WHERE id=$1 AND status='running' AND locked_by=$2 AND locked_until > now()
         RETURNING id`,
        [jobId, workerId, leaseSeconds]
      );
      return r.rowCount === 1;
    },

    async complete({ jobId, workerId }) {
      assertText(jobId, JOB_ID, 'invalid_job_id');
      assertText(workerId, WORKER_ID, 'invalid_worker_id');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const updated = await client.query(
          `UPDATE key_background_jobs SET status='succeeded',locked_by=NULL,locked_until=NULL,
             heartbeat_at=NULL,finished_at=now(),last_error_code=NULL
           WHERE id=$1 AND status='running' AND locked_by=$2 AND locked_until > now()
           RETURNING id,attempts`,
          [jobId, workerId]
        );
        if (!updated.rowCount) { await client.query('ROLLBACK'); return false; }
        await client.query(
          `UPDATE key_background_job_attempts SET finished_at=now(),outcome='succeeded',
             duration_ms=GREATEST(0,(extract(epoch from (now()-started_at))*1000)::int)
           WHERE job_id=$1 AND attempt_number=$2 AND worker_id=$3 AND finished_at IS NULL`,
          [jobId, updated.rows[0].attempts, workerId]
        );
        await client.query('COMMIT');
        return true;
      } catch (e) { await client.query('ROLLBACK').catch(()=>{}); throw e; }
      finally { client.release(); }
    },

    async fail({ jobId, workerId, errorCode, retryAt = null }) {
      assertText(jobId, JOB_ID, 'invalid_job_id');
      assertText(workerId, WORKER_ID, 'invalid_worker_id');
      const code = safeErrorCode(errorCode);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const selected = await client.query(
          `SELECT attempts,max_attempts FROM key_background_jobs
           WHERE id=$1 AND status='running' AND locked_by=$2 AND locked_until > now()
           FOR UPDATE`, [jobId,workerId]
        );
        if (!selected.rowCount) { await client.query('ROLLBACK'); return false; }
        const { attempts, max_attempts: maxAttempts } = selected.rows[0];
        const dead = attempts >= maxAttempts || retryAt === null;
        const nextRun = dead ? null : assertDate(retryAt, 'invalid_retry_at');
        await client.query(
          `UPDATE key_background_jobs SET status=$3,run_at=COALESCE($4,run_at),
             locked_by=NULL,locked_until=NULL,heartbeat_at=NULL,
             finished_at=CASE WHEN $3='dead' THEN now() ELSE NULL END,last_error_code=$5
           WHERE id=$1`,
          [jobId,workerId,dead?'dead':'retry_wait',nextRun,code]
        );
        await client.query(
          `UPDATE key_background_job_attempts SET finished_at=now(),outcome=$4,error_code=$5,
             duration_ms=GREATEST(0,(extract(epoch from (now()-started_at))*1000)::int)
           WHERE job_id=$1 AND attempt_number=$2 AND worker_id=$3 AND finished_at IS NULL`,
          [jobId,attempts,workerId,dead?'dead':'retry',code]
        );
        await client.query('COMMIT');
        return { retry: !dead, dead };
      } catch (e) { await client.query('ROLLBACK').catch(()=>{}); throw e; }
      finally { client.release(); }
    },

    async recoverExpiredLeases({ limit = 100 }) {
      assertPositiveInt(limit, 1, 500, 'invalid_recovery_limit');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const expired = await client.query(
          `SELECT id,attempts,max_attempts FROM key_background_jobs
           WHERE status='running' AND locked_until <= now()
           ORDER BY locked_until ASC LIMIT $1 FOR UPDATE SKIP LOCKED`, [limit]
        );
        for (const job of expired.rows) {
          const dead = job.attempts >= job.max_attempts;
          await client.query(
            `UPDATE key_background_jobs SET status=$2,run_at=CASE WHEN $2='queued' THEN now() ELSE run_at END,
               locked_by=NULL,locked_until=NULL,heartbeat_at=NULL,
               finished_at=CASE WHEN $2='dead' THEN now() ELSE NULL END,
               last_error_code='worker_lease_expired' WHERE id=$1`,
            [job.id,dead?'dead':'queued']
          );
          await client.query(
            `UPDATE key_background_job_attempts SET finished_at=now(),outcome='lease_expired',
               error_code='worker_lease_expired'
             WHERE job_id=$1 AND attempt_number=$2 AND finished_at IS NULL`,
            [job.id,job.attempts]
          );
        }
        await client.query('COMMIT');
        return expired.rowCount;
      } catch(e) { await client.query('ROLLBACK').catch(()=>{}); throw e; }
      finally { client.release(); }
    },

    async cancel({ jobId }) {
      assertText(jobId, JOB_ID, 'invalid_job_id');
      const r = await pool.query(
        `UPDATE key_background_jobs SET status='cancelled',locked_by=NULL,locked_until=NULL,
           heartbeat_at=NULL,finished_at=now()
         WHERE id=$1 AND status IN ('queued','retry_wait','dead') RETURNING id`, [jobId]
      );
      return r.rowCount === 1;
    }
  };
}
