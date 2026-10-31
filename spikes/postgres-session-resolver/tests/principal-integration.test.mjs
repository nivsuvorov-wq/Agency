import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createPrincipalResolver } from '../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs';
import { createPostgresSessionResolver } from '../postgres-session-resolver.mjs';

const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';

test('PostgreSQL session lookup feeds a principal from the authoritative user store', async () => {
  const rawToken = randomBytes(32).toString('base64url');
  const expectedHash = createHash('sha256').update(rawToken).digest('hex');
  const pool = { async query(_sql, values) { assert.deepEqual(values, [expectedHash]); return { rowCount: 1, rows: [{ user_id: userId }] }; } };
  const resolveSession = createPostgresSessionResolver({ pool });
  const resolvePrincipal = createPrincipalResolver({
    resolveSession,
    async loadUser(id) { assert.equal(id, userId); return { id, role: 'agent', active: true }; }
  });
  const principal = await resolvePrincipal({ headers: { cookie: `key_os_session=${rawToken}`, 'x-user-id': 'forged-user', 'x-role': 'admin' } });
  assert.deepEqual(principal, { userId, role: 'agent', active: true, authMethod: 'host-session', sessionIdHash: expectedHash });
  assert.equal(Object.isFrozen(principal), true);
});

test('unavailable session store fails closed before loading a user', async () => {
  const resolvePrincipal = createPrincipalResolver({
    resolveSession: async () => { throw new Error('database unavailable'); },
    loadUser: async () => { throw new Error('must not be called'); }
  });
  await assert.rejects(resolvePrincipal({ headers: {} }), error => error.status === 401 && error.code === 'unauthorized');
});
