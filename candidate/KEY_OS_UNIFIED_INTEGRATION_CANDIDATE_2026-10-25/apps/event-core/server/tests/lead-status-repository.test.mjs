import test from 'node:test';
import assert from 'node:assert/strict';
import { createLeadStatusRepository } from '../src/lead-status-repository.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const principal = (role = 'agent', userId = agentId) => ({
  userId, role, active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64)
});

function harness({ role = 'agent', assignee = agentId, status = 'new', version = 1, prior = null, failAudit = false, authorize = async () => true } = {}) {
  const calls = [];
  const state = { status, version, assignee, prior, audit: null };
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rowCount: 0, rows: [] };
      if (sql.includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
      if (sql.includes('FROM key_users')) return { rowCount: 1, rows: [{ id: role === 'manager' ? managerId : agentId, role, active: true }] };
      if (sql.includes('FROM key_leads')) return { rowCount: 1, rows: [{
        lead_id: leadId, status: state.status, responsible_user_id: state.assignee, assignment_version: state.version
      }] };
      if (sql.includes('FROM key_audit_events')) return state.prior
        ? { rowCount: 1, rows: [state.prior] } : { rowCount: 0, rows: [] };
      if (sql.startsWith('UPDATE key_leads')) {
        if (state.version !== values[2]) return { rowCount: 0, rows: [] };
        state.status = values[1];
        state.version += 1;
        return { rowCount: 1, rows: [{ lead_id: leadId, status: state.status, assignment_version: state.version }] };
      }
      if (sql.startsWith('INSERT INTO key_audit_events')) {
        if (failAudit) throw new Error('audit_write_failed');
        state.audit = { id: 77, actor_id: values[0], entity_id: values[1], after_state: JSON.parse(values[3]), request_id: values[4] };
        return { rowCount: 1, rows: [{ id: 77 }] };
      }
      throw new Error('unexpected_sql: ' + sql);
    },
    release() { calls.push({ release: true }); }
  };
  const pool = { async connect() { return client; } };
  const repo = createLeadStatusRepository(pool, { authorize });
  return { repo, calls, state };
}

test('agent advances an assigned new lead and commits one versioned audit event', async () => {
  const { repo, state, calls } = harness();
  const result = await repo.transitionLead(principal(), leadId, {
    toStatus: 'in_progress', expectedVersion: 1, requestId: 'status-1'
  });
  assert.equal(result.fromStatus, 'new');
  assert.equal(result.toStatus, 'in_progress');
  assert.equal(result.version, 2);
  assert.equal(result.auditEventId, 77);
  assert.equal(result.duplicate, false);
  assert.equal(state.status, 'in_progress');
  assert.equal(state.version, 2);
  assert.equal(calls.filter(x => x.sql?.startsWith('INSERT INTO key_audit_events')).length, 1);
  assert.equal(calls.at(-2).sql, 'COMMIT');
});

test('closing requires a reason and does not open a transaction when missing', async () => {
  const { repo, calls } = harness({ status: 'in_progress' });
  await assert.rejects(repo.transitionLead(principal(), leadId, {
    toStatus: 'closed', expectedVersion: 1, requestId: 'status-2'
  }), { code: 'KEY_LEAD_STATUS_VALIDATION_ERROR' });
  assert.equal(calls.length, 0);
});

test('agent cannot reopen a closed lead; manager can reopen only with a reason', async () => {
  const agent = harness({ status: 'closed' });
  await assert.rejects(agent.repo.transitionLead(principal(), leadId, {
    toStatus: 'in_progress', expectedVersion: 1, requestId: 'status-3', reason: 'Client called back'
  }), { code: 'lead_reopen_manager_only' });
  assert.equal(agent.state.version, 1);

  const manager = harness({ role: 'manager', assignee: agentId, status: 'closed', authorize: async ({ action }) => action === 'lead.status.reopen' });
  const result = await manager.repo.transitionLead(principal('manager', managerId), leadId, {
    toStatus: 'in_progress', expectedVersion: 1, requestId: 'status-4', reason: 'Manager approved return'
  });
  assert.equal(result.toStatus, 'in_progress');
  assert.equal(result.version, 2);
});

