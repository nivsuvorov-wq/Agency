import {
  acquireContactIdentityLocks,
  createContactIdentityReviewCase,
  createProvisionalContact,
  findContactIdentityMatches,
  findContactIdentityReviewForLead,
  normalizeContactEmail,
  normalizeContactPhone
} from './contact-identity-intake.mjs';

export const normalizePhoneKey = normalizeContactPhone;
const emailKeyOf = normalizeContactEmail;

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
 * Every distinct provider submission receives a provisional contact and lead.
 * Normalized phone/email matches create a durable manager-review case; they
 * never silently attach the enquiry to an existing contact or merge records.
 */
export function createLeadRepository(pool) {
  return {
    async acceptLead(lead) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Serialize duplicate deliveries before creating any contact or review rows.
        const submissionLock = `submission:${lead.provider}:${lead.submissionId}`;
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [submissionLock]
        );
        const priorLead = await client.query(
          'SELECT lead_id,contact_id FROM key_leads WHERE provider=$1 AND submission_id=$2',
          [lead.provider, lead.submissionId]
        );
        if (priorLead.rowCount) {
          const priorReview = await findContactIdentityReviewForLead(client, priorLead.rows[0].lead_id);
          await client.query('COMMIT');
          return {
            duplicate: true,
            leadId: priorLead.rows[0].lead_id,
            contactId: priorLead.rows[0].contact_id,
            reviewRequired: Boolean(priorReview),
            reviewCaseId: priorReview?.id || null
          };
        }

        const phone = String(lead.contact?.phone || '').trim();
        const email = String(lead.contact?.email || '').trim();
        const phoneKey = phone ? normalizeContactPhone(phone) : '';
        const emailKey = email ? emailKeyOf(email) : '';
        if ((phone && !phoneKey) || (email && !emailKey) || (!phoneKey && !emailKey)) {
          throw Object.assign(new Error('invalid_contact_identity'), { code: 'KEY_CONTACT_IDENTITY_VALIDATION_ERROR' });
        }

        await acquireContactIdentityLocks(client, { phoneKey, emailKey });
        const matches = await findContactIdentityMatches(client, { phoneKey, emailKey });
        const touch = touchFromLead(lead);
        const contactId = await createProvisionalContact(client, {
          name: lead.contact?.name || '',
          phone,
          email,
          phoneKey,
          emailKey,
          firstTouch: touch,
          lastPaidTouch: lead.hasPaidAttribution ? touch : {}
        });

        const inserted = await client.query(
          `INSERT INTO key_leads
            (lead_id,contact_id,provider,submission_id,external_lead_id,received_at,
             source,channel,utm_source,utm_medium,utm_campaign,utm_content,utm_term,
             yclid,landing_page,property,interest_type,interest,status,raw_metadata)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20::jsonb)
           ON CONFLICT (provider,submission_id) DO NOTHING
           RETURNING lead_id`,
          [
            lead.leadId, contactId, lead.provider, lead.submissionId, lead.externalLeadId,
            lead.receivedAt, lead.source, lead.channel, lead.utm.source, lead.utm.medium,
            lead.utm.campaign, lead.utm.content, lead.utm.term, lead.utm.yclid,
            lead.utm.landingPage, lead.property, lead.interestType, lead.interest,
            lead.status, JSON.stringify({ hasPaidAttribution: Boolean(lead.hasPaidAttribution) })
          ]
        );

        if (!inserted.rowCount) {
          // A writer that bypassed the advisory lock won the idempotency race.
          // Remove only this transaction's still-unreferenced provisional rows.
          await client.query('DELETE FROM key_contact_points WHERE contact_id=$1::uuid', [contactId]);
          await client.query('DELETE FROM key_contacts WHERE id=$1::uuid', [contactId]);
          const existing = await client.query(
            'SELECT lead_id,contact_id FROM key_leads WHERE provider=$1 AND submission_id=$2',
            [lead.provider, lead.submissionId]
          );
          const priorReview = existing.rowCount
            ? await findContactIdentityReviewForLead(client, existing.rows[0].lead_id)
            : null;
          await client.query('COMMIT');
          return {
            duplicate: true,
            leadId: existing.rows[0]?.lead_id,
            contactId: existing.rows[0]?.contact_id,
            reviewRequired: Boolean(priorReview),
            reviewCaseId: priorReview?.id || null
          };
        }

        const review = await createContactIdentityReviewCase(client, {
          leadId: inserted.rows[0].lead_id,
          provisionalContactId: contactId,
          matches
        });
        await client.query('COMMIT');
        return {
          duplicate: false,
          leadId: inserted.rows[0].lead_id,
          contactId,
          reviewRequired: Boolean(review),
          reviewCaseId: review?.id || null,
          candidateCount: review?.candidateCount || 0
        };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  };
}
