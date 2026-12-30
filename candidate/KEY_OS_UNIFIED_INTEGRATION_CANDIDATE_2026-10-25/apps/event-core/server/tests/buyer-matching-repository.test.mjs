import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuyerMatchingRepository } from '../src/buyer-matching-repository.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const managerId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const requirementId = 'd8b0d1e2-1234-4234-9234-123456789abc';

function scopedPool({ assigned = true, requirement = null, actorActive = true } = {}) {
  const calls = [];
  const commands = new Map();
  let storedRequirement = requirement;
  const pool = {
    calls,
    async query(sql, values = []) {
      calls.push({ kind: 'pool', sql, values });
      throw new Error('unexpected_pool_query');
    },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ kind: 'client', sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
          if (sql.includes('key_buyer_command_begin')) {
            const key = [values[0], values[2], values[3]].join(':');
            const prior = commands.get(key);
            if (!prior) { commands.set(key, { hash: values[4], snapshot: null }); return { rowCount: 1, rows: [{ outcome: 'started', response_snapshot: null }] }; }
            if (prior.hash !== values[4]) return { rowCount: 1, rows: [{ outcome: 'conflict', response_snapshot: null }] };
            return prior.snapshot === null
              ? { rowCount: 1, rows: [{ outcome: 'incomplete', response_snapshot: null }] }
              : { rowCount: 1, rows: [{ outcome: 'replay', response_snapshot: prior.snapshot }] };
          }
          if (sql.includes('key_buyer_command_complete')) {
            const key = [values[0], values[2], values[3]].join(':');
            const prior = commands.get(key);
            if (prior) prior.snapshot = JSON.parse(values[5]);
            return { rowCount: 1, rows: [{ completed: true }] };
          }
          if (sql.includes('FROM key_users')) return { rowCount: actorActive ? 1 : 0, rows: actorActive ? [{ id: values[0], role: values[0] === managerId ? 'manager' : 'agent', active: true }] : [] };
          if (sql.includes('SELECT l.lead_id FROM key_leads l')) {
            const allowed = values[1] === 'manager' || (values[1] === 'agent' && assigned);
            return { rowCount: allowed ? 1 : 0, rows: allowed ? [{ lead_id: leadId }] : [] };
          }
          if (sql.includes('SELECT * FROM key_buyer_requirements WHERE lead_id=$1::uuid FOR UPDATE')) {
            return { rowCount: 0, rows: [] };
          }
          if (sql.startsWith('INSERT INTO key_buyer_requirements')) {
            storedRequirement = {
              id: requirementId, lead_id: leadId, property_type: 'apartment', property_type_explicit: false,
              city: 'Воронеж', districts: [], budget_min: null, budget_max: null, rooms_min: null,
              rooms_max: null, area_min_sqm: null, area_max_sqm: null, payment_methods: [],
              mortgage_preferred: null, desired_move_in: null, notes: '', status: 'active'
            };
            return { rowCount: 1, rows: [storedRequirement] };
          }
          if (sql.includes('FROM key_buyer_requirements WHERE lead_id=$1::uuid') && !sql.includes('FOR UPDATE')) {
            return storedRequirement
              ? { rowCount: 1, rows: [storedRequirement] }
              : { rowCount: 0, rows: [] };
          }
          if (sql.includes('WITH candidates AS')) return { rowCount: 1, rows: [{
            id: 'f8b0d1e2-1234-4234-9234-123456789abc', unit_number: '12', project_name: 'ЖК Центр',
            developer_name: 'Застройщик', city: 'Воронеж', price: 5000000, currency: 'RUB',
            property_status: 'available', availability_source_kind: 'manual',
            availability_source_label: 'Прайс', availability_checked_at: '2026-12-29T10:00:00.000Z',
            rooms: 2, area_sqm: 60, address: 'Центральный район', updated_at: '2026-12-29T09:00:00.000Z',
            matching_v2_sql_metrics: { coveragePercent: 100 }
          }] };
          if (sql.includes('SELECT si.id,si.status')) return { rowCount: 0, rows: [] };
          if (sql.includes('INSERT INTO key_audit_events')) return { rowCount: 1, rows: [] };
          throw new Error('unexpected_transaction_query: ' + sql);
        },
        release() { calls.push({ kind: 'release' }); }
      };
    }
  };
  return pool;
}

const principal = (role, userId) => ({ userId, role, active: true });

