import test from 'node:test';
import assert from 'node:assert/strict';
import { createLeadScopeRepository } from '../src/lead-scope-repository.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const otherId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const principal = { userId: agentId, role: 'agent', active: true };

test('lead list query is scoped in SQL to the trusted actor and bounded', async () => {
  let captured;
  const repo = createLeadScopeRepository({ async query(sql, values) { captured = { sql, values }; return { rows: [{ lead_id: leadId }] }; } });
  const rows = await repo.listAssignedLeads(principal, { limit: 25 });
  assert.equal(rows[0].lead_id, leadId);
  assert.match(captured.sql, /l\.request_type/);
  assert.match(captured.sql, /l\.qualification_status, l\.disqualification_reason/);
  assert.match(captured.sql, /l\.responsible_user_id = \$1::uuid/);
  assert.match(captured.sql, /JOIN key_contact_identity_roots AS roots ON roots\.id = l\.contact_id/);
  assert.match(captured.sql, /JOIN key_contacts AS c ON c\.id = roots\.root_id/);
  assert.match(captured.sql, /key_contact_identity_point_values AS phone_points/);
  assert.match(captured.sql, /COALESCE\(phone_points\.display_values\[1\], ''\) AS contact_phone/);
  assert.match(captured.sql, /COALESCE\(email_points\.display_values\[1\], ''\) AS contact_email/);
  assert.match(captured.sql, /ORDER BY l\.received_at DESC, l\.lead_id DESC/);
  assert.deepEqual(captured.values, [agentId, 25]);
});

test('single lead read enforces both lead ID and trusted actor in SQL', async () => {
  let captured;
  const repo = createLeadScopeRepository({ async query(sql, values) { captured = { sql, values }; return { rows: [] }; } });
  assert.equal(await repo.getAssignedLead(principal, leadId), null);
  assert.match(captured.sql, /l\.lead_id = \$1::uuid AND l\.responsible_user_id = \$2::uuid/);
  assert.match(captured.sql, /JOIN key_contact_identity_roots AS roots ON roots\.id = l\.contact_id/);
  assert.match(captured.sql, /COALESCE\(phone_points\.display_values\[1\], ''\) AS contact_phone/);
  assert.match(captured.sql, /COALESCE\(email_points\.display_values\[1\], ''\) AS contact_email/);
  assert.deepEqual(captured.values, [leadId, agentId]);
});

test('manager lead list reads agency lead fields including unassigned leads but excludes contact PII', async () => {
  let captured;
  const manager = { userId: agentId, role: 'manager', active: true };
  const repo = createLeadScopeRepository({
    async query(sql, values) {
      captured = { sql, values };
      return { rows: [{ lead_id: leadId, responsible_user_id: null }] };
    }
  });
  const rows = await repo.listAllLeadsForManager(manager, { limit: 25 });
  assert.equal(rows[0].lead_id, leadId);
  assert.equal(rows[0].responsible_user_id, null);
  assert.match(captured.sql, /l\.request_type/);
  assert.match(captured.sql, /l\.qualification_status, l\.disqualification_reason/);
  assert.doesNotMatch(captured.sql, /responsible_user_id\s*=\s*\$/);
  assert.doesNotMatch(captured.sql, /JOIN key_contacts|contact_name|contact_phone|contact_email|l\.contact_id/);
  assert.match(captured.sql, /ORDER BY l\.received_at DESC, l\.lead_id DESC/);
  assert.deepEqual(captured.values, [25]);
});

