import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuyerMatchingRepository } from '../src/buyer-matching-repository.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const managerId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const requirementId = 'd8b0d1e2-1234-4234-9234-123456789abc';

function scopedPool({ assigned = true, requirement = null } = {}) {
  const calls = [];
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
          if (sql.includes('SELECT id,property_type,property_type_explicit,criterion_importance,city,districts')) {
            const responseFields = ['id','property_type','property_type_explicit','criterion_importance','city','districts',
              'budget_min','budget_max','rooms_min','rooms_max','area_min_sqm','area_max_sqm',
              'payment_methods','mortgage_preferred','desired_move_in','notes'];
            const projection = storedRequirement
              ? Object.fromEntries(responseFields.filter(key => key in storedRequirement).map(key => [key, storedRequirement[key]]))
              : null;
            return projection
              ? { rowCount: 1, rows: [projection] }
              : { rowCount: 0, rows: [] };
          }
          if (sql.includes('SELECT si.id,si.property_id,si.status,p.unit_number')) return { rowCount: 0, rows: [] };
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
  assert.deepEqual(result.items, []);
  assert.equal('id' in result.requirement, false);
  assert.equal('lead_id' in result.requirement, false);
  assert.equal('status' in result.requirement, false);
  const requirementRead = pool.calls.find(call => call.sql?.includes('SELECT id,property_type,property_type_explicit,criterion_importance,city,districts'));
  assert.ok(requirementRead);
  assert.doesNotMatch(requirementRead.sql, /SELECT\s+\*/);
  assert.doesNotMatch(requirementRead.sql, /created_by|updated_by|created_at|updated_at/);
  const shortlistRead = pool.calls.find(call => call.sql?.includes('SELECT si.id,si.property_id,si.status,p.unit_number'));
  assert.ok(shortlistRead);
  const shortlistProjection = shortlistRead.sql.slice(0, shortlistRead.sql.indexOf('FROM'));
  assert.match(shortlistProjection, /si\.id,si\.property_id,si\.status,p\.unit_number,p\.price,p\.currency/);
  assert.doesNotMatch(shortlistProjection, /position|note|created_at|updated_at|building|section|rooms|area_sqm|floor|finishing|layout_url|property_status|project_id|address|developer_id/);
  const scope = pool.calls.find(call => call.sql?.includes('SELECT l.lead_id FROM key_leads l'));
  assert.deepEqual(scope.values, [leadId, 'manager', managerId]);
  assert.match(scope.sql, /l\.request_type='purchase'/);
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

test('unsupported roles are rejected before database access', async () => {
  const pool = scopedPool();
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.get(principal('admin', managerId), leadId),
    error => error.status === 403
  );
  assert.equal(pool.calls.length, 0);
});


function shortlistPool({ requirementStatus = 'active', propertyAvailable = true, evidenceSchema = true, heldShowing = false } = {}) {
  const calls = [];
  const pool = {
    calls,
    async query() { throw new Error('unexpected_pool_query'); },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
          if (sql.includes('SELECT l.lead_id FROM key_leads l')) return { rowCount: 1, rows: [{ lead_id: leadId }] };
          if (sql.includes('SELECT si.* FROM key_buyer_shortlist_items')) {
            return { rowCount: 1, rows: [{ id: 'e8b0d1e2-1234-4234-9234-123456789abc', property_id: 'f8b0d1e2-1234-4234-9234-123456789abc', status: 'proposed', position: 0, note: '' }] };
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

test('shortlist presented transition is blocked pending owner-approved status graph', async () => {
  const pool = shortlistPool({ heldShowing: false });
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'presented' }),
    error => error.message === 'shortlist_status_transition_policy_not_approved'
  );
  assert.equal(pool.calls.some(call => call.sql.includes("e.event_purpose='showing' AND e.status='completed' AND e.attendance_result='held'")), false);
});

test('shortlist status transition is blocked before optional calendar evidence schema is queried', async () => {
  const pool = shortlistPool({ evidenceSchema: false });
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'presented' }),
    error => error.message === 'shortlist_status_transition_policy_not_approved'
  );
  assert.equal(pool.calls.some(call => call.sql.includes('to_regclass')), false);
});

test('interested and presented transitions remain blocked while status graph is unapproved', async () => {
  const paused = createBuyerMatchingRepository(shortlistPool({ requirementStatus: 'paused' }));
  await assert.rejects(
    paused.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'interested' }),
    error => error.message === 'shortlist_status_transition_policy_not_approved'
  );
  const unavailable = createBuyerMatchingRepository(shortlistPool({ propertyAvailable: false }));
  await assert.rejects(
    unavailable.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'presented' }),
    error => error.message === 'shortlist_status_transition_policy_not_approved'
  );
});


test('shortlist status changes are blocked until the owner approves a transition graph', async () => {
  const pool = shortlistPool();
  const repository = createBuyerMatchingRepository(pool);
  for (const status of ['presented','interested','rejected','removed']) {
    await assert.rejects(
      repository.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status }),
      error => error.message === 'shortlist_status_transition_policy_not_approved'
    );
  }
  assert.equal(pool.calls.some(call => call.sql.startsWith('UPDATE key_buyer_shortlist_items')), false);
});

