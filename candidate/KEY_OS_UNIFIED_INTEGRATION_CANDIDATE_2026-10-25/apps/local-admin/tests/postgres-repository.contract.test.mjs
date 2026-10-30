import test from 'node:test';
import assert from 'node:assert/strict';
import { PostgresRepository } from '../src/repositories/postgres-repository.mjs';

const org = '11111111-1111-4111-8111-111111111111';
const actor = '22222222-2222-4222-8222-222222222222';

function fakePool({ failAudit = false, staleVersion = false, orgStatus = 'active', membershipStatus = 'active', userStatus = 'active', role = 'admin', assigneeRole = 'agent', assigneeMembershipStatus = 'active', assigneeUserStatus = 'active' } = {}) {
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql: String(sql), params });
      if (String(sql).includes('SELECT status FROM organizations')) return { rows: [{ status: orgStatus }] };
      if (String(sql).includes('FROM organization_memberships m')) {
        const isAssignee = params[1] !== actor;
        return { rows: [{
          membership_status: isAssignee ? assigneeMembershipStatus : membershipStatus,
          user_status: isAssignee ? assigneeUserStatus : userStatus,
          organization_status: orgStatus,
          role: isAssignee ? assigneeRole : role
        }] };
      }
      if (String(sql).includes('INSERT INTO audit_log') && failAudit) throw new Error('audit_write_failed');
      if (String(sql).includes('UPDATE leads')) return { rows: staleVersion ? [] : [{ id: '33333333-3333-4333-8333-333333333333', name: 'Demo', phone: 'x', email: null, source: null, status: 'qualified', assigned_to_user_id: null, version: 2, created_at: new Date('2026-01-01T00:00:00Z'), updated_at: new Date('2026-01-02T00:00:00Z') }] };
      if (String(sql).includes('UPDATE tasks')) return { rows: [{ id: '55555555-5555-4555-8555-555555555555', lead_id: '33333333-3333-4333-8333-333333333333', title: 'Call client', status: 'done', due_at: null, version: 2, created_at: new Date('2026-01-01T00:00:00Z'), updated_at: new Date('2026-01-02T00:00:00Z') }] };
      if (String(sql).includes('SELECT version FROM leads')) return { rows: [{ version: 2 }] };
      return { rows: [] };
    },
    release() { calls.push({ sql: 'RELEASE', params: [] }); }
  };
  return { calls, pool: { async connect() { return client; }, async query(sql, params) { calls.push({ sql: String(sql), params }); return { rows: [] }; } } };
}

test('PostgresRepository uses a SQL transaction and rolls back if audit persistence fails', async () => {
  const { pool, calls } = fakePool({ failAudit: true });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await assert.rejects(() => repository.transaction(tx => tx.recordAudit('lead.updated', 'lead', '33333333-3333-4333-8333-333333333333', {})), /audit_write_failed/);
  assert.ok(calls.some(c => c.sql === 'BEGIN'));
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
  assert.ok(!calls.some(c => c.sql === 'COMMIT'));
});

test('PostgresRepository scopes optimistic updates by organization and expected version', async () => {
  const { pool, calls } = fakePool({ staleVersion: true });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  const result = await repository.transaction(tx => tx.updateLead('33333333-3333-4333-8333-333333333333', 1, { status: 'closed', updatedAt: '2026-01-02T00:00:00.000Z' }));
  assert.equal(result.kind, 'conflict');
  const update = calls.find(c => c.sql.includes('UPDATE leads'));
  assert.match(update.sql, /organization_id=\$\d+ AND version=\$\d+/);
  assert.ok(update.params.includes(org));
  assert.ok(update.params.includes(1));
});

