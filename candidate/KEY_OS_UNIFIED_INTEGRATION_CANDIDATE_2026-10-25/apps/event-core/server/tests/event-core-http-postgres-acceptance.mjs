import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createArgon2idAdapter } from '../src/argon2id-adapter.mjs';
import { createEmployeeLoginRuntime } from '../src/employee-login-runtime.mjs';
import { createFirstSliceCrmRuntime } from '../src/first-slice-crm-runtime.mjs';
import { createKeyHttpServer } from '../src/http-server.mjs';
import { resolveSocketClientKey } from '../src/first-slice-runtime-config.mjs';

const ORIGIN = 'https://crm.example.test';
const PASSWORD = 'HttpAcceptance-Only-Password-42';

async function postJson(baseUrl, path, body, { cookie, csrf, origin = ORIGIN, method = 'POST' } = {}) {
  const headers = { origin, 'content-type': 'application/json' };
  if (cookie) headers.cookie = cookie;
  if (csrf) headers['x-csrf-token'] = csrf;
  const response = await fetch(baseUrl + path, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const text = await response.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { /* asserted by caller */ }
  return { response, payload };
}

async function login(baseUrl, username, password = PASSWORD) {
  const { response, payload } = await postJson(baseUrl, '/api/auth/login', { username, password });
  assert.equal(response.status, 200, 'valid employee credentials must create a session');
  assert.match(response.headers.get('set-cookie') || '', /^__Host-key_os_session=/);
  const setCookie = response.headers.get('set-cookie') || '';
  assert.match(setCookie, /Path=\//i);
  assert.match(setCookie, /Secure/i);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  assert.doesNotMatch(setCookie, /Domain=/i);
  assert.match(payload?.csrfToken || '', /^[A-Za-z0-9_-]{43}$/);
  return {
    cookie: setCookie.split(';', 1)[0],
    csrf: payload.csrfToken
  };
}

async function countDomainRows(pool, actorId) {
  const result = await pool.query(
    `SELECT
       (SELECT count(*)::int FROM key_interactions WHERE actor_id=$1) AS interactions,
       (SELECT count(*)::int FROM key_tasks WHERE created_by=$1) AS tasks,
       (SELECT count(*)::int FROM key_audit_events
         WHERE actor_id=$1 AND event_type IN ('interaction.recorded','task.created','task.status_changed')) AS audits`,
    [actorId]
  );
  return result.rows[0];
}

/**
 * Full Node HTTP -> auth runtime -> CRM runtime -> PostgreSQL acceptance.
 * The caller must pass the isolated schema-scoped pool created by the guarded
 * PostgreSQL acceptance harness. This function never creates or drops schemas.
 */
export async function assertEventCoreHttpPostgresAcceptance({ pool } = {}) {
  if (!pool || typeof pool.query !== 'function' || typeof pool.connect !== 'function') {
    throw new TypeError('isolated_transaction_capable_test_pool_required');
  }

  const managerId = randomUUID();
  const agentId = randomUUID();
  const otherAgentId = randomUUID();
  const suffix = randomUUID();
  const usernames = {
    manager: 'http.manager.' + suffix.slice(0, 8),
    agent: 'http.agent.' + suffix.slice(0, 8)
  };

  const users = await pool.query(
    `INSERT INTO key_users (id, email, display_name, role)
     VALUES
       ($1, $2, 'HTTP Acceptance Manager', 'manager'),
       ($3, $4, 'HTTP Acceptance Agent', 'agent'),
       ($5, $6, 'HTTP Acceptance Other Agent', 'agent')`,
    [
      managerId, `http-manager-${suffix}@example.test`,
      agentId, `http-agent-${suffix}@example.test`,
      otherAgentId, `http-other-agent-${suffix}@example.test`
    ]
  );
  assert.equal(users.rowCount, 3);

  const argon2Parameters = {
    memoryCostKiB: 8192,
    timeCost: 1,
    parallelism: 1,
    hashLength: 32,
    saltLength: 16
  };
  const passwordAdapter = createArgon2idAdapter(argon2Parameters);
  const passwordHash = await passwordAdapter.hashPassword(PASSWORD);
  await pool.query(
    `INSERT INTO key_user_credentials
       (user_id, username, provisioned_by, updated_by, idempotency_key, last_request_id)
     VALUES
       ($1, $2, $1, $1, $4, $5),
       ($3, $6, $1, $1, $7, $8)`,
    [
      managerId, usernames.manager, agentId,
      'http-manager-provision-' + suffix, 'http-manager-request-' + suffix,
      usernames.agent, 'http-agent-provision-' + suffix, 'http-agent-request-' + suffix
    ]
  );
  // Provisioning creates an inactive credential record. Activation is a distinct,
  // versioned transition and must be attributed to the provisioner in the audit ledger.
  await pool.query(
    `UPDATE key_user_credentials
     SET password_hash=$1, activated_at=now(), password_changed_at=now(),
         version=version+1, updated_by=$2,
         last_request_id=last_request_id || ':activate'
     WHERE user_id = ANY($3::uuid[])`,
    [passwordHash, managerId, [managerId, agentId]]
  );

  const contactA = await pool.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('HTTP Assigned Contact', '+7 999 510-00-01', 'http-assigned-${suffix}@example.test')
     RETURNING id`
  );
  const contactB = await pool.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('HTTP Other Contact', '+7 999 510-00-02', 'http-other-${suffix}@example.test')
     RETURNING id`
  );
  const assignedLeadId = randomUUID();
  const otherLeadId = randomUUID();
  await pool.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES
       ($1, $2, 'http-acceptance', $3, now(), $4::text, $4::uuid),
       ($5, $6, 'http-acceptance', $7, now(), $8::text, $8::uuid)`,
    [
      assignedLeadId, contactA.rows[0].id, 'assigned-' + suffix, agentId,
      otherLeadId, contactB.rows[0].id, 'other-' + suffix, otherAgentId
    ]
  );
  const unassignedLeadId = randomUUID();
  await pool.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at)
     VALUES ($1, $2, 'http-acceptance', $3, now())`,
    [unassignedLeadId, contactA.rows[0].id, 'unassigned-' + suffix]
  );

  const allowedOrigins = [ORIGIN];
  const authRuntime = await createEmployeeLoginRuntime({
    pool,
    argon2Parameters,
    rateLimitPolicy: {
      hmacSecret: 'http-acceptance-only-secret-' + suffix,
      windowSeconds: 60,
      maxAttempts: 12,
      blockSeconds: 60,
      retentionSeconds: 3600,
      pruneBatchSize: 100
    },
    sessionPolicy: { idleTimeoutSeconds: 1800, absoluteLifetimeSeconds: 3600 },
    allowedOrigins,
    maxLoginBodyBytes: 4096,
    resolveTrustedClientKey: resolveSocketClientKey
  });
  const crmRuntime = createFirstSliceCrmRuntime({ pool, authRuntime });
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 404, body: { error: 'not_found' } }),
    voiceTranscription: async () => ({ status: 404, body: { error: 'not_found' } }),
    getVoicePrincipal: () => null,
    maxAudioBytes: 1024,
    internalApiToken: 'http-acceptance-internal-only',
    employeeLoginHandler: authRuntime.handleLoginRequest,
    employeeMfaHandler: authRuntime.handleMfaRequest,
    crmHandler: crmRuntime.handleCrmRequest,
    loginMaxBodyBytes: 4096,
    mfaMaxBodyBytes: 4096
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const badLogin = await postJson(baseUrl, '/api/auth/login', {
      username: usernames.agent, password: 'definitely-wrong-password'
    });
    assert.equal(badLogin.response.status, 401);
    assert.equal(badLogin.response.headers.get('set-cookie'), null);

    const noSession = await fetch(baseUrl + '/api/crm/me');
    assert.equal(noSession.status, 401);

    const mfa = await postJson(baseUrl, '/api/auth/mfa/enroll', { intent: 'test' });
    assert.equal(mfa.response.status, 404);
    assert.deepEqual(mfa.payload, { error: 'mfa_deferred' });

    const managerSession = await login(baseUrl, usernames.manager);
    const agentSession = await login(baseUrl, usernames.agent);

    const agentMe = await fetch(baseUrl + '/api/crm/me', {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(agentMe.status, 200);
    assert.deepEqual(await agentMe.json(), { user: { id: agentId, role: 'agent' } });

    const managerMe = await fetch(baseUrl + '/api/crm/me', {
      headers: { cookie: managerSession.cookie }
    });
    assert.equal(managerMe.status, 200);
    assert.deepEqual(await managerMe.json(), { user: { id: managerId, role: 'manager' } });

    const agentLeads = await fetch(baseUrl + '/api/crm/leads?limit=100', {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(agentLeads.status, 200);
    const agentLeadIds = (await agentLeads.json()).items.map(item => item.lead_id);
    assert.ok(agentLeadIds.includes(assignedLeadId));
    assert.equal(agentLeadIds.includes(unassignedLeadId), false, 'agent must not list the unassigned queue');
    assert.equal(agentLeadIds.includes(otherLeadId), false, 'agent must not list another agent\'s lead');

    const managerLeads = await fetch(baseUrl + '/api/crm/leads?limit=100', {
      headers: { cookie: managerSession.cookie }
    });
    assert.equal(managerLeads.status, 200);
    const managerLeadIds = (await managerLeads.json()).items.map(item => item.lead_id);
    assert.ok(managerLeadIds.includes(assignedLeadId));
    assert.ok(managerLeadIds.includes(otherLeadId), 'manager must see agency-wide lead queue');
    assert.ok(managerLeadIds.includes(unassignedLeadId), 'manager must see the unassigned queue');

    const otherLeadRead = await fetch(baseUrl + '/api/crm/leads/' + otherLeadId, {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(otherLeadRead.status, 404, 'agent must not open another agent\'s lead');

    const beforeDenied = await countDomainRows(pool, agentId);
    const interactionPayload = {
      idempotencyKey: 'http-interaction-' + suffix,
      channel: 'phone',
      direction: 'outbound',
      occurredAt: new Date().toISOString(),
      outcome: 'connected',
      notes: 'HTTP acceptance private note',
      nextTask: {
        title: 'HTTP acceptance follow-up',
        description: 'Do not expose in audit metadata',
        dueAt: new Date(Date.now() + 3600000).toISOString(),
        priority: 'normal'
      }
    };

    const missingCsrf = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/interactions`, interactionPayload,
      { cookie: agentSession.cookie }
    );
    assert.equal(missingCsrf.response.status, 403);
    assert.deepEqual(await countDomainRows(pool, agentId), beforeDenied,
      'missing CSRF must leave domain and audit rows unchanged');

    const hostileOrigin = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/interactions`, interactionPayload,
      { cookie: agentSession.cookie, csrf: agentSession.csrf, origin: 'https://evil.example' }
    );
    assert.equal(hostileOrigin.response.status, 403);
    assert.deepEqual(await countDomainRows(pool, agentId), beforeDenied,
      'hostile Origin must leave domain and audit rows unchanged');

    const beforeManagerDenied = await countDomainRows(pool, managerId);
    const managerWrite = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/interactions`, interactionPayload,
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(managerWrite.response.status, 403);
    assert.deepEqual(await countDomainRows(pool, agentId), beforeDenied,
      'manager is not granted agent interaction mutation');
    assert.deepEqual(await countDomainRows(pool, managerId), beforeManagerDenied,
      'manager denial must not write under the manager principal');

    const otherLeadWrite = await postJson(
      baseUrl, `/api/crm/leads/${otherLeadId}/interactions`, interactionPayload,
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(otherLeadWrite.response.status, 404);
    assert.deepEqual(await countDomainRows(pool, agentId), beforeDenied,
      'non-owner write must not create interaction, task or audit');

    const createLeadAsAgent = await postJson(
      baseUrl, '/api/crm/leads',
      {
        requestId: 'http-agent-manual-lead-' + suffix,
        contact: { name: 'Forbidden manual lead' }
      },
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(createLeadAsAgent.response.status, 403);
    const leadsAfterForbiddenCreate = await pool.query(
      `SELECT count(*)::int AS n FROM key_leads WHERE provider='http-acceptance'`
    );
    assert.equal(leadsAfterForbiddenCreate.rows[0].n, 3,
      'agent must not create a manual lead');

    const assignmentPayload = {
      targetAgentId: agentId,
      expectedCurrentAssigneeId: null,
      expectedLeadVersion: 1,
      requestId: 'http-manager-assignment-' + suffix
    };
    const assignmentBeforeDenied = await pool.query(
      'SELECT responsible_user_id, assignment_version FROM key_leads WHERE lead_id=$1',
      [unassignedLeadId]
    );
    const assignmentMissingCsrf = await postJson(
      baseUrl, `/api/crm/leads/${unassignedLeadId}/assignment`, assignmentPayload,
      { cookie: managerSession.cookie }
    );
    assert.equal(assignmentMissingCsrf.response.status, 403);
    const assignmentAfterDenied = await pool.query(
      'SELECT responsible_user_id, assignment_version FROM key_leads WHERE lead_id=$1',
      [unassignedLeadId]
    );
    assert.deepEqual(assignmentAfterDenied.rows[0], assignmentBeforeDenied.rows[0],
      'missing CSRF must not change lead assignee or assignment version');
    const assignment = await postJson(
      baseUrl, `/api/crm/leads/${unassignedLeadId}/assignment`, assignmentPayload,
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(assignment.response.status, 201);
    assert.equal(assignment.payload?.item?.assigneeId, agentId);
    const assignedState = await pool.query(
      'SELECT responsible_user_id, assignment_version FROM key_leads WHERE lead_id=$1',
      [unassignedLeadId]
    );
    assert.equal(assignedState.rows[0].responsible_user_id, agentId);
    assert.equal(Number(assignedState.rows[0].assignment_version), 2);
    const assignmentAudit = await pool.query(
      `SELECT event_type FROM key_audit_events
       WHERE actor_id=$1 AND entity_type='lead' AND entity_id=$2
         AND request_id=$3`,
      [managerId, unassignedLeadId, assignmentPayload.requestId]
    );
    assert.equal(assignmentAudit.rowCount, 1);
    assert.equal(assignmentAudit.rows[0].event_type, 'lead.assigned');

    const managerTaskList = await fetch(baseUrl + '/api/crm/tasks', {
      headers: { cookie: managerSession.cookie }
    });
    assert.equal(managerTaskList.status, 403, 'manager does not receive agent-scoped task reads');

    const created = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/interactions`, interactionPayload,
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(created.response.status, 201);
    assert.ok(created.payload?.item?.interactionId);
    assert.ok(created.payload?.item?.taskId);
    const taskId = created.payload.item.taskId;

    const workloadTaskFixtures = [];
    async function insertWorkloadTask({ assigneeId, leadId, contactId, status = 'open', dueAt }) {
      const interaction = await pool.query(
        `INSERT INTO key_interactions
           (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
         VALUES ($1, $2, $3, $4, 'phone', 'outbound', transaction_timestamp())
         RETURNING id`,
        [contactId, leadId, agentId, 'workload-interaction-' + randomUUID()]
      );
      const title = 'HTTP workload private task ' + randomUUID();
      const task = await pool.query(
        `INSERT INTO key_tasks
           (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [contactId, leadId, interaction.rows[0].id, title, assigneeId, agentId, dueAt, status]
      );
      workloadTaskFixtures.push({ id: task.rows[0].id, title });
    }
    await pool.query('UPDATE key_users SET active=false WHERE id=$1', [otherAgentId]);
    const dueTodayAt = await pool.query(
      "SELECT (date_trunc('day', transaction_timestamp()) + interval '1 minute')::text AS due_at"
    );
    await insertWorkloadTask({
      assigneeId: agentId, leadId: assignedLeadId, contactId: contactA.rows[0].id,
      dueAt: new Date(Date.now() - 3600000).toISOString()
    });
    await insertWorkloadTask({
      assigneeId: agentId, leadId: assignedLeadId, contactId: contactA.rows[0].id,
      dueAt: dueTodayAt.rows[0].due_at
    });
    await insertWorkloadTask({
      assigneeId: otherAgentId, leadId: otherLeadId, contactId: contactB.rows[0].id,
      dueAt: new Date(Date.now() - 3600000).toISOString()
    });
    await insertWorkloadTask({
      assigneeId: agentId, leadId: null, contactId: contactA.rows[0].id,
      dueAt: new Date(Date.now() - 3600000).toISOString()
    });
    await insertWorkloadTask({
      assigneeId: agentId, leadId: assignedLeadId, contactId: contactA.rows[0].id,
      status: 'completed', dueAt: new Date(Date.now() - 3600000).toISOString()
    });
    await insertWorkloadTask({
      assigneeId: agentId, leadId: assignedLeadId, contactId: contactA.rows[0].id,
      status: 'cancelled', dueAt: new Date(Date.now() - 3600000).toISOString()
    });

    const managerWorkload = await fetch(baseUrl + '/api/crm/workload', {
      headers: { cookie: managerSession.cookie }
    });
    assert.equal(managerWorkload.status, 200);
    const workloadSummary = (await managerWorkload.json()).item;
    assert.ok(workloadSummary);
    const activeAgentWorkload = workloadSummary.agents.find(item => item.id === agentId);
    assert.ok(activeAgentWorkload, 'active agent must appear in manager workload');
    const expectedLeadCounts = await pool.query(
      `SELECT COUNT(*)::int AS "totalLeads",
              COUNT(*) FILTER (WHERE responsible_user_id IS NULL)::int AS "unassignedLeads",
              COUNT(*) FILTER (
                WHERE responsible_user_id IS NOT NULL
                  AND NOT EXISTS (
                    SELECT 1 FROM key_users AS owner
                     WHERE owner.id=key_leads.responsible_user_id
                       AND owner.role='agent' AND owner.active=true
                  )
              )::int AS "inactiveOwnerLeads"
         FROM key_leads`
    );
    const expectedAgentTasks = await pool.query(
      `SELECT COUNT(*)::int AS "openTasks",
              COUNT(*) FILTER (WHERE t.due_at < transaction_timestamp())::int AS "overdueTasks",
              COUNT(*) FILTER (
                WHERE t.due_at >= date_trunc('day', transaction_timestamp())
                  AND t.due_at < date_trunc('day', transaction_timestamp()) + interval '1 day'
              )::int AS "dueTodayTasks"
         FROM key_tasks AS t
         JOIN key_leads AS linked_lead ON linked_lead.lead_id=t.lead_id
        WHERE t.assigned_to=$1 AND t.status='open'`,
      [agentId]
    );
    const expectedInactiveTasks = await pool.query(
      `SELECT COALESCE(SUM(owner_tasks.open_tasks), 0)::int AS n
         FROM (
           SELECT t.assigned_to, COUNT(*)::int AS open_tasks
             FROM key_tasks AS t
             JOIN key_leads AS linked_lead ON linked_lead.lead_id=t.lead_id
            WHERE t.status='open'
            GROUP BY t.assigned_to
         ) AS owner_tasks
        WHERE NOT EXISTS (
          SELECT 1 FROM key_users AS active_agent
           WHERE active_agent.id=owner_tasks.assigned_to
             AND active_agent.role='agent' AND active_agent.active=true
        )`
    );
    assert.equal(workloadSummary.totalLeads, expectedLeadCounts.rows[0].totalLeads);
    assert.equal(workloadSummary.unassignedLeads, expectedLeadCounts.rows[0].unassignedLeads);
    assert.equal(workloadSummary.inactiveOwnerLeads, expectedLeadCounts.rows[0].inactiveOwnerLeads);
    assert.equal(activeAgentWorkload.openTasks, expectedAgentTasks.rows[0].openTasks);
    assert.equal(activeAgentWorkload.overdueTasks, expectedAgentTasks.rows[0].overdueTasks);
    assert.equal(activeAgentWorkload.dueTodayTasks, expectedAgentTasks.rows[0].dueTodayTasks);
    assert.equal(workloadSummary.openTasksForInactiveOwners, expectedInactiveTasks.rows[0].n);
    assert.ok(activeAgentWorkload.openTasks >= 3, 'linked open tasks are counted by explicit assignee');
    assert.ok(workloadSummary.openTasksForInactiveOwners >= 1, 'inactive task owners are included in a separate aggregate');
    const workloadJson = JSON.stringify(workloadSummary);
    for (const fixture of workloadTaskFixtures) {
      assert.equal(workloadJson.includes(fixture.id), false, 'task IDs must not leave the aggregate');
      assert.equal(workloadJson.includes(fixture.title), false, 'task titles must not leave the aggregate');
    }
    assert.doesNotMatch(workloadJson, /contact_phone|contact_email|description|lead_id/);
    const agentWorkloadDenied = await fetch(baseUrl + '/api/crm/workload', {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(agentWorkloadDenied.status, 403, 'agents must not read manager workload');
    const workloadQueryDenied = await fetch(baseUrl + '/api/crm/workload?limit=10', {
      headers: { cookie: managerSession.cookie }
    });
    assert.equal(workloadQueryDenied.status, 400, 'workload endpoint accepts no client-controlled query');
    await pool.query("UPDATE key_tasks SET status='completed' WHERE id=ANY($1::uuid[])", [workloadTaskFixtures.map(fixture => fixture.id)]);


    const startStatus = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/status`,
      { status: 'in_progress', expectedLifecycleVersion: 1 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(startStatus.response.status, 200);
    assert.equal(startStatus.payload?.item?.status, 'in_progress');
    assert.equal(startStatus.payload?.item?.lifecycle_version, '2');

    const otherLeadStatus = await postJson(
      baseUrl, `/api/crm/leads/${otherLeadId}/status`,
      { status: 'in_progress', expectedLifecycleVersion: 1 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(otherLeadStatus.response.status, 404, 'agent cannot change another agent lead');

    const blockedClose = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/status`,
      { status: 'closed', reason: 'Работа завершена', expectedLifecycleVersion: 2 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(blockedClose.response.status, 409);
    assert.equal(blockedClose.payload?.error, 'KEY_CRM_OPEN_TASKS_BLOCK_CLOSE');
    const blockedState = await pool.query(
      'SELECT status, lifecycle_version FROM key_leads WHERE lead_id=$1', [assignedLeadId]
    );
    assert.deepEqual(blockedState.rows[0], { status: 'in_progress', lifecycle_version: '2' });

    const beforeTaskDenied = await countDomainRows(pool, agentId);
    const taskMissingCsrf = await postJson(
      baseUrl, `/api/crm/tasks/${taskId}/status`, { status: 'completed' },
      { cookie: agentSession.cookie, method: 'PATCH' }
    );
    assert.equal(taskMissingCsrf.response.status, 403);
    assert.deepEqual(await countDomainRows(pool, agentId), beforeTaskDenied,
      'missing CSRF on task mutation must leave task and audit unchanged');

    const taskCompleted = await postJson(
      baseUrl, `/api/crm/tasks/${taskId}/status`, { status: 'completed' },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(taskCompleted.response.status, 200);
    assert.equal(taskCompleted.payload?.item?.status, 'completed');

    const closeStatus = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/status`,
      { status: 'closed', reason: 'Работа агентства завершена', expectedLifecycleVersion: 2 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(closeStatus.response.status, 200);
    assert.equal(closeStatus.payload?.item?.status, 'closed');
    assert.equal(closeStatus.payload?.item?.lifecycle_version, '3');

    const agentReopen = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/status`,
      { status: 'in_progress', reason: 'Клиент вернулся', expectedLifecycleVersion: 3 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(agentReopen.response.status, 403, 'agent cannot reopen closed lead');

    const managerReopen = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/status`,
      { status: 'in_progress', reason: 'Повторное обращение', expectedLifecycleVersion: 3 },
      { cookie: managerSession.cookie, csrf: managerSession.csrf, method: 'PATCH' }
    );
    assert.equal(managerReopen.response.status, 200);
    assert.equal(managerReopen.payload?.item?.lifecycle_version, '4');

    const lifecycleState = await pool.query(
      'SELECT status, lifecycle_version FROM key_leads WHERE lead_id=$1', [assignedLeadId]
    );
    assert.deepEqual(lifecycleState.rows[0], { status: 'in_progress', lifecycle_version: '4' });
    const lifecycleAudit = await pool.query(
      `SELECT count(*)::int AS n FROM key_audit_events
        WHERE entity_type='lead' AND entity_id=$1 AND event_type='lead.status_changed'`,
      [assignedLeadId]
    );
    assert.equal(lifecycleAudit.rows[0].n, 3, 'start, close and manager reopen each write an audit');

    const taskAudit = await pool.query(
      `SELECT request_id FROM key_audit_events
       WHERE actor_id=$1 AND entity_type='task' AND entity_id=$2
         AND event_type='task.status_changed'`,
      [agentId, taskId]
    );
    assert.equal(taskAudit.rowCount, 1);
    assert.match(taskAudit.rows[0].request_id, /^[0-9a-f-]{36}$/i,
      'active HTTP server must provide a server-generated request ID to CRM audit');

    const agentTaskList = await fetch(baseUrl + '/api/crm/tasks', {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(agentTaskList.status, 200);
    const listedTask = (await agentTaskList.json()).items.find(item => item.id === taskId);
    assert.equal(listedTask.status, 'completed');

    console.log('PASS: Event Core Node HTTP + PostgreSQL login/session, cookie, MFA deferral, role scopes, CSRF/Origin rejection, CRM writes, lead lifecycle transitions, task transition and audit request IDs');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}