test('agent scope is rechecked from the locked lead row', async () => {
  const { repo, calls } = harness({ assignee: managerId });
  await assert.rejects(repo.transitionLead(principal(), leadId, {
    toStatus: 'in_progress', expectedVersion: 1, requestId: 'status-5'
  }), { code: 'lead_not_assigned_to_actor' });
  assert.equal(calls.some(x => x.sql?.startsWith('UPDATE key_leads')), false);
});

test('stale version and legacy qualified status cannot be mutated', async () => {
  const stale = harness({ version: 3 });
  await assert.rejects(stale.repo.transitionLead(principal(), leadId, {
    toStatus: 'in_progress', expectedVersion: 1, requestId: 'status-6'
  }), { code: 'stale_lead_version' });

  const legacy = harness({ status: 'qualified' });
  await assert.rejects(legacy.repo.transitionLead(principal(), leadId, {
    toStatus: 'in_progress', expectedVersion: 1, requestId: 'status-7'
  }), { code: 'lead_status_transition_not_allowed' });
  assert.equal(legacy.state.status, 'qualified');
});

test('same idempotency key and payload replays the original result without another write', async () => {
  const input = { toStatus: 'in_progress', expectedVersion: 1, requestId: 'status-8' };
  const command = { leadId, ...input, reason: '' };
  const { repo, state, calls } = harness({
    status: 'in_progress',
    version: 2,
    prior: {
      id: 88,
      entity_id: leadId,
      after_state: {
        payloadHash: (await import('node:crypto')).createHash('sha256').update(JSON.stringify(command)).digest('hex'),
        result: { leadId, fromStatus: 'new', toStatus: 'in_progress', version: 2, duplicate: false }
      }
    }
  });
  const result = await repo.transitionLead(principal(), leadId, input);
  assert.equal(result.duplicate, true);
  assert.equal(result.auditEventId, 88);
  assert.equal(calls.some(x => x.sql?.startsWith('UPDATE key_leads')), false);
  assert.equal(state.version, 2);
});

test('audit failure rolls back the status update', async () => {
  const { repo, calls } = harness({ failAudit: true });
  await assert.rejects(repo.transitionLead(principal(), leadId, {
    toStatus: 'in_progress', expectedVersion: 1, requestId: 'status-9'
  }), /audit_write_failed/);
  assert.equal(calls.at(-2).sql, 'ROLLBACK');
});


test('assigned agent closes an in-progress lead with a bounded reason and audit evidence', async () => {
  const { repo, state } = harness({ status: 'in_progress' });
  const result = await repo.transitionLead(principal(), leadId, {
    toStatus: 'closed', expectedVersion: 1, requestId: 'status-10', reason: 'Client declined to continue'
  });
  assert.equal(result.fromStatus, 'in_progress');
  assert.equal(result.toStatus, 'closed');
  assert.equal(state.audit.after_state.reason, 'Client declined to continue');
  assert.equal(state.version, 2);
});

test('new lead cannot be closed directly even when a reason is supplied', async () => {
  const { repo, state, calls } = harness({ status: 'new' });
  await assert.rejects(repo.transitionLead(principal(), leadId, {
    toStatus: 'closed', expectedVersion: 1, requestId: 'status-11', reason: 'Direct close is not allowed'
  }), { code: 'lead_status_transition_not_allowed' });
  assert.equal(state.status, 'new');
  assert.equal(calls.some(x => x.sql?.startsWith('UPDATE key_leads')), false);
});

test('named action denial fails closed before the lead update', async () => {
  const { repo, calls } = harness({ authorize: async () => false });
  await assert.rejects(repo.transitionLead(principal(), leadId, {
    toStatus: 'in_progress', expectedVersion: 1, requestId: 'status-12'
  }), { code: 'lead_status_permission_denied' });
  assert.equal(calls.some(x => x.sql?.startsWith('UPDATE key_leads')), false);
});
