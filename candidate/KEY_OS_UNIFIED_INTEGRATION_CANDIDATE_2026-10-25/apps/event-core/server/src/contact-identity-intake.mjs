import { createHash } from 'node:crypto';

export const CONTACT_PHONE_NORMALIZATION_VERSION = 'ru-v1';
export const CONTACT_EMAIL_NORMALIZATION_VERSION = 'email-v1';

export function normalizeContactPhone(value) {
  const digits = String(value || '').replace(/[^0-9]/g, '');
  if (digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'))) return digits.slice(1);
  return digits;
}

export function normalizeContactEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function opaqueIdentityLockKey(kind, normalizedValue) {
  return 'contact-identity:' + createHash('sha256')
    .update(kind + ':' + normalizedValue)
    .digest('hex');
}

export async function acquireContactIdentityLocks(client, { phoneKey = '', emailKey = '' } = {}) {
  const keys = [];
  if (phoneKey) keys.push(opaqueIdentityLockKey('phone', phoneKey));
  if (emailKey) keys.push(opaqueIdentityLockKey('email', emailKey));
  keys.sort();
  for (const key of keys) {
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
  }
}

export async function findContactIdentityMatches(client, { phoneKey = '', emailKey = '' } = {}) {
  const result = await client.query(
    `SELECT roots.root_id AS contact_id,
            array_agg(DISTINCT points.kind ORDER BY points.kind) AS matched_kinds
     FROM key_contact_points points
     JOIN key_contact_identity_roots roots ON roots.id=points.contact_id
     WHERE ($1 <> '' AND points.kind='phone' AND points.normalized_value=$1)
        OR ($2 <> '' AND points.kind='email' AND points.normalized_value=$2)
     GROUP BY roots.root_id
     ORDER BY roots.root_id`,
    [phoneKey, emailKey]
  );
  return result.rows;
}

export async function createProvisionalContact(client, {
  name,
  phone = '',
  email = '',
  phoneKey = '',
  emailKey = '',
  firstTouch = {},
  lastPaidTouch = {}
} = {}) {
  if (!phoneKey && !emailKey) throw new TypeError('contact_identity_key_required');
  const inserted = await client.query(
    `INSERT INTO key_contacts
       (name,phone,email,first_touch,last_paid_touch,created_at,updated_at)
     VALUES ($1,'','',$2::jsonb,$3::jsonb,now(),now())
     RETURNING id`,
    [String(name || '').trim(), JSON.stringify(firstTouch || {}), JSON.stringify(lastPaidTouch || {})]
  );
  const contactId = inserted.rows[0].id;
  if (phoneKey) {
    await client.query(
      `INSERT INTO key_contact_points
         (contact_id,kind,display_value,normalized_value,normalization_version,is_primary)
       VALUES ($1::uuid,'phone',$2,$3,$4,true)`,
      [contactId, String(phone || '').trim(), phoneKey, CONTACT_PHONE_NORMALIZATION_VERSION]
    );
  }
  if (emailKey) {
    await client.query(
      `INSERT INTO key_contact_points
         (contact_id,kind,display_value,normalized_value,normalization_version,is_primary)
       VALUES ($1::uuid,'email',$2,$3,$4,true)`,
      [contactId, String(email || '').trim(), emailKey, CONTACT_EMAIL_NORMALIZATION_VERSION]
    );
  }
  return contactId;
}

export async function createContactIdentityReviewCase(client, {
  leadId,
  provisionalContactId,
  matches = []
} = {}) {
  if (!matches.length) return null;
  const phoneMatches = matches.filter(row => row.matched_kinds?.includes('phone')).length;
  const emailMatches = matches.filter(row => row.matched_kinds?.includes('email')).length;
  const summary = { phoneMatches, emailMatches, candidateCount: matches.length };
  const created = await client.query(
    `INSERT INTO key_contact_identity_review_cases
       (lead_id,provisional_contact_id,match_summary)
     VALUES ($1::uuid,$2::uuid,$3::jsonb)
     RETURNING id`,
    [leadId, provisionalContactId, JSON.stringify(summary)]
  );
  const reviewCaseId = created.rows[0].id;
  for (const candidate of matches) {
    await client.query(
      `INSERT INTO key_contact_identity_review_candidates
         (review_case_id,candidate_contact_id,matched_kinds)
       VALUES ($1::uuid,$2::uuid,$3::text[])`,
      [reviewCaseId, candidate.contact_id, candidate.matched_kinds]
    );
  }
  return { id: reviewCaseId, candidateCount: matches.length, summary };
}

export async function findContactIdentityReviewForLead(client, leadId) {
  const result = await client.query(
    'SELECT id,status FROM key_contact_identity_review_cases WHERE lead_id=$1::uuid',
    [leadId]
  );
  return result.rows[0] || null;
}
