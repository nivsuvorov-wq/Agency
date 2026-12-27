import { createHash } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });
const notFound = () => Object.assign(new Error('not_found'), { code: 'not_found', status: 404 });
const conflict = code => Object.assign(new Error(code), { code, status: 409 });

function validateManager(principal) {
  if (!principal || principal.active !== true || principal.role !== 'manager' || principal.authMethod !== 'server-session' || !UUID.test(principal.userId || '') || !/^[a-f0-9]{64}$/i.test(principal.sessionIdHash || '')) throw denied();
}
function validateRequestId(value) {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw Object.assign(new Error('invalid_request_id'), { code: 'invalid_request_id', status: 400 });
  }
  return value.trim();
}
function commandHash(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}
function idempotencyLock(actorId, requestId) {
  return 'contact-identity-command:' + createHash('sha256').update(actorId + ':' + requestId).digest('hex');
}
async function assertActiveManager(client, actorId) {
  const result = await client.query(
    'SELECT id,role,active FROM key_users WHERE id=$1::uuid FOR SHARE',
    [actorId]
  );
  if (!result.rowCount || result.rows[0].role !== 'manager' || result.rows[0].active !== true) throw denied();
}


async function withTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export function createContactIdentityReviewRepository(pool) {
  if (!pool || typeof pool.query !== 'function' || typeof pool.connect !== 'function') {
    throw new TypeError('transaction_capable_pool_required');
  }

  return Object.freeze({
    async listOpenCases(principal, { limit = 50 } = {}) {
      validateManager(principal);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw denied();
      return withTransaction(pool, async client => {
        await assertActiveManager(client, principal.userId);
        const cases = await client.query(
        `SELECT id AS case_id,lead_id,provisional_contact_id,match_summary,created_at
           FROM key_contact_identity_review_cases
          WHERE status='open'
          ORDER BY created_at,id
          LIMIT $1`,
        [limit]
      );
      if (!cases.rowCount) return [];
      const caseIds = cases.rows.map(row => row.case_id);
      const participants = await client.query(
        `WITH participants AS (
           SELECT r.id AS review_case_id,r.provisional_contact_id AS contact_id,
                  true AS is_provisional,ARRAY[]::text[] AS matched_kinds
             FROM key_contact_identity_review_cases r
            WHERE r.id=ANY($1::uuid[])
           UNION ALL
           SELECT c.review_case_id,c.candidate_contact_id,false,c.matched_kinds
             FROM key_contact_identity_review_candidates c
            WHERE c.review_case_id=ANY($1::uuid[])
         ), canonical AS (
           SELECT p.review_case_id,p.contact_id,p.is_provisional,p.matched_kinds,roots.root_id
             FROM participants p
             JOIN key_contact_identity_roots roots ON roots.id=p.contact_id
         )
         SELECT canonical.review_case_id,canonical.contact_id,canonical.root_id AS canonical_contact_id,
                canonical.is_provisional,canonical.matched_kinds,
                contact.name,
                COALESCE(phone.display_values,'{}'::text[]) AS phones,
                COALESCE(email.display_values,'{}'::text[]) AS emails
           FROM canonical
           JOIN key_contacts contact ON contact.id=canonical.contact_id
           LEFT JOIN LATERAL (
             SELECT array_agg(display_value ORDER BY is_primary DESC,created_at,id) AS display_values
               FROM key_contact_points WHERE contact_id=canonical.contact_id AND kind='phone'
           ) phone ON true
           LEFT JOIN LATERAL (
             SELECT array_agg(display_value ORDER BY is_primary DESC,created_at,id) AS display_values
               FROM key_contact_points WHERE contact_id=canonical.contact_id AND kind='email'
           ) email ON true
          ORDER BY canonical.review_case_id,canonical.is_provisional DESC,canonical.contact_id`,
        [caseIds]
      );
      const byId = new Map(cases.rows.map(row => [row.case_id, {
        caseId: row.case_id,
        leadId: row.lead_id,
        matchSummary: row.match_summary,
        createdAt: row.created_at,
        participants: []
      }]));
      for (const row of participants.rows) {
        const item = byId.get(row.review_case_id);
        if (!item) continue;
        item.participants.push({
          contactId: row.contact_id,
          canonicalContactId: row.canonical_contact_id,
          provisional: row.is_provisional === true,
          matchedKinds: row.matched_kinds || [],
          name: row.name || '',
          phones: row.phones || [],
          emails: row.emails || [],
          phone: row.phones?.[0] || '',
          email: row.emails?.[0] || ''
        });
      }
        return [...byId.values()];
      });
    },

    async listActiveMerges(principal, { limit = 50 } = {}) {
      validateManager(principal);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw denied();
      return withTransaction(pool, async client => {
        await assertActiveManager(client, principal.userId);
        const result = await client.query(
        `SELECT merged.id AS merge_event_id,merged.review_case_id,merged.source_contact_id,
                merged.target_contact_id,merged.created_at,
                source.name AS source_name,target.name AS target_name,
                COALESCE(source_points.phones,'{}'::text[]) AS source_phones,
                COALESCE(source_points.emails,'{}'::text[]) AS source_emails,
                COALESCE(target_points.phones,'{}'::text[]) AS target_phones,
                COALESCE(target_points.emails,'{}'::text[]) AS target_emails
           FROM key_contact_merge_events merged
           JOIN key_contacts source ON source.id=merged.source_contact_id
           JOIN key_contacts target ON target.id=merged.target_contact_id
           LEFT JOIN LATERAL (
             SELECT array_agg(display_value ORDER BY is_primary DESC,created_at,id) FILTER (WHERE kind='phone') AS phones,
                    array_agg(display_value ORDER BY is_primary DESC,created_at,id) FILTER (WHERE kind='email') AS emails
               FROM key_contact_points WHERE contact_id=source.id
           ) source_points ON true
           LEFT JOIN LATERAL (
             SELECT array_agg(display_value ORDER BY is_primary DESC,created_at,id) FILTER (WHERE kind='phone') AS phones,
                    array_agg(display_value ORDER BY is_primary DESC,created_at,id) FILTER (WHERE kind='email') AS emails
               FROM key_contact_points WHERE contact_id=target.id
           ) target_points ON true
          WHERE merged.action='merged' AND source.active_merge_event_id=merged.id
          ORDER BY merged.created_at DESC,merged.id DESC
          LIMIT $1`,
        [limit]
      );
        return result.rows.map(row => ({
        mergeEventId: row.merge_event_id,
        reviewCaseId: row.review_case_id,
        sourceContact: { id: row.source_contact_id, name: row.source_name || '', phones: row.source_phones || [], emails: row.source_emails || [], phone: row.source_phones?.[0] || '', email: row.source_emails?.[0] || '' },
        targetContact: { id: row.target_contact_id, name: row.target_name || '', phones: row.target_phones || [], emails: row.target_emails || [], phone: row.target_phones?.[0] || '', email: row.target_emails?.[0] || '' },
        createdAt: row.created_at
        }));
      });
    },

    async mergeReviewCase(principal, command) {
      validateManager(principal);
      const actorId = principal.userId;
      const reviewCaseId = command?.reviewCaseId;
      const survivorContactId = command?.survivorContactId;
      const requestId = validateRequestId(command?.requestId);
      if (!UUID.test(reviewCaseId || '') || !UUID.test(survivorContactId || '')) throw denied();
      const requestHash = commandHash({ action: 'merge', reviewCaseId, survivorContactId });
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [idempotencyLock(actorId, requestId)]);
        await assertActiveManager(client, actorId);
        const prior = await client.query(
          `SELECT id,action,request_hash FROM key_contact_merge_events
            WHERE actor_id=$1::uuid AND request_id=$2 ORDER BY created_at,id FOR UPDATE`,
          [actorId, requestId]
        );
        if (prior.rowCount) {
          if (prior.rows.some(row => row.action !== 'merged' || row.request_hash.trim() !== requestHash)) {
            throw conflict('contact_identity_idempotency_conflict');
          }
          await client.query('COMMIT');
          return { duplicate: true, reviewCaseId, survivorContactId, mergeEventIds: prior.rows.map(row => row.id) };
        }

        const review = await client.query(
          `SELECT id,provisional_contact_id,status
             FROM key_contact_identity_review_cases
            WHERE id=$1::uuid FOR UPDATE`,
          [reviewCaseId]
        );
        if (!review.rowCount) throw notFound();
        if (review.rows[0].status !== 'open') throw conflict('contact_identity_review_not_open');

        const participantRows = await client.query(
          `WITH participants AS (
             SELECT provisional_contact_id AS contact_id
               FROM key_contact_identity_review_cases WHERE id=$1::uuid
             UNION
             SELECT candidate_contact_id
               FROM key_contact_identity_review_candidates WHERE review_case_id=$1::uuid
           )
           SELECT DISTINCT roots.root_id AS contact_id
             FROM participants
             JOIN key_contact_identity_roots roots ON roots.id=participants.contact_id
            ORDER BY roots.root_id`,
          [reviewCaseId]
        );
        const participantIds = participantRows.rows.map(row => row.contact_id);
        if (participantIds.length < 2 || !participantIds.includes(survivorContactId)) {
          throw conflict('contact_identity_survivor_not_in_review_case');
        }
        const locked = await client.query(
          'SELECT id,merged_into_contact_id FROM key_contacts WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
          [participantIds]
        );
        if (locked.rowCount !== participantIds.length || locked.rows.some(row => row.merged_into_contact_id !== null)) {
          throw conflict('contact_identity_participant_changed');
        }

        const mergeEventIds = [];
        for (const sourceContactId of participantIds.filter(id => id !== survivorContactId)) {
          const event = await client.query(
            `INSERT INTO key_contact_merge_events
               (source_contact_id,target_contact_id,actor_id,action,request_id,request_hash,review_case_id)
             VALUES ($1::uuid,$2::uuid,$3::uuid,'merged',$4,$5,$6::uuid)
             RETURNING id`,
            [sourceContactId, survivorContactId, actorId, requestId, requestHash, reviewCaseId]
          );
          const mergeEventId = event.rows[0].id;
          const changed = await client.query(
            `UPDATE key_contacts
                SET merged_into_contact_id=$2::uuid,merged_at=now(),merged_by=$3::uuid,
                    active_merge_event_id=$4::uuid,updated_at=now()
              WHERE id=$1::uuid AND merged_into_contact_id IS NULL
              RETURNING id`,
            [sourceContactId, survivorContactId, actorId, mergeEventId]
          );
          if (!changed.rowCount) throw conflict('contact_identity_participant_changed');
          await client.query(
            `INSERT INTO key_audit_events
               (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
             VALUES ($1::uuid,'contact.identity.merged','contact_identity_merge',$2::uuid,
                     '{}'::jsonb,$3::jsonb,$4,now())`,
            [actorId, mergeEventId, JSON.stringify({
              reviewCaseId, sourceContactId, targetContactId: survivorContactId
            }), requestId]
          );
          mergeEventIds.push(mergeEventId);
        }
        await client.query(
          `UPDATE key_contact_identity_review_cases
              SET status='merged',resolved_by=$2::uuid,resolved_at=now(),
                  resolution_request_id=$3,survivor_contact_id=$4::uuid,merge_event_id=$5::uuid
            WHERE id=$1::uuid`,
          [reviewCaseId, actorId, requestId, survivorContactId, mergeEventIds[0]]
        );
        await client.query('COMMIT');
        return { duplicate: false, reviewCaseId, survivorContactId, mergeEventIds };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },

    async unmergeContact(principal, command) {
      validateManager(principal);
      const actorId = principal.userId;
      const mergeEventId = command?.mergeEventId;
      const requestId = validateRequestId(command?.requestId);
      if (!UUID.test(mergeEventId || '')) throw denied();
      const requestHash = commandHash({ action: 'unmerge', mergeEventId });
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [idempotencyLock(actorId, requestId)]);
        await assertActiveManager(client, actorId);
        const prior = await client.query(
          `SELECT id,action,request_hash FROM key_contact_merge_events
            WHERE actor_id=$1::uuid AND request_id=$2 ORDER BY created_at,id FOR UPDATE`,
          [actorId, requestId]
        );
        if (prior.rowCount) {
          if (prior.rows.some(row => row.action !== 'unmerged' || row.request_hash.trim() !== requestHash)) {
            throw conflict('contact_identity_idempotency_conflict');
          }
          await client.query('COMMIT');
          return { duplicate: true, mergeEventId, unmergeEventIds: prior.rows.map(row => row.id) };
        }

        const original = await client.query(
          `SELECT id,review_case_id,source_contact_id,target_contact_id,action
             FROM key_contact_merge_events
            WHERE id=$1::uuid AND action='merged' FOR UPDATE`,
          [mergeEventId]
        );
        if (!original.rowCount) throw notFound();
        const merge = original.rows[0];
        // Serialize all reversals belonging to one review case. Without this row lock,
        // two concurrent unmerges can each observe the other's still-active alias and
        // leave a fully reversed case incorrectly marked as merged.
        const reviewCase = await client.query(
          'SELECT id,status FROM key_contact_identity_review_cases WHERE id=$1::uuid FOR UPDATE',
          [merge.review_case_id]
        );
        if (!reviewCase.rowCount || reviewCase.rows[0].status !== 'merged') {
          throw conflict('contact_identity_merge_not_active');
        }
        const source = await client.query(
          `SELECT id FROM key_contacts
            WHERE id=$1::uuid AND merged_into_contact_id=$2::uuid
              AND active_merge_event_id=$3::uuid FOR UPDATE`,
          [merge.source_contact_id, merge.target_contact_id, merge.id]
        );
        if (!source.rowCount) throw conflict('contact_identity_merge_not_active');

        const reversal = await client.query(
          `INSERT INTO key_contact_merge_events
             (source_contact_id,target_contact_id,actor_id,action,request_id,request_hash,
              reverses_event_id,review_case_id)
           VALUES ($1::uuid,$2::uuid,$3::uuid,'unmerged',$4,$5,$6::uuid,$7::uuid)
           RETURNING id`,
          [merge.source_contact_id, merge.target_contact_id, actorId, requestId, requestHash, merge.id, merge.review_case_id]
        );
        const changed = await client.query(
          `UPDATE key_contacts
              SET merged_into_contact_id=NULL,merged_at=NULL,merged_by=NULL,active_merge_event_id=NULL,updated_at=now()
            WHERE id=$1::uuid AND active_merge_event_id=$2::uuid
            RETURNING id`,
          [merge.source_contact_id, merge.id]
        );
        if (!changed.rowCount) throw conflict('contact_identity_merge_not_active');
        await client.query(
          `INSERT INTO key_audit_events
             (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
           VALUES ($1::uuid,'contact.identity.unmerged','contact_identity_merge',$2::uuid,
                   '{}'::jsonb,$3::jsonb,$4,now())`,
          [actorId, reversal.rows[0].id, JSON.stringify({
            reviewCaseId: merge.review_case_id,
            sourceContactId: merge.source_contact_id,
            targetContactId: merge.target_contact_id,
            reversesEventId: merge.id
          }), requestId]
        );

        const remaining = await client.query(
          `SELECT count(*)::int AS count
             FROM key_contact_merge_events merged
             JOIN key_contacts source ON source.id=merged.source_contact_id
            WHERE merged.review_case_id=$1::uuid AND merged.action='merged'
              AND source.active_merge_event_id=merged.id`,
          [merge.review_case_id]
        );
        if (Number(remaining.rows[0]?.count || 0) === 0) {
          await client.query(
            `UPDATE key_contact_identity_review_cases
                SET status='open',resolved_by=NULL,resolved_at=NULL,resolution_request_id=NULL,
                    survivor_contact_id=NULL,merge_event_id=NULL
              WHERE id=$1::uuid AND status='merged'`,
            [merge.review_case_id]
          );
        }
        await client.query('COMMIT');
        return { duplicate: false, mergeEventId, unmergeEventId: reversal.rows[0].id, reviewCaseReopened: Number(remaining.rows[0]?.count || 0) === 0 };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  });
}
