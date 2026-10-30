import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LocalJsonRepository } from '../src/repositories/local-json-repository.mjs';
import { KeyOsService } from '../src/application/key-os-service.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('application service owns validation and preserves audit on successful domain operations', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'key-os-service-'));
  try {
    const repository = new LocalJsonRepository({ filePath: path.join(temp, 'store.json'), seedPath: path.join(root, 'data', 'seed.json') });
    await repository.init();
    const service = new KeyOsService(repository);
    await assert.rejects(() => service.createLead({ name: 'Invalid status', phone: 'demo', status: 'won' }), error => error.status === 422 && error.message === 'invalid_status');
    const lead = await service.createLead({ name: 'Service test lead', email: 'service@example.test' });
    assert.equal(lead.status, 'new');
    const audit = await service.listAudit();
    assert.ok(audit.items.some(entry => entry.action === 'lead.created' && entry.entityId === lead.id));
    const stored = JSON.parse(await readFile(path.join(temp, 'store.json'), 'utf8'));
    assert.ok(stored.leads.some(item => item.id === lead.id));
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('application service keeps event idempotency identity scoped to provider and event type', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'key-os-events-'));
  try {
    const repository = new LocalJsonRepository({ filePath: path.join(temp, 'store.json'), seedPath: path.join(root, 'data', 'seed.json') });
    await repository.init();
    const service = new KeyOsService(repository);
    const input = { provider: 'svc-test', externalEventId: 'evt-1', type: 'lead.updated' };
    const first = await service.ingestEvent(input);
    const replay = await service.ingestEvent(input);
    const otherType = await service.ingestEvent({ ...input, type: 'lead.created' });
    assert.equal(first.duplicate, false);
    assert.equal(replay.duplicate, true);
    assert.equal(replay.event.deliveryCount, 2);
    assert.equal(otherType.duplicate, false);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('optimistic concurrency rejects stale lead updates without writing audit', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'key-os-version-'));
  try {
    const repository = new LocalJsonRepository({ filePath: path.join(temp, 'store.json'), seedPath: path.join(root, 'data', 'seed.json') });
    await repository.init();
    const service = new KeyOsService(repository);
    const lead = await service.createLead({ name: 'Concurrency test', phone: 'demo' });
    const first = await service.updateLead(lead.id, { status: 'qualified', expectedVersion: 1 });
    assert.equal(first.version, 2);
    const beforeAudit = (await service.listAudit()).items.length;
    await assert.rejects(
      () => service.updateLead(lead.id, { status: 'closed', expectedVersion: 1 }),
      error => error.status === 409 && error.message === 'stale_version' && error.currentVersion === 2
    );
    const after = (await service.listLeads()).items.find(item => item.id === lead.id);
    assert.equal(after.status, 'qualified');
    assert.equal(after.version, 2);
    assert.equal((await service.listAudit()).items.length, beforeAudit);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('updates require an explicit expected version', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'key-os-version-required-'));
  try {
    const repository = new LocalJsonRepository({ filePath: path.join(temp, 'store.json'), seedPath: path.join(root, 'data', 'seed.json') });
    await repository.init();
    const service = new KeyOsService(repository);
    await assert.rejects(
      () => service.updateLead('lead_demo_001', { status: 'qualified' }),
      error => error.status === 428 && error.message === 'expectedVersion_required'
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('rejects no-op patches and unsupported payload fields without changing versions or audit', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'key-os-contract-'));
  try {
    const repository = new LocalJsonRepository({ filePath: path.join(temp, 'store.json'), seedPath: path.join(root, 'data', 'seed.json') });
    await repository.init();
    const service = new KeyOsService(repository);
    const lead = await service.createLead({ name: 'Contract test lead', phone: 'demo' });
    const task = await service.createTask({ leadId: lead.id, title: 'Contract test task' });
    const beforeAudit = (await service.listAudit()).items.length;

    await assert.rejects(
      () => service.updateLead(lead.id, { expectedVersion: lead.version }),
      error => error.status === 422 && error.message === 'no_changes'
    );
    await assert.rejects(
      () => service.updateTask(task.id, { expectedVersion: task.version }),
      error => error.status === 422 && error.message === 'no_changes'
    );
    await assert.rejects(
      () => service.createLead({ name: 'Unexpected field', phone: 'demo', role: 'admin' }),
      error => error.status === 422 && error.message === 'unsupported_fields'
    );
    await assert.rejects(
      () => service.ingestEvent({ provider: 'test', externalEventId: 'evt-extra', type: 'test.ping', payload: { arbitrary: true } }),
      error => error.status === 422 && error.message === 'unsupported_fields'
    );

    const storedLead = (await service.listLeads()).items.find(item => item.id === lead.id);
    const storedTask = (await service.listTasks()).items.find(item => item.id === task.id);
    assert.equal(storedLead.version, lead.version);
    assert.equal(storedTask.version, task.version);
    assert.equal((await service.listAudit()).items.length, beforeAudit);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('task create and update maintain updatedAt consistently in the local repository', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'key-os-task-updated-at-'));
  try {
    const repository = new LocalJsonRepository({ filePath: path.join(temp, 'store.json'), seedPath: path.join(root, 'data', 'seed.json') });
    await repository.init();
    const service = new KeyOsService(repository);
    const task = await service.createTask({ leadId: 'lead_demo_001', title: 'Timestamp test task' });
    assert.equal(task.updatedAt, task.createdAt);
    const updated = await service.updateTask(task.id, { status: 'done', expectedVersion: task.version });
    assert.ok(updated.updatedAt);
    assert.equal(updated.version, task.version + 1);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
