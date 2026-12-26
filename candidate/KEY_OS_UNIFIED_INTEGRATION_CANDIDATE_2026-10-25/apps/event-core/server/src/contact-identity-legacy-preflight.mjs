import {
  normalizeContactEmail,
  normalizeContactPhone
} from './contact-identity-intake.mjs';

function normalize(raw, normalizer) {
  if (raw == null || raw === '') return { present: false, key: null, unusable: false };
  if (typeof raw !== 'string') return { present: true, key: null, unusable: true };
  if (!raw.trim()) return { present: false, key: null, unusable: false };
  const key = normalizer(raw);
  if (typeof key !== 'string' || !key.trim()) {
    return { present: true, key: null, unusable: true };
  }
  return { present: true, key: key.trim(), unusable: false };
}

function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function sortedIds(values) {
  return [...values].sort(compareText);
}

/**
 * Produces a deterministic collision inventory containing opaque contact IDs
 * and counts only. Raw identifiers and normalized keys never leave this module.
 *
 * The current phone/email normalizers are normalization rules, not format
 * validators. The report therefore identifies values that cannot produce a
 * normalized key, but does not claim that a non-empty key is a valid phone or
 * syntactically valid email address.
 */
export function summarizeLegacyContactIdentity(rows) {
  if (!Array.isArray(rows)) throw new TypeError('legacy_contact_rows_required');
  const seenIds = new Set();
  const groups = new Map();
  const stats = {
    totalContacts: rows.length,
    phone: {
      contactsWithValue: 0,
      contactsWithoutValue: 0,
      unusableValues: 0,
      normalizedCandidateContacts: 0,
      uniqueCandidateContacts: 0,
      collisionGroupCount: 0,
      collisionCandidateCount: 0
    },
    email: {
      contactsWithValue: 0,
      contactsWithoutValue: 0,
      unusableValues: 0,
      normalizedCandidateContacts: 0,
      uniqueCandidateContacts: 0,
      collisionGroupCount: 0,
      collisionCandidateCount: 0
    }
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
      if (!result.present) {
        stats[identity.kind].contactsWithoutValue += 1;
        continue;
      }
      stats[identity.kind].contactsWithValue += 1;
      if (result.unusable) {
        stats[identity.kind].unusableValues += 1;
        continue;
      }
      const key = identity.kind + ':' + result.key;
      if (!groups.has(key)) groups.set(key, { kind: identity.kind, contactIds: new Set() });
      groups.get(key).contactIds.add(id);
    }
  }

  const collisionGroups = [];
  const groupsByKind = { phone: [], email: [] };
  for (const group of groups.values()) {
    if (group.contactIds.size < 2) continue;
    const candidateContactIds = sortedIds(group.contactIds);
    stats[group.kind].collisionGroupCount += 1;
    stats[group.kind].collisionCandidateCount += candidateContactIds.length;
    const publicGroup = {
      kind: group.kind,
      candidateContactIds,
      candidateCount: candidateContactIds.length
    };
    collisionGroups.push(publicGroup);
    groupsByKind[group.kind].push(publicGroup);
  }

  for (const kind of ['phone', 'email']) {
    stats[kind].normalizedCandidateContacts =
      stats[kind].contactsWithValue - stats[kind].unusableValues;
    stats[kind].uniqueCandidateContacts =
      stats[kind].normalizedCandidateContacts - stats[kind].collisionCandidateCount;
  }

  collisionGroups.sort((a, b) =>
    compareText(a.kind, b.kind) ||
    compareText(a.candidateContactIds.join('|'), b.candidateContactIds.join('|'))
  );

  // A contact appearing in both a phone collision group and an email collision
  // group can connect two otherwise distinct identity groups. Equal groups agree;
  // partial overlap is a cross-contact conflict requiring human interpretation.
  const crossContactConflictGroups = [];
  for (const phoneGroup of groupsByKind.phone) {
    const phoneIds = new Set(phoneGroup.candidateContactIds);
    for (const emailGroup of groupsByKind.email) {
      const emailIds = new Set(emailGroup.candidateContactIds);
      const overlap = [...phoneIds].filter(id => emailIds.has(id));
      if (!overlap.length) continue;
      const sameMembers =
        phoneIds.size === emailIds.size &&
        overlap.length === phoneIds.size;
      if (sameMembers) continue;
      crossContactConflictGroups.push({
        phoneCandidateContactIds: phoneGroup.candidateContactIds,
        emailCandidateContactIds: emailGroup.candidateContactIds,
        affectedContactIds: sortedIds(new Set([...phoneIds, ...emailIds]))
      });
    }
  }
  crossContactConflictGroups.sort((a, b) =>
    compareText(a.phoneCandidateContactIds.join('|'), b.phoneCandidateContactIds.join('|')) ||
    compareText(a.emailCandidateContactIds.join('|'), b.emailCandidateContactIds.join('|'))
  );
  const crossContactConflictContactIds = new Set(
    crossContactConflictGroups.flatMap(group => group.affectedContactIds)
  );
  const collisionContactIds = sortedIds(new Set(
    collisionGroups.flatMap(group => group.candidateContactIds)
  ));

  return Object.freeze({
    totalContacts: stats.totalContacts,
    phone: Object.freeze(stats.phone),
    email: Object.freeze(stats.email),
    reconciliation: Object.freeze(Object.fromEntries(
      ['phone', 'email'].map(kind => {
        const dimension = stats[kind];
        const collisionCandidateContacts = dimension.collisionCandidateCount;
        const reconciledContacts =
          dimension.contactsWithoutValue +
          dimension.unusableValues +
          dimension.uniqueCandidateContacts +
          collisionCandidateContacts;
        return [kind, Object.freeze({
          totalContacts: stats.totalContacts,
          missingContacts: dimension.contactsWithoutValue,
          unusableValues: dimension.unusableValues,
          unassessedNonCollisionContacts: dimension.uniqueCandidateContacts,
          collisionCandidateContacts,
          reconciledContacts,
          balanced: reconciledContacts === stats.totalContacts
        })];
      })
    )),
    formatValidation: Object.freeze({
      phone: 'not_performed',
      email: 'not_performed'
    }),
    collisionGroupCount: collisionGroups.length,
    collisionContactCount: collisionContactIds.length,
    collisionContactIds: Object.freeze(collisionContactIds),
    collisionGroups: Object.freeze(collisionGroups.map(group => Object.freeze({
      ...group,
      candidateContactIds: Object.freeze(group.candidateContactIds)
    }))),
    crossContactConflictGroupCount: crossContactConflictGroups.length,
    crossContactConflictContactCount: crossContactConflictContactIds.size,
    crossContactConflictGroups: Object.freeze(crossContactConflictGroups.map(group => Object.freeze({
      ...group,
      phoneCandidateContactIds: Object.freeze(group.phoneCandidateContactIds),
      emailCandidateContactIds: Object.freeze(group.emailCandidateContactIds),
      affectedContactIds: Object.freeze(group.affectedContactIds)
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
