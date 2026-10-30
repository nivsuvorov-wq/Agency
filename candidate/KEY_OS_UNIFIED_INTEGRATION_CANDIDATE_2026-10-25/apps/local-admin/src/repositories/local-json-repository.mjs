import { LocalStore } from '../store.mjs';
import { compareListItems, itemAfterCursor, makePage, LIST_DEFAULT_LIMIT, LIST_MAX_LIMIT } from '../application/list-pagination.mjs';

const COLLECTIONS = new Set(['leads', 'tasks', 'events', 'audit']);
const assertCollection = (name) => { if (!COLLECTIONS.has(name)) throw new Error(`Unsupported collection: ${name}`); };

/**
 * Development-only adapter. Public transaction operations are entity-specific so a future
 * PostgreSQL adapter can implement them with SQL statements and real DB transactions.
 * This adapter still serializes a whole JSON snapshot and is not multi-process safe.
 */
export class LocalJsonRepository {
  constructor({ filePath, seedPath }) { this.store = new LocalStore({ filePath, seedPath }); }

  async init() {
    await this.store.init();
    // Backfill optimistic-concurrency versions for older local demo snapshots.
    await this.store.mutate(draft => {
      for (const lead of draft.leads) if (!Number.isInteger(lead.version) || lead.version < 1) lead.version = 1;
      for (const task of draft.tasks) {
        if (!Number.isInteger(task.version) || task.version < 1) task.version = 1;
        if (!task.updatedAt) task.updatedAt = task.createdAt;
      }
    });
  }

  async list(collection, { limit = LIST_DEFAULT_LIMIT, cursor = null } = {}) {
    assertCollection(collection);
    if (!Number.isInteger(limit) || limit < 1 || limit > LIST_MAX_LIMIT) throw Object.assign(new Error('invalid_limit'), { status: 400 });
    const values = this.store.snapshot()[collection].slice().sort((a, b) => compareListItems(collection, a, b)).filter(item => itemAfterCursor(collection, item, cursor));
    return makePage(collection, values.slice(0, limit + 1), limit);
  }

  async getDashboardSummary() {
    const data = this.store.snapshot();
    return {
      counts: {
        leads: data.leads.length,
        openTasks: data.tasks.filter(t => t.status !== 'done' && t.status !== 'cancelled').length,
        unscheduledTasks: data.tasks.filter(t => t.unscheduled && t.status !== 'done' && t.status !== 'cancelled').length,
        events: data.events.length,
        duplicates: data.events.filter(e => e.deliveryCount > 1).length
      },
      recentAudit: data.audit.slice(0, 8),
      mode: data.meta.mode
    };
  }

  async transaction(work) {
    return this.store.mutate(async draft => {
      const get = (collection, id) => { assertCollection(collection); return draft[collection].find(item => item.id === id) || null; };
      const insert = (collection, item) => { assertCollection(collection); draft[collection].unshift(item); return item; };
      const tx = {
        getLead: (id) => get('leads', id),
        getTask: (id) => get('tasks', id),
        upsertEvent: (event) => {
          const existing = draft.events.find(e => e.provider === event.provider && e.externalEventId === event.externalEventId && e.type === event.type);
          if (existing) { existing.deliveryCount = (existing.deliveryCount || 1) + 1; existing.lastSeenAt = event.lastSeenAt; return { event: existing, duplicate: true }; }
          insert('events', event);
          return { event, duplicate: false };
        },
        insertLead: (lead) => insert('leads', lead),
        insertTask: (task) => insert('tasks', task),
        updateLead: (id, expectedVersion, changes) => {
          const current = get('leads', id);
          if (!current) return { kind: 'not_found' };
          if (current.version !== expectedVersion) return { kind: 'conflict', currentVersion: current.version };
          Object.assign(current, changes, { version: current.version + 1 });
          return { kind: 'updated', item: current };
        },
        updateTask: (id, expectedVersion, changes) => {
          const current = get('tasks', id);
          if (!current) return { kind: 'not_found' };
          if (current.version !== expectedVersion) return { kind: 'conflict', currentVersion: current.version };
          Object.assign(current, changes, { version: current.version + 1 });
          return { kind: 'updated', item: current };
        },
        recordAudit: (action, entityType, entityId, details = {}) => this.store.audit(draft, action, entityType, entityId, details)
      };
      return work(tx);
    });
  }
}