function addPropertyPool({ inventoryEligible = true } = {}) {
  const calls = [];
  const propertyId = 'f8b0d1e2-1234-4234-9234-123456789abc';
  const pool = {
    calls,
    async query() { throw new Error('unexpected_pool_query'); },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
          if (sql.includes('SELECT l.lead_id FROM key_leads l')) return { rowCount: 1, rows: [{ lead_id: leadId }] };
          if (sql.includes('SELECT id,status FROM key_buyer_requirements')) {
            return { rowCount: 1, rows: [{ id: requirementId, status: 'active' }] };
          }
          if (sql.includes('SELECT p.id') && sql.includes('FOR SHARE OF p,pr,d')) {
            return { rowCount: inventoryEligible ? 1 : 0, rows: inventoryEligible ? [{ id: propertyId }] : [] };
          }
          if (sql.includes('SELECT * FROM key_buyer_shortlist_items')) return { rowCount: 0, rows: [] };
          if (sql.startsWith('INSERT INTO key_buyer_shortlist_items')) {
            return { rowCount: 1, rows: [{ id: 'e8b0d1e2-1234-4234-9234-123456789abc', property_id: propertyId, status: 'proposed', position: 0, note: '' }] };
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

test('shortlist add rejects properties whose project or developer is not eligible', async () => {
  const pool = addPropertyPool({ inventoryEligible: false });
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.addProperty(principal('manager', managerId), leadId, 'f8b0d1e2-1234-4234-9234-123456789abc'),
    error => error.message === 'property_not_available'
  );
  const eligibility = pool.calls.find(call => call.sql.includes('FOR SHARE OF p,pr,d'));
  assert.ok(eligibility, 'inventory eligibility must be checked under row locks');
  assert.match(eligibility.sql, /JOIN key_projects pr ON pr\.id=p\.project_id/);
  assert.match(eligibility.sql, /JOIN key_developers d ON d\.id=pr\.developer_id/);
  assert.match(eligibility.sql, /pr\.status IN \('active','completed'\) AND d\.status='active'/);
});

test('shortlist add accepts an eligible property and commits the shortlist item', async () => {
  const pool = addPropertyPool({ inventoryEligible: true });
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.addProperty(principal('manager', managerId), leadId, 'f8b0d1e2-1234-4234-9234-123456789abc');
  assert.equal(result.item.status, 'proposed');
  assert.equal(result.duplicate, false);
  assert.ok(pool.calls.some(call => call.sql === 'COMMIT'));
});

test('agent assignment scope blocks every Buyer Matching repository operation before buyer data access', async () => {
  const operations = [
    ['get', repository => repository.get(principal('agent', agentId), leadId)],
    ['save', repository => repository.save(principal('agent', agentId), leadId, { city: 'Воронеж' })],
    ['addProperty', repository => repository.addProperty(principal('agent', agentId), leadId, 'f8b0d1e2-1234-4234-9234-123456789abc')],
    ['suggest', repository => repository.suggest(principal('agent', agentId), leadId)],
    ['updateItem', repository => repository.updateItem(principal('agent', agentId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'removed' })]
  ];

  for (const [name, invoke] of operations) {
    const pool = scopedPool({ assigned: false, requirement: { id: requirementId, lead_id: leadId, status: 'active' } });
    const repository = createBuyerMatchingRepository(pool);
    assert.equal(await invoke(repository), null, name + ' must hide an unassigned lead');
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


test('shortlist cannot be marked presented without a completed held showing for the same lead and property', async () => {
  const pool = shortlistPool({ heldShowing: false });
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'presented' }),
    error => error.message === 'shortlist_item_not_presented_at_held_showing'
  );
  assert.ok(pool.calls.some(call => call.sql.includes("e.event_purpose='showing' AND e.status='completed' AND e.attendance_result='held'")));
});

test('shortlist presented state remains unavailable until calendar property evidence schema is installed', async () => {
  const pool = shortlistPool({ evidenceSchema: false });
  const repository = createBuyerMatchingRepository(pool);
  await assert.rejects(
    repository.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'presented' }),
    error => error.message === 'showing_evidence_unavailable'
  );
});

test('shortlist active status and inventory are revalidated before interested/presented updates', async () => {
  const paused = createBuyerMatchingRepository(shortlistPool({ requirementStatus: 'paused' }));
  await assert.rejects(
    paused.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'interested' }),
    error => error.message === 'buyer_requirement_not_active'
  );
  const unavailable = createBuyerMatchingRepository(shortlistPool({ propertyAvailable: false }));
  await assert.rejects(
    unavailable.updateItem(principal('manager', managerId), leadId, 'e8b0d1e2-1234-4234-9234-123456789abc', { status: 'presented' }),
    error => error.message === 'property_not_available'
  );
});

function addPropertyPool({ inventoryEligible = true } = {}) {
  const calls = [];
  const propertyId = 'f8b0d1e2-1234-4234-9234-123456789abc';
  const pool = {
    calls,
    async query() { throw new Error('unexpected_pool_query'); },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
          if (sql.includes('SELECT l.lead_id FROM key_leads l')) return { rowCount: 1, rows: [{ lead_id: leadId }] };
          if (sql.includes('SELECT id,status FROM key_buyer_requirements')) {
            return { rowCount: 1, rows: [{ id: requirementId, status: 'active' }] };
          }
          if (sql.includes('SELECT p.id') && sql.includes('FOR SHARE OF p,pr,d')) {
            return { rowCount: inventoryEligible ? 1 : 0, rows: inventoryEligible ? [{ id: propertyId }] : [] };
          }
          if (sql.includes('SELECT * FROM key_buyer_shortlist_items')) return { rowCount: 0, rows: [] };
          if (sql.startsWith('INSERT INTO key_buyer_shortlist_items')) {
            return { rowCount: 1, rows: [{ id: 'e8b0d1e2-1234-4234-9234-123456789abc', property_id: propertyId, status: 'proposed', position: 0, note: '' }] };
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