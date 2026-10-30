const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const layerPath = path.join(__dirname, '..', 'semantic', '06_agent_requirement_decisions_v45_6.js');
const source = fs.readFileSync(layerPath, 'utf8');
const context = { window: {}, Date, Set, Object, String, Array };
vm.createContext(context);
vm.runInContext(source, context, { filename: layerPath });
const api = context.window.KEYSemanticRequirementDecisionsV456;
assert.ok(api, 'public API is exported');
const baseClient = {
  id: 'client-1', stage: 'QUALIFICATION', state: 'ACTIVE', nextAction: { text: 'Call tomorrow' },
  needs: {
    rooms: '2', district: 'Центр', mustHave: 'лифт',
    semanticRequirementEvents: [
      { id: 'e-change', eventKey: 'k-change', field: 'rooms', eventType: 'EXPLICIT_CHANGE_PENDING_CONFIRMATION', previousValue: '2', proposedValue: '3', reviewRequired: true },
      { id: 'e-extra', eventKey: 'k-extra', field: 'mustHave', eventType: 'REQUIREMENT_ADDED', previousValue: 'лифт', proposedValue: 'парковка', reviewRequired: true },
      { id: 'e-exclude', eventKey: 'k-exclude', field: 'dealbreakers', eventType: 'EXPLICIT_EXCLUSION_ADDED', previousValue: '', proposedValue: 'первый этаж', reviewRequired: false },
      { id: 'e-context', eventKey: 'k-context', field: '__requirement_change__', eventType: 'REQUIREMENT_CHANGE_SIGNAL', previousValue: '', proposedValue: 'пересмотреть пожелания', reviewRequired: true }
    ]
  }
};
let r = api.record(baseClient, 'e-change', 'ACCEPT', 'Клиент явно изменил запрос', { actor: 'agent-7', recordedAt: '2026-10-10T12:00:00.000Z' });
assert.equal(r.ok, true, 'accept is recorded');
assert.equal(r.client.needs.rooms, '3', 'accept applies proposed scalar requirement');
assert.equal(r.requirementApplied, true, 'accept indicates applied requirement');
assert.equal(baseClient.needs.rooms, '2', 'input client remains immutable');
assert.equal(r.client.stage, baseClient.stage, 'stage unchanged');
assert.equal(r.client.state, baseClient.state, 'state unchanged');
assert.deepEqual(r.client.nextAction, baseClient.nextAction, 'nextAction unchanged');
assert.equal(r.client.needs.semanticRequirementDecisions.length, 1, 'decision is appended');
assert.equal(r.decisionRecord.reason, 'Клиент явно изменил запрос', 'reason stored');

r = api.record(baseClient, 'k-extra', 'ACCEPT', 'Агент проверил реализуемость', { recordedAt: '2026-10-10T12:01:00.000Z' });
assert.equal(r.client.needs.mustHave, 'лифт; парковка', 'accepted collection item is appended');

r = api.record(baseClient, 'e-exclude', 'ACCEPT', 'Клиент подтвердил ограничение', { recordedAt: '2026-10-10T12:02:00.000Z' });
assert.equal(r.client.needs.dealbreakers, 'первый этаж', 'accepted exclusion is saved to dealbreakers');

r = api.record(baseClient, 'e-change', 'REJECT', 'Не соответствует бюджету', { recordedAt: '2026-10-10T12:03:00.000Z' });
assert.equal(r.client.needs.rooms, '2', 'reject leaves current requirement unchanged');
assert.equal(r.decisionRecord.decision, 'REJECT', 'reject is recorded');
assert.equal(r.requirementApplied, false, 'reject does not apply requirement');

r = api.record(baseClient, 'e-change', 'DEFER', 'Ждём повторного подтверждения клиента', { recordedAt: '2026-10-10T12:04:00.000Z' });
assert.equal(r.client.needs.rooms, '2', 'defer leaves current requirement unchanged');
assert.equal(r.decisionRecord.decision, 'DEFER', 'defer is recorded');

r = api.record(baseClient, 'e-context', 'ACCEPT', 'Контекст принят к сведению', { recordedAt: '2026-10-10T12:05:00.000Z' });
assert.equal(r.ok, true, 'context-only event can be decided');
assert.equal(r.requirementApplied, false, 'context-only event does not write arbitrary needs fields');
assert.equal(r.decisionRecord.applicationNote, 'NO_APPLICABLE_REQUIREMENT_VALUE', 'non-applicable acceptance is explained');

r = api.record(baseClient, 'e-change', 'ACCEPT', '');
assert.equal(r.error, 'REASON_REQUIRED', 'reason is mandatory');
assert.equal(r.client, baseClient, 'invalid request leaves client unchanged');
r = api.record(baseClient, 'missing', 'ACCEPT', 'Reason');
assert.equal(r.error, 'REQUIREMENT_EVENT_NOT_FOUND', 'unknown event is rejected');
r = api.record(baseClient, 'e-change', 'MAYBE', 'Reason');
assert.equal(r.error, 'INVALID_DECISION', 'unsupported decision is rejected');

const many = { ...baseClient, needs: { ...baseClient.needs, semanticRequirementDecisions: Array.from({ length: 100 }, (_, i) => ({ id: `old-${i}` })) } };
r = api.record(many, 'e-change', 'DEFER', 'Оставить на потом', { recordedAt: '2026-10-10T12:06:00.000Z' });
assert.equal(r.client.needs.semanticRequirementDecisions.length, 100, 'decision history is capped at 100');
assert.equal(r.client.needs.semanticRequirementDecisions[0].id, 'old-1', 'oldest decisions are trimmed');

console.log('V45.6 tests: 12 passed');
