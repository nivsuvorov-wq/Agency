import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createArgon2idAdapter } from '../src/argon2id-adapter.mjs';
import { createEmployeeLoginRuntime } from '../src/employee-login-runtime.mjs';
import { createFirstSliceCrmRuntime } from '../src/first-slice-crm-runtime.mjs';
import { createDealRepository } from '../src/deal-repository.mjs';
import { createDealLifecycleRepository } from '../src/deal-lifecycle-repository.mjs';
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

async function countDomainRows(observerPool, actorId) {
  const result = await observerPool.query(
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
async function assertCommissionEvidenceHttpJourney({
  baseUrl, managerSession, agentSession, otherAgentSession, pool, fixturePool,
  managerId, agentId, otherAgentId, assignedLeadId, otherLeadId, suffix
}) {
  const manager = { cookie: managerSession.cookie, csrf: managerSession.csrf };
  const agent = { cookie: agentSession.cookie, csrf: agentSession.csrf };
  const otherAgent = { cookie: otherAgentSession.cookie, csrf: otherAgentSession.csrf };
  const developer = await fixturePool.query(
    'INSERT INTO key_developers(name,created_by,updated_by) VALUES($1,$2,$2) RETURNING id',
    ['Commission Evidence Developer ' + suffix.slice(0, 8), managerId]
  );
  const project = await fixturePool.query(
    'INSERT INTO key_projects(developer_id,name,created_by,updated_by) VALUES($1,$2,$3,$3) RETURNING id',
    [developer.rows[0].id, 'Commission Evidence Project ' + suffix.slice(0, 8), managerId]
  );
  const propertyA = await fixturePool.query(
    'INSERT INTO key_properties(project_id,unit_number,created_by,updated_by) VALUES($1,$2,$3,$3) RETURNING id',
    [project.rows[0].id, 'EVIDENCE-A-' + suffix.slice(0, 8), managerId]
  );
  const propertyB = await fixturePool.query(
    'INSERT INTO key_properties(project_id,unit_number,created_by,updated_by) VALUES($1,$2,$3,$3) RETURNING id',
    [project.rows[0].id, 'EVIDENCE-B-' + suffix.slice(0, 8), managerId]
  );
  const dealRepository = createDealRepository(fixturePool, { authorizeCreateDeal: async () => true });
  const dealA = await dealRepository.createDeal({
    actorId: managerId, leadId: assignedLeadId, bookingAgentId: agentId,
    propertyId: propertyA.rows[0].id, idempotencyKey: randomUUID(),
    bookedAt: new Date().toISOString(), projectRef: null, propertyRef: null
  });
  const dealB = await dealRepository.createDeal({
    actorId: managerId, leadId: otherLeadId, bookingAgentId: otherAgentId,
    propertyId: propertyB.rows[0].id, idempotencyKey: randomUUID(),
    bookedAt: new Date().toISOString(), projectRef: null, propertyRef: null
  });

  const lifecycle = createDealLifecycleRepository(fixturePool, { authorizeConfirmSigned: async () => true });
  const lifecyclePrincipal = { userId: managerId, role: 'manager', active: true };
  for (const toStatus of [
    'documents_preparation', 'documents_requested', 'documents_received',
    'documents_handed_to_developer', 'contract_preparation'
  ]) {
    await lifecycle.transition(lifecyclePrincipal, dealA.dealId, { toStatus, idempotencyKey: randomUUID() });
  }
  await lifecycle.transition(lifecyclePrincipal, dealA.dealId, {
    toStatus: 'contract_signed', signedAt: new Date(Date.now() - 1000).toISOString(),
    idempotencyKey: randomUUID()
  });

  const basisResponse = await postJson(baseUrl, '/api/crm/deals/' + dealA.dealId + '/finance/commission-basis', {
    dealType: 'standard', currency: 'RUB', expectedCommission: '100000.00',
    expectedCommissionConfirmed: false, evidenceRefs: [], partnerRef: null,
    partnerTermsVersionRef: 'standard-commission-v1', idempotencyKey: randomUUID()
  }, manager);
  assert.equal(basisResponse.response.status, 201, 'manager can create only an unconfirmed commission basis: ' + JSON.stringify(basisResponse.payload));
  const basisId = basisResponse.payload?.item?.commissionBasisId;
  assert.match(basisId || '', /^[0-9a-f-]{36}$/i);

  async function uploadAndScan(dealId, filename) {
    const bytes = Buffer.from('KOS synthetic commission evidence ' + suffix + ' ' + filename + '\n', 'utf8');
    const intent = await postJson(baseUrl, '/api/crm/deals/' + dealId + '/attachments/upload-intents', {
      filename, mediaType: 'text/plain', byteSize: bytes.length, idempotencyKey: randomUUID()
    }, manager);
    assert.equal(intent.response.status, 201, 'manager upload intent succeeds: ' + JSON.stringify(intent.payload));
    const attachmentId = intent.payload?.item?.id;
    const upload = intent.payload?.upload;
    assert.match(attachmentId || '', /^[0-9a-f-]{36}$/i);
    assert.ok(upload?.url, 'upload intent returns a short-lived private S3 URL');
    const stored = await fetch(upload.url, {
      method: 'PUT', headers: upload.headers || {}, body: bytes, redirect: 'error'
    });
    assert.equal(stored.status, 200, 'synthetic document is uploaded to private object storage');
    const scanned = await postJson(baseUrl, '/api/crm/attachments/' + attachmentId + '/scan', {}, manager);
    assert.equal(scanned.response.status, 200, 'ClamAV scan completes: ' + JSON.stringify(scanned.payload));
    assert.equal(scanned.payload?.item?.state, 'available');
    assert.equal(scanned.payload?.item?.rejected, false);
    return attachmentId;
  }

  async function approve(attachmentId) {
    const response = await postJson(baseUrl, '/api/crm/attachments/' + attachmentId + '/review', {
      decision: 'approved', note: 'Synthetic manager review'
    }, manager);
    assert.equal(response.response.status, 200, 'manager review succeeds: ' + JSON.stringify(response.payload));
  }

  async function linkAndConfirm(attachmentId) {
    const linked = await postJson(
      baseUrl, '/api/crm/deals/' + dealA.dealId + '/attachments/' + attachmentId + '/commission-evidence',
      { basisId, idempotencyKey: randomUUID() }, manager
    );
    assert.equal(linked.response.status, 201, 'approved attachment links to the exact deal and commission basis: ' + JSON.stringify(linked.payload));
    const confirmed = await postJson(
      baseUrl, '/api/crm/deals/' + dealA.dealId + '/finance/commission-basis/confirm',
      { commissionBasisId: basisId, attachmentId, idempotencyKey: randomUUID() }, manager
    );
    assert.equal(confirmed.response.status, 201, 'basis confirmation requires the verified attachment: ' + JSON.stringify(confirmed.payload));
  }

  async function financeSnapshot(expectedEvidenceCount) {
    const response = await fetch(baseUrl + '/api/crm/deals/' + dealA.dealId + '/finance', {
      headers: { cookie: manager.cookie }
    });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload?.item?.commissionBasis?.verified_evidence_count, expectedEvidenceCount);
    return payload.item;
  }

  async function recordReceipt(expectedStatus, key) {
    const response = await postJson(
      baseUrl, '/api/crm/deals/' + dealA.dealId + '/finance/commission-receipts',
      { movementDate: new Date().toISOString().slice(0, 10), amount: '1000.00', currency: 'RUB', idempotencyKey: key || randomUUID() },
      manager
    );
    assert.equal(response.response.status, expectedStatus, 'commission receipt eligibility: ' + JSON.stringify(response.payload));
    return response.payload;
  }

  const agentUploadDenied = await postJson(
    baseUrl, '/api/crm/deals/' + dealA.dealId + '/attachments/upload-intents',
    { filename: 'agent-forbidden.txt', mediaType: 'text/plain', byteSize: 1, idempotencyKey: randomUUID() },
    agent
  );
  assert.equal(agentUploadDenied.response.status, 403, 'agents cannot create manager attachment upload intents');
  const firstAttachment = await uploadAndScan(dealA.dealId, 'commission-basis.txt');
  const reviewQueue = await fetch(baseUrl + '/api/crm/attachments/review-queue?limit=25', {
    headers: { cookie: manager.cookie }
  });
  assert.equal(reviewQueue.status, 200);
  assert.ok((await reviewQueue.json()).items.some(item => item.id === firstAttachment));
  const agentReviewDenied = await postJson(
    baseUrl, '/api/crm/attachments/' + firstAttachment + '/review',
    { decision: 'approved', note: 'not permitted' }, agent
  );
  assert.equal(agentReviewDenied.response.status, 403, 'agents cannot approve commission evidence');
  await approve(firstAttachment);
  await linkAndConfirm(firstAttachment);
  await assert.rejects(
    pool.query(
      `UPDATE key_finance_commission_bases
       SET evidence_refs=$1::text[], version=version+1, updated_by=$2::uuid,
           last_change_reason='acceptance_invalid_evidence_reference',
           last_request_id=$3
       WHERE id=$4::uuid`,
      [['attachment:' + randomUUID()], managerId, randomUUID(), basisId]
    ),
    error => String(error?.message || '').includes('commission_basis_confirmation_requires_active_reviewed_attachment'),
    'a confirmed basis must revalidate evidence when evidence_refs changes, not only when the confirmation flag changes'
  );
  await financeSnapshot(1);
  await recordReceipt(201);

  const revoked = await postJson(
    baseUrl, '/api/crm/deals/' + dealA.dealId + '/attachments/' + firstAttachment + '/commission-evidence/revoke',
    { basisId, reasonCode: 'replaced', idempotencyKey: randomUUID() }, manager
  );
  assert.equal(revoked.response.status, 201, 'manager can revoke the linked evidence with a controlled reason');
  await financeSnapshot(0);
  await recordReceipt(409);

  const replacementAttachment = await uploadAndScan(dealA.dealId, 'commission-basis-replacement.txt');
  await approve(replacementAttachment);
  await linkAndConfirm(replacementAttachment);
  await financeSnapshot(1);
  await recordReceipt(201);

  const foreignAttachment = await uploadAndScan(dealB.dealId, 'other-agent-private.txt');
  const foreignDownload = await fetch(baseUrl + '/api/crm/attachments/' + foreignAttachment + '/download', {
    headers: { cookie: agent.cookie }
  });
  assert.ok(foreignDownload.status === 403 || foreignDownload.status === 404,
    'an agent cannot download another agent\'s deal attachment');
  const foreignList = await fetch(baseUrl + '/api/crm/deals/' + dealB.dealId + '/attachments?limit=25', {
    headers: { cookie: agent.cookie }
  });
  assert.ok(foreignList.status === 403 || foreignList.status === 404,
    'an agent cannot list another agent\'s deal attachments');
  const ownerDownload = await fetch(baseUrl + '/api/crm/attachments/' + foreignAttachment + '/download', {
    headers: { cookie: otherAgent.cookie }
  });
  assert.equal(ownerDownload.status, 200, 'the assigned agent can access their own deal attachment');

  console.log('PASS: real S3 + ClamAV + PostgreSQL + authenticated HTTP commission evidence journey: upload, scan, manager review, exact-basis link, confirm, receipt enabled, revoke blocks receipt, reviewed replacement restores eligibility, foreign-agent access denied');
}

export async function assertEventCoreHttpPostgresAcceptance({ pool, fixturePool = pool, observerPool = pool, attachmentRepository = null } = {}) {
  if (!pool || typeof pool.query !== 'function' || typeof pool.connect !== 'function' ||
      !fixturePool || typeof fixturePool.query !== 'function' ||
      !observerPool || typeof observerPool.query !== 'function') {
    throw new TypeError('isolated_transaction_capable_test_pool_required');
  }

  const managerId = randomUUID();
  const agentId = randomUUID();
  const otherAgentId = randomUUID();
  const suffix = randomUUID();
  const usernames = {
    manager: 'http.manager.' + suffix.slice(0, 8),
    agent: 'http.agent.' + suffix.slice(0, 8),
    otherAgent: 'http.other.' + suffix.slice(0, 8)
  };

  const users = await fixturePool.query(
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
  await fixturePool.query(
    `INSERT INTO key_user_credentials
       (user_id, username, provisioned_by, updated_by, idempotency_key, last_request_id)
     VALUES
       ($1, $2, $1, $1, $4, $5),
       ($3, $6, $1, $1, $7, $8),
       ($9, $10, $1, $1, $11, $12)`,
    [
      managerId, usernames.manager, agentId,
      'http-manager-provision-' + suffix, 'http-manager-request-' + suffix,
      usernames.agent, 'http-agent-provision-' + suffix, 'http-agent-request-' + suffix,
      otherAgentId, usernames.otherAgent,
      'http-other-agent-provision-' + suffix, 'http-other-agent-request-' + suffix
    ]
  );
  // Provisioning creates an inactive credential record. Activation is a distinct,
  // versioned transition and must be attributed to the provisioner in the audit ledger.
  await fixturePool.query(
    `UPDATE key_user_credentials
     SET password_hash=$1, activated_at=now(), password_changed_at=now(),
         version=version+1, updated_by=$2,
         last_request_id=last_request_id || ':activate'
     WHERE user_id = ANY($3::uuid[])`,
    [passwordHash, managerId, [managerId, agentId, otherAgentId]]
  );

  const contactA = await fixturePool.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('HTTP Assigned Contact', '+7 999 510-00-01', 'http-assigned-${suffix}@example.test')
     RETURNING id`
  );
  const contactB = await fixturePool.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('HTTP Other Contact', '+7 999 510-00-02', 'http-other-${suffix}@example.test')
     RETURNING id`
  );
  const assignedLeadId = randomUUID();
  const otherLeadId = randomUUID();
  await fixturePool.query(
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
  await fixturePool.query(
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
  const crmRuntime = createFirstSliceCrmRuntime({ pool, authRuntime, attachmentRepository });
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
    const otherAgentSession = await login(baseUrl, usernames.otherAgent);
    if (attachmentRepository) {
      await assertCommissionEvidenceHttpJourney({
        baseUrl, managerSession, agentSession, otherAgentSession, pool, fixturePool,
        managerId, agentId, otherAgentId, assignedLeadId, otherLeadId, suffix
      });
    }

    // Catalogue write acceptance: role gate, atomic command receipt, replay/conflict,
    // optimistic versioning, minimized audit and append-only property history.
    const catalogSuffix = randomUUID();
    const developerCommand = {
      requestId: 'http-catalog-developer-create-' + catalogSuffix,
      name: 'HTTP Acceptance Developer ' + catalogSuffix.slice(0, 8),
      phone: '+7 999 520-00-01',
      email: 'catalog-' + catalogSuffix.slice(0, 8) + '@example.test',
      description: 'Private catalogue description must not enter audit JSON'
    };
    const agentCatalogCreate = await postJson(
      baseUrl, '/api/crm/catalog/developers', developerCommand,
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(agentCatalogCreate.response.status, 403, 'agent cannot create catalogue records');

    const catalogCreated = await postJson(
      baseUrl, '/api/crm/catalog/developers', developerCommand,
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(catalogCreated.response.status, 201);
    const developer = catalogCreated.payload?.item;
    assert.ok(developer?.id);
    assert.equal(Number(developer.version), 1);

    const catalogReplay = await postJson(
      baseUrl, '/api/crm/catalog/developers', developerCommand,
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(catalogReplay.response.status, 201);
    assert.equal(catalogReplay.payload?.item?.id, developer.id,
      'same catalogue command must replay the original entity');
    const catalogKeyConflict = await postJson(
      baseUrl, '/api/crm/catalog/developers',
      { ...developerCommand, name: developerCommand.name + ' altered' },
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(catalogKeyConflict.response.status, 409);
    assert.equal(catalogKeyConflict.payload?.error, 'catalog_idempotency_key_reused');

    const developerUpdated = await postJson(
      baseUrl, '/api/crm/catalog/developers/' + developer.id,
      { requestId: 'http-catalog-developer-update-' + catalogSuffix, expectedVersion: 1, status: 'active' },
      { cookie: managerSession.cookie, csrf: managerSession.csrf, method: 'PATCH' }
    );
    assert.equal(developerUpdated.response.status, 200);
    assert.equal(developerUpdated.payload?.item?.status, 'active');
    assert.equal(Number(developerUpdated.payload?.item?.version), 2);

    const staleDeveloperUpdate = await postJson(
      baseUrl, '/api/crm/catalog/developers/' + developer.id,
      { requestId: 'http-catalog-developer-stale-' + catalogSuffix, expectedVersion: 1, status: 'inactive' },
      { cookie: managerSession.cookie, csrf: managerSession.csrf, method: 'PATCH' }
    );
    assert.equal(staleDeveloperUpdate.response.status, 409);
    assert.equal(staleDeveloperUpdate.payload?.error, 'catalog_record_version_conflict');

    const developerAudit = await observerPool.query(
      `SELECT event_type,after_state FROM key_audit_events
       WHERE entity_type='developer' AND entity_id=$1 ORDER BY occurred_at,id`,
      [developer.id]
    );
    assert.deepEqual(developerAudit.rows.map(row => row.event_type), ['developer.created', 'developer.updated']);
    assert.deepEqual(developerAudit.rows.map(row => row.after_state), [
      { status: 'active', version: 1 }, { status: 'active', version: 2 }
    ]);
    const auditPayload = JSON.stringify(developerAudit.rows);
    for (const forbidden of [developerCommand.phone, developerCommand.email, developerCommand.description]) {
      assert.equal(auditPayload.includes(forbidden), false, 'catalogue audit must omit contact and free-text fields');
    }

    const projectCreated = await postJson(
      baseUrl, '/api/crm/catalog/projects',
      { requestId: 'http-catalog-project-create-' + catalogSuffix, developerId: developer.id, name: 'HTTP Acceptance Project ' + catalogSuffix.slice(0, 8), city: 'Voronezh' },
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(projectCreated.response.status, 201);
    const project = projectCreated.payload?.item;
    assert.ok(project?.id);

    const propertyCreated = await postJson(
      baseUrl, '/api/crm/catalog/properties',
      { requestId: 'http-catalog-property-create-' + catalogSuffix, projectId: project.id, unitNumber: 'HTTP-' + catalogSuffix.slice(0, 8), description: 'Property private description', sourceNote: 'Private source note' },
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(propertyCreated.response.status, 201);
    const property = propertyCreated.payload?.item;
    assert.ok(property?.id);

    const propertyUpdated = await postJson(
      baseUrl, '/api/crm/catalog/properties/' + property.id,
      {
        requestId: 'http-catalog-property-update-' + catalogSuffix,
        expectedVersion: 1,
        price: '12500000.00',
        priceCheckedAt: '2026-12-30T10:00:00.000Z',
        externalAvailability: 'available',
        availabilityCheckedAt: '2026-12-30T10:00:00.000Z',
        description: 'Updated private property description',
        sourceNote: 'Updated private source note'
      },
      { cookie: managerSession.cookie, csrf: managerSession.csrf, method: 'PATCH' }
    );
    assert.equal(propertyUpdated.response.status, 200);
    assert.equal(Number(propertyUpdated.payload?.item?.version), 2);
    assert.equal(propertyUpdated.payload?.item?.external_availability, 'available');

    const propertyHistory = await observerPool.query(
      `SELECT event_type,before_state,after_state FROM key_property_history
       WHERE property_id=$1 ORDER BY occurred_at,id`,
      [property.id]
    );
    assert.deepEqual(propertyHistory.rows.map(row => row.event_type).sort(), ['availability_changed', 'created', 'price_changed', 'source_changed'].sort());
    for (const row of propertyHistory.rows) {
      for (const forbidden of ['Property private description', 'Updated private property description', 'Private source note', 'Updated private source note']) {
        assert.equal(JSON.stringify(row).includes(forbidden), false, 'property history must omit free-text content');
      }
    }
    const propertyAudit = await observerPool.query(
      `SELECT event_type,after_state FROM key_audit_events
       WHERE entity_type='property' AND entity_id=$1 ORDER BY occurred_at,id`,
      [property.id]
    );
    assert.equal(propertyAudit.rowCount, 2, 'property create and update each append one audit event');
    for (const row of propertyAudit.rows) {
      for (const forbidden of ['Property private description', 'Updated private property description', 'Private source note', 'Updated private source note']) {
        assert.equal(JSON.stringify(row).includes(forbidden), false, 'property audit must omit free-text content');
      }
    }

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

    const beforeDenied = await countDomainRows(observerPool, agentId);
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
    assert.deepEqual(await countDomainRows(observerPool, agentId), beforeDenied,
      'missing CSRF must leave domain and audit rows unchanged');

    const hostileOrigin = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/interactions`, interactionPayload,
      { cookie: agentSession.cookie, csrf: agentSession.csrf, origin: 'https://evil.example' }
    );
    assert.equal(hostileOrigin.response.status, 403);
    assert.deepEqual(await countDomainRows(observerPool, agentId), beforeDenied,
      'hostile Origin must leave domain and audit rows unchanged');

    const beforeManagerDenied = await countDomainRows(observerPool, managerId);
    const managerWrite = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/interactions`, interactionPayload,
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(managerWrite.response.status, 403);
    assert.deepEqual(await countDomainRows(observerPool, agentId), beforeDenied,
      'manager is not granted agent interaction mutation');
    assert.deepEqual(await countDomainRows(observerPool, managerId), beforeManagerDenied,
      'manager denial must not write under the manager principal');

    const otherLeadWrite = await postJson(
      baseUrl, `/api/crm/leads/${otherLeadId}/interactions`, interactionPayload,
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(otherLeadWrite.response.status, 404);
    assert.deepEqual(await countDomainRows(observerPool, agentId), beforeDenied,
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
    const leadsAfterForbiddenCreate = await observerPool.query(
      `SELECT count(*)::int AS n FROM key_leads WHERE provider='http-acceptance'`
    );
    assert.equal(leadsAfterForbiddenCreate.rows[0].n, 3,
      'agent must not create a manual lead');

    const cursorBeforeExplicitCreate = await observerPool.query(
      'SELECT last_assignee_id FROM key_lead_assignment_rotation_state WHERE singleton IS TRUE'
    );
    const managerManualCreate = await postJson(
      baseUrl, '/api/crm/leads',
      {
        requestId: 'http-manager-manual-explicit-' + suffix,
        requestType: 'purchase',
        contact: {
          name: 'Manager explicit assignment ' + suffix,
          phone: '+7 999 ' + String(Math.floor(1000000 + Math.random() * 9000000)),
          email: 'manager-explicit-' + suffix + '@example.test'
        },
        source: 'HTTP acceptance',
        channel: 'website',
        interest: 'Synthetic manager-created inquiry',
        assignedAgentId: agentId
      },
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(managerManualCreate.response.status, 201,
      'manager manual intake with explicit recipient must succeed through the runtime DB role');
    const managerManualLeadId = managerManualCreate.payload?.item?.leadId;
    assert.ok(managerManualLeadId);
    const managerManualState = await observerPool.query(
      `SELECT l.responsible_user_id,l.assignment_version,a.actor_id,a.actor_type
       FROM key_leads l JOIN key_lead_assignments a ON a.lead_id=l.lead_id
       WHERE l.lead_id=$1::uuid`, [managerManualLeadId]
    );
    assert.equal(managerManualState.rows[0].responsible_user_id, agentId);
    assert.equal(Number(managerManualState.rows[0].assignment_version), 2);
    assert.equal(managerManualState.rows[0].actor_id, managerId);
    assert.equal(managerManualState.rows[0].actor_type, 'employee');
    const cursorAfterExplicitCreate = await observerPool.query(
      'SELECT last_assignee_id FROM key_lead_assignment_rotation_state WHERE singleton IS TRUE'
    );
    assert.equal(cursorAfterExplicitCreate.rows[0].last_assignee_id,
      cursorBeforeExplicitCreate.rows[0].last_assignee_id,
      'explicit manager selection must not advance the shared allocator cursor');

    const assignmentPayload = {
      targetAgentId: agentId,
      expectedCurrentAssigneeId: null,
      expectedLeadVersion: 1,
      requestId: 'http-manager-assignment-' + suffix
    };
    const assignmentBeforeDenied = await observerPool.query(
      'SELECT responsible_user_id, assignment_version FROM key_leads WHERE lead_id=$1',
      [unassignedLeadId]
    );
    const assignmentMissingCsrf = await postJson(
      baseUrl, `/api/crm/leads/${unassignedLeadId}/assignment`, assignmentPayload,
      { cookie: managerSession.cookie }
    );
    assert.equal(assignmentMissingCsrf.response.status, 403);
    const assignmentAfterDenied = await observerPool.query(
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
    const assignedState = await observerPool.query(
      'SELECT responsible_user_id, assignment_version FROM key_leads WHERE lead_id=$1',
      [unassignedLeadId]
    );
    assert.equal(assignedState.rows[0].responsible_user_id, agentId);
    assert.equal(Number(assignedState.rows[0].assignment_version), 2);
    const assignmentAudit = await observerPool.query(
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
    assert.equal(created.response.status, 201, 'interaction command failed: ' + JSON.stringify(created.payload));
    assert.ok(created.payload?.item?.interactionId);
    assert.ok(created.payload?.item?.taskId);
    const taskId = created.payload.item.taskId;

    const replayAudit = await pool.query(
      'SELECT interaction_audit_count,task_audit_count FROM key_crm_interaction_replay_audit_counts($1::uuid,$2::text,$3::uuid,$4::uuid)',
      [agentId, interactionPayload.idempotencyKey, created.payload.item.interactionId, taskId]
    );
    assert.deepEqual(replayAudit.rows[0], { interaction_audit_count: 1, task_audit_count: 1 },
      'runtime can verify only the two audit identities required for idempotent interaction replay');
    const unrelatedReplayAudit = await pool.query(
      'SELECT interaction_audit_count,task_audit_count FROM key_crm_interaction_replay_audit_counts($1::uuid,$2::text,$3::uuid,$4::uuid)',
      [otherAgentId, interactionPayload.idempotencyKey, created.payload.item.interactionId, taskId]
    );
    assert.deepEqual(unrelatedReplayAudit.rows[0], { interaction_audit_count: 0, task_audit_count: 0 },
      'replay audit function must constrain results to the exact actor, request and entity IDs');

    const managerActivity = await pool.query(
      'SELECT id,event_type,channel,direction,outcome,task_status,occurred_at,actor_name FROM key_crm_lead_activity_events($1::uuid,$2::uuid,$3::integer)',
      [managerId, assignedLeadId, 100]
    );
    assert.ok(managerActivity.rows.some(row => row.event_type === 'interaction.recorded' && row.channel === 'phone'));
    assert.ok(managerActivity.rows.some(row => row.event_type === 'task.created' && row.task_status === 'open'));
    assert.deepEqual(Object.keys(managerActivity.rows[0] || {}).sort(),
      ['actor_name','channel','direction','event_type','id','occurred_at','outcome','task_status'].sort(),
      'manager audit function must return only the fixed UI projection, never internal IDs or JSON state');
    const agentActivity = await pool.query(
      'SELECT id FROM key_crm_lead_activity_events($1::uuid,$2::uuid,$3::integer)',
      [agentId, assignedLeadId, 100]
    );
    assert.equal(agentActivity.rowCount, 0, 'lead activity function requires an active manager principal');
    await assert.rejects(
      pool.query('SELECT * FROM key_crm_lead_activity_events($1::uuid,$2::uuid,$3::integer)', [managerId, assignedLeadId, 101]),
      error => error?.code === '22023'
    );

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
    const blockedState = await observerPool.query(
      'SELECT status, lifecycle_version FROM key_leads WHERE lead_id=$1', [assignedLeadId]
    );
    assert.deepEqual(blockedState.rows[0], { status: 'in_progress', lifecycle_version: '2' });

    const beforeTaskDenied = await countDomainRows(observerPool, agentId);
    const taskMissingCsrf = await postJson(
      baseUrl, `/api/crm/tasks/${taskId}/status`, { status: 'completed' },
      { cookie: agentSession.cookie, method: 'PATCH' }
    );
    assert.equal(taskMissingCsrf.response.status, 403);
    assert.deepEqual(await countDomainRows(observerPool, agentId), beforeTaskDenied,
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

    const lifecycleState = await observerPool.query(
      'SELECT status, lifecycle_version FROM key_leads WHERE lead_id=$1', [assignedLeadId]
    );
    assert.deepEqual(lifecycleState.rows[0], { status: 'in_progress', lifecycle_version: '4' });
    const lifecycleAudit = await observerPool.query(
      `SELECT count(*)::int AS n FROM key_audit_events
        WHERE entity_type='lead' AND entity_id=$1 AND event_type='lead.status_changed'`,
      [assignedLeadId]
    );
    assert.equal(lifecycleAudit.rows[0].n, 3, 'start, close and manager reopen each write an audit');

    const taskAudit = await observerPool.query(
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

    // End-to-end manager handoff: preview the exact open-task set, transfer the
    // lead and task together, and verify that the former owner loses both scopes.
    const handoffInteraction = {
      ...interactionPayload,
      idempotencyKey: 'http-handoff-interaction-' + suffix,
      nextTask: { ...interactionPayload.nextTask, title: 'HTTP handoff acceptance follow-up' }
    };
    const handoffCreated = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/interactions`, handoffInteraction,
      { cookie: agentSession.cookie, csrf: agentSession.csrf }
    );
    assert.equal(handoffCreated.response.status, 201);
    const handoffTaskId = handoffCreated.payload?.item?.taskId;
    assert.ok(handoffTaskId);

    const previewResponse = await fetch(baseUrl + `/api/crm/leads/${assignedLeadId}/assignment`, {
      headers: { cookie: managerSession.cookie }
    });
    assert.equal(previewResponse.status, 200);
    const preview = (await previewResponse.json()).item;
    assert.equal(preview.leadId, assignedLeadId);
    assert.equal(preview.currentAssigneeId, agentId);
    assert.equal(preview.leadVersion, 1);
    assert.equal(preview.tasks.length, 1);
    assert.equal(preview.tasks[0].taskId, handoffTaskId);
    assert.equal(preview.tasks[0].assignedTo, agentId);
    assert.equal(preview.tasks[0].taskVersion, 1);

    const handoffCommand = {
      targetAgentId: otherAgentId,
      expectedCurrentAssigneeId: agentId,
      expectedLeadVersion: preview.leadVersion,
      requestId: 'http-manager-handoff-' + suffix,
      reason: 'Coverage change',
      taskHandoffs: [{
        taskId: preview.tasks[0].taskId,
        expectedAssigneeId: preview.tasks[0].assignedTo,
        expectedVersion: preview.tasks[0].taskVersion,
        newAssigneeId: otherAgentId
      }]
    };
    const incompleteHandoff = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/assignment`,
      { ...handoffCommand, requestId: handoffCommand.requestId + '-incomplete', taskHandoffs: [] },
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(incompleteHandoff.response.status, 409);
    assert.equal(incompleteHandoff.payload?.error, 'KEY_ASSIGNMENT_OPEN_TASK_SET_CHANGED');

    const handoff = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/assignment`, handoffCommand,
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(handoff.response.status, 201);
    assert.equal(handoff.payload?.item?.assigneeId, otherAgentId);
    assert.equal(handoff.payload?.item?.leadVersion, 2);

    const replayHandoff = await postJson(
      baseUrl, `/api/crm/leads/${assignedLeadId}/assignment`, handoffCommand,
      { cookie: managerSession.cookie, csrf: managerSession.csrf }
    );
    assert.equal(replayHandoff.response.status, 200);
    assert.equal(replayHandoff.payload?.item?.duplicate, true);

    const oldOwnerLead = await fetch(baseUrl + `/api/crm/leads/${assignedLeadId}`, {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(oldOwnerLead.status, 404);
    const newOwnerLead = await fetch(baseUrl + `/api/crm/leads/${assignedLeadId}`, {
      headers: { cookie: otherAgentSession.cookie }
    });
    assert.equal(newOwnerLead.status, 200);

    const oldOwnerTasks = await fetch(baseUrl + '/api/crm/tasks', {
      headers: { cookie: agentSession.cookie }
    });
    assert.equal(oldOwnerTasks.status, 200);
    assert.equal((await oldOwnerTasks.json()).items.some(item => item.id === handoffTaskId), false);
    const newOwnerTasks = await fetch(baseUrl + '/api/crm/tasks', {
      headers: { cookie: otherAgentSession.cookie }
    });
    assert.equal(newOwnerTasks.status, 200);
    assert.equal((await newOwnerTasks.json()).items.some(item => item.id === handoffTaskId), true);

    const persistedHandoff = await observerPool.query(
      'SELECT l.responsible_user_id, l.assignment_version, t.assigned_to, t.assignment_version AS task_version FROM key_leads l JOIN key_tasks t ON t.lead_id=l.lead_id WHERE l.lead_id=$1 AND t.id=$2',
      [assignedLeadId, handoffTaskId]
    );
    assert.equal(persistedHandoff.rowCount, 1);
    assert.equal(persistedHandoff.rows[0].responsible_user_id, otherAgentId);
    assert.equal(Number(persistedHandoff.rows[0].assignment_version), 2);
    assert.equal(persistedHandoff.rows[0].assigned_to, otherAgentId);
    assert.equal(Number(persistedHandoff.rows[0].task_version), 2);

    const handoffAudit = await observerPool.query(
      'SELECT event_type FROM key_audit_events WHERE request_id=$1 ORDER BY event_type',
      [handoffCommand.requestId]
    );
    assert.deepEqual(handoffAudit.rows.map(row => row.event_type), ['lead.reassigned', 'task.reassigned']);

    console.log('PASS: Event Core HTTP + PostgreSQL auth, CRM scopes, catalogue create/update/replay/version/audit/history, lead/task lifecycle, manager reassignment, open-task handoff, idempotent replay and former-owner revocation');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}