test('manager workload summary is a single aggregate without lead or contact rows', async () => {
  let captured;
  const manager = { userId: agentId, role: 'manager', active: true };
  const expected = {
    totalLeads: 3, unassignedLeads: 1, inactiveOwnerLeads: 1,
    openTasksForInactiveOwners: 2,
    agents: [{
      id: otherId, displayName: 'Agent Two',
      total: 1, active: 1, qualified: 1, closed: 0,
      openTasks: 3, overdueTasks: 1, dueTodayTasks: 2
    }]
  };
  const repo = createLeadScopeRepository({
    async query(sql, values) { captured = { sql, values }; return { rows: [expected] }; }
  });
  assert.deepEqual(await repo.getManagerWorkloadSummary(manager), expected);
  assert.deepEqual(captured.values, [agentId]);
  assert.match(captured.sql, /FROM key_users/);
  assert.match(captured.sql, /role='manager'/);
  assert.match(captured.sql, /role='agent'/);
  assert.match(captured.sql, /COUNT\(l\.lead_id\)/);
  assert.match(captured.sql, /qualification_status='qualified'/);
  assert.match(captured.sql, /responsible_user_id IS NULL/);
  assert.match(captured.sql, /NOT EXISTS/);
  assert.doesNotMatch(captured.sql, /key_contacts|contact_name|contact_phone|contact_email|SELECT l\.lead_id/);
  assert.equal(captured.sql.toLowerCase().includes('email'), false, 'workload aggregate must not select employee email');
  assert.match(captured.sql, /'id', id/);
});


test('manager workload summary includes bounded task counts without exposing task records', async () => {
  let captured;
  const manager = { userId: agentId, role: 'manager', active: true };
  const expected = {
    totalLeads: 3, unassignedLeads: 1, inactiveOwnerLeads: 1,
    openTasksForInactiveOwners: 2,
    agents: [{
      id: otherId, displayName: 'Agent Two',
      total: 1, active: 1, qualified: 1, closed: 0,
      openTasks: 3, overdueTasks: 1, dueTodayTasks: 2
    }]
  };
  const repo = createLeadScopeRepository({
    async query(sql, values) { captured = { sql, values }; return { rows: [{
      totalLeads: 3, unassignedLeads: 1, inactiveOwnerLeads: 1,
      openTasksForInactiveOwners: 2,
      agents: expected.agents
    }] }; }
  });
  assert.deepEqual(await repo.getManagerWorkloadSummary(manager), expected);
  assert.deepEqual(captured.values, [agentId]);
  assert.match(captured.sql, /task_counts AS/);
  assert.match(captured.sql, /JOIN key_leads AS linked_lead ON linked_lead\.lead_id\s*=\s*t\.lead_id/);
  assert.match(captured.sql, /t\.assigned_to/);
  assert.match(captured.sql, /t\.status\s*=\s*'open'/);
  assert.match(captured.sql, /transaction_timestamp\(\)/);
  assert.match(captured.sql, /date_trunc\('day', transaction_timestamp\(\)\)/);
  assert.match(captured.sql, /openTasksForInactiveOwners/);
  assert.doesNotMatch(captured.sql, /key_contacts|contact_name|contact_phone|contact_email|\bt\.(?:title|description|id)\b/);
  assert.equal(captured.sql.toLowerCase().includes('email'), false, 'workload aggregate must not select employee email');
});

test('manager workload summary rejects non-manager and inactive principals before database access', async () => {
  let calls = 0;
  const repo = createLeadScopeRepository({ async query() { calls++; return { rows: [] }; } });
  for (const candidate of [
    principal, { ...principal, role: 'admin' },
    { ...principal, role: 'manager', active: false },
    { ...principal, role: 'manager', userId: 'not-a-uuid' }
  ]) {
    await assert.rejects(repo.getManagerWorkloadSummary(candidate), error => error.status === 403);
  }
  assert.equal(calls, 0);
});


test('manager can read a lead by ID regardless of assignment, with bounded identifier validation', async () => {
  let captured;
  const manager = { userId: agentId, role: 'manager', active: true };
  const repo = createLeadScopeRepository({
    async query(sql, values) { captured = { sql, values }; return { rows: [{ lead_id: leadId, responsible_user_id: null }] }; }
  });
  const row = await repo.getLeadForManager(manager, leadId);
  assert.equal(row.lead_id, leadId);
  assert.doesNotMatch(captured.sql, /responsible_user_id\s*=\s*\$/);
  assert.doesNotMatch(captured.sql, /JOIN key_contacts|contact_name|contact_phone|contact_email|l\.contact_id/);
  assert.deepEqual(captured.values, [leadId]);
});

