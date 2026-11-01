import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createPrincipalResolver } from '../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs';
import { createAuthenticatedCrmHttpHandler } from '../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs';
import { createPostgresSessionResolver } from '../postgres-session-resolver.mjs';
import { createPostgresUserLoader } from '../postgres-user-loader.mjs';

const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';

test('PostgreSQL session and user stores resolve a trusted principal', async () => {
  const rawToken = randomBytes(32).toString('base64url');
  const expectedHash = createHash('sha256').update(rawToken).digest('hex');
  const calls = [];
  const pool = {
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql.includes('UPDATE key_sessions')) {
        assert.deepEqual(values, [expectedHash, 60]);
        return { rowCount: 1, rows: [{ user_id: userId }] };
      }
      if (sql.includes('FROM key_users')) {
        assert.deepEqual(values, [userId]);
        return { rowCount: 1, rows: [{ id: userId, role: 'agent', active: true }] };
      }
      throw new Error('unexpected_query');
    }
  };
  const resolvePrincipal = createPrincipalResolver({
    resolveSession: createPostgresSessionResolver({ pool, idleTimeoutSeconds: 60 }),
    loadUser: createPostgresUserLoader({ pool })
  });

  const principal = await resolvePrincipal({
    headers: {
      cookie: `__Host-key_os_session=${rawToken}`,
      'x-user-id': 'forged-user',
      'x-role': 'admin'
    }
  });

  assert.deepEqual(principal, {
    userId,
    role: 'agent',
    active: true,
    authMethod: 'server-session',
    sessionIdHash: expectedHash
  });
  assert.equal(Object.isFrozen(principal), true);
  assert.equal(calls.length, 2);
  assert.match(calls[1].sql, /SELECT id, role, active FROM key_users/);
});

test('user loader rejects invalid IDs before database access', async () => {
  let calls = 0;
  const loadUser = createPostgresUserLoader({
    pool: { async query() { calls += 1; return { rowCount: 0, rows: [] }; } }
  });
  assert.equal(await loadUser('not-a-uuid'), null);
  assert.equal(calls, 0);
});

test('inactive users and unsupported roles are denied by the principal boundary', async () => {
  for (const user of [
    { id: userId, role: 'agent', active: false },
    { id: userId, role: 'superadmin', active: true }
  ]) {
    const resolvePrincipal = createPrincipalResolver({
      resolveSession: async () => ({ userId, sessionIdHash: 'a'.repeat(64) }),
      loadUser: async () => user
    });
    await assert.rejects(resolvePrincipal({ headers: {} }), error => error.status === 401);
  }
});

test('database outage fails closed before returning a principal', async () => {
  const resolvePrincipal = createPrincipalResolver({
    resolveSession: async () => ({ userId, sessionIdHash: 'a'.repeat(64) }),
    loadUser: async () => { throw new Error('database unavailable'); }
  });
  await assert.rejects(resolvePrincipal({ headers: {} }), error => error.status === 503 && error.message === 'authentication_service_unavailable');
});


test('CRM HTTP boundary maps invalid sessions to 401 and auth-store outages to 503', async () => {
  const repositories = {
    leadRepository: {
      async listAssignedLeads() { throw new Error('must not reach lead repository'); },
      async getAssignedLead() { throw new Error('must not reach lead repository'); }
    },
    taskRepository: {
      async listAssignedTasks() { throw new Error('must not reach task repository'); },
      async getAssignedTask() { throw new Error('must not reach task repository'); }
    }
  };

  const unavailable = createAuthenticatedCrmHttpHandler({
    ...repositories,
    resolveSession: async () => ({ userId, sessionIdHash: 'a'.repeat(64) }),
    loadUser: async () => { throw new Error('private database connection details'); }
  });
  const unavailableResponse = await unavailable({ method: 'GET', url: '/api/crm/leads' });
  assert.equal(unavailableResponse.status, 503);
  assert.deepEqual(unavailableResponse.body, { error: 'crm_temporarily_unavailable' });

  const invalid = createAuthenticatedCrmHttpHandler({
    ...repositories,
    resolveSession: async () => { throw Object.assign(new Error('invalid session'), { status: 401 }); },
    loadUser: async () => ({ id: userId, role: 'agent', active: true })
  });
  const invalidResponse = await invalid({ method: 'GET', url: '/api/crm/leads' });
  assert.equal(invalidResponse.status, 401);
  assert.deepEqual(invalidResponse.body, { error: 'unauthorized' });
});
