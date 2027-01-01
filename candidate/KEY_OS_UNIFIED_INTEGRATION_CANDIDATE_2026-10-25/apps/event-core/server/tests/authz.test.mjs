import test from 'node:test';
test('confirmed booking actions are manager-write and agent/manager-read only', () => {
  const policy = KEY_OS_FIRST_SLICE_ACTION_POLICY;
  assert.deepEqual(policy['deal.read'], ['agent', 'manager']);
  assert.deepEqual(policy['deal.booking.confirm'], ['manager']);
  for (const role of ['agent', 'manager', 'admin', 'operations']) {
    assert.equal(
      hasPermission({ userId, role, active: true }, 'deal.booking.confirm', policy),
      role === 'manager',
      role
    );
  }
});


import assert from 'node:assert/strict';
import { createPrincipalResolver, hasPermission, requirePermission, getTrustedActorId, requireResourceAccess, KEY_OS_FIRST_SLICE_ACTION_POLICY, createFirstSliceActionAuthorizer } from '../src/authz.mjs';

const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const sessionIdHash = 'a'.repeat(64);

function resolverHarness({ session = { userId, sessionIdHash }, user = { id: userId, role: 'agent', active: true }, sessionError, userError } = {}) {
  return createPrincipalResolver({
    async resolveSession(request) {
      assert.equal(request?.headers?.['x-user-id'], 'forged-user');
      if (sessionError) throw sessionError;
      return session;
    },
    async loadUser(id) {
      assert.equal(id, userId);
      if (userError) throw userError;
      return user;
    }
  });
}

const requestWithForgedIdentityHeader = { headers: { 'x-user-id': 'forged-user', 'x-role': 'admin' } };

test('trusted session resolves principal from authoritative user record, ignoring browser identity headers', async () => {
  const resolvePrincipal = resolverHarness();
  const principal = await resolvePrincipal(requestWithForgedIdentityHeader);
  assert.deepEqual(principal, {
    userId,
    role: 'agent',
    active: true,
    authMethod: 'server-session',
    sessionIdHash
  });
  assert.equal(Object.isFrozen(principal), true);
  assert.equal(getTrustedActorId(principal), userId);
});

test('missing/malformed session is denied as an authentication failure', async () => {
  for (const session of [null, {}, { userId: 'not-a-uuid', sessionIdHash }, { userId, sessionIdHash: 'raw-session' }]) {
    const resolvePrincipal = resolverHarness({ session });
    await assert.rejects(resolvePrincipal(requestWithForgedIdentityHeader), (error) => error.status === 401);
  }
});

test('disabled, unknown-role, and mismatched user records are denied as authentication failures', async () => {
  const cases = [
    { user: { id: userId, role: 'agent', active: false } },
    { user: { id: userId, role: 'superuser', active: true } },
    { user: { id: 'bbbbbbbb-1234-4234-9234-123456789abc', role: 'admin', active: true } }
  ];
  for (const options of cases) {
    const resolvePrincipal = resolverHarness(options);
    await assert.rejects(resolvePrincipal(requestWithForgedIdentityHeader), (error) => error.status === 401);
  }
});

test('session provider and authoritative user-store outages return 503 without exposing dependency errors', async () => {
  for (const options of [
    { sessionError: new Error('session provider unavailable') },
    { userError: new Error('database password or connection detail') }
  ]) {
    const resolvePrincipal = resolverHarness(options);
    await assert.rejects(resolvePrincipal(requestWithForgedIdentityHeader), (error) => {
      assert.equal(error.status, 503);
      assert.equal(error.message, 'authentication_service_unavailable');
      assert.equal(error.message.includes('password'), false);
      return true;
    });
  }
});

test('an explicitly invalid session response remains 401', async () => {
  const resolvePrincipal = resolverHarness({ sessionError: Object.assign(new Error('invalid session'), { status: 401 }) });
  await assert.rejects(resolvePrincipal(requestWithForgedIdentityHeader), (error) => error.status === 401);
});

test('permission policy denies by default and rejects unknown roles', () => {
  const agent = { userId, role: 'agent', active: true };
  assert.equal(hasPermission(agent, 'crm.interaction.create'), false);
  assert.equal(hasPermission(agent, 'crm.interaction.create', { 'crm.interaction.create': ['manager'] }), false);
  assert.equal(hasPermission(agent, 'crm.interaction.create', { 'crm.interaction.create': ['agent'] }), true);
  assert.equal(hasPermission({ ...agent, role: 'superuser' }, 'crm.interaction.create', { 'crm.interaction.create': ['superuser'] }), false);
  assert.throws(() => requirePermission(agent, 'crm.interaction.create'), (error) => error.status === 403);
});

test('trusted actor ID cannot be obtained from inactive or malformed principal', () => {
  assert.throws(() => getTrustedActorId({ userId, role: 'agent', active: false }), (error) => error.status === 401);
  assert.throws(() => getTrustedActorId({ userId: 'browser-chosen-id', role: 'admin', active: true }), (error) => error.status === 401);
});

