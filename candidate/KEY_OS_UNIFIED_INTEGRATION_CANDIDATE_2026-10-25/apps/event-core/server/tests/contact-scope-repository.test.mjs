import test from 'node:test';
import assert from 'node:assert/strict';
import { createContactScopeRepository } from '../src/contact-scope-repository.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const contactId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const principal = { userId: agentId, role: 'agent', active: true };

test('contact read is constrained in SQL by an explicitly assigned lead and returns minimized fields', async () => {
  let call;
  const repository = createContactScopeRepository({
    async query(sql, values) {
      call = { sql, values };
      return { rows: [{ id: contactId, name: 'Client', phone: '+70000000000', email: 'client@example.test' }] };
    }
  });
  const item = await repository.getContactForAssignedLead(principal, contactId);
  assert.equal(item.id, contactId);
  assert.deepEqual(call.values, [contactId, agentId]);
  assert.match(call.sql, /EXISTS\s*\(/);
  assert.match(call.sql, /l\.responsible_user_id = \$2::uuid/);
  assert.match(call.sql, /SELECT \$1::uuid AS id, c\.name/);
  assert.match(call.sql, /FROM key_contact_identity_roots AS roots/);
  assert.match(call.sql, /WHERE roots\.id = \$1::uuid/);
  assert.match(call.sql, /key_contact_identity_point_values AS phone_points/);
  assert.match(call.sql, /phone_points\.display_values\[1\]/);
  assert.match(call.sql, /email_points\.display_values\[1\]/);
  assert.match(call.sql, /l\.contact_id = roots\.id/);
  assert.doesNotMatch(call.sql, /first_touch|last_paid_touch|raw_metadata/i);
});

test('contact scope rejects malformed IDs and non-agent principals before querying', async () => {
  let calls = 0;
  const repository = createContactScopeRepository({ async query() { calls++; return { rows: [] }; } });
  await assert.rejects(repository.getContactForAssignedLead(principal, 'bad-id'), { status: 403 });
  await assert.rejects(repository.getContactForAssignedLead({ ...principal, role: 'manager' }, contactId), { status: 403 });
  await assert.rejects(repository.getContactForAssignedLead({ ...principal, active: false }, contactId), { status: 403 });
  assert.equal(calls, 0);
});

test('contact outside assigned-lead scope returns no record', async () => {
  const repository = createContactScopeRepository({ async query() { return { rows: [] }; } });
  assert.equal(await repository.getContactForAssignedLead(principal, contactId), null);
});
