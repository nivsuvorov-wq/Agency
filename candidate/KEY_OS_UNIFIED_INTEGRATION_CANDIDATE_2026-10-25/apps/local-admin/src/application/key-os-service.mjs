import { randomUUID } from 'node:crypto';

const leadStatuses = new Set(['new', 'in_progress', 'qualified', 'closed']);
const taskStatuses = new Set(['open', 'in_progress', 'done', 'cancelled']);
const id = () => randomUUID();
const cleanText = (value, max = 160) => typeof value === 'string' ? value.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max) : '';
const fail = (code, status = 422, details = {}) => { throw Object.assign(new Error(code), { status, ...details }); };
function assertAllowedKeys(body, allowed) {
  if (Object.keys(body).some(key => !allowed.has(key))) fail('unsupported_fields');
}

function parseDateTime(value, errorCode = 'invalid_dueAt') {
  if (typeof value !== 'string' || !value.trim() || !/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) fail(errorCode);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) fail(errorCode);
  return date.toISOString();
}
function expectedVersion(value) {
  if (!Number.isInteger(value) || value < 1) fail('expectedVersion_required', 428);
  return value;
}
function unwrapUpdate(result) {
  if (result.kind === 'not_found') return null;
  if (result.kind === 'conflict') fail('stale_version', 409, { currentVersion: result.currentVersion });
  return result.item;
}

export class KeyOsService {
  constructor(repository) { this.repository = repository; }
  getDashboard() { return this.repository.getDashboardSummary(); }
  listLeads(options) { return this.repository.list('leads', options); }
  listTasks(options) { return this.repository.list('tasks', options); }
  listEvents(options) { return this.repository.list('events', options); }
  listAudit(options) { return this.repository.list('audit', options); }

  async createLead(body) {
    assertAllowedKeys(body, new Set(['name', 'phone', 'email', 'source', 'status', 'assignedTo']));
    if (body.status !== undefined && !leadStatuses.has(body.status)) fail('invalid_status');
    const name = cleanText(body.name, 120), phone = cleanText(body.phone, 40), email = cleanText(body.email, 160);
    if (!name || (!phone && !email)) fail('name_and_phone_or_email_required');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('invalid_email');
    return this.repository.transaction(async tx => {
      const now = new Date().toISOString();
      const lead = { id: id(), name, phone, email, source: cleanText(body.source, 80) || 'Локальная админка', status: body.status ?? 'new', assignedTo: cleanText(body.assignedTo, 100) || 'Не назначен', version: 1, createdAt: now, updatedAt: now };
      await tx.insertLead(lead);
      await tx.recordAudit('lead.created', 'lead', lead.id, { source: lead.source, version: lead.version });
      return lead;
    });
  }

  async updateLead(leadId, body) {
    assertAllowedKeys(body, new Set(['status', 'assignedTo', 'expectedVersion']));
    if (body.status !== undefined && !leadStatuses.has(body.status)) fail('invalid_status');
    const version = expectedVersion(body.expectedVersion);
    const changes = {};
    if (body.status !== undefined) changes.status = body.status;
    if (body.assignedTo !== undefined) changes.assignedTo = cleanText(body.assignedTo, 100) || 'Не назначен';
    if (Object.keys(changes).length === 0) fail('no_changes');
    changes.updatedAt = new Date().toISOString();
    return this.repository.transaction(async tx => {
      const result = await tx.updateLead(leadId, version, changes);
      const lead = unwrapUpdate(result);
      if (!lead) return null;
      await tx.recordAudit('lead.updated', 'lead', lead.id, { status: lead.status, assignedTo: lead.assignedTo, version: lead.version });
      return lead;
    });
  }

  async createTask(body) {
    assertAllowedKeys(body, new Set(['leadId', 'title', 'dueAt']));
    const leadId = cleanText(body.leadId, 100), title = cleanText(body.title, 180);
    if (!leadId || !title) fail('leadId_and_title_required');
    return this.repository.transaction(async tx => {
      if (!await tx.getLead(leadId)) return null;
      const dueAt = body.dueAt ? parseDateTime(body.dueAt) : null;
      const now = new Date().toISOString();
      const task = { id: id(), leadId, title, status: 'open', dueAt, unscheduled: !dueAt, version: 1, createdAt: now, updatedAt: now };
      await tx.insertTask(task);
      await tx.recordAudit('task.created', 'task', task.id, { leadId, version: task.version });
      return task;
    });
  }

  async updateTask(taskId, body) {
    assertAllowedKeys(body, new Set(['status', 'dueAt', 'expectedVersion']));
    if (body.status !== undefined && !taskStatuses.has(body.status)) fail('invalid_status');
    const version = expectedVersion(body.expectedVersion);
    const changes = {};
    if (body.status !== undefined) changes.status = body.status;
    if (body.dueAt !== undefined) {
      if (body.dueAt === null || body.dueAt === '') { changes.dueAt = null; changes.unscheduled = true; }
      else { changes.dueAt = parseDateTime(body.dueAt); changes.unscheduled = false; }
    }
    if (Object.keys(changes).length === 0) fail('no_changes');
    changes.updatedAt = new Date().toISOString();
    return this.repository.transaction(async tx => {
      const result = await tx.updateTask(taskId, version, changes);
      const task = unwrapUpdate(result);
      if (!task) return null;
      await tx.recordAudit('task.updated', 'task', task.id, { status: task.status, unscheduled: task.unscheduled, version: task.version });
      return task;
    });
  }

  async ingestEvent(body) {
    assertAllowedKeys(body, new Set(['provider', 'externalEventId', 'type', 'leadId']));
    const provider = cleanText(body.provider, 80), externalEventId = cleanText(body.externalEventId, 180), type = cleanText(body.type, 80), leadId = cleanText(body.leadId, 100);
    if (!provider || !externalEventId || !type) fail('provider_externalEventId_and_type_required');
    return this.repository.transaction(async tx => {
      if (leadId && !await tx.getLead(leadId)) return { missingLead: true };
      const now = new Date().toISOString();
      const event = { id: id(), provider, externalEventId, type, leadId: leadId || null, status: 'accepted', deliveryCount: 1, createdAt: now, lastSeenAt: now };
      const result = await tx.upsertEvent(event);
      await tx.recordAudit(result.duplicate ? 'event.duplicate' : 'event.accepted', 'event', result.event.id, { provider, externalEventId });
      return result;
    });
  }
}