test('object-level access requires an authoritative positive check', async () => {
  const principal = { userId, role: 'agent', active: true };
  let received;
  const result = await requireResourceAccess(principal, {
    resourceType: 'contact', resourceId: 'contact-123', action: 'read'
  }, async (request) => { received = request; return true; });
  assert.equal(result, principal);
  assert.deepEqual(received, {
    actorId: userId, role: 'agent', resourceType: 'contact', resourceId: 'contact-123', action: 'read'
  });
  assert.equal(Object.isFrozen(received), true);
});

test('object-level access denies missing, false, and malformed checks without leaking record existence', async () => {
  const principal = { userId, role: 'agent', active: true };
  const resource = { resourceType: 'contact', resourceId: 'contact-123', action: 'read' };
  for (const checker of [undefined, async () => false]) {
    await assert.rejects(requireResourceAccess(principal, resource, checker), (error) => error.status === 403);
  }
  await assert.rejects(requireResourceAccess(principal, { ...resource, resourceId: '' }, async () => true), (error) => error.status === 403);
  await assert.rejects(requireResourceAccess({ ...principal, active: false }, resource, async () => true), (error) => error.status === 401);
});

test('object-level authorization dependency failures return generic 503', async () => {
  const principal = { userId, role: 'agent', active: true };
  const resource = { resourceType: 'contact', resourceId: 'contact-123', action: 'read' };
  await assert.rejects(
    requireResourceAccess(principal, resource, async () => { throw new Error('private database connection details'); }),
    (error) => error.status === 503 && error.message === 'authentication_service_unavailable'
  );
});


