import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmRepository } from '../src/crm-repository.mjs';

const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const otherId = 'd8b0d1e2-1234-4234-9234-123456789abc';

function harness({
  status = 'new', version = 1, assignee = agentId, actorRole = 'agent',
  actorActive = true, openTask = false, failAudit = false, leadExists = true,
  priorCommand = null
} = {}) {
  const calls = [];
  const commands = [];
  let currentStatus = status;
  let currentVersion = version;
  const client = {
    async query(sql, values = []) {
      sql = String(sql);
      calls.push({ sql, values });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: null, rows: [] };
      if (sql.includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
      if (sql.includes('FROM key_leads') && sql.includes('FOR UPDATE')) {
        return { rowCount: leadExists ? 1 : 0, rows: leadExists ? [{
          lead_id: leadId, status: currentStatus, lifecycle_version: currentVersion,
          responsible_user_id: assignee
        }] : [] };
      }
      if (sql.includes('FROM key_lead_status_commands')) {
        return { rowCount: priorCommand ? 1 : 0, rows: priorCommand ? [priorCommand] : [] };
      }
      if (sql.includes('FROM key_users') && sql.includes('FOR SHARE')) {
        return { rowCount: actorActive ? 1 : 0, rows: actorActive ? [{
          id: values[0], role: actorRole, active: actorActive
        }] : [] };
      }
      if (sql.includes('FROM key_tasks') && /status\s*=\s*'open'/i.test(sql)) {
        return { rowCount: openTask ? 1 : 0, rows: openTask ? [{ id: otherId }] : [] };
      }
      if (sql.includes('UPDATE key_leads') && sql.includes('lifecycle_version')) {
        if (Number(values[2]) !== currentVersion) return { rowCount: 0, rows: [] };
        currentStatus = values[1];
        currentVersion += 1;
        return { rowCount: 1, rows: [{
          lead_id: leadId, status: currentStatus, lifecycle_version: currentVersion
        }] };
      }
      if (sql.includes('INSERT INTO key_lead_status_commands')) {
        commands.push({ payload_hash: values[2], result: JSON.parse(values[3]) });
        return { rowCount: 1, rows: [] };
      }
      if (sql.includes('INSERT INTO key_audit_events')) {
        if (failAudit) throw new Error('simulated_audit_failure');
        return { rowCount: 1, rows: [] };
      }
      throw new Error('unexpected_sql: ' + sql);
    },
    release() {}
  };
  return {
    calls, commands,
    get status() { return currentStatus; },
    get version() { return currentVersion; },
    async connect() { return client; }
  };
}

function input(overrides = {}) {
  return {
    leadId, actorId: agentId, role: 'agent', status: 'in_progress',
    reason: '', expectedLifecycleVersion: 1, requestId: 'status-request-1',
    ...overrides
  };
}

test('assigned agent starts own new lead and writes one audit in the same transaction', async () => {
  const pool = harness();
  const result = await createCrmRepository(pool).transitionLeadStatus(input());
  assert.equal(result.status, 'in_progress');
  assert.equal(result.lifecycle_version, 2);
  assert.equal(result.changed, true);
  assert.equal(pool.calls.filter(x => x.sql.includes('INSERT INTO key_audit_events')).length, 1);
  assert.ok(pool.calls.some(x => x.sql === 'COMMIT'));
  const update = pool.calls.find(x => x.sql.includes('UPDATE key_leads'));
  assert.match(update.sql, /SET status\s*=\s*\$2/);
  assert.match(update.sql, /lifecycle_version\s*=\s*lifecycle_version\s*\+\s*1/);
  assert.doesNotMatch(update.sql, /assignment_version|qualification_status|responsible_user_id|next_action/);
});

