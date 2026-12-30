import { createHash } from 'node:crypto';
import {
  prepareContactIdentityIntake,
  createContactIdentityReviewCase,
  normalizeContactPhone
} from './contact-identity-intake.mjs';

// Preserve the existing repository-level normalization export for callers/tests.
export const normalizePhoneKey = normalizeContactPhone;

function providerSubmissionPayloadHash(lead) {
  return createHash('sha256').update(JSON.stringify({
    provider: lead.provider,
    submissionId: lead.submissionId,
    externalLeadId: lead.externalLeadId,
    contact: lead.contact,
    source: lead.source,
    channel: lead.channel,
    utm: lead.utm,
    hasPaidAttribution: lead.hasPaidAttribution,
    property: lead.property,
    interestType: lead.interestType,
    interest: lead.interest,
    status: lead.status
  })).digest('hex');
}

function touchFromLead(lead) {
  return {
    at: lead.receivedAt,
    source: lead.utm.source || lead.source || lead.channel,
    medium: lead.utm.medium,
    campaign: lead.utm.campaign,
    content: lead.utm.content,
    term: lead.utm.term,
    yclid: lead.utm.yclid,
    landingPage: lead.utm.landingPage
  };
}

/**
 * Server-side PostgreSQL repository for external lead ingress.
 *
 * Every distinct provider submission receives its own provisional contact and
 * lead. Identifier matches are recorded as review candidates; they never cause
 * automatic contact reuse, merge, or overwrite. Provider submission idempotency
 * is checked before contact identity intake, within the same transaction.
 */

export function createLeadRepository(pool) {
  return {
    async acceptLead(lead) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Serialize exact provider deliveries before checking their idempotency key.
        const submissionLock = 'submission:' + lead.provider + ':' + lead.submissionId;
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [submissionLock]
        );
        const priorLead = await client.query(
          `SELECT lead_id, raw_metadata->>'requestHash' AS request_hash FROM key_leads WHERE provider=$1 AND submission_id=$2`,
          [lead.provider, lead.submissionId]
        );
        const requestHash = providerSubmissionPayloadHash(lead);
        if (priorLead.rowCount) {
          if (priorLead.rows[0].request_hash && priorLead.rows[0].request_hash !== requestHash) {
            const error = new Error('provider_submission_idempotency_conflict');
            error.code = 'KEY_PROVIDER_SUBMISSION_IDEMPOTENCY_CONFLICT';
            throw error;
          }
          await client.query('COMMIT');
          return { duplicate: true, leadId: priorLead.rows[0].lead_id };
        }

        const touch = touchFromLead(lead);
        const identity = await prepareContactIdentityIntake(client, {
          name: lead.contact.name,
          phone: lead.contact.phone,
          email: lead.contact.email,
          firstTouch: touch,
          lastPaidTouch: lead.hasPaidAttribution ? touch : {}
        });

        const inserted = await client.query(
          `INSERT INTO key_leads
            (lead_id, contact_id, provider, submission_id, external_lead_id, received_at,
             source, channel, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
             yclid, landing_page, property, interest_type, interest, status, raw_metadata)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20::jsonb)
           ON CONFLICT (provider, submission_id) DO NOTHING
           RETURNING lead_id`,
          [
            lead.leadId, identity.contactId, lead.provider, lead.submissionId, lead.externalLeadId,
            lead.receivedAt, lead.source, lead.channel, lead.utm.source, lead.utm.medium,
            lead.utm.campaign, lead.utm.content, lead.utm.term, lead.utm.yclid,
            lead.utm.landingPage, lead.property, lead.interestType, lead.interest,
            lead.status, JSON.stringify({ hasPaidAttribution: lead.hasPaidAttribution, requestHash, ingressKind: 'signed_provider_webhook' })
          ]
        );

        if (!inserted.rowCount) {
          // A writer that does not share the advisory-lock convention may have won
          // the unique key. Roll back the provisional contact and all its points.
          await client.query('ROLLBACK');
          const existing = await client.query(
            `SELECT lead_id, raw_metadata->>'requestHash' AS request_hash
             FROM key_leads WHERE provider=$1 AND submission_id=$2`,
            [lead.provider, lead.submissionId]
          );
          if (!existing.rowCount) throw new Error('provider_submission_conflict_without_existing_lead');
          if (existing.rows[0].request_hash && existing.rows[0].request_hash !== requestHash) {
            const error = new Error('provider_submission_idempotency_conflict');
            error.code = 'KEY_PROVIDER_SUBMISSION_IDEMPOTENCY_CONFLICT';
            throw error;
          }
          return { duplicate: true, leadId: existing.rows[0].lead_id };
        }

        if (identity.matches.length) {
          await createContactIdentityReviewCase(client, {
            leadId: inserted.rows[0].lead_id,
            provisionalContactId: identity.contactId,
            matches: identity.matches
          });
        }

        await client.query('COMMIT');
        return { duplicate: false, leadId: inserted.rows[0].lead_id };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  };
}