test('agent repository scope is restricted to assigned leads before reading buyer data', async () => {
  const pool = scopedPool({ assigned: false, requirement: { id: requirementId, lead_id: leadId, status: 'active' } });
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.get(principal('agent', agentId), leadId);
  assert.equal(result, null);
  const scope = pool.calls.find(call => call.sql?.includes('SELECT l.lead_id FROM key_leads l'));
  assert.deepEqual(scope.values, [leadId, 'agent', agentId]);
  assert.match(scope.sql, /l\.request_type='purchase'/);
  assert.equal(pool.calls.some(call => call.sql?.includes('key_buyer_requirements')), false);
});

test('manager repository scope can read agency-wide lead buyer requirements', async () => {
  const requirement = { id: requirementId, lead_id: leadId, status: 'active', property_type: 'apartment', city: 'Воронеж' };
  const pool = scopedPool({ requirement });
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.get(principal('manager', managerId), leadId);
  assert.equal(result.requirement.city, 'Воронеж');
  assert.equal(result.requirement.id, undefined);
  assert.equal(result.requirement.created_by, undefined);
  assert.equal(result.requirement.updated_by, undefined);
  assert.equal(result.requirement.created_at, undefined);
  assert.equal(result.requirement.updated_at, undefined);
  assert.deepEqual(result.items, []);
  const requirementRead = pool.calls.find(call => call.sql?.includes('FROM key_buyer_requirements WHERE lead_id=$1::uuid'));
  assert.ok(requirementRead);
  const requirementProjection = requirementRead.sql.slice(0, requirementRead.sql.toUpperCase().indexOf('FROM'));
  assert.match(requirementProjection, /SELECT id,property_type,city,districts,budget_min,budget_max/);
  assert.doesNotMatch(requirementProjection, /\b(created_by|updated_by|created_at|updated_at)\b/);
  const shortlistRead = pool.calls.find(call => call.sql?.includes('SELECT si.id,si.status'));
  assert.ok(shortlistRead);
  const shortlistProjection = shortlistRead.sql.slice(0, shortlistRead.sql.toUpperCase().indexOf('FROM'));
  assert.match(shortlistProjection, /SELECT si\.id,si\.status/);
  assert.doesNotMatch(shortlistProjection, /\bsi\.(?:note|created_at|updated_at)\b|\bp\.(?:layout_url|description)\b|\bpr\.address\b/);
  const scope = pool.calls.find(call => call.sql?.includes('SELECT l.lead_id FROM key_leads l'));
  assert.deepEqual(scope.values, [leadId, 'manager', managerId]);
  assert.match(scope.sql, /l\.request_type='purchase'/);
});

test('Buyer Matching rejects a stale principal after employee deactivation before lead or buyer data access', async () => {
  const pool = scopedPool({ actorActive: false });
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.save(principal('manager', managerId), leadId, { city: 'Воронеж', requestId: 'denied-manager-save' }),
    error => error?.status === 403
  );
  assert.ok(pool.calls.some(call => call.sql?.includes('FROM key_users') && call.sql.includes('FOR SHARE')));
  assert.equal(pool.calls.some(call => call.sql?.includes('SELECT l.lead_id FROM key_leads l')), false);
  assert.equal(pool.calls.some(call => call.sql?.includes('key_buyer_requirements')), false);
  assert.equal(pool.calls.some(call => call.sql?.includes('INSERT INTO key_audit_events')), false);
});

test('saving an empty property type preserves the non-null legacy apartment default', async () => {
  const pool = scopedPool();
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.save(principal('agent', agentId), leadId, {
    city: 'Воронеж', propertyType: null, propertyTypeExplicit: false, requestId: 'buyer-req-1'
  });
  assert.equal(result.requirement.property_type, 'apartment');
  const insert = pool.calls.find(call => call.sql?.startsWith('INSERT INTO key_buyer_requirements'));
  assert.ok(insert);
  const typeIndex = insert.sql.slice(insert.sql.indexOf('(') + 1, insert.sql.indexOf(')')).split(',').indexOf('property_type');
  assert.ok(typeIndex >= 0);
  assert.equal(insert.values[typeIndex], 'apartment');
});