test('append-only status receipt lookup is serialized by advisory lock without UPDATE row locking', async () => {
  const pool = harness();
  await createCrmRepository(pool).transitionLeadStatus(input());
  const receipt = pool.calls.find(call => call.sql.includes('FROM key_lead_status_commands'));
  const lead = pool.calls.find(call => call.sql.includes('FROM key_leads') && call.sql.includes('FOR UPDATE'));
  assert.ok(receipt);
  assert.doesNotMatch(receipt.sql, /FOR UPDATE/i);
  assert.ok(lead, 'mutable lead row remains locked for the lifecycle transition');
  assert.ok(pool.calls.some(call => call.sql.includes('pg_advisory_xact_lock')));
});

test('agent cannot start another agent lead', async () => {
  const pool = harness({ assignee: otherId });
  const result = await createCrmRepository(pool).transitionLeadStatus(input());
  assert.equal(result, null, 'out-of-scope agent lead is concealed as not found');
  assert.equal(pool.calls.some(x => x.sql.includes('UPDATE key_leads')), false);
  assert.ok(pool.calls.some(x => x.sql === 'ROLLBACK'));
});

test('manager can start an unassigned lead within agency scope', async () => {
  const pool = harness({ assignee: null, actorRole: 'manager' });
  const result = await createCrmRepository(pool).transitionLeadStatus(input({
    actorId: managerId, role: 'manager'
  }));
  assert.equal(result.status, 'in_progress');
});

test('closing requires a reason and is blocked by any open linked task', async () => {
  const noReason = harness({ status: 'in_progress', version: 3 });
  await assert.rejects(createCrmRepository(noReason).transitionLeadStatus(input({
    status: 'closed', expectedLifecycleVersion: 3
  })), /reason_required/);
  const open = harness({ status: 'in_progress', version: 3, openTask: true });
  await assert.rejects(createCrmRepository(open).transitionLeadStatus(input({
    status: 'closed', reason: 'Работа завершена', expectedLifecycleVersion: 3
  })), /open_tasks/);
  assert.equal(open.calls.some(x => x.sql.includes('UPDATE key_leads')), false);
});

test('agent closes own lead with reason and leaves tasks and other lifecycle dimensions untouched', async () => {
  const pool = harness({ status: 'in_progress', version: 4 });
  const result = await createCrmRepository(pool).transitionLeadStatus(input({
    status: 'closed', reason: 'Клиент отказался от дальнейшей работы', expectedLifecycleVersion: 4
  }));
  assert.equal(result.status, 'closed');
  assert.equal(result.lifecycle_version, 5);
  const audit = pool.calls.find(x => x.sql.includes('INSERT INTO key_audit_events'));
  assert.match(audit.sql, /'lead.status_changed'/);
  assert.equal(audit.values[1], leadId);
  assert.equal(audit.values[4], 'status-request-1');
});

test('only manager can reopen closed lead and reopen requires a reason', async () => {
  const agentPool = harness({ status: 'closed', version: 5 });
  await assert.rejects(createCrmRepository(agentPool).transitionLeadStatus(input({
    status: 'in_progress', expectedLifecycleVersion: 5, reason: 'Вернуть в работу'
  })), error => error?.status === 403);
  const managerPool = harness({ status: 'closed', version: 5, actorRole: 'manager', assignee: otherId });
  const result = await createCrmRepository(managerPool).transitionLeadStatus(input({
    actorId: managerId, role: 'manager', status: 'in_progress',
    expectedLifecycleVersion: 5, reason: 'Клиент повторно обратился'
  }));
  assert.equal(result.status, 'in_progress');
  assert.equal(managerPool.commands.length, 1);
});

test('direct new-to-closed and unknown transitions are rejected', async () => {
  const pool = harness();
  await assert.rejects(createCrmRepository(pool).transitionLeadStatus(input({
    status: 'closed', reason: 'Причина', expectedLifecycleVersion: 1
  })), /invalid_status_transition/);
  await assert.rejects(createCrmRepository(pool).transitionLeadStatus(input({
    status: 'qualified'
  })), /invalid_operational_lead_status/);
});