test('PostgresRepository persists and returns task updatedAt during a versioned update', async () => {
  const { pool, calls } = fakePool();
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  const updatedAt = '2026-01-02T00:00:00.000Z';
  const result = await repository.transaction(tx => tx.updateTask('55555555-5555-4555-8555-555555555555', 1, { status: 'done', updatedAt }));
  assert.equal(result.kind, 'updated');
  assert.equal(result.item.updatedAt, updatedAt);
  const update = calls.find(c => c.sql.includes('UPDATE tasks'));
  assert.ok(update);
  assert.match(update.sql, /updated_at=\$\d+/);
  assert.ok(update.params.includes(updatedAt));
});

test('PostgresRepository refuses missing or malformed organization scope', () => {
  assert.throws(() => new PostgresRepository({ pool: { connect() {}, query() {} } }), /organizationId_must_be_uuid/);
});


test('PostgresRepository rejects inactive actor membership before invoking transaction work', async () => {
  const { pool, calls } = fakePool({ membershipStatus: 'suspended' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  let workCalled = false;
  await assert.rejects(() => repository.transaction(async () => { workCalled = true; }), /active_organization_membership_required/);
  assert.equal(workCalled, false);
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
  assert.ok(!calls.some(c => c.sql === 'COMMIT'));
});

test('PostgresRepository rejects inactive organization before invoking transaction work', async () => {
  const { pool, calls } = fakePool({ orgStatus: 'suspended' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  let workCalled = false;
  await assert.rejects(() => repository.transaction(async () => { workCalled = true; }), /organization_not_active/);
  assert.equal(workCalled, false);
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
});

test('PostgresRepository rejects inactive assignee before inserting lead', async () => {
  const { pool, calls } = fakePool({ assigneeMembershipStatus: 'suspended' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  const assignedUser = '44444444-4444-4444-8444-444444444444';
  await assert.rejects(() => repository.transaction(tx => tx.insertLead({
    id: '33333333-3333-4333-8333-333333333333', name: 'Synthetic', phone: '+70000000000', email: '', source: 'test', status: 'new', assignedTo: assignedUser, version: 1, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'
  })), /active_organization_membership_required/);
  assert.ok(!calls.some(c => c.sql.includes('INSERT INTO leads')));
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
});

test('PostgresRepository permits assigning a lead to an active agent in the same organization', async () => {
  const { pool, calls } = fakePool({ assigneeRole: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  const assignedUser = '44444444-4444-4444-8444-444444444444';
  await repository.transaction(tx => tx.insertLead({
    id: '33333333-3333-4333-8333-333333333333', name: 'Synthetic', phone: '+70000000000', email: '', source: 'test', status: 'new', assignedTo: assignedUser, version: 1, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'
  }));
  const assignmentCheck = calls.find(c => c.sql.includes('FROM organization_memberships m') && c.params[1] === assignedUser);
  assert.ok(assignmentCheck);
  assert.ok(calls.some(c => c.sql.includes('INSERT INTO leads')));
});

test('PostgresRepository rejects assigning a lead to an active manager or admin', async t => {
  for (const assigneeRole of ['manager', 'admin']) {
    await t.test(`rejects ${assigneeRole}`, async () => {
      const { pool, calls } = fakePool({ assigneeRole });
      const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
      const assignedUser = '44444444-4444-4444-8444-444444444444';
      await assert.rejects(() => repository.transaction(tx => tx.insertLead({
        id: '33333333-3333-4333-8333-333333333333', name: 'Synthetic', phone: '+70000000000', email: '', source: 'test', status: 'new', assignedTo: assignedUser, version: 1, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'
      })), /active_agent_membership_required/);
      assert.ok(!calls.some(c => c.sql.includes('INSERT INTO leads')));
      assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
    });
  }
});

test('PostgresRepository rejects reassigning a lead to a non-agent even when actor may reassign', async () => {
  const { pool, calls } = fakePool({ assigneeRole: 'manager' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await assert.rejects(() => repository.transaction(tx => tx.updateLead('33333333-3333-4333-8333-333333333333', 1, {
    assignedTo: '44444444-4444-4444-8444-444444444444'
  })), /active_agent_membership_required/);
  assert.ok(!calls.some(c => c.sql.includes('UPDATE leads')));
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
});


test('PostgresRepository refuses missing actor identity', () => {
  const { pool } = fakePool();
  assert.throws(() => new PostgresRepository({ pool, organizationId: org }), /actorUserId_must_be_uuid/);
});


test('PostgresRepository refuses list reads for an inactive actor membership', async () => {
  const { pool, calls } = fakePool({ membershipStatus: 'suspended' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await assert.rejects(() => repository.list('leads'), /active_organization_membership_required/);
  assert.ok(!calls.some(c => c.sql.includes('SELECT * FROM leads WHERE organization_id')));
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
});

test('PostgresRepository refuses dashboard reads for an inactive actor membership', async () => {
  const { pool, calls } = fakePool({ membershipStatus: 'suspended' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await assert.rejects(() => repository.getDashboardSummary(), /active_organization_membership_required/);
  assert.ok(!calls.some(c => c.sql.includes('SELECT count(*)::int FROM leads')));
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
});


test('agent lead list is filtered to the authenticated assignee in SQL', async () => {
  const { pool, calls } = fakePool({ role: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await repository.list('leads');
  const query = calls.find(c => c.sql.includes('SELECT l.* FROM leads l WHERE'));
  assert.ok(query);
  assert.match(query.sql, /assigned_to_user_id\s*=\s*\$3/);
  assert.ok(query.params.includes(actor));
});


test('manager lead list is company-wide within the active organization, including unassigned and other agents’ leads', async () => {
  const { pool, calls } = fakePool({ role: 'manager' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await repository.list('leads');
  const query = calls.find(c => c.sql.includes('SELECT l.* FROM leads l WHERE'));
  assert.ok(query);
  assert.match(query.sql, /l\.organization_id=\$1/);
  assert.doesNotMatch(query.sql, /assigned_to_user_id/);
  assert.deepEqual(query.params.slice(0, 2), [org, 51]);
});

test('manager direct lead lookup is organization-scoped but not assignee-scoped', async () => {
  const { pool, calls } = fakePool({ role: 'manager' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await repository.transaction(tx => tx.getLead('33333333-3333-4333-8333-333333333333'));
  const query = calls.find(c => c.sql.includes('SELECT * FROM leads WHERE organization_id=$1 AND id=$2'));
  assert.ok(query);
  assert.deepEqual(query.params, [org, '33333333-3333-4333-8333-333333333333']);
  assert.doesNotMatch(query.sql, /assigned_to_user_id/);
});

test('admin lead list is organization-wide but cannot cross organization boundaries', async () => {
  const { pool, calls } = fakePool({ role: 'admin' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await repository.list('leads');
  const query = calls.find(c => c.sql.includes('SELECT l.* FROM leads l WHERE'));
  assert.ok(query);
  assert.match(query.sql, /l\.organization_id=\$1/);
  assert.deepEqual(query.params.slice(0, 2), [org, 51]);
  assert.doesNotMatch(query.sql, /assigned_to_user_id/);
});

test('agent cannot read organization-wide audit log', async () => {
  const { pool, calls } = fakePool({ role: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await assert.rejects(() => repository.list('audit'), /role_not_authorized:audit\.read/);
  assert.ok(!calls.some(c => c.sql.includes('SELECT * FROM audit_log WHERE organization_id')));
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
});

test('agent dashboard aggregates only assigned leads and related records without audit details', async () => {
  const { pool, calls } = fakePool({ role: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  const summary = await repository.getDashboardSummary();
  assert.deepEqual(summary.recentAudit, []);
  const query = calls.find(c => c.sql.includes('AS "openTasks"'));
  assert.ok(query);
  assert.match(query.sql, /assigned_to_user_id=\$2/);
  assert.ok(query.params.includes(actor));
  assert.ok(!calls.some(c => c.sql.includes('SELECT * FROM audit_log')));
});

test('agent cannot create a lead while create permissions remain unapproved', async () => {
  const { pool, calls } = fakePool({ role: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await assert.rejects(() => repository.transaction(tx => tx.insertLead({ id: '33333333-3333-4333-8333-333333333333' })), /role_not_authorized:lead\.create/);
  assert.ok(!calls.some(c => c.sql.includes('INSERT INTO leads')));
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
});

test('agent cannot reassign a lead even by manually supplying assignedTo', async () => {
  const { pool, calls } = fakePool({ role: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await assert.rejects(() => repository.transaction(tx => tx.updateLead('33333333-3333-4333-8333-333333333333', 1, { assignedTo: '44444444-4444-4444-8444-444444444444' })), /role_not_authorized:lead\.reassign/);
  assert.ok(!calls.some(c => c.sql.includes('UPDATE leads')));
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
});

test('agent lead update SQL restricts mutation to leads assigned to that actor', async () => {
  const { pool, calls } = fakePool({ role: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await repository.transaction(tx => tx.updateLead('33333333-3333-4333-8333-333333333333', 1, { status: 'qualified' }));
  const update = calls.find(c => c.sql.includes('UPDATE leads'));
  assert.ok(update);
  assert.match(update.sql, /assigned_to_user_id=\$\d+/);
  assert.ok(update.params.includes(actor));
});

test('undefined viewer policy fails closed before organization data is queried', async () => {
  const { pool, calls } = fakePool({ role: 'viewer' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await assert.rejects(() => repository.list('leads'), /role_not_authorized:read/);
  assert.ok(!calls.some(c => c.sql.includes('SELECT * FROM leads WHERE organization_id')));
});

test('agent task list is restricted through assigned lead in SQL', async () => {
  const { pool, calls } = fakePool({ role: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await repository.list('tasks');
  const query = calls.find(c => c.sql.includes('SELECT t.* FROM tasks t'));
  assert.ok(query);
  assert.match(query.sql, /l\.assigned_to_user_id=\$3/);
  assert.ok(query.params.includes(actor));
});

test('agent event list hides unlinked and other agents events in SQL', async () => {
  const { pool, calls } = fakePool({ role: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await repository.list('events');
  const query = calls.find(c => c.sql.includes('SELECT e.* FROM external_event_ledger'));
  assert.ok(query);
  assert.match(query.sql, /e\.lead_id IS NOT NULL/);
  assert.match(query.sql, /l\.assigned_to_user_id=\$3/);
  assert.ok(query.params.includes(actor));
});

test('agent direct lead lookup includes assignee predicate', async () => {
  const { pool, calls } = fakePool({ role: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  await repository.transaction(tx => tx.getLead('33333333-3333-4333-8333-333333333333'));
  const query = calls.find(c => c.sql.includes('SELECT * FROM leads WHERE organization_id=$1 AND id=$2 AND assigned_to_user_id=$3'));
  assert.ok(query);
  assert.ok(query.params.includes(actor));
});


test('PostgresRepository applies keyset cursor and fetches one extra row in SQL', async () => {
  const { pool, calls } = fakePool({ role: 'agent' });
  const repository = new PostgresRepository({ pool, organizationId: org, actorUserId: actor });
  const cursor = { timestamp: '2026-01-01T00:00:00.000Z', id: '33333333-3333-4333-8333-333333333333' };
  await repository.list('leads', { limit: 20, cursor });
  const query = calls.find(c => c.sql.includes('SELECT l.* FROM leads l WHERE'));
  assert.ok(query);
  assert.match(query.sql, /l\.updated_at < \$3 OR \(l\.updated_at = \$3 AND l\.id > \$4\)/);
  assert.match(query.sql, /LIMIT \$2/);
  assert.deepEqual(query.params, [org, 21, cursor.timestamp, cursor.id, actor]);
});