test('Buyer Matching save replays the original response and rejects payload changes for the same key', async () => {
  const pool = scopedPool();
  const repository = createBuyerMatchingRepository(pool);
  const payload = { city: 'Воронеж', notes: 'private buyer context', requestId: 'save-idempotency-1' };
  const first = await repository.save(principal('agent', agentId), leadId, payload);
  const replay = await repository.save(principal('agent', agentId), leadId, payload);
  assert.deepEqual(JSON.parse(JSON.stringify(replay)), JSON.parse(JSON.stringify(first)));
  assert.equal(first.requirement.notes, undefined);
  const saveSnapshot = pool.calls.find(call => call.sql?.includes('key_buyer_command_complete'));
  assert.ok(saveSnapshot);
  assert.equal(saveSnapshot.values[5].includes('private buyer context'), false);
  assert.equal(saveSnapshot.values[5].includes('"notes"'), false);
  assert.equal(pool.calls.filter(call => call.sql?.startsWith('INSERT INTO key_buyer_requirements')).length, 1);
  await assert.rejects(
    repository.save(principal('agent', agentId), leadId, { city: 'Липецк', requestId: payload.requestId }),
    error => error.status === 409 && error.message === 'buyer_command_payload_conflict'
  );
  assert.equal(pool.calls.filter(call => call.sql?.startsWith('INSERT INTO key_buyer_requirements')).length, 1);
});

test('Buyer Matching mutations require a bounded non-empty request ID before acquiring a connection', async () => {
  for (const requestId of [undefined, '', '   ', 'x'.repeat(201), 'bad' + String.fromCharCode(0) + 'key']) {
    const pool = scopedPool();
    const repository = createBuyerMatchingRepository(pool);
    await assert.rejects(
      repository.save(principal('agent', agentId), leadId, { city: 'Воронеж', requestId }),
      error => error.message === 'invalid_request_id'
    );
    assert.equal(pool.calls.length, 0);
  }
});

test('suggestion repository retains evaluator inputs and independent SQL parity metrics', async () => {
  const requirement = {
    id: requirementId, lead_id: leadId, status: 'active', property_type: 'apartment',
    property_type_explicit: false, criterion_importance: {}, city: 'Воронеж', districts: [],
    budget_min: null, budget_max: null, rooms_min: null, rooms_max: null,
    area_min_sqm: null, area_max_sqm: null, payment_methods: [], mortgage_preferred: null,
    desired_move_in: null, notes: 'Важный контекст покупателя', created_by: managerId,
    updated_by: managerId, created_at: '2026-12-29T09:00:00.000Z', updated_at: '2026-12-29T09:00:00.000Z'
  };
  const pool = scopedPool({ requirement });
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.suggest(principal('manager', managerId), leadId);
  assert.equal(result.requirement.notes, 'Важный контекст покупателя');
  assert.equal(result.requirement.created_by, undefined);
  assert.equal(result.requirement.id, undefined);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].matchingV2.disposition, 'qualified');
  assert.deepEqual(result.items[0].matchingV2SqlMetrics, { coveragePercent: 100 });
  assert.equal(result.items[0].rooms, 2, 'the evaluator input remains available inside the repository');
  assert.equal(result.items[0].address, 'Центральный район');
  const requirementRead = pool.calls.find(call => call.sql?.includes('FROM key_buyer_requirements WHERE lead_id=$1::uuid FOR SHARE'));
  assert.equal(requirementRead.sql.includes('SELECT *'), false);
  assert.equal(requirementRead.sql.startsWith('SELECT id,'), true);
  assert.equal(requirementRead.sql.includes('created_by'), false);
  const candidateQuery = pool.calls.find(call => call.sql?.includes('WITH candidates AS'));
  assert.equal(candidateQuery.values[0], requirementId, 'the internal requirement key remains available to SQL shortlist exclusion');
});

test('unsupported roles are rejected before database access', async () => {
  const pool = scopedPool();
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.get(principal('admin', managerId), leadId),
    error => error.status === 403
  );
  assert.equal(pool.calls.length, 0);
});