test('same status is a no-op without version or audit mutation', async () => {
  const pool = harness({ status: 'in_progress', version: 7 });
  const result = await createCrmRepository(pool).transitionLeadStatus(input({
    status: 'in_progress', expectedLifecycleVersion: 7
  }));
  assert.equal(result.changed, false);
  assert.equal(result.lifecycle_version, 7);
  assert.equal(pool.calls.some(x => x.sql.includes('INSERT INTO key_audit_events')), false);
  assert.equal(pool.calls.some(x => x.sql.includes('UPDATE key_leads')), false);
});

test('stale lifecycle version conflicts and audit failure rolls back the status write', async () => {
  const stale = harness({ version: 2 });
  await assert.rejects(createCrmRepository(stale).transitionLeadStatus(input()),
    error => error?.status === 409);
  const auditFailure = harness({ failAudit: true });
  await assert.rejects(createCrmRepository(auditFailure).transitionLeadStatus(input()),
    /simulated_audit_failure/);
  assert.ok(auditFailure.calls.some(x => x.sql === 'ROLLBACK'));
  assert.equal(auditFailure.calls.some(x => x.sql === 'COMMIT'), false);
});

test('inactive actors and admin role fail closed', async () => {
  const inactive = harness({ actorActive: false });
  await assert.rejects(createCrmRepository(inactive).transitionLeadStatus(input()),
    error => error?.status === 403);
  const admin = harness({ actorRole: 'admin' });
  await assert.rejects(createCrmRepository(admin).transitionLeadStatus(input({
    actorId: managerId, role: 'admin'
  })), error => error?.status === 403);
});

test('exact request replay returns the stored result without a second mutation or audit', async () => {
  const prior = {
    payload_hash: 'placeholder',
    result: { lead_id: leadId, status: 'in_progress', lifecycle_version: 2, changed: true }
  };
  const firstPool = harness();
  const first = await createCrmRepository(firstPool).transitionLeadStatus(input());
  const stored = firstPool.commands[0];
  const replayPool = harness({
    status: 'in_progress', version: 2,
    priorCommand: { payload_hash: stored.payload_hash, result: stored.result }
  });
  const replay = await createCrmRepository(replayPool).transitionLeadStatus(input());
  assert.equal(replay.duplicate, true);
  assert.equal(replay.lifecycle_version, 2);
  assert.equal(replayPool.calls.some(x => x.sql.includes('UPDATE key_leads')), false);
  assert.equal(replayPool.calls.some(x => x.sql.includes('INSERT INTO key_audit_events')), false);
});

test('agent replay after lead reassignment is concealed before prior receipt lookup', async () => {
  const prior = {
    payload_hash: '0'.repeat(64),
    result: { lead_id: leadId, status: 'in_progress', lifecycle_version: 2, changed: true }
  };
  const pool = harness({
    status: 'in_progress', version: 2, assignee: otherId,
    priorCommand: prior
  });
  const replay = await createCrmRepository(pool).transitionLeadStatus(input());
  assert.equal(replay, null, 'former owner must not recover a prior lead-status result after reassignment');
  assert.equal(pool.calls.some(x => x.sql.includes('FROM key_lead_status_commands')), false,
    'current lead ownership must be revalidated before replay receipt lookup');
  assert.equal(pool.calls.some(x => x.sql.includes('UPDATE key_leads')), false);
  assert.equal(pool.calls.some(x => x.sql.includes('INSERT INTO key_audit_events')), false);
  assert.ok(pool.calls.some(x => x.sql === 'ROLLBACK'));
});

test('same request id with a changed payload conflicts', async () => {
  const pool = harness({ priorCommand: {
    payload_hash: '0'.repeat(64),
    result: { lead_id: leadId, status: 'in_progress', lifecycle_version: 2, changed: true }
  }});
  await assert.rejects(createCrmRepository(pool).transitionLeadStatus(input()),
    error => error?.status === 409 && error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT');
  assert.equal(pool.calls.some(x => x.sql.includes('UPDATE key_leads')), false);
});