test('owner-approved first-slice named action policy is least-privilege and explicit', () => {
  const agent = { userId, role: 'agent', active: true };
  const manager = { userId, role: 'manager', active: true };
  const admin = { userId, role: 'admin', active: true };
  assert.equal(hasPermission(agent, 'interaction.record_and_followup', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(agent, 'task.status.complete', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(agent, 'task.status.cancel', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(manager, 'lead.create', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(manager, 'lead.assign', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(manager, 'lead.reassign', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(agent, 'lead.status.start', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(manager, 'lead.status.start', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(agent, 'lead.status.close', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(manager, 'lead.status.close', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(manager, 'lead.status.reopen', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(agent, 'lead.status.reopen', KEY_OS_FIRST_SLICE_ACTION_POLICY), false);
  assert.equal(hasPermission(agent, 'catalog.read', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(manager, 'catalog.read', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(manager, 'catalog.manage', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(agent, 'catalog.manage', KEY_OS_FIRST_SLICE_ACTION_POLICY), false);
  assert.equal(hasPermission(manager, 'task.status.complete', KEY_OS_FIRST_SLICE_ACTION_POLICY), false);
  assert.equal(hasPermission(admin, 'lead.read.agency', KEY_OS_FIRST_SLICE_ACTION_POLICY), false);
  assert.equal(hasPermission(admin, 'interaction.record_and_followup', KEY_OS_FIRST_SLICE_ACTION_POLICY), false);
  assert.equal(Object.isFrozen(KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
});


test('runtime action authorizer binds named D-05 capability to authoritative role and denies by default', async () => {
  const authorize = createFirstSliceActionAuthorizer();
  const agent = { userId, role: 'agent', active: true };
  const manager = { userId, role: 'manager', active: true };
  const admin = { userId, role: 'admin', active: true };

  assert.equal(await authorize(agent, 'task.status.complete'), true);
  assert.equal(await authorize(agent, 'task.status.cancel'), true);
  assert.equal(await authorize(agent, 'interaction.record_and_followup'), true);
  assert.equal(await authorize(agent, 'lead.create'), false);
  assert.equal(await authorize(manager, 'lead.create'), true);
  assert.equal(await authorize(manager, 'lead.assign'), true);
  assert.equal(await authorize(agent, 'catalog.read'), true);
  assert.equal(await authorize(manager, 'catalog.read'), true);
  assert.equal(await authorize(manager, 'catalog.manage'), true);
  assert.equal(await authorize(agent, 'catalog.manage'), false);
  assert.equal(await authorize(manager, 'lead.reassign'), true);
  assert.equal(await authorize(agent, 'lead.status.start'), true);
  assert.equal(await authorize(manager, 'lead.status.start'), true);
  assert.equal(await authorize(agent, 'lead.status.close'), true);
  assert.equal(await authorize(manager, 'lead.status.close'), true);
  assert.equal(await authorize(manager, 'lead.status.reopen'), true);
  assert.equal(await authorize(agent, 'lead.status.reopen'), false);
  assert.equal(await authorize(manager, 'task.status.complete'), false);
  assert.equal(await authorize(admin, 'interaction.record_and_followup'), false);
  assert.equal(await authorize(agent, 'crm.admin.export'), false);
  assert.equal(await authorize({ ...agent, role: 'unknown' }, 'task.status.complete'), false);
});

test('runtime action authorizer validates custom policy shape and snapshots it immutably', async () => {
  assert.throws(() => createFirstSliceActionAuthorizer(null), /valid_action_permission_policy_required/);
  assert.throws(() => createFirstSliceActionAuthorizer({ broken: 'agent' }), /invalid_action_permission_policy/);
  assert.throws(() => createFirstSliceActionAuthorizer({ broken: ['root'] }), /invalid_action_permission_policy/);
  const roles = ['agent'];
  const policy = { 'example.action': roles };
  const authorize = createFirstSliceActionAuthorizer(policy);
  roles.push('manager');
  assert.equal(await authorize({ userId, role: 'manager', active: true }, 'example.action'), false);
});


test('manager activity read is a manager-only named action', async () => {
  const authorize = createFirstSliceActionAuthorizer();
  assert.equal(await authorize({ userId, role: 'manager', active: true }, 'lead.activity.read.agency'), true);
  assert.equal(await authorize({ userId, role: 'agent', active: true }, 'lead.activity.read.agency'), false);
  assert.deepEqual(KEY_OS_FIRST_SLICE_ACTION_POLICY['lead.activity.read.agency'], ['manager']);
  assert.equal(KEY_OS_FIRST_SLICE_ACTION_POLICY['interaction.read.agency'], undefined);
});


test('contact identity collision review is a manager-only named action', async () => {
  const agent = { userId, role: 'agent', active: true };
  const manager = { userId, role: 'manager', active: true };
  assert.deepEqual(KEY_OS_FIRST_SLICE_ACTION_POLICY['contact.identity.review.agency'], ['manager']);
  assert.equal(hasPermission(manager, 'contact.identity.review.agency', KEY_OS_FIRST_SLICE_ACTION_POLICY), true);
  assert.equal(hasPermission(agent, 'contact.identity.review.agency', KEY_OS_FIRST_SLICE_ACTION_POLICY), false);
  const authorize = createFirstSliceActionAuthorizer();
  assert.equal(await authorize(manager, 'contact.identity.review.agency'), true);
  assert.equal(await authorize(agent, 'contact.identity.review.agency'), false);
});


test('employee deactivation is an explicit admin-only named action', () => {
  for (const role of ['agent', 'manager', 'admin', 'operations']) {
    assert.equal(
      hasPermission({ userId, role, active: true }, 'auth.employee.deactivate', KEY_OS_FIRST_SLICE_ACTION_POLICY),
      role === 'admin',
      role
    );
  }
});

test('employee directory read is an explicit admin-only named capability', async () => {
  const authorize = createFirstSliceActionAuthorizer();
  const agent = { userId, role: 'agent', active: true };
  const manager = { userId, role: 'manager', active: true };
  const admin = { userId, role: 'admin', active: true };
  assert.equal(KEY_OS_FIRST_SLICE_ACTION_POLICY['auth.employee.directory.read']?.includes('admin'), true);
  assert.deepEqual(KEY_OS_FIRST_SLICE_ACTION_POLICY['auth.employee.directory.read'], ['admin']);
  assert.equal(await authorize(admin, 'auth.employee.directory.read'), true);
  assert.equal(await authorize(manager, 'auth.employee.directory.read'), false);
  assert.equal(await authorize(agent, 'auth.employee.directory.read'), false);
});

test('commission receipt record and reconciliation actions are manager-only', () => {
  const policy = KEY_OS_FIRST_SLICE_ACTION_POLICY;
  assert.deepEqual(policy['finance.movement.record'], ['manager']);
  assert.deepEqual(policy['finance.movement.reconcile'], ['manager']);
  for (const action of ['finance.movement.record', 'finance.movement.reconcile']) {
    for (const role of ['agent', 'manager', 'admin', 'operations']) {
      assert.equal(hasPermission({ userId, role, active: true }, action, policy), role === 'manager', action + ':' + role);
    }
  }
});




test('commission evidence attachment actions are explicit and least-privilege', () => {
  const policy = KEY_OS_FIRST_SLICE_ACTION_POLICY;
  assert.deepEqual(policy['crm.attachment.upload'], ['agent', 'manager']);
  assert.deepEqual(policy['crm.attachment.delete'], ['agent', 'manager']);
  assert.deepEqual(policy['crm.attachment.review'], ['manager']);
  assert.deepEqual(policy['finance.commission_basis.evidence.link'], ['manager']);
  assert.deepEqual(policy['finance.commission_basis.confirm'], ['manager']);
  assert.deepEqual(policy['finance.commission_basis.evidence.revoke'], ['manager']);
  const agent = { userId, role: 'agent', active: true };
  const manager = { userId, role: 'manager', active: true };
  for (const action of ['crm.attachment.review','finance.commission_basis.evidence.link','finance.commission_basis.confirm','finance.commission_basis.evidence.revoke']) {
    assert.equal(hasPermission(agent, action, policy), false, action);
    assert.equal(hasPermission(manager, action, policy), true, action);
  }
  assert.equal(hasPermission(agent, 'crm.attachment.upload', policy), true);
  assert.equal(hasPermission(manager, 'crm.attachment.upload', policy), true);
});
