import {
  normalizeContactEmail,
  normalizeContactPhone
} from './contact-identity-intake.mjs';

function normalize(raw, normalizer) {
  if (raw == null || raw === '') return { present: false, key: null, invalid: false };
  if (typeof raw !== 'string') return { present: true, key: null, invalid: true };
  if (!raw.trim()) return { present: false, key: null, invalid: false };
  const key = normalizer(raw);
  if (typeof key !== 'string' || !key.trim()) {
    return { present: true, key: null, invalid: true };
  }
  return { present: true, key: key.trim(), invalid: false };
}

/**
 * Produces a deterministic collision inventory containing opaque contact IDs
 * and counts only. Raw identifiers and normalized keys never leave this module.
 */
export function summarizeLegacyContactIdentity(rows) {
  if (!Array.isArray(rows)) throw new TypeError('legacy_contact_rows_required');
  const seenIds = new Set();
  const groups = new Map();
  const stats = {
    totalContacts: rows.length,
    phone: { contactsWithValue: 0, invalidValues: 0, collisionGroupCount: 0, collisionCandidateCount: 0 },
    email: { contactsWithValue: 0, invalidValues: 0, collisionGroupCount: 0, collisionCandidateCount: 0 }
  };

  for (const row of rows) {
    if (!row || typeof row !== 'object' || typeof row.id !== 'string' || !row.id.trim()) {
      throw new TypeError('legacy_contact_id_required');
    }
    const id = row.id.trim();
    if (seenIds.has(id)) throw new TypeError('duplicate_legacy_contact_id');
    seenIds.add(id);

    for (const identity of [
      { kind: 'phone', field: 'phone', normalizer: normalizeContactPhone },
      { kind: 'email', field: 'email', normalizer: normalizeContactEmail }
    ]) {
      const result = normalize(row[identity.field], identity.normalizer);
      if (!result.present) continue;
      stats[identity.kind].contactsWithValue += 1;
      if (result.invalid) {
        stats[identity.kind].invalidValues += 1;
        continue;
      }
      const key = identity.kind + ':' + result.key;
      if (!groups.has(key)) groups.set(key, { kind: identity.kind, contactIds: new Set() });
      groups.get(key).contactIds.add(id);
    }
  }

  const collisionGroups = [];
  for (const group of groups.values()) {
    if (group.contactIds.size < 2) continue;
    const candidateContactIds = [...group.contactIds].sort();
    stats[group.kind].collisionGroupCount += 1;
    stats[group.kind].collisionCandidateCount += candidateContactIds.length;
    collisionGroups.push({
      kind: group.kind,
      candidateContactIds,
      candidateCount: candidateContactIds.length
    });
  }
  collisionGroups.sort((a, b) =>
    a.kind.localeCompare(b.kind) ||
    a.candidateContactIds.join('|').localeCompare(b.candidateContactIds.join('|'))
  );
  const collisionContactIds = [...new Set(collisionGroups.flatMap(group => group.candidateContactIds))].sort();

  return Object.freeze({
    totalContacts: stats.totalContacts,
    phone: Object.freeze(stats.phone),
    email: Object.freeze(stats.email),
    collisionGroupCount: collisionGroups.length,
    collisionContactCount: collisionContactIds.length,
    collisionContactIds: Object.freeze(collisionContactIds),
    collisionGroups: Object.freeze(collisionGroups.map(group => Object.freeze({
      ...group,
      candidateContactIds: Object.freeze(group.candidateContactIds)
    })))
  });
}

/**
 * Reads a consistent snapshot of legacy contacts under a read-only transaction.
 * The pool must point to a disposable/restored snapshot or an explicitly
 * authorized read-only replica; this function never mutates schema or rows.
 */
export async function runLegacyContactIdentityPreflight(pool) {
  if (!pool || typeof pool.connect !== 'function') {
    throw new TypeError('transaction_capable_pool_required');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const result = await client.query(
      'SELECT id::text AS id, phone, email FROM key_contacts ORDER BY id'
    );
    const report = summarizeLegacyContactIdentity(result.rows);
    await client.query('COMMIT');
    return report;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
