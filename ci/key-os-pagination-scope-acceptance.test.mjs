import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const localAdminPackage = new URL('../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/package.json', import.meta.url);
const localAdminRequire = createRequire(localAdminPackage);
const { Pool } = localAdminRequire('pg');
const { PostgresRepository } = await import('../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/repositories/postgres-repository.mjs');
const { decodeListCursor } = await import('../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/application/list-pagination.mjs');

test('reusing a manager-issued cursor cannot widen agent or organization visibility', async () => {
  const connectionString = process.env.KEY_DATABASE_URL;
  assert.ok(connectionString, 'KEY_DATABASE_URL is required');
  const pool = new Pool({ connectionString, max: 6, connectionTimeoutMillis: 5000, application_name: 'key-os-pagination-scope-acceptance' });
  const orgA = randomUUID();
  const orgB = randomUUID();
  const adminA = randomUUID();
  const adminB = randomUUID();
  const managerA = randomUUID();
  const agentA1 = randomUUID();
  const agentA2 = randomUUID();
  const topLeadId = randomUUID();
  const agentA1OlderLeadId = randomUUID();
  const agentA2OlderLeadId = randomUUID();
  const orgBOlderLeadId = randomUUID();
  const latest = new Date().toISOString();
  const older = new Date(Date.now() - 120_000).toISOString();

  const managerRepo = new PostgresRepository({ pool, organizationId: orgA, actorUserId: managerA });
  const agent1Repo = new PostgresRepository({ pool, organizationId: orgA, actorUserId: agentA1 });
  const agent2Repo = new PostgresRepository({ pool, organizationId: orgA, actorUserId: agentA2 });
  const otherOrganizationRepo = new PostgresRepository({ pool, organizationId: orgB, actorUserId: adminB });

  async function seedOrganization(organizationId, userId, label) {
    await pool.query("INSERT INTO organizations(id,name,status) VALUES ($1,$2,'active')", [organizationId, label]);
    await pool.query("INSERT INTO users(id,email,display_name,status,password_hash) VALUES ($1,$2,$3,'active','$test-only$not-a-real-password-hash')", [userId, `cursor-${userId}@example.invalid`, label]);
    await pool.query("INSERT INTO organization_memberships(organization_id,user_id,role,status) VALUES ($1,$2,'admin','active')", [organizationId, userId]);
  }
  async function seedMember(userId, role) {
    await pool.query("INSERT INTO users(id,email,display_name,status,password_hash) VALUES ($1,$2,$3,'active','$test-only$not-a-real-password-hash')", [userId, `cursor-${userId}@example.invalid`, role]);
    await pool.query("INSERT INTO organization_memberships(organization_id,user_id,role,status) VALUES ($1,$2,$3,'active')", [orgA, userId, role]);
  }

  try {
    await seedOrganization(orgA, adminA, 'Cursor test organization A');
    await seedOrganization(orgB, adminB, 'Cursor test organization B');
    await seedMember(managerA, 'manager');
    await seedMember(agentA1, 'agent');
    await seedMember(agentA2, 'agent');

    await managerRepo.transaction(async tx => {
      await tx.insertLead({ id: topLeadId, name: 'Latest manager page lead', phone: '+70000000101', email: '', source: 'cursor-test', status: 'new', assignedTo: agentA1, version: 1, createdAt: latest, updatedAt: latest });
      await tx.insertLead({ id: agentA1OlderLeadId, name: 'Older A1 lead', phone: '+70000000102', email: '', source: 'cursor-test', status: 'new', assignedTo: agentA1, version: 1, createdAt: older, updatedAt: older });
      await tx.insertLead({ id: agentA2OlderLeadId, name: 'Older A2 lead', phone: '+70000000103', email: '', source: 'cursor-test', status: 'new', assignedTo: agentA2, version: 1, createdAt: older, updatedAt: older });
    });
    await otherOrganizationRepo.transaction(tx => tx.insertLead({
      id: orgBOlderLeadId, name: 'Older organization B lead', phone: '+70000000104', email: '',
      source: 'cursor-test', status: 'new', assignedTo: 'Не назначен', version: 1,
      createdAt: older, updatedAt: older
    }));

    const firstManagerPage = await managerRepo.list('leads', { limit: 1 });
    assert.equal(firstManagerPage.items[0].id, topLeadId);
    assert.ok(firstManagerPage.page.hasMore, 'Expected a manager continuation cursor');
    const sharedCursor = decodeListCursor(firstManagerPage.page.nextCursor, 'leads');

    const [agent1Page, agent2Page, organizationBPage] = await Promise.all([
      agent1Repo.list('leads', { limit: 100, cursor: sharedCursor }),
      agent2Repo.list('leads', { limit: 100, cursor: sharedCursor }),
      otherOrganizationRepo.list('leads', { limit: 100, cursor: sharedCursor })
    ]);

    assert.deepEqual(agent1Page.items.map(item => item.id), [agentA1OlderLeadId]);
    assert.ok(agent1Page.items.every(item => item.assignedTo === agentA1));
    assert.deepEqual(agent2Page.items.map(item => item.id), [agentA2OlderLeadId]);
    assert.ok(agent2Page.items.every(item => item.assignedTo === agentA2));
    assert.deepEqual(organizationBPage.items.map(item => item.id), [orgBOlderLeadId]);
    assert.ok(!organizationBPage.items.some(item => [topLeadId, agentA1OlderLeadId, agentA2OlderLeadId].includes(item.id)));
  } finally {
    await pool.query('DELETE FROM audit_log WHERE organization_id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.query('DELETE FROM external_event_ledger WHERE organization_id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.query('DELETE FROM tasks WHERE organization_id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.query('DELETE FROM leads WHERE organization_id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.query('DELETE FROM organization_memberships WHERE organization_id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [[adminA, adminB, managerA, agentA1, agentA2]]).catch(() => {});
    await pool.query('DELETE FROM organizations WHERE id = ANY($1::uuid[])', [[orgA, orgB]]).catch(() => {});
    await pool.end();
  }
});
