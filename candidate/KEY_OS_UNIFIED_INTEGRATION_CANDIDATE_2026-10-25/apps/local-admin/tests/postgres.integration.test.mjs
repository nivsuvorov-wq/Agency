import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const enabled = process.env.KEY_RUN_POSTGRES_INTEGRATION === '1' && Boolean(process.env.KEY_DATABASE_URL);

test('PostgreSQL integration suite is explicitly gated', { skip: enabled ? false : 'Set KEY_RUN_POSTGRES_INTEGRATION=1 and KEY_DATABASE_URL to an isolated test database' }, async t => {
  const { Pool } = await import('pg');
  const { PostgresRepository } = await import('../src/repositories/postgres-repository.mjs');
  const { decodeListCursor } = await import('../src/application/list-pagination.mjs');
  const pool = new Pool({ connectionString: process.env.KEY_DATABASE_URL, max: 8, connectionTimeoutMillis: 5000, application_name: 'key-os-postgres-integration-tests' });
  const orgA = randomUUID();
  const orgB = randomUUID();
  const userA = randomUUID();
  const userB = randomUUID();
  const managerAId = randomUUID();
  const agentA1Id = randomUUID();
  const agentA2Id = randomUUID();
  const now = new Date().toISOString();
  const repoA = new PostgresRepository({ pool, organizationId: orgA, actorUserId: userA });
  const repoB = new PostgresRepository({ pool, organizationId: orgB, actorUserId: userB });
  const leadId = randomUUID();
  const foreignLeadId = randomUUID();

  async function seedOrg(orgId, userId, email, displayName) {
    await pool.query('INSERT INTO organizations(id,name,status) VALUES ($1,$2,\'active\')', [orgId, `Integration ${displayName}`]);
    await pool.query('INSERT INTO users(id,email,display_name,status,password_hash) VALUES ($1,$2,$3,\'active\',\'$test-only$not-a-real-password-hash\')', [userId, email, displayName]);
    await pool.query('INSERT INTO organization_memberships(organization_id,user_id,role,status) VALUES ($1,$2,\'admin\',\'active\')', [orgId, userId]);
  }
  async function seedMember(orgId, userId, role, displayName) {
    await pool.query('INSERT INTO users(id,email,display_name,status,password_hash) VALUES ($1,$2,$3,\'active\',\'$test-only$not-a-real-password-hash\')', [userId, `key-os-${userId}@example.invalid`, displayName]);
    await pool.query('INSERT INTO organization_memberships(organization_id,user_id,role,status) VALUES ($1,$2,$3,\'active\')', [orgId, userId, role]);
  }
  async function seedLead(repo, id, name = 'Synthetic integration lead') {
    return repo.transaction(async tx => {
      const item = await tx.insertLead({ id, name, phone: '+70000000000', email: '', source: 'integration-test', status: 'new', assignedTo: 'Не назначен', version: 1, createdAt: now, updatedAt: now });
      await tx.recordAudit('lead.created.integration_test', 'lead', id, { synthetic: true });
      return item;
    });
  }

  try {
    // The schema must already have been installed by the explicitly approved internal migration step.
    const schema = await pool.query(`SELECT to_regclass('public.organizations') AS organizations, to_regclass('public.leads') AS leads, to_regclass('public.external_event_ledger') AS events, to_regclass('public.audit_log') AS audit`);
    assert.ok(schema.rows[0].organizations && schema.rows[0].leads && schema.rows[0].events && schema.rows[0].audit, 'Draft schema is not migrated. Run the internal migration against a disposable database first.');

    await seedOrg(orgA, userA, `key-os-${userA}@example.invalid`, 'Synthetic A');
    await seedOrg(orgB, userB, `key-os-${userB}@example.invalid`, 'Synthetic B');
    await seedMember(orgA, managerAId, 'manager', 'Synthetic manager A');
    await seedMember(orgA, agentA1Id, 'agent', 'Synthetic agent A1');
    await seedMember(orgA, agentA2Id, 'agent', 'Synthetic agent A2');

    await t.test('organization scoping hides another organization’s leads, including direct-ID reads', async () => {
      await seedLead(repoA, leadId, 'Organization A lead');
      await seedLead(repoB, foreignLeadId, 'Organization B lead');
      const [a, b] = await Promise.all([repoA.list('leads'), repoB.list('leads')]);
      assert.ok(a.items.some(x => x.id === leadId));
      assert.ok(!a.items.some(x => x.id === foreignLeadId));
      assert.ok(b.items.some(x => x.id === foreignLeadId));
      assert.ok(!b.items.some(x => x.id === leadId));
      assert.equal(await repoB.transaction(tx => tx.getLead(leadId)), null, 'Direct-ID lookup exposed another organization’s lead');
      assert.equal(await repoA.transaction(tx => tx.getLead(foreignLeadId)), null, 'Direct-ID lookup exposed another organization’s lead');
    });

    await t.test('task, audit and event collection reads remain organization-scoped', async () => {
      const taskId = randomUUID();
      await repoA.transaction(tx => tx.insertTask({
        id: taskId, leadId, title: 'Synthetic A task', status: 'open', dueAt: null,
        version: 1, createdAt: now
      }));
      const [tasksA, tasksB, auditA, auditB, eventsB] = await Promise.all([
        repoA.list('tasks'), repoB.list('tasks'), repoA.list('audit'), repoB.list('audit'), repoB.list('events')
      ]);
      assert.ok(tasksA.items.some(item => item.id === taskId));
      assert.ok(!tasksB.items.some(item => item.id === taskId));
      assert.equal(await repoB.transaction(tx => tx.getTask(taskId)), null, 'Direct-ID lookup exposed another organization’s task');
      assert.ok(auditA.items.some(item => item.entityId === leadId));
      assert.ok(!auditB.items.some(item => item.entityId === leadId));
      assert.equal(eventsB.items.length, 0);

      const crossOrgTaskId = randomUUID();
      await assert.rejects(() => repoA.transaction(tx => tx.insertTask({
        id: crossOrgTaskId, leadId: foreignLeadId, title: 'Cross-org task must fail',
        status: 'open', dueAt: null, version: 1, createdAt: now
      })));
      const check = await pool.query('SELECT id FROM tasks WHERE organization_id=$1 AND id=$2', [orgA, crossOrgTaskId]);
      assert.equal(check.rowCount, 0, 'Cross-organization lead/task relationship was persisted');
    });

    await t.test('candidate manager and agent visibility is scoped by role and organization', async () => {
      const managerRepo = new PostgresRepository({ pool, organizationId: orgA, actorUserId: managerAId });
      const agent1Repo = new PostgresRepository({ pool, organizationId: orgA, actorUserId: agentA1Id });
      const agent2Repo = new PostgresRepository({ pool, organizationId: orgA, actorUserId: agentA2Id });
      const leadA1 = randomUUID();
      const leadA2 = randomUUID();
      const taskA1 = randomUUID();
      const taskA2 = randomUUID();
      const eventA1 = randomUUID();
      const eventA2 = randomUUID();

      await managerRepo.transaction(async tx => {
        await tx.insertLead({ id: leadA1, name: 'Agent A1 lead', phone: '+70000000011', email: '', source: 'integration-test', status: 'new', assignedTo: agentA1Id, version: 1, createdAt: now, updatedAt: now });
        await tx.recordAudit('lead.created.integration_test', 'lead', leadA1, { synthetic: true });
        await tx.insertLead({ id: leadA2, name: 'Agent A2 lead', phone: '+70000000012', email: '', source: 'integration-test', status: 'new', assignedTo: agentA2Id, version: 1, createdAt: now, updatedAt: now });
        await tx.recordAudit('lead.created.integration_test', 'lead', leadA2, { synthetic: true });
        await tx.insertTask({ id: taskA1, leadId: leadA1, title: 'A1 task', status: 'open', dueAt: null, version: 1, createdAt: now });
        await tx.insertTask({ id: taskA2, leadId: leadA2, title: 'A2 task', status: 'open', dueAt: null, version: 1, createdAt: now });
        await tx.upsertEvent({ id: eventA1, provider: 'integration-role-test', externalEventId: `evt-${eventA1}`, type: 'lead.updated', leadId: leadA1, status: 'accepted', createdAt: now });
        await tx.upsertEvent({ id: eventA2, provider: 'integration-role-test', externalEventId: `evt-${eventA2}`, type: 'lead.updated', leadId: leadA2, status: 'accepted', createdAt: now });
      });

      const [managerLeads, agent1Leads, agent2Leads, agent1Tasks, agent1Events] = await Promise.all([
        managerRepo.list('leads'), agent1Repo.list('leads'), agent2Repo.list('leads'),
        agent1Repo.list('tasks'), agent1Repo.list('events')
      ]);
      assert.ok(managerLeads.items.some(item => item.id === leadA1));
      assert.ok(managerLeads.items.some(item => item.id === leadA2));
      assert.ok(managerLeads.items.some(item => item.id === leadId), 'Manager should see unassigned leads within the organization');
      assert.deepEqual(agent1Leads.items.map(item => item.id), [leadA1]);
      assert.deepEqual(agent2Leads.items.map(item => item.id), [leadA2]);
      assert.equal(await agent1Repo.transaction(tx => tx.getLead(leadA2)), null);
      assert.deepEqual(await agent1Repo.transaction(tx => tx.updateLead(leadA2, 1, { status: 'qualified', updatedAt: now })), { kind: 'not_found' });
      assert.deepEqual(agent1Tasks.items.map(item => item.id), [taskA1]);
      assert.equal(await agent1Repo.transaction(tx => tx.getTask(taskA2)), null);
      assert.deepEqual(agent1Events.items.map(item => item.id), [eventA1]);
      await assert.rejects(() => agent1Repo.list('audit'), /role_not_authorized:audit.read/);
      const managerAudit = await managerRepo.list('audit');
      assert.ok(managerAudit.items.some(item => item.entityId === leadA1));
      assert.ok(managerAudit.items.some(item => item.entityId === leadA2));
    });

    await t.test('reusing a manager cursor cannot bypass agent or organization scope', async () => {
      const managerRepo = new PostgresRepository({ pool, organizationId: orgA, actorUserId: managerAId });
      const agent1Repo = new PostgresRepository({ pool, organizationId: orgA, actorUserId: agentA1Id });
      const agent2Repo = new PostgresRepository({ pool, organizationId: orgA, actorUserId: agentA2Id });
      const olderThanFirstPage = new Date(Date.now() - 60_000).toISOString();
      const agent1OlderLeadId = randomUUID();
      const agent2OlderLeadId = randomUUID();
      const orgBOlderLeadId = randomUUID();

      await managerRepo.transaction(async tx => {
        await tx.insertLead({ id: agent1OlderLeadId, name: 'A1 cursor fixture', phone: '+70000000021', email: '', source: 'cursor-test', status: 'new', assignedTo: agentA1Id, version: 1, createdAt: olderThanFirstPage, updatedAt: olderThanFirstPage });
        await tx.insertLead({ id: agent2OlderLeadId, name: 'A2 cursor fixture', phone: '+70000000022', email: '', source: 'cursor-test', status: 'new', assignedTo: agentA2Id, version: 1, createdAt: olderThanFirstPage, updatedAt: olderThanFirstPage });
      });
      await repoB.transaction(tx => tx.insertLead({
        id: orgBOlderLeadId, name: 'Organization B cursor fixture', phone: '+70000000023', email: '',
        source: 'cursor-test', status: 'new', assignedTo: 'Не назначен', version: 1,
        createdAt: olderThanFirstPage, updatedAt: olderThanFirstPage
      }));

      const managerFirstPage = await managerRepo.list('leads', { limit: 1 });
      assert.ok(managerFirstPage.page.hasMore, 'Manager fixture must produce a continuation cursor');
      const managerCursor = decodeListCursor(managerFirstPage.page.nextCursor, 'leads');

      const [agent1AfterCursor, agent2AfterCursor, orgBAfterCursor] = await Promise.all([
        agent1Repo.list('leads', { limit: 100, cursor: managerCursor }),
        agent2Repo.list('leads', { limit: 100, cursor: managerCursor }),
        repoB.list('leads', { limit: 100, cursor: managerCursor })
      ]);

      assert.ok(agent1AfterCursor.items.some(item => item.id === agent1OlderLeadId));
      assert.ok(agent1AfterCursor.items.every(item => item.assignedTo === agentA1Id), 'Manager cursor widened agent A1 visibility');
      assert.ok(!agent1AfterCursor.items.some(item => item.id === agent2OlderLeadId));
      assert.ok(agent2AfterCursor.items.some(item => item.id === agent2OlderLeadId));
      assert.ok(agent2AfterCursor.items.every(item => item.assignedTo === agentA2Id), 'Manager cursor widened agent A2 visibility');
      assert.ok(orgBAfterCursor.items.some(item => item.id === orgBOlderLeadId));
      assert.ok(!orgBAfterCursor.items.some(item => [agent1OlderLeadId, agent2OlderLeadId, leadId].includes(item.id)), 'A cursor from organization A crossed the organization boundary');
    });

    await t.test('audit constraint failure rolls back the domain write', async () => {
      const rollbackId = randomUUID();
      await assert.rejects(() => repoA.transaction(async tx => {
        await tx.insertLead({ id: rollbackId, name: 'Must roll back', phone: '+70000000001', email: '', source: 'integration-test', status: 'new', assignedTo: 'Не назначен', version: 1, createdAt: now, updatedAt: now });
        await tx.recordAudit('x'.repeat(161), 'lead', rollbackId, { synthetic: true });
      }));
      const check = await pool.query('SELECT id FROM leads WHERE organization_id=$1 AND id=$2', [orgA, rollbackId]);
      assert.equal(check.rowCount, 0, 'Lead remained after the audit insert failed');
    });

    await t.test('two simultaneous optimistic updates produce one winner and one conflict', async () => {
      const updates = await Promise.all([
        repoA.transaction(tx => tx.updateLead(leadId, 1, { status: 'qualified', updatedAt: new Date().toISOString() })),
        repoA.transaction(tx => tx.updateLead(leadId, 1, { status: 'closed', updatedAt: new Date().toISOString() }))
      ]);
      assert.equal(updates.filter(x => x.kind === 'updated').length, 1);
      assert.equal(updates.filter(x => x.kind === 'conflict').length, 1);
      const current = await pool.query('SELECT version FROM leads WHERE organization_id=$1 AND id=$2', [orgA, leadId]);
      assert.equal(current.rows[0].version, 2);
    });

    await t.test('concurrent duplicate event deliveries are idempotent and counted', async () => {
      const externalEventId = `evt-${randomUUID()}`;
      const deliveries = await Promise.all(Array.from({ length: 8 }, (_, index) => repoA.transaction(tx => tx.upsertEvent({
        id: randomUUID(), provider: 'integration-test', externalEventId, type: 'lead.updated', leadId, status: 'accepted', createdAt: new Date(Date.now() + index).toISOString()
      }))));
      assert.equal(deliveries.filter(x => x.duplicate === false).length, 1);
      assert.equal(deliveries.filter(x => x.duplicate === true).length, 7);
      const event = await pool.query('SELECT delivery_count FROM external_event_ledger WHERE organization_id=$1 AND provider=$2 AND external_event_id=$3 AND event_type=$4', [orgA, 'integration-test', externalEventId, 'lead.updated']);
      assert.equal(event.rowCount, 1);
      assert.equal(event.rows[0].delivery_count, 8);

      const sameProviderEventInOtherOrganization = await repoB.transaction(tx => tx.upsertEvent({
        id: randomUUID(), provider: 'integration-test', externalEventId, type: 'lead.updated',
        leadId: null, status: 'accepted', createdAt: new Date().toISOString()
      }));
      assert.equal(sameProviderEventInOtherOrganization.duplicate, false, 'Idempotency key leaked across organizations');
      const [eventsA, eventsB] = await Promise.all([repoA.list('events'), repoB.list('events')]);
      assert.ok(eventsA.items.some(item => item.externalEventId === externalEventId));
      assert.ok(eventsB.items.some(item => item.externalEventId === externalEventId));
      assert.equal(eventsB.items.find(item => item.externalEventId === externalEventId).deliveryCount, 1);
    });

    await t.test('database rejects assigning a lead to a member of another organization', async () => {
      const badLeadId = randomUUID();
      await assert.rejects(() => repoA.transaction(tx => tx.insertLead({ id: badLeadId, name: 'Cross-org assignment must fail', phone: '+70000000002', email: '', source: 'integration-test', status: 'new', assignedTo: userB, version: 1, createdAt: now, updatedAt: now })));
      const check = await pool.query('SELECT id FROM leads WHERE organization_id=$1 AND id=$2', [orgA, badLeadId]);
      assert.equal(check.rowCount, 0);
    });

    await t.test('a user from another organization cannot act through a forged organization context', async () => {
      const wrongOrganizationPrincipal = new PostgresRepository({ pool, organizationId: orgA, actorUserId: userB });
      await assert.rejects(() => wrongOrganizationPrincipal.list('leads'), /active_organization_membership_required/);
    });

    await t.test('inactive actor membership is rejected', async () => {
      await pool.query("UPDATE organization_memberships SET status='suspended' WHERE organization_id=$1 AND user_id=$2", [orgA, userA]);
      await assert.rejects(() => repoA.transaction(tx => tx.recordAudit('should.not.write', 'test', null, {})), /active_organization_membership_required/);
      await pool.query("UPDATE organization_memberships SET status='active' WHERE organization_id=$1 AND user_id=$2", [orgA, userA]);
    });

    await t.test('inactive assignee is rejected before lead write', async () => {
      const inactiveUser = randomUUID();
      await pool.query("INSERT INTO users(id,email,display_name,status,password_hash) VALUES ($1,$2,$3,'active','$test-only$not-a-real-password-hash')", [inactiveUser, `inactive-${inactiveUser}@example.invalid`, 'Synthetic inactive member']);
      await pool.query("INSERT INTO organization_memberships(organization_id,user_id,role,status) VALUES ($1,$2,'agent','suspended')", [orgA, inactiveUser]);
      const badLeadId = randomUUID();
      await assert.rejects(() => repoA.transaction(tx => tx.insertLead({ id: badLeadId, name: 'Inactive assignee must fail', phone: '+70000000003', email: '', source: 'integration-test', status: 'new', assignedTo: inactiveUser, version: 1, createdAt: now, updatedAt: now })), /active_organization_membership_required/);
      const check = await pool.query('SELECT id FROM leads WHERE organization_id=$1 AND id=$2', [orgA, badLeadId]);
      assert.equal(check.rowCount, 0);
      await pool.query('DELETE FROM organization_memberships WHERE organization_id=$1 AND user_id=$2', [orgA, inactiveUser]);
      await pool.query('DELETE FROM users WHERE id=$1', [inactiveUser]);
    });
  } finally {
    // Only rows created by this test run are removed; never truncate shared tables.
    await pool.query('DELETE FROM audit_log WHERE organization_id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.query('DELETE FROM external_event_ledger WHERE organization_id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.query('DELETE FROM tasks WHERE organization_id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.query('DELETE FROM leads WHERE organization_id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.query('DELETE FROM organization_memberships WHERE organization_id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [[userA, userB, managerAId, agentA1Id, agentA2Id]]).catch(() => {});
    await pool.query('DELETE FROM organizations WHERE id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.end();
  }
});
