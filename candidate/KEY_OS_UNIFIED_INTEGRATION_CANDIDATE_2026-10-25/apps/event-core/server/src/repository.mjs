const identityConflict = () => {
  const error = new Error('contact_identity_conflict');
  error.code = 'KEY_CONTACT_IDENTITY_CONFLICT';
  return error;
};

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
 * Server-side PostgreSQL repository for the external lead ingress.
 *
 * Identity rules:
 * - A normalized phone and a normalized email are independent exact-match keys.
 * - If both keys resolve to different existing contacts, do not merge them automatically;
 *   return KEY_CONTACT_IDENTITY_CONFLICT for manual review.
 * - Concurrent requests serialize on deterministic transaction-scoped advisory locks
 *   for the submission identity and contact identity keys.
 * - Database unique indexes remain the final integrity boundary.
 */
export function createLeadRepository(pool) {
  return {
    async acceptLead(lead) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Serialize duplicate deliveries before they can update contact attribution.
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
          return { duplicate: true, leadId: priorLead.rows[0].lead_id };
        }

        const phoneKey = normalizePhoneKey(lead.contact.phone);
        const emailKey = emailKeyOf(lead.contact.email);

        // Lock keys in a stable order to avoid deadlocks when two identifiers are supplied.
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

        let phoneContact = null;
        let emailContact = null;
        if (phoneKey) {
          const found = await client.query(
            'SELECT id, name, phone, email, first_touch, last_paid_touch FROM key_contacts WHERE phone_key=$1 LIMIT 1',
            [phoneKey]
          );
          phoneContact = found.rows[0] || null;
        }
        if (emailKey) {
          const found = await client.query(
            `SELECT id, name, phone, email, first_touch, last_paid_touch FROM key_contacts
             WHERE lower(email)=lower($1) AND email <> '' LIMIT 1`,
            [emailKey]
          );
          emailContact = found.rows[0] || null;
        }

        if (phoneContact && emailContact && phoneContact.id !== emailContact.id) {
          throw identityConflict();
        }

        const existingContact = phoneContact || emailContact;
        const touch = touchFromLead(lead);
        let contactId;
        let contactConflicts = {};

        if (existingContact) {
          contactId = existingContact.id;
          const firstTouch = Object.keys(existingContact.first_touch || {}).length
            ? existingContact.first_touch
            : touch;
          const lastPaidTouch = lead.hasPaidAttribution
            ? touch
            : (existingContact.last_paid_touch || {});
          const incoming = lead.contact || {};
          const comparable = {
            name: (value) => String(value || '').trim().toLocaleLowerCase('ru-RU'),
            phone: (value) => normalizePhoneKey(value),
            email: (value) => emailKeyOf(value)
          };
          for (const field of ['name', 'phone', 'email']) {
            const currentValue = String(existingContact[field] || '').trim();
            const submittedValue = String(incoming[field] || '').trim();
            if (currentValue && submittedValue && comparable[field](currentValue) !== comparable[field](submittedValue)) {
              contactConflicts[field] = { existing: currentValue, submitted: submittedValue };
            }
          }
          await client.query(
            `UPDATE key_contacts
             SET name=COALESCE(NULLIF(name,''), NULLIF($2,''), name),
                 phone=COALESCE(NULLIF(phone,''), NULLIF($3,''), phone),
                 email=COALESCE(NULLIF(email,''), NULLIF($4,''), email),
                 first_touch=$5::jsonb,
                 last_paid_touch=$6::jsonb,
                 updated_at=now()
             WHERE id=$1`,
            [
              contactId, lead.contact.name, lead.contact.phone, lead.contact.email,
              JSON.stringify(firstTouch), JSON.stringify(lastPaidTouch)
            ]
          );
        } else {
          const firstTouch = touch;
          const lastPaidTouch = lead.hasPaidAttribution ? touch : {};
          const insertedContact = await client.query(
            `INSERT INTO key_contacts
               (name, phone, email, first_touch, last_paid_touch, created_at, updated_at)
             VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,now(),now())
             RETURNING id`,
            [
              lead.contact.name, lead.contact.phone, lead.contact.email,
              JSON.stringify(firstTouch), JSON.stringify(lastPaidTouch)
            ]
          );
          contactId = insertedContact.rows[0].id;
        }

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
            lead.status, JSON.stringify({ hasPaidAttribution: lead.hasPaidAttribution, ...(Object.keys(contactConflicts).length ? { contactConflicts } : {}) })
          ]
        );

        if (!inserted.rowCount) {
          const existing = await client.query(
            'SELECT lead_id FROM key_leads WHERE provider=$1 AND submission_id=$2',
            [lead.provider, lead.submissionId]
          );
          await client.query('COMMIT');
          return { duplicate: true, leadId: existing.rows[0]?.lead_id };
        }

        await client.query('COMMIT');
        return { duplicate: false, leadId: inserted.rows[0].lead_id };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        // If another writer bypasses advisory locks, unique indexes still protect data.
        // Surface contact-key conflicts for review instead of reporting a generic outage.
        if (
          error?.code === '23505' &&
          ['key_contacts_phone_key_uq', 'key_contacts_email_uq'].includes(error?.constraint)
        ) {
          throw identityConflict();
        }
        throw error;
      } finally {
        client.release();
      }
    }
  };
}
