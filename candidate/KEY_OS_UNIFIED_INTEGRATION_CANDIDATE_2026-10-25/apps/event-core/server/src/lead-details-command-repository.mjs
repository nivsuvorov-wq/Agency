import { createHash } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });
const invalid = field => Object.assign(new Error('invalid_' + field), { code: 'KEY_LEAD_DETAILS_VALIDATION_ERROR', status: 422 });
const conflict = code => Object.assign(new Error(code), { code, status: 409 });
const notFound = () => Object.assign(new Error('lead_not_found'), { code: 'KEY_LEAD_DETAILS_NOT_FOUND', status: 404 });

const FIELD_LIMITS = Object.freeze({ source: 80, channel: 40, property: 120, interestType: 80, interest: 500, nextAction: 240 });
const DB_FIELDS = Object.freeze({ source: 'source', channel: 'channel', property: 'property', interestType: 'interest_type', interest: 'interest', nextAction: 'next_action' });

function clean(value, field, max) {
  if (typeof value !== 'string' || value.length > max) throw invalid(field);
  return value.trim().replace(/[\u0000-\u001f\u007f]/g, '');
}

export function createLeadDetailsCommandRepository(pool) {
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');

  return Object.freeze({
    async updateLeadDetails(principal, leadId, command) {
      if (!principal || principal.active !== true || principal.role !== 'manager' ||
          principal.authMethod !== 'server-session' || !UUID.test(principal.userId || '') ||
          !/^[a-f0-9]{64}$/.test(principal.sessionIdHash || '')) throw denied();
      if (!UUID.test(leadId || '')) throw invalid('lead_id');
      leadId = leadId.toLowerCase();

      const requestId = typeof command?.requestId === 'string' ? command.requestId.trim() : '';
      const expectedVersion = command?.expectedVersion;
      const changes = command?.changes;
      if (!requestId || requestId.length > 200) throw invalid('request_id');
      if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) throw invalid('expected_version');
      if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw invalid('changes');
      const keys = Object.keys(changes);
      if (!keys.length || keys.some(key => !Object.hasOwn(DB_FIELDS, key))) throw invalid('fields');
      const normalized = Object.fromEntries(keys.map(key => [key, clean(changes[key], key, FIELD_LIMITS[key])]));
      const payloadHash = createHash('sha256').update(JSON.stringify({ leadId, expectedVersion, changes: normalized })).digest('hex');

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', ['lead-details:' + principal.userId + ':' + requestId]);

        const actor = await client.query('SELECT id FROM key_users WHERE id=$1::uuid AND role=\'manager\' AND active=true', [principal.userId]);
        if (!actor.rowCount) throw denied();

        const prior = await client.query(
          'SELECT entity_id, after_state->>\\'payloadHash\\' AS payload_hash FROM key_audit_event_runtime_projection WHERE actor_id=$1::uuid AND entity_type=\'lead\' AND event_type=\'lead.details_updated\' AND request_id=$2 ORDER BY occurred_at DESC LIMIT 1',
          [principal.userId, requestId]
        );
        if (prior.rowCount) {
          if (prior.rows[0].entity_id !== leadId || prior.rows[0].payload_hash !== payloadHash) throw conflict('lead_details_idempotency_conflict');
          const current = await client.query(
            'SELECT l.lead_id, l.contact_id, l.source, l.channel, l.property, l.interest_type, l.interest, l.next_action, l.assignment_version, l.updated_at FROM key_leads AS l WHERE l.lead_id=$1::uuid',
            [leadId]
          );
          if (!current.rowCount) throw notFound();
          await client.query('COMMIT');
          return { duplicate: true, item: current.rows[0] };
        }

        const currentResult = await client.query(
          'SELECT l.lead_id, l.contact_id, l.source, l.channel, l.property, l.interest_type, l.interest, l.next_action, l.assignment_version FROM key_leads AS l WHERE l.lead_id=$1::uuid FOR UPDATE OF l',
          [leadId]
        );
        const current = currentResult.rows[0];
        if (!current) throw notFound();
        if (Number(current.assignment_version) !== expectedVersion) throw conflict('stale_lead_version');

        const values = [leadId, expectedVersion];
        const setters = keys.map((key, index) => {
          values.push(normalized[key]);
          return DB_FIELDS[key] + '=$' + (index + 3);
        });
        setters.push('assignment_version=assignment_version+1', 'updated_at=now()');
        const updated = await client.query(
          'UPDATE key_leads SET ' + setters.join(', ') + ' WHERE lead_id=$1::uuid AND assignment_version=$2 RETURNING lead_id, contact_id, source, channel, property, interest_type, interest, next_action, assignment_version, updated_at',
          values
        );
        if (!updated.rowCount) throw conflict('stale_lead_version');

        await client.query(
          'INSERT INTO key_audit_events (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at) VALUES ($1::uuid, \'lead.details_updated\', \'lead\', $2::uuid, $3::jsonb, $4::jsonb, $5, now())',
          [
            principal.userId,
            leadId,
            JSON.stringify({ changedFields: keys.map(key => DB_FIELDS[key]), version: expectedVersion }),
            JSON.stringify({ changedFields: keys.map(key => DB_FIELDS[key]), changedFieldsLabel: keys.map(key => ({ source: 'источник', channel: 'канал', property: 'объект', interestType: 'тип интереса', interest: 'потребность клиента', nextAction: 'следующее действие' })[key]).join(', '), version: Number(updated.rows[0].assignment_version), payloadHash }),
            requestId
          ]
        );
        await client.query('COMMIT');
        return { duplicate: false, item: updated.rows[0] };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  });
}
