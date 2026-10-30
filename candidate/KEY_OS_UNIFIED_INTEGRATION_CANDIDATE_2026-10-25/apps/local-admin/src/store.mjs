import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const clone = (value) => structuredClone(value);

export class LocalStore {
  constructor({ filePath, seedPath }) {
    this.filePath = filePath;
    this.seedPath = seedPath;
    this.data = null;
    this.writeQueue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      this.data = JSON.parse(raw);
      this.#validate(this.data);
    } catch (error) {
      if (error.code !== 'ENOENT') throw new Error(`Local store is unreadable: ${error.message}`);
      this.data = JSON.parse(await fs.readFile(this.seedPath, 'utf8'));
      await this.#persist();
    }
  }

  #validate(data) {
    if (!data || data.meta?.schemaVersion !== 1 || !Array.isArray(data.leads) || !Array.isArray(data.tasks) || !Array.isArray(data.events) || !Array.isArray(data.audit)) {
      throw new Error('Unsupported local store schema; preserve the file and investigate instead of resetting it.');
    }
  }

  async #persist() {
    const tmp = `${this.filePath}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(this.data, null, 2), { mode: 0o600 });
    await fs.rename(tmp, this.filePath);
  }

  async mutate(fn) {
    const operation = this.writeQueue.then(async () => {
      const draft = clone(this.data);
      const result = await fn(draft);
      this.#validate(draft);
      const previous = this.data;
      this.data = draft;
      try { await this.#persist(); }
      catch (error) { this.data = previous; throw error; }
      return clone(result);
    });
    this.writeQueue = operation.catch(() => {});
    return operation;
  }

  snapshot() { return clone(this.data); }
  audit(draft, action, entityType, entityId, details = {}) {
    draft.audit.unshift({ id: `audit_${randomUUID()}`, action, entityType, entityId, details, createdAt: new Date().toISOString() });
    draft.audit = draft.audit.slice(0, 500);
  }
}