test('manager list supports the same stable composite cursor', async () => {
  let captured;
  const manager = { userId: agentId, role: 'manager', active: true };
  const repo = createLeadScopeRepository({ async query(sql, values) { captured = { sql, values }; return { rows: [] }; } });
  const before = { receivedAt: '2026-10-20T10:00:00.000Z', leadId };
  await repo.listAllLeadsForManager(manager, { limit: 10, before });
  assert.match(captured.sql, /\(l\.received_at, l\.lead_id\) < \(\$2::timestamptz, \$3::uuid\)/);
  assert.deepEqual(captured.values, [10, before.receivedAt, leadId]);
});

test('manager read methods reject agents, admin, operations and inactive principals before database access', async () => {
  let calls = 0;
  const repo = createLeadScopeRepository({ async query() { calls++; return { rows: [] }; } });
  for (const p of [
    principal,
    { ...principal, role: 'admin' },
    { ...principal, role: 'operations' },
    { ...principal, role: 'manager', active: false },
    { ...principal, role: 'manager', userId: 'not-a-uuid' }
  ]) {
    await assert.rejects(repo.listAllLeadsForManager(p), (error) => error.status === 403);
    await assert.rejects(repo.getLeadForManager(p, leadId), (error) => error.status === 403);
  }
  await assert.rejects(repo.getLeadForManager({ ...principal, role: 'manager' }, 'not-a-uuid'), (error) => error.status === 403);
  assert.equal(calls, 0);
});

test('unapproved roles and malformed parameters are denied before database access', async () => {
  let calls = 0;
  const repo = createLeadScopeRepository({ async query() { calls++; return { rows: [] }; } });
  for (const p of [
    { ...principal, role: 'manager' }, { ...principal, role: 'admin' },
    { ...principal, active: false }, { ...principal, userId: 'not-a-uuid' }
  ]) await assert.rejects(repo.listAssignedLeads(p), (error) => error.status === 403);
  await assert.rejects(repo.listAssignedLeads(principal, { limit: 1000 }), (error) => error.status === 403);
  await assert.rejects(repo.listAssignedLeads(principal, { before: leadId }), (error) => error.status === 403);
  await assert.rejects(repo.getAssignedLead(principal, 'not-a-uuid'), (error) => error.status === 403);
  assert.equal(calls, 0);
});

test('two agents receive independently scoped lead queries; no cross-agent fallback', async () => {
  const firstAgent = 'a8b0d1e2-1234-4234-9234-123456789abc';
  const secondAgent = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const seen = [];
  const repo = createLeadScopeRepository({
    async query(sql, values) {
      seen.push({ sql, values });
      return { rows: [] };
    }
  });
  assert.deepEqual(await repo.listAssignedLeads({ userId: firstAgent, role: 'agent', active: true }), []);
  assert.deepEqual(await repo.listAssignedLeads({ userId: secondAgent, role: 'agent', active: true }), []);
  assert.deepEqual(seen.map(x => x.values[0]), [firstAgent, secondAgent]);
  assert.ok(seen.every(x => /responsible_user_id = \$1::uuid/.test(x.sql)));
});

test('database failures propagate and cannot be converted to unscoped results', async () => {
  const repo = createLeadScopeRepository({ async query() { throw new Error('database unavailable'); } });
  await assert.rejects(repo.listAssignedLeads(principal), /database unavailable/);
  await assert.rejects(repo.getAssignedLead(principal, leadId), /database unavailable/);
});


test('lead pagination uses a composite receivedAt/leadId cursor without gaps by UUID alone', async () => {
  let captured;
  const repo = createLeadScopeRepository({ async query(sql, values) { captured = { sql, values }; return { rows: [] }; } });
  const before = { receivedAt: '2026-10-20T10:00:00.000Z', leadId };
  await repo.listAssignedLeads(principal, { limit: 10, before });
  assert.match(captured.sql, /\(l\.received_at, l\.lead_id\) < \(\$3::timestamptz, \$4::uuid\)/);
  assert.deepEqual(captured.values, [agentId, 10, before.receivedAt, leadId]);
});
