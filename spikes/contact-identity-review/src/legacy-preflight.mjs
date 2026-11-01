const IDENTITY_KINDS = Object.freeze([
  { kind: 'phone', field: 'phone', normalizer: 'normalizePhone' },
  { kind: 'email', field: 'email', normalizer: 'normalizeEmail' }
]);

function requireNormalizers(normalizers) {
  if (!normalizers || typeof normalizers !== 'object' ||
      typeof normalizers.normalizePhone !== 'function' ||
      typeof normalizers.normalizeEmail !== 'function') {
    throw new TypeError('explicit_contact_identity_normalizers_required');
  }
}

function normalizedValue(raw, normalizer) {
  if (raw == null || raw === '') return { present: false, key: null, invalid: false };
  if (typeof raw !== 'string') return { present: true, key: null, invalid: true };
  if (!raw.trim()) return { present: false, key: null, invalid: false };
  const value = normalizer(raw);
  if (typeof value !== 'string' || !value.trim()) {
    return { present: true, key: null, invalid: true };
  }
  return { present: true, key: value.trim(), invalid: false };
}

/**
 * Builds a read-only collision inventory from legacy key_contacts rows.
 * Output contains contact IDs and counts only; normalized identity keys and raw
 * phone/email values are deliberately never returned.
 */
export function summarizeLegacyContactIdentity(rows, normalizers) {
  if (!Array.isArray(rows)) throw new TypeError('legacy_contact_rows_required');
  requireNormalizers(normalizers);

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

    for (const identity of IDENTITY_KINDS) {
      const result = normalizedValue(row[identity.field], normalizers[identity.normalizer]);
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

  const collisionContactIds = [...new Set(collisionGroups.flatMap((group) => group.candidateContactIds))].sort();
  return Object.freeze({
    totalContacts: stats.totalContacts,
    phone: Object.freeze(stats.phone),
    email: Object.freeze(stats.email),
    collisionGroupCount: collisionGroups.length,
    collisionContactCount: collisionContactIds.length,
    collisionContactIds: Object.freeze(collisionContactIds),
    collisionGroups: Object.freeze(collisionGroups.map((group) => Object.freeze({
      ...group,
      candidateContactIds: Object.freeze(group.candidateContactIds)
    })))
  });
}
