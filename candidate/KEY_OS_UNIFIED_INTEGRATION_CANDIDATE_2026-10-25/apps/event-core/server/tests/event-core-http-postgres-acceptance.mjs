import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createArgon2idAdapter } from '../src/argon2id-adapter.mjs';
import { createEmployeeLoginRuntime } from '../src/employee-login-runtime.mjs';
import { createEmployeeCredentialRepository } from '../src/employee-credential-repository.mjs';
import { createLocalAgentProvisioningPolicies } from '../src/employee-credential-authorization.mjs';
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

  const adminId = randomUUID();
  const managerId = randomUUID();
  const agentId = randomUUID();
  const otherAgentId = randomUUID();
  const inactiveAgentId = randomUUID();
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
  await pool.query(
    "INSERT INTO key_users (id, email, display_name, role) VALUES ($1, $2, 'HTTP Acceptance Admin', 'admin')",
    [adminId, 'http-admin-' + suffix + '@example.test']
  );
  await pool.query(
    "INSERT INTO key_users (id, email, display_name, role, active) VALUES ($1, $2, 'HTTP Acceptance Inactive Agent', 'agent', false)",
    [inactiveAgentId, 'http-inactive-agent-' + suffix + '@example.test']
  );

  const argon2Parameters = {
    memoryCostKiB: 8192,
    timeCost: 1,
    parallelism: 1,
    hashLength: 32,
    saltLength: 16
  };
  const passwordAdapter = createArgon2idAdapter(argon2Parameters);
  const passwordHash = await passwordAdapter.hashPassword(PASSWORD);

  const provisioningRepository = createEmployeeCredentialRepository({
    pool,
    hashPassword: passwordAdapter.hashPassword,
    passwordPolicy: async () => true,
    ...createLocalAgentProvisioningPolicies()
  });
  const temporaryUsername = 'http.temp.' + suffix.slice(0, 8);
  const temporaryEmployee = await provisioningRepository.provisionEmployee({
    actorId: adminId,
    username: temporaryUsername,
    displayName: 'HTTP Temporary Credential Agent',
    role: 'agent',
    idempotencyKey: 'http-temp-provision-' + suffix,
    requestId: 'http-temp-provision-request-' + suffix
  });
  const temporaryCredential = await provisioningRepository.issueActivationToken({
    actorId: adminId,
    userId: temporaryEmployee.userId,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    requestId: 'http-temp-activation-' + suffix
  });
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
  for (const [contactId, phone, phoneKey, email] of [
    [contactA.rows[0].id, '+7 999 510-00-01', '9995100001', 'http-assigned-' + suffix + '@example.test'],
    [contactB.rows[0].id, '+7 999 510-00-02', '9995100002', 'http-other-' + suffix + '@example.test']
  ]) {
    await pool.query(
      `INSERT INTO key_contact_points
         (contact_id,kind,display_value,normalized_value,normalization_version,is_primary)
       VALUES ($1,'phone',$2,$3,'ru-v1',true),($1,'email',$4,$5,'email-v1',true)`,
      [contactId, phone, phoneKey, email, email.toLowerCase()]
    );
  }
  const assignedLeadId = randomUUID();
  const otherLeadId = randomUUID();
  const inactiveOwnerLeadId = randomUUID();
  await pool.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES
       ($1, $2, 'http-acceptance', $3, now(), $4::text, $4::uuid),
       ($5, $6, 'http-acceptance', $7, now(), $8::text, $8::uuid),
       ($9, $10, 'http-acceptance', $11, now(), $12::text, $12::uuid)`,
    [
      assignedLeadId, contactA.rows[0].id, 'assigned-' + suffix, agentId,
      otherLeadId, contactB.rows[0].id, 'other-' + suffix, otherAgentId,
      inactiveOwnerLeadId, contactB.rows[0].id, 'inactive-owner-' + suffix, inactiveAgentId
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
    resolveTrustedClientKey: resolveSocketClientKey,
    isCommonOrCompromised: async () => false
  });
  const crmRuntime = createFirstSliceCrmRuntime({ pool, authRuntime });
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 404, body: { error: 'not_found' } }),
    voiceTranscription: async () => ({ status: 404, body: { error: 'not_found' } }),
    getVoicePrincipal: () => null,
    maxAudioBytes: 1024,
    internalApiToken: 'http-acceptance-internal-only',
    employeeLoginHandler: authRuntime.handleLoginRequest,
    employeeCredentialCompletionHandler: authRuntime.handleCredentialCompletion,
    credentialCompletionMaxBodyBytes: 4096,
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
    const temporaryPasswordLogin = await postJson(baseUrl, '/api/auth/login', {
      username: temporaryUsername, password: temporaryCredential.token
    });
    assert.equal(temporaryPasswordLogin.response.status, 401,
      'temporary credential must not authenticate to the ordinary session endpoint');
    assert.equal(temporaryPasswordLogin.response.headers.get('set-cookie'), null);

    const activation = await postJson(baseUrl, '/api/auth/activate', {
      token: temporaryCredential.token,
      password: 'HTTP-Acceptance-Permanent-Password-42'
    });
    assert.equal(activation.response.status, 200);
    assert.deepEqual(activation.payload, { ok: true });
    assert.equal(activation.response.headers.get('set-cookie'), null,
      'first-login activation changes the password but never creates a normal session');

    const replayActivation = await postJson(baseUrl, '/api/auth/activate', {
      token: temporaryCredential.token,
      password: 'HTTP-Acceptance-Permanent-Password-42'
    });
    assert.equal(replayActivation.response.status, 400,
      'consumed temporary credential cannot be replayed');

    const temporaryEmployeeLogin = await login(
      baseUrl, temporaryUsername, 'HTTP-Acceptance-Permanent-Password-42'
    );
    assert.match(temporaryEmployeeLogin.cookie, /^__Host-key_os_session=/);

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
    const agentLeadItems = (await agentLeads.json()).items;
    const agentLeadIds = agentLeadItems.map(item => item.lead_id);
    assert.ok(agentLeadIds.includes(assignedLeadId));
    const legacyAssignedLead = agentLeadItems.find(item => item.lead_id === assignedLeadId);
    assert.equal(legacyAssignedLead.lifecycle_version, '1', 'PostgreSQL bigint lifecycle version is exposed without lossy numeric coercion');
    assert.deepEqual({
      contact_name: legacyAssignedLead.contact_name,
      contact_phone: legacyAssignedLead.contact_phone,
      contact_email: legacyAssignedLead.contact_email
    }, {
      contact_name: 'HTTP Assigned Contact',
      contact_phone: '+7 999 510-00-01',
      contact_email: 'http-assigned-' + suffix + '@example.test'
    }, 'legacy contact fields are projected from the canonical contact-point view');
    assert.equal(agentLeadIds.includes(unassignedLeadId), false, 'agent must not list the unassigned queue');
    assert.equal(agentLeadIds.includes(otherLeadId), false, 'agent must not list another agent\'s lead');
    assert.equal(agentLeadIds.includes(inactiveOwnerLeadId), false, 'agent must not list a lead assigned to an inactive agent');
    const assignedLeadDetail = await fetch(baseUrl + '/api/crm/leads/' + assignedLeadId, {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(assignedLeadDetail.status, 200);
    assert.equal((await assignedLeadDetail.json()).item.contact_phone, '+7 999 510-00-01');
    const assignedContactDetail = await fetch(baseUrl + '/api/crm/contacts/' + contactA.rows[0].id, {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(assignedContactDetail.status, 200);
    const assignedContactItem = (await assignedContactDetail.json()).item;
    assert.deepEqual({
      name: assignedContactItem.name,
      phone: assignedContactItem.phone,
      email: assignedContactItem.email
    }, {
      name: 'HTTP Assigned Contact',
      phone: '+7 999 510-00-01',
      email: 'http-assigned-' + suffix + '@example.test'
    });
    const otherContactDenied = await fetch(baseUrl + '/api/crm/contacts/' + contactB.rows[0].id, {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(otherContactDenied.status, 404, 'canonical identity projection must not widen assigned-agent contact scope');

    const managerLeads = await fetch(baseUrl + '/api/crm/leads?limit=100', {
      headers: { cookie: managerSession.cookie }
    });
    assert.equal(managerLeads.status, 200);
    const managerLeadIds = (await managerLeads.json()).items.map(item => item.lead_id);
    assert.ok(managerLeadIds.includes(assignedLeadId));
    assert.ok(managerLeadIds.includes(otherLeadId), 'manager must see agency-wide lead queue');
    assert.ok(managerLeadIds.includes(inactiveOwnerLeadId), 'manager must see leads assigned to inactive agents');

    const expectedWorkloadRows = await pool.query(
      `SELECT COUNT(*)::int AS "totalLeads",
              COUNT(*) FILTER (WHERE responsible_user_id IS NULL)::int AS "unassignedLeads",
              COUNT(*) FILTER (
                WHERE responsible_user_id IS NOT NULL
                  AND NOT EXISTS (
                    SELECT 1 FROM key_users AS active_agent
                     WHERE active_agent.id=key_leads.responsible_user_id
                       AND active_agent.role='agent' AND active_agent.active=true
                  )
              )::int AS "inactiveOwnerLeads"
         FROM key_leads`
    );
    const expectedAgentRows = await pool.query(
      `SELECT responsible_user_id AS id,
              COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status <> 'closed')::int AS active,
              COUNT(*) FILTER (WHERE qualification_status='qualified')::int AS qualified,
              COUNT(*) FILTER (WHERE status='closed')::int AS closed
         FROM key_leads
        WHERE responsible_user_id = ANY($1::uuid[])
        GROUP BY responsible_user_id`,
      [[agentId, otherAgentId]]
    );
    const managerWorkloadResponse = await fetch(baseUrl + '/api/crm/workload', {
      headers: { cookie: managerSession.cookie }
    });
    assert.equal(managerWorkloadResponse.status, 200);
    const managerWorkload = (await managerWorkloadResponse.json()).item;
    assert.deepEqual(
      {
        totalLeads: managerWorkload.totalLeads,
        unassignedLeads: managerWorkload.unassignedLeads,
        inactiveOwnerLeads: managerWorkload.inactiveOwnerLeads
      },
      expectedWorkloadRows.rows[0],
      'workload totals must match the complete database lead set'
    );
    const workloadFixtureRows = await pool.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE responsible_user_id=$2::uuid)::int AS "inactiveOwner"
         FROM key_leads
        WHERE lead_id = ANY($1::uuid[])`,
      [[assignedLeadId, otherLeadId, unassignedLeadId, inactiveOwnerLeadId], inactiveAgentId]
    );
    assert.deepEqual(workloadFixtureRows.rows[0], { total: 4, inactiveOwner: 1 },
      'fixture must contain one inactive-owner lead alongside two assigned and one unassigned lead');
    assert.equal(managerWorkload.inactiveOwnerLeads, expectedWorkloadRows.rows[0].inactiveOwnerLeads,
      'aggregate must count inactive and unknown owners across the full database');
    const workloadByAgent = new Map(managerWorkload.agents.map(item => [item.id, item]));
    const expectedByAgent = new Map(expectedAgentRows.rows.map(({ id, ...counts }) => [id, counts]));
    for (const id of [agentId, otherAgentId]) {
      assert.deepEqual(
        {
          total: workloadByAgent.get(id).total,
          active: workloadByAgent.get(id).active,
          qualified: workloadByAgent.get(id).qualified,
          closed: workloadByAgent.get(id).closed
        },
        {
          total: expectedByAgent.get(id).total,
          active: expectedByAgent.get(id).active,
          qualified: expectedByAgent.get(id).qualified,
          closed: expectedByAgent.get(id).closed
        },
        'per-agent workload must match the complete database lead set'
      );
    }
    assert.equal(JSON.stringify(managerWorkload).includes(assignedLeadId), false, 'workload must not expose lead identifiers');
    assert.equal(JSON.stringify(managerWorkload).includes('HTTP Assigned Contact'), false, 'workload must not expose contact data');
    const agentWorkloadResponse = await fetch(baseUrl + '/api/crm/workload', {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(agentWorkloadResponse.status, 403, 'agent cannot read agency workload');

    assert.ok(managerLeadIds.includes(unassignedLeadId), 'manager must see the unassigned queue');

    const otherLeadRead = await fetch(baseUrl + '/api/crm/leads/' + otherLeadId, {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(otherLeadRead.status, 404, 'agent must not open another agent\'s lead');

    const qualificationMissingCsrf = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/qualification`,
      { qualificationStatus: 'disqualified', disqualificationReason: 'Wrong service scope' },
      { cookie: agentSession.cookie, method: 'PATCH' }
    );
    assert.equal(qualificationMissingCsrf.response.status, 403);
    const qualificationDeniedBefore = await pool.query(
      'SELECT qualification_status, disqualification_reason FROM key_leads WHERE lead_id=$1',
      [assignedLeadId]
    );
    assert.equal(qualificationDeniedBefore.rows[0].qualification_status, 'pending');
    assert.equal(qualificationDeniedBefore.rows[0].disqualification_reason, '');

    const agentQualification = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/qualification`,
      { qualificationStatus: 'disqualified', disqualificationReason: 'Запрос не соответствует профилю агентства' },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(agentQualification.response.status, 200);
    assert.equal(agentQualification.payload?.item?.qualification_status, 'disqualified');

    const agentQualificationReadback = await fetch(
      baseUrl + '/api/crm/leads/' + assignedLeadId,
      { headers: { cookie: agentSession.cookie } }
    );
    assert.equal(agentQualificationReadback.status, 200);
    const agentQualificationLead = (await agentQualificationReadback.json()).item;
    assert.equal(agentQualificationLead.qualification_status, 'disqualified');
    assert.equal(agentQualificationLead.disqualification_reason, 'Запрос не соответствует профилю агентства');
    const agentQualificationAudit = await pool.query(
      `SELECT event_type, before_state, after_state, request_id
         FROM key_audit_events
        WHERE actor_id=$1 AND entity_type='lead' AND entity_id=$2
          AND event_type='lead.qualification_changed'`,
      [agentId, assignedLeadId]
    );
    assert.equal(agentQualificationAudit.rowCount, 1);
    assert.deepEqual(agentQualificationAudit.rows[0].before_state, {
      qualificationStatus: 'pending', disqualificationReason: ''
    });
    assert.deepEqual(agentQualificationAudit.rows[0].after_state, {
      qualificationStatus: 'disqualified',
      disqualificationReason: 'Запрос не соответствует профилю агентства'
    });
    assert.match(agentQualificationAudit.rows[0].request_id, /^[0-9a-f-]{36}$/i);

    const otherLeadQualification = await postJson(
      baseUrl, `/api/crm/leads/${otherLeadId}/qualification`,
      { qualificationStatus: 'qualified', disqualificationReason: '' },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(otherLeadQualification.response.status, 404,
      'agent cannot qualify a lead assigned to another employee');

    const managerCorrection = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/qualification`,
      { qualificationStatus: 'qualified', disqualificationReason: '' },
      { cookie: managerSession.cookie, csrf: managerSession.csrf, method: 'PATCH' }
    );
    assert.equal(managerCorrection.response.status, 200);
    assert.equal(managerCorrection.payload?.item?.qualification_status, 'qualified');
    assert.equal(managerCorrection.payload?.item?.disqualification_reason, '');

    const managerQualificationReadback = await fetch(
      baseUrl + '/api/crm/leads/' + assignedLeadId,
      { headers: { cookie: managerSession.cookie } }
    );
    assert.equal(managerQualificationReadback.status, 200);
    const managerQualificationLead = (await managerQualificationReadback.json()).item;
    assert.equal(managerQualificationLead.qualification_status, 'qualified');
    assert.equal(managerQualificationLead.disqualification_reason, '');
    const finalLeadState = await pool.query(
      'SELECT status, qualification_status, disqualification_reason FROM key_leads WHERE lead_id=$1',
      [assignedLeadId]
    );
    assert.equal(finalLeadState.rows[0].status, 'new',
      'qualification changes must never mutate operational lead status');
    assert.equal(finalLeadState.rows[0].qualification_status, 'qualified');
    assert.equal(finalLeadState.rows[0].disqualification_reason, '');
    const managerQualificationAudit = await pool.query(
      `SELECT count(*)::int AS n FROM key_audit_events
        WHERE actor_id=$1 AND entity_type='lead' AND entity_id=$2
          AND event_type='lead.qualification_changed'`,
      [managerId, assignedLeadId]
    );
    assert.equal(managerQualificationAudit.rows[0].n, 1);

    const startStatus = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/status`,
      { status: 'in_progress', expectedLifecycleVersion: 1 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(startStatus.response.status, 200);
    assert.equal(startStatus.payload?.item?.status, 'in_progress');
    assert.equal(startStatus.payload?.item?.lifecycle_version, '2');

    const otherAgentStatus = await postJson(
      baseUrl, `/api/crm/leads/${otherLeadId}/status`,
      { status: 'in_progress', expectedLifecycleVersion: 1 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(otherAgentStatus.response.status, 404, 'agent cannot mutate another agent lead');

    const managerStartUnassigned = await postJson(
      baseUrl, `/api/crm/leads/${unassignedLeadId}/status`,
      { status: 'in_progress', expectedLifecycleVersion: 1 },
      { cookie: managerSession.cookie, csrf: managerSession.csrf, method: 'PATCH' }
    );
    assert.equal(managerStartUnassigned.response.status, 200,
      'manager may start work on an unassigned agency lead');
    assert.equal(managerStartUnassigned.payload?.item?.lifecycle_version, '2');

    const statusIsolationBeforeTask = await pool.query(
      'SELECT status, lifecycle_version, assignment_version, qualification_status FROM key_leads WHERE lead_id=$1',
      [assignedLeadId]
    );
    assert.deepEqual(statusIsolationBeforeTask.rows[0], {
      status: 'in_progress', lifecycle_version: '2', assignment_version: '1',
      qualification_status: 'qualified'
    }, 'operational status transition changes only its own dimension and lifecycle version');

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
    assert.equal(leadsAfterForbiddenCreate.rows[0].n, 4,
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
      baseUrl, `/api/crm/leads/${unassignedLeadId}/interactions`, interactionPayload,
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(created.response.status, 201);
    assert.ok(created.payload?.item?.interactionId);
    assert.ok(created.payload?.item?.taskId);
    const taskId = created.payload.item.taskId;
    const blockedClose = await postJson(
      baseUrl, `/api/crm/leads/${unassignedLeadId}/status`,
      { status: 'closed', reason: 'Работа агентства завершена', expectedLifecycleVersion: 2 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(blockedClose.response.status, 409);
    assert.equal(blockedClose.payload?.error, 'KEY_CRM_OPEN_TASKS_BLOCK_CLOSE');
    const stillOpenAfterBlockedClose = await pool.query(
      'SELECT status, lifecycle_version FROM key_leads WHERE lead_id=$1', [unassignedLeadId]
    );
    assert.deepEqual(stillOpenAfterBlockedClose.rows[0], { status: 'in_progress', lifecycle_version: '2' });

    const completedTask = await postJson(
      baseUrl, `/api/crm/tasks/${taskId}/status`, { status: 'completed' },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(completedTask.response.status, 200);
    assert.equal(completedTask.payload?.item?.status, 'completed');

    const closeStatus = await postJson(
      baseUrl, `/api/crm/leads/${unassignedLeadId}/status`,
      { status: 'closed', reason: 'Работа агентства завершена', expectedLifecycleVersion: 2 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(closeStatus.response.status, 200);
    assert.equal(closeStatus.payload?.item?.status, 'closed');
    assert.equal(closeStatus.payload?.item?.lifecycle_version, '3');

    const beforeClosedLeadWork = await countDomainRows(pool, agentId);
    const blockedClosedLeadWork = await postJson(
      baseUrl, `/api/crm/leads/${unassignedLeadId}/interactions`,
      { ...interactionPayload, idempotencyKey: 'closed-interaction-' + suffix },
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(blockedClosedLeadWork.response.status, 409);
    assert.equal(blockedClosedLeadWork.payload?.error, 'KEY_CRM_LEAD_CLOSED');
    assert.deepEqual(await countDomainRows(pool, agentId), beforeClosedLeadWork,
      'a closed lead cannot receive a new interaction, task or audit');

    const closedLeadReplay = await postJson(
      baseUrl, `/api/crm/leads/${unassignedLeadId}/interactions`, interactionPayload,
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(closedLeadReplay.response.status, 200);
    assert.equal(closedLeadReplay.payload?.item?.duplicate, true,
      'a committed idempotent retry remains replayable after the lead is closed');
    assert.deepEqual(await countDomainRows(pool, agentId), beforeClosedLeadWork,
      'closed-lead idempotent replay must not create duplicate domain or audit rows');

    const agentReopen = await postJson(
      baseUrl, `/api/crm/leads/${unassignedLeadId}/status`,
      { status: 'in_progress', reason: 'Клиент вернулся', expectedLifecycleVersion: 3 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(agentReopen.response.status, 403, 'agent cannot reopen closed lead');

    const managerReopen = await postJson(
      baseUrl, `/api/crm/leads/${unassignedLeadId}/status`,
      { status: 'in_progress', reason: 'Клиент повторно обратился', expectedLifecycleVersion: 3 },
      { cookie: managerSession.cookie, csrf: managerSession.csrf, method: 'PATCH' }
    );
    assert.equal(managerReopen.response.status, 200);
    assert.equal(managerReopen.payload?.item?.status, 'in_progress');
    assert.equal(managerReopen.payload?.item?.lifecycle_version, '4');

    const finalStatusIsolation = await pool.query(
      'SELECT status, lifecycle_version, assignment_version, qualification_status FROM key_leads WHERE lead_id=$1',
      [unassignedLeadId]
    );
    assert.deepEqual(finalStatusIsolation.rows[0], {
      status: 'in_progress', lifecycle_version: '4', assignment_version: '2',
      qualification_status: 'pending'
    });
    const finalTaskState = await pool.query('SELECT status FROM key_tasks WHERE id=$1', [taskId]);
    assert.equal(finalTaskState.rows[0].status, 'completed',
      'status close/reopen must not mutate task state');
    const statusAudits = await pool.query(
      `SELECT count(*)::int AS n FROM key_audit_events
        WHERE actor_id IN ($1,$2) AND entity_type='lead' AND entity_id=$3
          AND event_type='lead.status_changed'`,
      [agentId, managerId, unassignedLeadId]
    );
    assert.equal(statusAudits.rows[0].n, 3, 'start, close and manager reopen each write one audit');
    const statusCommands = await pool.query(
      `SELECT count(*)::int AS n FROM key_lead_status_commands
        WHERE actor_id IN ($1,$2) AND result->>'lead_id'=$3`,
      [agentId, managerId, unassignedLeadId]
    );
    assert.equal(statusCommands.rows[0].n, 3, 'successful status commands persist idempotency receipts');


    // Keep a separate open follow-up on the assigned lead for the later workload and
    // interaction-history fixtures. The lifecycle close/reopen proof uses the other lead.
    const workloadFollowup = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/interactions`,
      { ...interactionPayload, idempotencyKey: 'workload-followup-' + suffix },
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(workloadFollowup.response.status, 201);
    assert.ok(workloadFollowup.payload?.item?.taskId);

    const seededHistory = await pool.query(
      `INSERT INTO key_interactions
         (contact_id, lead_id, actor_id, idempotency_key, channel, direction, outcome, notes, occurred_at)
       SELECT $1::uuid, $2::uuid, $3::uuid, 'history-pagination-' || n::text,
              'phone', 'outbound', 'cursor fixture', 'cursor-history-' || n::text,
              now() - make_interval(mins => n + 10)
       FROM generate_series(1, 54) AS n`,
      [contactA.rows[0].id, assignedLeadId, agentId]
    );
    assert.equal(seededHistory.rowCount, 54);

    const firstHistoryResponse = await fetch(
      baseUrl + `/api/crm/leads/${assignedLeadId}/interactions?limit=50`,
      { headers: { cookie: agentSession.cookie } }
    );
    assert.equal(firstHistoryResponse.status, 200);
    const firstHistory = await firstHistoryResponse.json();
    assert.equal(firstHistory.items.length, 50, 'first interaction-history page is bounded to 50 rows');
    const lastFirstPage = firstHistory.items.at(-1);
    assert.match(lastFirstPage.cursor, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z\|[0-9a-f-]{36}$/i);
    const cursor = encodeURIComponent(lastFirstPage.cursor);
    const secondHistoryResponse = await fetch(
      baseUrl + `/api/crm/leads/${assignedLeadId}/interactions?limit=50&before=${cursor}`,
      { headers: { cookie: agentSession.cookie } }
    );
    assert.equal(secondHistoryResponse.status, 200);
    const secondHistory = await secondHistoryResponse.json();
    assert.equal(secondHistory.items.length, 5, 'second page returns the five remaining older interactions');
    const pageIds = [...firstHistory.items, ...secondHistory.items].map(item => item.id);
    assert.equal(new Set(pageIds).size, 55, 'compound cursor pages contain no duplicates');
    assert.equal(pageIds.length, 55, 'compound cursor pages contain all 55 interactions');
    const managerHistory = await fetch(
      baseUrl + `/api/crm/leads/${assignedLeadId}/interactions?limit=50`,
      { headers: { cookie: managerSession.cookie } }
    );
    assert.equal(managerHistory.status, 403, 'manager remains denied interaction history');
    const malformedHistoryCursor = await fetch(
      baseUrl + `/api/crm/leads/${assignedLeadId}/interactions?before=malformed`,
      { headers: { cookie: agentSession.cookie } }
    );
    assert.equal(malformedHistoryCursor.status, 400, 'malformed history cursors fail closed');

    const workloadTaskFixtures = await pool.query(
      `WITH fixture(n) AS (SELECT generate_series(1, 6)),
       inserted_interactions AS (
         INSERT INTO key_interactions
           (contact_id, lead_id, actor_id, idempotency_key, channel, direction, outcome, notes, occurred_at)
         SELECT $1::uuid,
                CASE WHEN n=4 THEN NULL ELSE $2::uuid END,
                $3::uuid,
                'manager-workload-' || $4::text || '-' || n::text,
                'phone', 'outbound', 'workload fixture', 'private workload fixture note',
                transaction_timestamp() - make_interval(mins => n)
           FROM fixture
         RETURNING id, lead_id, idempotency_key
       )
       INSERT INTO key_tasks
         (contact_id, lead_id, interaction_id, title, description, assigned_to, created_by, due_at, status)
       SELECT $1::uuid, lead_id, id, 'PRIVATE WORKLOAD TASK ' || idempotency_key,
              'private task description',
              CASE WHEN idempotency_key LIKE '%-3' THEN $5::uuid ELSE $3::uuid END,
              $3::uuid,
              CASE
                WHEN idempotency_key LIKE '%-1' THEN transaction_timestamp() - interval '1 day'
                WHEN idempotency_key LIKE '%-2' THEN transaction_timestamp()
                ELSE transaction_timestamp() + interval '1 day'
              END,
              CASE
                WHEN idempotency_key LIKE '%-5' THEN 'completed'
                WHEN idempotency_key LIKE '%-6' THEN 'cancelled'
                ELSE 'open'
              END
         FROM inserted_interactions`,
      [contactA.rows[0].id, assignedLeadId, agentId, suffix, inactiveAgentId]
    );
    assert.equal(workloadTaskFixtures.rowCount, 6);

    const expectedTaskWorkload = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE t.assigned_to=$1::uuid)::int AS "openTasks",
         COUNT(*) FILTER (
           WHERE t.assigned_to=$1::uuid AND t.due_at < transaction_timestamp()
         )::int AS "overdueTasks",
         COUNT(*) FILTER (
           WHERE t.assigned_to=$1::uuid
             AND t.due_at >= date_trunc('day', transaction_timestamp())
             AND t.due_at < date_trunc('day', transaction_timestamp()) + interval '1 day'
         )::int AS "dueTodayTasks",
         COUNT(*) FILTER (
           WHERE NOT EXISTS (
             SELECT 1 FROM key_users AS active_agent
              WHERE active_agent.id=t.assigned_to
                AND active_agent.role='agent' AND active_agent.active=true
           )
         )::int AS "openTasksForInactiveOwners"
       FROM key_tasks AS t
       JOIN key_leads AS linked_lead ON linked_lead.lead_id=t.lead_id
       WHERE t.status='open'`,
      [agentId]
    );
    const workloadAfterTasksResponse = await fetch(baseUrl + '/api/crm/workload', {
      headers: { cookie: managerSession.cookie }
    });
    assert.equal(workloadAfterTasksResponse.status, 200);
    const workloadAfterTasks = (await workloadAfterTasksResponse.json()).item;
    const workloadForAgent = workloadAfterTasks.agents.find(item => item.id === agentId);
    assert.ok(workloadForAgent, 'active agent remains present in workload');
    assert.deepEqual({
      openTasks: workloadForAgent.openTasks,
      overdueTasks: workloadForAgent.overdueTasks,
      dueTodayTasks: workloadForAgent.dueTodayTasks,
      openTasksForInactiveOwners: workloadAfterTasks.openTasksForInactiveOwners
    }, expectedTaskWorkload.rows[0], 'task workload counts reconcile with an independent PostgreSQL query');
    assert.equal(workloadForAgent.openTasks, 3,
      'linked open tasks include the pre-existing follow-up, overdue and due-now fixtures, but exclude unlinked, completed and cancelled tasks');
    assert.equal(workloadAfterTasks.openTasksForInactiveOwners, 1,
      'inactive assignee tasks are counted once in the aggregate');
    assert.equal(JSON.stringify(workloadAfterTasks).includes(taskId), false,
      'manager workload must not expose task identifiers');
    assert.equal(JSON.stringify(workloadAfterTasks).includes('PRIVATE WORKLOAD TASK'), false,
      'manager workload must not expose task titles');
    assert.equal(JSON.stringify(workloadAfterTasks).includes('private task description'), false,
      'manager workload must not expose task descriptions');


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

    const manualReadCommand = {
      requestId: 'http-canonical-contact-' + suffix,
      requestType: 'purchase',
      contact: {
        name: 'HTTP New Provisional Contact',
        phone: '+7 999 510-00-09',
        email: 'http-new-contact-' + suffix + '@example.test'
      },
      source: 'HTTP acceptance',
      channel: 'web',
      interest: 'Canonical identity read projection'
    };
    const manualCreated = await postJson(
      baseUrl, '/api/crm/leads', manualReadCommand,
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(manualCreated.response.status, 201);
    const newLeadId = manualCreated.payload.item.leadId;
    const newContactId = manualCreated.payload.item.contactId;
    const newContactLegacyColumns = await pool.query(
      'SELECT phone,email FROM key_contacts WHERE id=$1::uuid',
      [newContactId]
    );
    assert.deepEqual(newContactLegacyColumns.rows[0], { phone: '', email: '' },
      'new provisional contacts do not repopulate legacy globally unique identity columns');
    const newContactPoints = await pool.query(
      'SELECT kind,display_value,normalized_value FROM key_contact_points WHERE contact_id=$1::uuid ORDER BY kind',
      [newContactId]
    );
    assert.equal(newContactPoints.rowCount, 2);
    const manualAssignment = await postJson(
      baseUrl, `/api/crm/leads/${newLeadId}/assignment`,
      {
        targetAgentId: agentId,
        expectedCurrentAssigneeId: null,
        expectedLeadVersion: 1,
        requestId: 'http-manual-contact-assignment-' + suffix
      },
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(manualAssignment.response.status, 201);
    const refreshedAgentLeads = await fetch(baseUrl + '/api/crm/leads?limit=100', {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(refreshedAgentLeads.status, 200);
    const provisionalLead = (await refreshedAgentLeads.json()).items.find(item => item.lead_id === newLeadId);
    assert.ok(provisionalLead, 'assigned provisional lead is visible to its agent');
    assert.deepEqual({
      contact_name: provisionalLead.contact_name,
      contact_phone: provisionalLead.contact_phone,
      contact_email: provisionalLead.contact_email
    }, {
      contact_name: manualReadCommand.contact.name,
      contact_phone: manualReadCommand.contact.phone,
      contact_email: manualReadCommand.contact.email
    });
    const provisionalContact = await fetch(baseUrl + '/api/crm/contacts/' + newContactId, {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(provisionalContact.status, 200);
    const provisionalContactItem = (await provisionalContact.json()).item;
    assert.equal(provisionalContactItem.phone, manualReadCommand.contact.phone);
    assert.equal(provisionalContactItem.email, manualReadCommand.contact.email);

    // Put the newly assigned lead into active work before recording its follow-up.
    const handoffLeadStart = await postJson(
      baseUrl, `/api/crm/leads/${newLeadId}/status`,
      { status: 'in_progress', expectedLifecycleVersion: 1 },
      { cookie: agentSession.cookie, csrf: agentSession.csrf, method: 'PATCH' }
    );
    assert.equal(handoffLeadStart.response.status, 200);
    assert.equal(handoffLeadStart.payload?.item?.status, 'in_progress');

    // Full manager reassignment + explicit per-task handoff through the real HTTP,
    // trusted-session, action-policy and PostgreSQL transaction path.
    const handoffInteraction = await postJson(
      baseUrl, `/api/crm/leads/${newLeadId}/interactions`,
      {
        idempotencyKey: 'http-handoff-interaction-' + suffix,
        channel: 'phone', direction: 'outbound',
        occurredAt: new Date().toISOString(),
        outcome: 'handoff acceptance fixture',
        notes: 'private handoff acceptance note',
        nextTask: {
          title: 'HTTP handoff acceptance task',
          description: 'private task description must not enter preview',
          dueAt: new Date(Date.now() + 3600000).toISOString(),
          priority: 'normal'
        }
      },
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(handoffInteraction.response.status, 201);
    const handoffTaskId = handoffInteraction.payload?.item?.taskId;
    assert.ok(handoffTaskId);
    const handoffLeadBefore = await pool.query(
      'SELECT responsible_user_id, assignment_version, responsible_id FROM key_leads WHERE lead_id=$1',
      [newLeadId]
    );
    const handoffTaskBefore = await pool.query(
      'SELECT assigned_to, assignment_version, status FROM key_tasks WHERE id=$1',
      [handoffTaskId]
    );
    const handoffTaskDetails = await pool.query(
      'SELECT due_at, priority FROM key_tasks WHERE id=$1', [handoffTaskId]
    );
    assert.deepEqual(handoffLeadBefore.rows[0], {
      responsible_user_id: agentId, assignment_version: '2', responsible_id: ''
    });
    assert.deepEqual(handoffTaskBefore.rows[0], {
      assigned_to: agentId, assignment_version: '1', status: 'open'
    });

    const handoffPreviewResponse = await fetch(
      baseUrl + `/api/crm/leads/${newLeadId}/assignment`,
      { headers: { cookie: managerSession.cookie } }
    );
    assert.equal(handoffPreviewResponse.status, 200);
    const handoffPreview = (await handoffPreviewResponse.json()).item;
    assert.equal(handoffPreview.currentAssigneeId, agentId);
    assert.equal(handoffPreview.leadVersion, 2);
    assert.equal(handoffPreview.tasks.length, 1);
    assert.deepEqual(Object.keys(handoffPreview.tasks[0]).sort(),
      ['assignedTo', 'dueAt', 'priority', 'taskId', 'taskVersion']);
    assert.deepEqual(handoffPreview.tasks[0], {
      taskId: handoffTaskId,
      assignedTo: agentId,
      dueAt: handoffTaskDetails.rows[0].due_at.toISOString(),
      priority: handoffTaskDetails.rows[0].priority,
      taskVersion: 1
    });
    assert.equal(JSON.stringify(handoffPreview).includes('HTTP handoff acceptance task'), false);
    assert.equal(JSON.stringify(handoffPreview).includes('private task description'), false);
    assert.equal(JSON.stringify(handoffPreview).includes(manualReadCommand.contact.phone), false);
    assert.equal(JSON.stringify(handoffPreview).includes(manualReadCommand.contact.email), false);

    const handoffBase = {
      targetAgentId: otherAgentId,
      expectedCurrentAssigneeId: agentId,
      expectedLeadVersion: 2,
      reason: 'Manager coverage reassignment',
      taskHandoffs: [{
        taskId: handoffTaskId,
        expectedAssigneeId: agentId,
        expectedVersion: 1,
        newAssigneeId: otherAgentId
      }]
    };
    const incompleteHandoff = await postJson(
      baseUrl, `/api/crm/leads/${newLeadId}/assignment`,
      { ...handoffBase, requestId: 'http-handoff-incomplete-' + suffix, taskHandoffs: [] },
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(incompleteHandoff.response.status, 409);
    assert.equal(incompleteHandoff.payload?.error, 'KEY_ASSIGNMENT_OPEN_TASK_SET_CHANGED');
    const ineligibleHandoff = await postJson(
      baseUrl, `/api/crm/leads/${newLeadId}/assignment`,
      {
        ...handoffBase,
        requestId: 'http-handoff-ineligible-' + suffix,
        taskHandoffs: [{ ...handoffBase.taskHandoffs[0], newAssigneeId: inactiveAgentId }]
      },
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(ineligibleHandoff.response.status, 409);
    assert.equal(ineligibleHandoff.payload?.error, 'KEY_ASSIGNMENT_TASK_RECIPIENT_NOT_ELIGIBLE');
    const afterRejectedHandoffs = await Promise.all([
      pool.query('SELECT responsible_user_id, assignment_version, responsible_id FROM key_leads WHERE lead_id=$1', [newLeadId]),
      pool.query('SELECT assigned_to, assignment_version, status FROM key_tasks WHERE id=$1', [handoffTaskId]),
      pool.query('SELECT count(*)::int AS n FROM key_lead_assignments WHERE lead_id=$1', [newLeadId]),
      pool.query('SELECT count(*)::int AS n FROM key_task_assignments WHERE lead_id=$1', [newLeadId])
    ]);
    assert.deepEqual(afterRejectedHandoffs[0].rows[0], handoffLeadBefore.rows[0],
      'incomplete and ineligible handoffs must not change lead owner/version or legacy responsible_id');
    assert.deepEqual(afterRejectedHandoffs[1].rows[0], handoffTaskBefore.rows[0],
      'incomplete and ineligible handoffs must not change task assignee/version/status');
    assert.equal(afterRejectedHandoffs[2].rows[0].n, 1,
      'rejected handoffs must not append lead assignment history');
    assert.equal(afterRejectedHandoffs[3].rows[0].n, 0,
      'rejected handoffs must not append task assignment history');

    const handoffRequestId = 'http-manager-handoff-' + suffix;
    const handoffPayload = { ...handoffBase, requestId: handoffRequestId };
    const managerHandoff = await postJson(
      baseUrl, `/api/crm/leads/${newLeadId}/assignment`, handoffPayload,
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(managerHandoff.response.status, 201);
    assert.equal(managerHandoff.payload?.item?.assigneeId, otherAgentId);
    assert.equal(managerHandoff.payload?.item?.leadVersion, 3);
    assert.deepEqual(managerHandoff.payload?.item?.changedTaskIds, [handoffTaskId]);
    const persistedHandoff = await Promise.all([
      pool.query('SELECT responsible_user_id, assignment_version, responsible_id FROM key_leads WHERE lead_id=$1', [newLeadId]),
      pool.query('SELECT assigned_to, assignment_version, status FROM key_tasks WHERE id=$1', [handoffTaskId]),
      pool.query('SELECT previous_assignee_id, new_assignee_id, reason FROM key_lead_assignments WHERE lead_id=$1 AND request_id=$2', [newLeadId, handoffRequestId]),
      pool.query('SELECT previous_assignee_id, new_assignee_id FROM key_task_assignments WHERE lead_id=$1 AND request_id=$2', [newLeadId, handoffRequestId]),
      pool.query('SELECT event_type FROM key_audit_events WHERE request_id=$1 ORDER BY event_type', [handoffRequestId])
    ]);
    assert.deepEqual(persistedHandoff[0].rows[0], {
      responsible_user_id: otherAgentId, assignment_version: '3', responsible_id: ''
    });
    assert.deepEqual(persistedHandoff[1].rows[0], {
      assigned_to: otherAgentId, assignment_version: '2', status: 'open'
    });
    assert.deepEqual(persistedHandoff[2].rows[0], {
      previous_assignee_id: agentId, new_assignee_id: otherAgentId,
      reason: 'Manager coverage reassignment'
    });
    assert.deepEqual(persistedHandoff[3].rows[0], {
      previous_assignee_id: agentId, new_assignee_id: otherAgentId
    });
    assert.deepEqual(persistedHandoff[4].rows.map(row => row.event_type),
      ['lead.reassigned', 'task.reassigned']);

    const auditCountBeforeReplay = persistedHandoff[4].rowCount;
    const leadHistoryBeforeReplay = await pool.query(
      'SELECT count(*)::int AS n FROM key_lead_assignments WHERE lead_id=$1', [newLeadId]
    );
    const taskHistoryBeforeReplay = await pool.query(
      'SELECT count(*)::int AS n FROM key_task_assignments WHERE lead_id=$1', [newLeadId]
    );
    const replayHandoff = await postJson(
      baseUrl, `/api/crm/leads/${newLeadId}/assignment`, handoffPayload,
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(replayHandoff.response.status, 200);
    assert.equal(replayHandoff.payload?.item?.duplicate, true);
    assert.equal((await pool.query(
      'SELECT count(*)::int AS n FROM key_audit_events WHERE request_id=$1', [handoffRequestId]
    )).rows[0].n, auditCountBeforeReplay);
    assert.equal((await pool.query(
      'SELECT count(*)::int AS n FROM key_lead_assignments WHERE lead_id=$1', [newLeadId]
    )).rows[0].n, leadHistoryBeforeReplay.rows[0].n);
    assert.equal((await pool.query(
      'SELECT count(*)::int AS n FROM key_task_assignments WHERE lead_id=$1', [newLeadId]
    )).rows[0].n, taskHistoryBeforeReplay.rows[0].n);

    const formerOwnerLead = await fetch(baseUrl + `/api/crm/leads/${newLeadId}`, {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(formerOwnerLead.status, 404,
      'former lead owner must lose lead detail access after the reassignment');
    const formerOwnerContact = await fetch(baseUrl + `/api/crm/contacts/${newContactId}`, {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(formerOwnerContact.status, 404,
      'former lead owner must lose contact access when no longer assigned to the lead');
    const formerOwnerLeads = await fetch(baseUrl + '/api/crm/leads?limit=100', {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(formerOwnerLeads.status, 200);
    assert.equal((await formerOwnerLeads.json()).items.some(item => item.lead_id === newLeadId), false,
      'former lead owner must no longer receive the reassigned lead in their list');
    const formerOwnerTasks = await fetch(baseUrl + '/api/crm/tasks', {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(formerOwnerTasks.status, 200);
    assert.equal((await formerOwnerTasks.json()).items.some(item => item.id === handoffTaskId), false,
      'former owner/executor must lose task visibility after the explicit task handoff');

    console.log('PASS: Event Core Node HTTP + PostgreSQL login/session, initial assignment, atomic manager task handoff, role/CSRF boundaries, exact task-set validation, audit/idempotency and former-owner revocation');

  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}