function shortlistPool({ requirementStatus = 'active', propertyAvailable = true, evidenceSchema = true, heldShowing = false, itemBelongsToLead = true, actorActive = true } = {}) {
  const calls = [];
  const pool = {
    calls,
    async query() { throw new Error('unexpected_pool_query'); },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
          if (sql.includes('key_buyer_command_begin')) return { rowCount: 1, rows: [{ outcome: 'started', response_snapshot: null }] };
          if (sql.includes('key_buyer_command_complete')) return { rowCount: 1, rows: [{ completed: true }] };
          if (sql.includes('FROM key_users')) return { rowCount: actorActive ? 1 : 0, rows: actorActive ? [{ id: values[0], role: 'manager', active: true }] : [] };
          if (sql.includes('SELECT l.lead_id FROM key_leads l')) return { rowCount: 1, rows: [{ lead_id: leadId }] };
          if (sql.includes('SELECT si.* FROM key_buyer_shortlist_items')) {
            return itemBelongsToLead ? { rowCount: 1, rows: [{ id: 'e8b0d1e2-1234-4234-9234-123456789abc', property_id: 'f8b0d1e2-1234-4234-9234-123456789abc', status: 'proposed', position: 0, note: '' }] } : { rowCount: 0, rows: [] };
          }
          if (sql.includes('SELECT id,status FROM key_buyer_requirements')) {
            return { rowCount: 1, rows: [{ id: requirementId, status: requirementStatus }] };
          }
          if (sql.includes('SELECT p.id') && sql.includes('FOR SHARE OF p,pr,d')) {
            return { rowCount: propertyAvailable ? 1 : 0, rows: propertyAvailable ? [{ id: 'f8b0d1e2-1234-4234-9234-123456789abc' }] : [] };
          }
          if (sql.includes('to_regclass')) {
            return { rowCount: 1, rows: [{ relation: evidenceSchema ? 'key_calendar_event_properties' : null }] };
          }
          if (sql.includes("e.event_purpose='showing'")) {
            return { rowCount: heldShowing ? 1 : 0, rows: heldShowing ? [{ id: 'a8b0d1e2-1234-4234-9234-123456789abc' }] : [] };
          }
          if (sql.startsWith('UPDATE key_buyer_shortlist_items')) {
            return { rowCount: 1, rows: [{ id: values.at(-1), status: values[0], position: 0, note: '' }] };
          }
          if (sql.includes('INSERT INTO key_audit_events')) return { rowCount: 1, rows: [] };
          throw new Error('unexpected_transaction_query: ' + sql);
        },
        release() {}
      };
    }
  };
  return pool;
}

test('shortlist position rejects booleans and blank strings before database access', async () => {
  for (const position of [true, false, '   ']) {
    const pool = shortlistPool();
    const repository = createBuyerMatchingRepository(pool);
    await assert.rejects(
      repository.addProperty(principal('manager', managerId), leadId, 'f8b0d1e2-1234-4234-9234-123456789abc', { position, requestId: 'invalid-position-' + String(position) }),
      error => error.message === 'invalid_shortlist_position'
    );
    assert.equal(pool.calls.length, 0, 'invalid position must be rejected before acquiring a connection');
  }
});

test('shortlist update response and idempotency snapshot exclude free-text notes', async () => {
  const pool = shortlistPool();
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.updateItem(
    principal('manager', managerId), leadId,
    'e8b0d1e2-1234-4234-9234-123456789abc',
    { status: 'removed', note: 'sensitive follow-up context', requestId: 'shortlist-update-free-text' }
  );
  assert.equal(result.note, undefined);
  const snapshot = pool.calls.find(call => call.sql?.includes('key_buyer_command_complete'));
  assert.ok(snapshot);
  assert.equal(snapshot.values[5].includes('sensitive follow-up context'), false);
  assert.equal(snapshot.values[5].includes('"note"'), false);
});

test('shortlist item from another lead cannot be updated through the supplied lead route', async () => {
  const pool = shortlistPool({ itemBelongsToLead: false });
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.updateItem(
    principal('manager', managerId),
    leadId,
    'e8b0d1e2-1234-4234-9234-123456789abc',
    { status: 'removed', requestId: 'foreign-shortlist-update' }
  );
  assert.equal(result, null);
  const parentScopedLookup = pool.calls.find(call => call.sql.includes('SELECT si.* FROM key_buyer_shortlist_items'));
  assert.ok(parentScopedLookup);
  assert.match(parentScopedLookup.sql.replace(/\s+/g, ' '), /JOIN key_buyer_requirements r ON r\.id=si\.requirement_id WHERE r\.lead_id=\$1::uuid AND si\.id=\$2::uuid/);
  assert.deepEqual(parentScopedLookup.values, [leadId, 'e8b0d1e2-1234-4234-9234-123456789abc']);
  assert.equal(pool.calls.some(call => call.sql.startsWith('UPDATE key_buyer_shortlist_items')), false);
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_audit_events')), false);
});

