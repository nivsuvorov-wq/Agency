import test from 'node:test';
import assert from 'node:assert/strict';
import { createPostgresSecurityAuditWriter } from '../src/security-audit-writer.mjs';

test('security audit writer accepts only bounded generic login event codes', async () => {
  const calls = [];
  const writer = createPostgresSecurityAuditWriter({
    pool: {
      async query(sql, values) {
        calls.push({ sql, values });
        return { rowCount: 1, rows: [] };
      }
    }
  });

  assert.equal(await writer.append({
    eventType: 'auth.login.failed',
    reasonCode: 'invalid_credentials',
    requestId: '00000000-0000-4000-8000-000000000001'
  }), true);
  assert.deepEqual(calls, [{
    sql: 'SELECT key_audit_append_security_event($1, $2, $3)',
    values: ['auth.login.failed', 'invalid_credentials', '00000000-0000-4000-8000-000000000001']
  }]);
  assert.doesNotMatch(JSON.stringify(calls), /username|password|email|phone|clientKey|user-agent|127\.0\.0\.1/i);
});

test('security audit writer rejects arbitrary events, reasons and request metadata before database access', async () => {
  const calls = [];
  const writer = createPostgresSecurityAuditWriter({
    pool: { async query(...args) { calls.push(args); } }
  });
  for (const command of [
    { eventType: 'auth.login.failed', reasonCode: 'unknown_username', requestId: 'r1' },
    { requestId: 'r0' },
    { eventType: 'auth.login.rate_limited', reasonCode: 'invalid_credentials', requestId: 'r2' },
    { eventType: 'lead.exported', reasonCode: 'rate_limit_exceeded', requestId: 'r3' },
    { eventType: 'auth.login.failed', reasonCode: 'invalid_credentials', requestId: 'email@example.com' },
    { eventType: 'auth.login.failed', reasonCode: 'invalid_credentials', requestId: 'x'.repeat(201) }
  ]) {
    await assert.rejects(writer.append(command), /invalid_minimized_security_audit_event/);
  }
  assert.equal(calls.length, 0);
});

test('security audit writer requires the canonical PostgreSQL pool', () => {
  assert.throws(() => createPostgresSecurityAuditWriter(), /security_audit_postgres_pool_required/);
});
