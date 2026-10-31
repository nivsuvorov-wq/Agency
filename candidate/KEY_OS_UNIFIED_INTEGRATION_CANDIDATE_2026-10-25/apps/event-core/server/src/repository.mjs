export function normalizePhoneKey(phone) {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'))) return digits.slice(1);
  return digits;
}

const emailKeyOf = (email) => String(email || '').trim().toLowerCase();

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
 * Phone/email matches are collision warnings, never automatic identity resolution:
 * every distinct inbound submission receives a new contact record. Existing contacts
 * are never updated, selected as the lead's contact, merged or deleted based on a match.
 * A manager review workflow may inspect the warning records separately.
 *
 * Advisory locks serialize submission identity and matching-key scans. The matching
 * indexes are intentionally non-unique after migration 010, because shared identifiers
 * and possible duplicates must be representable without destructive auto-merge.
 */
export function createLeadRepository(pool) {
  return {
    async acceptLead(lead) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Serialize duplicate deliveries before creating any contact or warning rows.
        const submissionLock = `submission:${lead.provider}:${lead.submissionId}`;
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [submissionLock]
        );
        const priorLead = await client.query(
          'SELECT lead_id FROM key_leads WHERE provider=$1 AND submission_id=$2',
          [lead.provider, lead.submissionId]
        );
        if (priorLead.rowCount) {
          await client.query('COMMIT');
          return { duplicate: true, leadId: priorLead.rows[0].lead_id, identityWarningCount: 0 };
        }

        const phoneKey = normalizePhoneKey(lead.contact.phone);
        const emailKey = emailKeyOf(lead.contact.email);

        // Lock keys in a stable order so simultaneous submissions cannot miss one another.
        const identityLocks = [];
        if (phoneKey) identityLocks.push(`contact:phone:${phoneKey}`);
        if (emailKey) identityLocks.push(`contact:email:${emailKey}`);
        identityLocks.sort();
        for (const lockKey of identityLocks) {
          await client.query(
            'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
            [lockKey]
          );
        }

        const matches = [];
        if (phoneKey) {
          const found = await client.query(
            'SELECT id FROM key_contacts WHERE phone_key=$1 ORDER BY id',
            [phoneKey]
          );
          for (const row of found.rows) matches.push({ contactId: row.id, matchType: 'phone' });
        }
        if (emailKey) {
          const found = await client.query(
            `SELECT id FROM key_contacts
             WHERE lower(email)=lower($1) AND email <> ''
             ORDER BY id`,
            [emailKey]
          );
          for (const row of found.rows) matches.push({ contactId: row.id, matchType: 'email' });
        }

        // Always create a separate contact. A matching identifier is not proof of a person.
        const touch = touchFromLead(lead);
        const insertedContact = await client.query(
          `INSERT INTO key_contacts
             (name, phone, email, first_touch, last_paid_touch, created_at, updated_at)
           VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,now(),now())
           RETURNING id`,
          [
            lead.contact.name, lead.contact.phone, lead.contact.email,
            JSON.stringify(touch), JSON.stringify(lead.hasPaidAttribution ? touch : {})
          ]
        );
        const contactId = insertedContact.rows[0].id;

        const distinctMatchedContactIds = [...new Set(matches.map((match) => match.contactId))];
        const identityWarningCount = distinctMatchedContactIds.length;
        const identityMatchTypes = [...new Set(matches.map((match) => match.matchType))].sort();

        const inserted = await client.query(
          `INSERT INTO key_leads
            (lead_id, contact_id, provider, submission_id, external_lead_id, received_at,
             source, channel, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
             yclid, landing_page, property, interest_type, interest, status, raw_metadata)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20::jsonb)
           ON CONFLICT (provider, submission_id) DO NOTHING
           RETURNING lead_id`,
          [
            lead.leadId, contactId, lead.provider, lead.submissionId, lead.externalLeadId,
            lead.receivedAt, lead.source, lead.channel, lead.utm.source, lead.utm.medium,
            lead.utm.campaign, lead.utm.content, lead.utm.term, lead.utm.yclid,
            lead.utm.landingPage, lead.property, lead.interestType, lead.interest,
            lead.status, JSON.stringify({
              hasPaidAttribution: lead.hasPaidAttribution,
              identityCollision: identityWarningCount > 0,
              identityWarningCount,
              identityMatchTypes
            })
          ]
        );

        if (!inserted.rowCount) {
          const existing = await client.query(
            'SELECT lead_id FROM key_leads WHERE provider=$1 AND submission_id=$2',
            [lead.provider, lead.submissionId]
          );
          // The advisory lock normally prevents this path. If a writer bypasses it,
          // remove only the just-created unreferenced contact; never touch an existing one.
          await client.query(
            `DELETE FROM key_contacts c
             WHERE c.id=$1
               AND NOT EXISTS (SELECT 1 FROM key_leads l WHERE l.contact_id=c.id)`,
            [contactId]
          );
          await client.query('COMMIT');
          return { duplicate: true, leadId: existing.rows[0]?.lead_id, identityWarningCount: 0 };
        }

        for (const match of matches) {
          await client.query(
            `INSERT INTO key_contact_identity_warnings
               (lead_id, incoming_contact_id, matched_contact_id, match_type)
             VALUES ($1,$2,$3,$4)
             ON CONFLICT (lead_id, matched_contact_id, match_type) DO NOTHING`,
            [inserted.rows[0].lead_id, contactId, match.contactId, match.matchType]
          );
        }

        await client.query('COMMIT');
        return {
          duplicate: false,
          leadId: inserted.rows[0].lead_id,
          identityWarningCount,
          identityMatchTypes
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