test('shortlist cannot be marked presented without a completed held showing for the same lead and property', async () => {
  const pool = shortlistPool({ heldShowing: false });
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'presented', requestId: 'presented-no-evidence' }),
    error => error.message === 'shortlist_item_not_presented_at_held_showing'
  );
  const evidenceQuery = pool.calls.find(call => call.sql.includes("e.event_purpose='showing'"));
  assert.ok(evidenceQuery);
  const normalizedSql = evidenceQuery.sql.replace(/\s+/g, ' ');
  assert.match(normalizedSql, /e\.lead_id=\$1::uuid AND e\.event_purpose='showing' AND e\.status='completed' AND e\.attendance_result='held' AND ep\.property_id=\$2::uuid/);
  assert.deepEqual(evidenceQuery.values, [leadId, 'f8b0d1e2-1234-4234-9234-123456789abc']);
});

test('shortlist presented state remains unavailable until calendar property evidence schema is installed', async () => {
  const pool = shortlistPool({ evidenceSchema: false });
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'presented', requestId: 'presented-no-calendar-schema' }),
    error => error.message === 'showing_evidence_unavailable'
  );
});

test('shortlist active status and inventory are revalidated before interested/presented updates', async () => {
  const paused = createBuyerMatchingRepository(shortlistPool({ requirementStatus: 'paused' }));
  await assert.rejects(
    paused.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'interested', requestId: 'paused-requirement' }),
    error => error.message === 'buyer_requirement_not_active'
  );
  const unavailable = createBuyerMatchingRepository(shortlistPool({ propertyAvailable: false }));
  await assert.rejects(
    unavailable.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'presented', requestId: 'unavailable-inventory' }),
    error => error.message === 'property_not_available'
  );
});

test('agent assignment scope blocks every Buyer Matching repository operation before buyer data access', async () => {
  const operations = [
    ['get', repository => repository.get(principal('agent', agentId), leadId)],
    ['save', repository => repository.save(principal('agent', agentId), leadId, { city: 'Воронеж', requestId: 'scope-save' })],
    ['addProperty', repository => repository.addProperty(principal('agent', agentId), leadId, 'f8b0d1e2-1234-4234-9234-123456789abc', { requestId: 'scope-add' })],
    ['suggest', repository => repository.suggest(principal('agent', agentId), leadId)],
    ['updateItem', repository => repository.updateItem(principal('agent', agentId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'removed', requestId: 'scope-update' })]
  ];

  for (const [name, invoke] of operations) {
    const pool = scopedPool({ assigned: false, requirement: { id: requirementId, lead_id: leadId, status: 'active' } });
    const repository = createBuyerMatchingRepository(pool);
    assert.equal(await invoke(repository), null, name + ' must hide a lead outside the agent assignment scope');
    const scope = pool.calls.find(call => call.sql?.includes('SELECT l.lead_id FROM key_leads l'));
    assert.ok(scope, name + ' must perform the lead scope check');
    assert.deepEqual(scope.values, [leadId, 'agent', agentId], name + ' must bind the trusted agent identity');
    assert.equal(
      pool.calls.some(call => call.sql?.includes('key_buyer_requirements') || call.sql?.includes('key_buyer_shortlist_items') || call.sql?.includes('key_properties')),
      false,
      name + ' must not read or mutate buyer/shortlist/inventory data after scope denial'
    );
    assert.ok(pool.calls.some(call => call.sql === 'ROLLBACK'), name + ' must roll back the denied transaction');
  }
});

test('unsupported roles are rejected before database access for every Buyer Matching operation', async () => {
  const operations = [
    repository => repository.get(principal('operations', managerId), leadId),
    repository => repository.save(principal('admin', managerId), leadId, { city: 'Воронеж' }),
    repository => repository.addProperty(principal('admin', managerId), leadId, 'f8b0d1e2-1234-4234-9234-123456789abc'),
    repository => repository.suggest(principal('admin', managerId), leadId),
    repository => repository.updateItem(principal('admin', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'removed' })
  ];
  for (const invoke of operations) {
    const pool = scopedPool();
    const repository = createBuyerMatchingRepository(pool);
    await assert.rejects(invoke(repository), error => error.status === 403);
    assert.equal(pool.calls.length, 0, 'unsupported role must be rejected before acquiring a database connection');
  }
});


