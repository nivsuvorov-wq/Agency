import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createPostgresAuthSessionStore } from '../src/auth-session-store.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');

export async function assertAuthSessionStore(client, pool) {
  const managerId = randomUUID();
  const agentId = randomUUID();
  await client.query(
    `INSERT INTO key_users (id, email, display_name, role)
     VALUES ($1,'session-manager@example.test','Session Manager','manager'),
            ($2,'session-agent@example.test','Session Agent','agent')`,
    [managerId, agentId]
  );

  const store = createPostgresAuthSessionStore({
    pool,
    idleTimeoutSeconds: 1800,
    absoluteLifetimeSeconds: 28800,
    authorizeRevokeAllSessions: async ({ actor, target }) =>
      actor.role === 'manager' && target.id === agentId
  });

  const issued = await store.issueSession({ userId: agentId, requestId: 'pg-session-issue-1' });
  assert.match(issued.sessionToken, /^[A-Za-z0-9_-]{43}$/);
  assert.match(issued.csrfToken, /^[A-Za-z0-9_-]{43}$/);
  const stored = await client.query(
    'SELECT id, token_hash, csrf_token_hash, expires_at, idle_expires_at FROM key_sessions WHERE user_id=$1',
    [agentId]
  );
  assert.equal(stored.rowCount, 1);
  assert.equal(stored.rows[0].token_hash, hash(issued.sessionToken));
  assert.equal(stored.rows[0].csrf_token_hash, hash(issued.csrfToken));
  assert.notEqual(stored.rows[0].token_hash, issued.sessionToken);
  assert.ok(stored.rows[0].idle_expires_at <= stored.rows[0].expires_at);

  const cookie = { headers: { cookie: '__Host-key_os_session=' + issued.sessionToken } };
  const principal = await store.resolveSession(cookie);
  assert.deepEqual(principal, { userId: agentId, sessionIdHash: hash(issued.sessionToken) });
  assert.equal(await store.loadCsrfTokenHash(principal.sessionIdHash), hash(issued.csrfToken));
  assert.equal(await store.loadCsrfTokenHash('not-a-hash'), null);

  const rotated = await store.rotateSession({
    actorId: agentId,
    sessionIdHash: principal.sessionIdHash,
    requestId: 'pg-session-rotate-1'
  });
  assert.notEqual(rotated.sessionToken, issued.sessionToken);
  assert.equal(await store.resolveSession(cookie), null, 'rotation invalidates the old token');
  const rotatedCookie = { headers: { cookie: '__Host-key_os_session=' + rotated.sessionToken } };
  assert.equal((await store.resolveSession(rotatedCookie)).userId, agentId);
  assert.equal(await store.revokeCurrentSession({
    actorId: agentId,
    sessionIdHash: rotated.sessionIdHash,
    requestId: 'pg-session-logout-1'
  }).then(result => result.revoked), true);
  assert.equal(await store.resolveSession(rotatedCookie), null, 'logout invalidates the replacement token');

  const second = await store.issueSession({ userId: agentId, requestId: 'pg-session-issue-2' });
  const third = await store.issueSession({ userId: agentId, requestId: 'pg-session-issue-3' });
  const revoked = await store.revokeAllSessions({
    actorId: managerId, targetUserId: agentId, requestId: 'pg-session-revoke-all-1'
  });
  assert.equal(revoked.revokedCount, 2);
  assert.equal(await store.resolveSession({ headers: { cookie: '__Host-key_os_session=' + second.sessionToken } }), null);
  assert.equal(await store.resolveSession({ headers: { cookie: '__Host-key_os_session=' + third.sessionToken } }), null);

  const idleExpired = await store.issueSession({ userId: agentId, requestId: 'pg-session-idle-expiry-1' });
  await client.query(
    `UPDATE key_sessions
     SET created_at=transaction_timestamp() - interval '2 hours',
         idle_expires_at=transaction_timestamp() - interval '1 second'
     WHERE token_hash=$1`,
    [hash(idleExpired.sessionToken)]
  );
  const idleExpiredCookie = {
    headers: { cookie: '__Host-key_os_session=' + idleExpired.sessionToken }
  };
  assert.equal(await store.resolveSession(idleExpiredCookie), null,
    'PostgreSQL must reject a session whose sliding idle expiry has elapsed');
  assert.equal(await store.loadCsrfTokenHash(hash(idleExpired.sessionToken)), null,
    'CSRF token lookup must reject a session whose sliding idle expiry has elapsed');

  const absoluteExpired = await store.issueSession({ userId: agentId, requestId: 'pg-session-absolute-expiry-1' });
  await client.query(
    `UPDATE key_sessions
     SET created_at=transaction_timestamp() - interval '9 hours',
         expires_at=transaction_timestamp() - interval '1 second',
         idle_expires_at=transaction_timestamp() - interval '2 seconds'
     WHERE token_hash=$1`,
    [hash(absoluteExpired.sessionToken)]
  );
  const absoluteExpiredCookie = {
    headers: { cookie: '__Host-key_os_session=' + absoluteExpired.sessionToken }
  };
  assert.equal(await store.resolveSession(absoluteExpiredCookie), null,
    'PostgreSQL must reject a session whose absolute expiry has elapsed');
  assert.equal(await store.loadCsrfTokenHash(hash(absoluteExpired.sessionToken)), null,
    'CSRF token lookup must reject a session whose absolute expiry has elapsed');

  const inactive = await store.issueSession({ userId: agentId, requestId: 'pg-session-issue-inactive-1' });
  await client.query('UPDATE key_users SET active=false WHERE id=$1', [agentId]);
  assert.equal(await store.resolveSession({ headers: { cookie: '__Host-key_os_session=' + inactive.sessionToken } }), null,
    'inactive employee sessions are denied even before explicit revocation');
  await assert.rejects(
    store.issueSession({ userId: agentId, requestId: 'pg-session-issue-inactive-2' }),
    error => error?.status === 401
  );
  await client.query('UPDATE key_users SET active=true WHERE id=$1', [agentId]);

  const audit = await client.query(
    `SELECT event_type, count(*)::int AS n
     FROM key_audit_events
     WHERE entity_type='auth_session' AND actor_id IN ($1,$2)
     GROUP BY event_type`,
    [managerId, agentId]
  );
  const counts = Object.fromEntries(audit.rows.map(row => [row.event_type, row.n]));
  assert.equal(counts['auth.session.issued'], 6);
  assert.equal(counts['auth.session.rotated_out'], 1);
  assert.equal(counts['auth.session.rotated_in'], 1);
  assert.equal(counts['auth.session.revoked'], 1);
  assert.equal(counts['auth.session.revoked_by_admin'], 2);
  console.log('PASS: Event Core session issue, hash-only storage, live sliding idle expiry, absolute expiry, CSRF denial at both expiry boundaries, rotation, logout, revoke-all, active-user check and audit');
}
