import { createHash } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const invalid = (field) => Object.assign(new Error('invalid_' + field), { code: 'KEY_CONTACT_INTAKE_VALIDATION_ERROR', status: 400 });
const conflict = (code) => Object.assign(new Error(code), { code, status: 409 });

function uuid(value, field) {
  if (typeof value !== 'string' || !UUID.test(value)) throw invalid(field);
  return value.toLowerCase();
}
function requiredText(value, field, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw invalid(field);
  return value.trim();
}
function optionalText(value, field, max) {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > max) throw invalid(field);
  return value.trim();
}
function timestamp(value) {
  const parsed = new Date(value);
  if (!value || Number.isNaN(parsed.getTime())) throw invalid('received_at');
  return parsed.toISOString();
}
function normalizedKey(normalizer, value, field, max) {
  const result = normalizer(value);
  if (result == null || result === '') return '';
  if (typeof result !== 'string' || !result.trim() || result.trim().length > max) {
    throw invalid('normalized_' + field);
  }
  return result.trim();
}
function opaqueLockKey(kind, value) {
  return 'contact-identity:' + createHash('sha256').update(kind + ':' + value).digest('hex');
}
function submissionLockKey(provider, submissionId) {
  return 'contact-submission:' + createHash('sha256').update(provider + ':' + submissionId).digest('hex');
}

export function createContactIdentityReviewRepository(pool, { normalizePhone, normalizeEmail } = {}) {
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
  if (typeof normalizePhone !== 'function' || typeof normalizeEmail !== 'function') {
    throw new TypeError('explicit_contact_identity_normalizers_required');
  }

  return Object.freeze({
    async acceptLead(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('command');
      const leadId = uuid(input.leadId, 'lead_id');
      const provider = requiredText(input.provider, 'provider', 100);
      const submissionId = requiredText(input.submissionId, 'submission_id', 200);
      const receivedAt = timestamp(input.receivedAt);
      if (!input.contact || typeof input.contact !== 'object' || Array.isArray(input.contact)) throw invalid('contact');
      const name = optionalText(input.contact.name, 'contact_name', 200);
      const phone = optionalText(input.contact?.phone, 'contact_phone', 50);
      const email = optionalText(input.contact.email, 'contact_email', 320);
      if (!name && !phone && !email) throw invalid('contact_identity');
      const phoneKey = phone ? normalizedKey(normalizePhone, phone, 'phone', 100) : '';
      const emailKey = email ? normalizedKey(normalizeEmail, email, 'email', 320) : '';
      if (phone && !phoneKey) throw invalid('phone_normalization');
      if (email && !emailKey) throw invalid('email_normalization');

      const identityLocks = [];
      if (phoneKey) identityLocks.push(opaqueLockKey('phone', phoneKey));
      if (emailKey) identityLocks.push(opaqueLockKey('email', emailKey));
      identityLocks.sort();

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [submissionLockKey(provider, submissionId)]
        );
        const prior = await client.query(
          `SELECT l.lead_id, l.contact_id, c.name
           FROM key_leads l
           JOIN key_contacts c ON c.id = l.contact_id
           WHERE l.provider=$1 AND l.submission_id=$2`,
          [provider, submissionId]
        );
        if (prior.rowCount) {
          const existingPoints = await client.query(
            'SELECT kind, normalized_value FROM key_contact_points WHERE contact_id=$1::uuid ORDER BY kind',
            [prior.rows[0].contact_id]
          );
          const existing = new Map(existingPoints.rows.map((point) => [point.kind, point.normalized_value]));
          const incoming = new Map();
          if (phoneKey) incoming.set('phone', phoneKey);
          if (emailKey) incoming.set('email', emailKey);
          const samePoints = existing.size === incoming.size &&
            [...incoming].every(([kind, value]) => existing.get(kind) === value);
          if (prior.rows[0].name !== name || !samePoints) {
            throw conflict('KEY_CONTACT_INTAKE_IDEMPOTENCY_CONFLICT');
          }
          const priorCase = await client.query(
            'SELECT id FROM key_contact_identity_review_cases WHERE lead_id=$1::uuid',
            [prior.rows[0].lead_id]
          );
          await client.query('COMMIT');
          return {
            duplicate: true,
            leadId: prior.rows[0].lead_id,
            reviewCaseId: priorCase.rows[0]?.id ?? null,
            reviewRequired: priorCase.rowCount > 0
          };
        }

        for (const lockKey of identityLocks) {
          await client.query(
            'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
            [lockKey]
          );
        }

        const matches = await client.query(
          `SELECT contact_id,
                  array_agg(DISTINCT kind ORDER BY kind) AS matched_kinds
           FROM key_contact_points
           WHERE ($1 <> '' AND kind='phone' AND normalized_value=$1)
              OR ($2 <> '' AND kind='email' AND normalized_value=$2)
           GROUP BY contact_id
           ORDER BY contact_id`,
          [phoneKey, emailKey]
        );

        const insertedContact = await client.query(
          'INSERT INTO key_contacts (name) VALUES ($1) RETURNING id',
          [name]
        );
        const contactId = insertedContact.rows[0].id;

        if (phoneKey) {
          await client.query(
            `INSERT INTO key_contact_points (contact_id, kind, display_value, normalized_value)
             VALUES ($1::uuid, 'phone', $2, $3)`,
            [contactId, phone, phoneKey]
          );
        }
        if (emailKey) {
          await client.query(
            `INSERT INTO key_contact_points (contact_id, kind, display_value, normalized_value)
             VALUES ($1::uuid, 'email', $2, $3)`,
            [contactId, email, emailKey]
          );
        }

        const insertedLead = await client.query(
          `INSERT INTO key_leads
             (lead_id, contact_id, provider, submission_id, received_at, raw_metadata)
           VALUES ($1::uuid, $2::uuid, $3, $4, $5, '{}'::jsonb)
           RETURNING lead_id`,
          [leadId, contactId, provider, submissionId, receivedAt]
        );

        let reviewCaseId = null;
        if (matches.rowCount) {
          const phoneMatches = matches.rows.filter((row) => row.matched_kinds.includes('phone')).length;
          const emailMatches = matches.rows.filter((row) => row.matched_kinds.includes('email')).length;
          const summary = { phoneMatches, emailMatches, candidateCount: matches.rowCount };
          const reviewCase = await client.query(
            `INSERT INTO key_contact_identity_review_cases
               (lead_id, provisional_contact_id, match_summary)
             VALUES ($1::uuid, $2::uuid, $3::jsonb)
             RETURNING id`,
            [leadId, contactId, JSON.stringify(summary)]
          );
          reviewCaseId = reviewCase.rows[0].id;
          for (const candidate of matches.rows) {
            await client.query(
              `INSERT INTO key_contact_identity_review_candidates
                 (review_case_id, candidate_contact_id, matched_kinds)
               VALUES ($1::uuid, $2::uuid, $3::text[])`,
              [reviewCaseId, candidate.contact_id, candidate.matched_kinds]
            );
          }
        }

        await client.query('COMMIT');
        return {
          duplicate: false,
          leadId: insertedLead.rows[0].lead_id,
          reviewCaseId,
          reviewRequired: matches.rowCount > 0,
          candidateCount: matches.rowCount
        };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  });
}