test('buyer requirement rejects impossible calendar dates before opening a database transaction', async () => {
  const pool = scopedPool();
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.save(principal('agent', agentId), leadId, {
      city: 'Воронеж', desiredMoveIn: '2026-02-31', requestId: 'invalid-calendar-date'
    }),
    error => error.message === 'invalid_desiredMoveIn'
  );
  assert.equal(pool.calls.length, 0, 'invalid calendar dates must be rejected before acquiring a connection');
});


test('buyer requirement rejects fractional room counts before opening a database transaction', async () => {
  for (const field of ['roomsMin', 'roomsMax']) {
    const pool = scopedPool();
    const repository = createBuyerMatchingRepository(pool);
    await assert.rejects(
      repository.save(principal('agent', agentId), leadId, {
        city: 'Воронеж', [field]: 1.5, requestId: 'fractional-' + field
      }),
      error => error.message === 'invalid_' + field
    );
    assert.equal(pool.calls.length, 0, field + ' must be validated before acquiring a connection');
  }
});


test('buyer requirement rejects boolean and blank-string numeric inputs before database access', async () => {
  for (const value of [true, false, '   ']) {
    const pool = scopedPool();
    const repository = createBuyerMatchingRepository(pool);
    await assert.rejects(
      repository.save(principal('agent', agentId), leadId, {
        city: 'Воронеж', budgetMin: value, requestId: 'invalid-budget-input'
      }),
      error => error.message === 'invalid_budgetMin'
    );
    assert.equal(pool.calls.length, 0, 'invalid numeric input must be rejected before acquiring a connection');
  }
});


function addPropertyPool({ requirementStatus = 'active', propertyAvailable = true, existingStatus = null, actorActive = true } = {}) {
  const calls = [];
  const itemId = 'e8b0d1e2-1234-4234-9234-123456789abc';
  const propertyId = 'f8b0d1e2-1234-4234-9234-123456789abc';
  const pool = {
    calls,
    async query() { throw new Error('unexpected_pool_query'); },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
          if (sql.includes('key_buyer_command_begin')) return { rowCount: 1, rows: [{ outcome: 'started', response_snapshot: null }] };
          if (sql.includes('key_buyer_command_complete')) return { rowCount: 1, rows: [{ completed: true }] };
          if (sql.includes('FROM key_users')) return { rowCount: actorActive ? 1 : 0, rows: actorActive ? [{ id: values[0], role: 'manager', active: true }] : [] };
          if (sql.includes('SELECT l.lead_id FROM key_leads l')) return { rowCount: 1, rows: [{ lead_id: leadId }] };
          if (sql.includes('SELECT id,status FROM key_buyer_requirements')) {
            return { rowCount: 1, rows: [{ id: requirementId, status: requirementStatus }] };
          }
          if (sql.includes('SELECT p.id') && sql.includes('FOR SHARE OF p,pr,d')) {
            return { rowCount: propertyAvailable ? 1 : 0, rows: propertyAvailable ? [{ id: propertyId }] : [] };
          }
          if (sql.includes('SELECT * FROM key_buyer_shortlist_items WHERE requirement_id=$1::uuid AND property_id=$2::uuid')) {
            return existingStatus
              ? { rowCount: 1, rows: [{ id: itemId, property_id: propertyId, status: existingStatus, position: 1, note: 'old note' }] }
              : { rowCount: 0, rows: [] };
          }
          if (sql.startsWith('INSERT INTO key_buyer_shortlist_items')) {
            return { rowCount: 1, rows: [{ id: itemId, property_id: propertyId, status: 'proposed', position: values[2], note: values[3] }] };
          }
          if (sql.startsWith("UPDATE key_buyer_shortlist_items SET status='proposed'")) {
            return { rowCount: 1, rows: [{ id: itemId, property_id: propertyId, status: 'proposed', position: values[1], note: values[2] }] };
          }
          if (sql.includes('INSERT INTO key_audit_events')) return { rowCount: 1, rows: [] };
          throw new Error('unexpected_transaction_query: ' + sql);
        },
        release() {}
      };
    }
  };
  return pool;
}

