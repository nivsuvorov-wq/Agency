import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createLeadStatusRepository } from '../src/lead-status-repository.mjs';
import { createTimelineScopeRepository } from '../src/timeline-scope-repository.mjs';

const sessionIdHash = 'a'.repeat(64);

export async function assertLeadStatusPostgresAcceptance({ pool } = {}) {
  if (!pool || typeof pool.query !== 'function' || typeof pool.connect !== 'function') {
    throw new TypeError('transaction_capable_scoped_pool_required');
  }

  const agentId = randomUUID();
  const managerId = randomUUID();
  const otherAgentId = randomUUID();
  const suffix = randomUUID();
  await pool.query(
    `INSERT INTO key_users (id, email, display_name, role, active)
     VALUES
       ($1, $2, 'Status Acceptance Agent', 'agent', true),
       ($3, $4, 'Status Acceptance Manager', 'manager', true),
       ($5, $6, 'Status Acceptance Other Agent', 'agent', true)`,
    [
      agentId, `status-agent-${suffix}@example.test`,
      managerId, `status-manager-${suffix}@example.test`,
      otherAgentId, `status-other-agent-${suffix}@example.test`
    ]
  );

  async function insertLead(status = 'new') {
    const leadId = randomUUID();
    const contactId = randomUUID();
    await pool.query(
      'INSERT INTO key_contacts (id, name, email) VALUES ($1, $2, $3)',
      [contactId, 'Status acceptance contact', `status-contact-${randomUUID()}@example.test`]
    );
    await pool.query(
      `INSERT INTO key_leads
         (lead_id, contact_id, provider, submission_id, received_at, status, responsible_user_id)
       VALUES ($1, $2, 'status-acceptance', $3, now(), $4, $5)`,
      [leadId, contactId, randomUUID(), status, agentId]
    );
    return leadId;
  }

  const leadId = await insertLead();
  const legacyQualifiedLeadId = await insertLead('qualified');
  const auditFailLeadId = await insertLead();
  const repository = createLeadStatusRepository(pool, { authorize: async () => true });
  const agent = {
    userId: agentId, role: 'agent', active: true,
    authMethod: 'server-session', sessionIdHash
  };
  const manager = {
    userId: managerId, role: 'manager', active: true,
    authMethod: 'server-session', sessionIdHash
  };
  const otherAgent = {
    userId: otherAgentId, role: 'agent', active: true,
    authMethod: 'server-session', sessionIdHash
  };

  const startCommand = {
    toStatus: 'in_progress', expectedVersion: 1,
    requestId: 'status-start-' + suffix
  };
  const concurrent = await Promise.all([
    repository.transitionLead(agent, leadId, startCommand),
    repository.transitionLead(agent, leadId, startCommand)
  ]);
  assert.deepEqual(concurrent.map(result => result.duplicate).sort(), [false, true]);
  assert.equal(concurrent[0].auditEventId, concurrent[1].auditEventId);
  assert.equal(concurrent[0].version, 2);
  const startAudit = await pool.query(
    `SELECT count(*)::int AS count FROM key_audit_events
     WHERE entity_type='lead' AND entity_id=$1 AND event_type='lead.status_changed'`,
    [leadId]
  );
  assert.equal(startAudit.rows[0].count, 1, 'concurrent idempotent retry must write one audit event');

  const closed = await repository.transitionLead(agent, leadId, {
    toStatus: 'closed', expectedVersion: 2,
    requestId: 'status-close-' + suffix, reason: 'Acceptance close reason'
  });
  assert.equal(closed.version, 3);
  assert.equal(closed.toStatus, 'closed');

  await assert.rejects(repository.transitionLead(agent, leadId, {
    toStatus: 'in_progress', expectedVersion: 3,
    requestId: 'status-agent-reopen-' + suffix, reason: 'Agent cannot reopen'
  }), { code: 'lead_reopen_manager_only' });

  const reopened = await repository.transitionLead(manager, leadId, {
    toStatus: 'in_progress', expectedVersion: 3,
    requestId: 'status-manager-reopen-' + suffix, reason: 'Manager-approved reopen'
  });
  assert.equal(reopened.version, 4);
  assert.equal(reopened.toStatus, 'in_progress');

  const timelineRepository = createTimelineScopeRepository(pool);
  const timelinePageOne = await timelineRepository.listLeadTimeline(agent, leadId, { limit: 1 });
  assert.equal(timelinePageOne.items.length, 1);
  assert.equal(timelinePageOne.hasMore, true);
  assert.match(timelinePageOne.nextCursor.eventId, /^audit:[0-9]+$/);
  const timelinePageTwo = await timelineRepository.listLeadTimeline(agent, leadId, {
    limit: 10, before: timelinePageOne.nextCursor
  });
  assert.equal(timelinePageTwo.items.length, 2);
  assert.equal(new Set([...timelinePageOne.items, ...timelinePageTwo.items].map(item => item.event_id)).size, 3,
    'timeline cursor must paginate all three committed status events without overlap');

  await assert.rejects(repository.transitionLead(otherAgent, leadId, {
    toStatus: 'closed', expectedVersion: 4,
    requestId: 'status-wrong-owner-' + suffix, reason: 'Wrong owner'
  }), { code: 'lead_not_assigned_to_actor' });

  await assert.rejects(repository.transitionLead(agent, legacyQualifiedLeadId, {
    toStatus: 'in_progress', expectedVersion: 1,
    requestId: 'status-legacy-qualified-' + suffix
  }), { code: 'lead_status_transition_not_allowed' });

  await pool.query(`
    CREATE FUNCTION key_os_test_reject_lead_status_audit() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.event_type = 'lead.status_changed' THEN
        RAISE EXCEPTION 'forced_lead_status_audit_failure';
      END IF;
      RETURN NEW;
    END;
    $$`);
  await pool.query(`
    CREATE TRIGGER key_os_test_reject_lead_status_audit
    BEFORE INSERT ON key_audit_events
    FOR EACH ROW EXECUTE FUNCTION key_os_test_reject_lead_status_audit()`);
  try {
    await assert.rejects(repository.transitionLead(agent, auditFailLeadId, {
      toStatus: 'in_progress', expectedVersion: 1,
      requestId: 'status-audit-failure-' + suffix
    }), /forced_lead_status_audit_failure/);
  } finally {
    await pool.query('DROP TRIGGER key_os_test_reject_lead_status_audit ON key_audit_events');
    await pool.query('DROP FUNCTION key_os_test_reject_lead_status_audit()');
  }

  const persisted = await pool.query(
    'SELECT status, assignment_version FROM key_leads WHERE lead_id=$1',
    [auditFailLeadId]
  );
  assert.equal(persisted.rows[0].status, 'new');
  assert.equal(Number(persisted.rows[0].assignment_version), 1);

  const auditCount = await pool.query(
    `SELECT count(*)::int AS count FROM key_audit_events
     WHERE entity_type='lead' AND entity_id=$1 AND event_type='lead.status_changed'`,
    [leadId]
  );
  assert.equal(auditCount.rows[0].count, 3);

  console.log('PASS: PostgreSQL lead status transitions, owner scope, manager-only reopen, concurrent idempotency and audit rollback');
  return { agent, manager, leadId, suffix };
}