test('adding an eligible property creates one shortlist item and a minimized audit event', async () => {
  const pool = addPropertyPool();
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.addProperty(
    principal('manager', managerId),
    leadId,
    'f8b0d1e2-1234-4234-9234-123456789abc',
    { position: 3, note: 'Buyer requested a follow-up', requestId: 'shortlist-add-1' }
  );

  assert.equal(result.duplicate, false);
  assert.equal(result.item.status, 'proposed');
  assert.equal(result.item.position, 3);
  assert.equal(result.item.note, undefined);
  const snapshot = pool.calls.find(call => call.sql?.includes('key_buyer_command_complete'));
  assert.ok(snapshot);
  assert.equal(snapshot.values[5].includes('Buyer requested a follow-up'), false);
  assert.equal(snapshot.values[5].includes('"note"'), false);
  const insert = pool.calls.find(call => call.sql.startsWith('INSERT INTO key_buyer_shortlist_items'));
  assert.ok(insert);
  const audit = pool.calls.find(call => call.sql.includes('INSERT INTO key_audit_events'));
  assert.ok(audit);
  assert.equal(audit.values[2], JSON.stringify({ status: null }));
  assert.equal(audit.values[3], JSON.stringify({ status: 'proposed', position: 3 }));
  assert.equal(audit.values[4], 'shortlist-add-1');
  assert.ok(pool.calls.some(call => call.sql === 'COMMIT'));
  assert.equal(pool.calls.some(call => call.sql === 'ROLLBACK'), false);
});

test('adding an already-listed property is a no-write duplicate and emits no second audit event', async () => {
  const pool = addPropertyPool({ existingStatus: 'proposed' });
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.addProperty(
    principal('manager', managerId),
    leadId,
    'f8b0d1e2-1234-4234-9234-123456789abc',
    { position: 9, note: 'Must not overwrite the existing item', requestId: 'shortlist-add-duplicate' }
  );

  assert.equal(result.duplicate, true);
  assert.equal(result.item.status, 'proposed');
  assert.equal(result.item.position, 1);
  assert.equal(pool.calls.some(call => call.sql.startsWith('INSERT INTO key_buyer_shortlist_items')), false);
  assert.equal(pool.calls.some(call => call.sql.startsWith('UPDATE key_buyer_shortlist_items')), false);
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_audit_events')), false);
  assert.ok(pool.calls.some(call => call.sql === 'COMMIT'));
});

test('adding a previously removed property reactivates the existing row and records one audit event', async () => {
  const pool = addPropertyPool({ existingStatus: 'removed' });
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.addProperty(
    principal('manager', managerId),
    leadId,
    'f8b0d1e2-1234-4234-9234-123456789abc',
    { position: 4, note: 'Re-added after renewed interest', requestId: 'shortlist-add-again' }
  );

  assert.equal(result.duplicate, false);
  assert.equal(result.item.status, 'proposed');
  assert.equal(result.item.position, 4);
  const reactivate = pool.calls.find(call => call.sql.startsWith("UPDATE key_buyer_shortlist_items SET status='proposed'"));
  assert.ok(reactivate);
  assert.equal(reactivate.values[1], 4);
  assert.equal(reactivate.values[2], 'Re-added after renewed interest');
  assert.equal(pool.calls.some(call => call.sql.startsWith('INSERT INTO key_buyer_shortlist_items')), false);
  const audit = pool.calls.find(call => call.sql.includes('INSERT INTO key_audit_events'));
  assert.ok(audit);
  assert.equal(audit.values[2], JSON.stringify({ status: 'removed' }));
  assert.equal(audit.values[3], JSON.stringify({ status: 'proposed', position: 4 }));
  assert.equal(audit.values[4], 'shortlist-add-again');
  assert.ok(pool.calls.some(call => call.sql === 'COMMIT'));
});

test('shortlist add rejects unavailable inventory without inserting an item or audit event', async () => {
  const pool = addPropertyPool({ propertyAvailable: false });
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.addProperty(
      principal('manager', managerId),
      leadId,
      'f8b0d1e2-1234-4234-9234-123456789abc',
      { requestId: 'shortlist-add-unavailable' }
    ),
    error => error.message === 'property_not_available'
  );

  assert.equal(pool.calls.some(call => call.sql.startsWith('INSERT INTO key_buyer_shortlist_items')), false);
  assert.equal(pool.calls.some(call => call.sql.startsWith('UPDATE key_buyer_shortlist_items')), false);
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_audit_events')), false);
  assert.ok(pool.calls.some(call => call.sql === 'ROLLBACK'));
  assert.equal(pool.calls.some(call => call.sql === 'COMMIT'), false);
});
