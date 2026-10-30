const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const { releasePath, releaseFileName } = require('./_release_path.cjs');

const jsx = fs.readFileSync(releasePath, 'utf8');
const transpiled = ts.transpileModule(jsx, {
  fileName: releaseFileName,
  reportDiagnostics: true,
  compilerOptions: {
    jsx: ts.JsxEmit.React,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  },
});
assert.equal((transpiled.diagnostics || []).length, 0, 'release JSX must transpile without diagnostics');

const dummyIcon = function DummyIcon() { return null; };
const icons = new Proxy({}, { get: () => dummyIcon });
const React = {
  createElement: (...args) => ({ jsx: args }),
  Fragment: Symbol('Fragment'),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
  useRef: (current) => ({ current }),
  useMemo: (fn) => fn(),
};
const storage = new Map();
const localStorage = {
  getItem: (key) => storage.has(key) ? storage.get(key) : null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
  keys: () => Array.from(storage.keys()),
};
const window = { __KEY_CRM_STATE__: { clients: [], tasks: [] }, localStorage };
const runtimeSource = `${transpiled.outputText}
;globalThis.__KEY_AUDIT_RESULT__ = {
  workflow: KEY_WORKFLOW_TEST_RESULT,
  phoneDuplicateCheck: (() => {
    const clients = [
      { id: "phone-1", phone: "+7 (999) 123-45-67" },
      { id: "phone-2", phone: "+7 901 222-33-44" },
      { id: "phone-empty", phone: "" },
    ];
    return {
      sameFormattedNumber: keyHasDuplicatePrototypeClientPhone(clients, "8 999 123 45 67"),
      foreignPrefixNotCollapsed: keyHasDuplicatePrototypeClientPhone(clients, "+1 999 123-45-67"),
      sameNationalFormat: keyHasDuplicatePrototypeClientPhone(clients, "9991234567"),
      sameEightPrefix: keyHasDuplicatePrototypeClientPhone(clients, "8 999 123 45 67"),
      differentNumber: keyHasDuplicatePrototypeClientPhone(clients, "+7 999 555-66-77"),
      emptyInput: keyHasDuplicatePrototypeClientPhone(clients, ""),
      emptyCollection: keyHasDuplicatePrototypeClientPhone([], "+7 999 123-45-67"),
    };
  })(),
  storageRecovery: (() => {
    const repo = window.KEYPrototypeRepositoryV459;
    const key = "key_os_prototype:v1:clients";
    window.localStorage.setItem(key, JSON.stringify({ schemaVersion: 99, collection: "clients", data: [{ id: "newer" }] }));
    const recovered = repo.readWithStatus("clients", []);
    const backupCreated = window.localStorage.keys().some((candidate) => candidate.startsWith(key + ":backup:"));
    const previousStorage = window.localStorage;
    window.localStorage = {
      getItem: previousStorage.getItem,
      removeItem: previousStorage.removeItem,
      setItem() { const error = new Error("quota"); error.name = "QuotaExceededError"; throw error; },
    };
    const writeFailure = repo.write("clients", [{ id: "write-test" }]);
    window.localStorage = previousStorage;
    return { reason: recovered.status?.reason, backupCreated, fallbackData: recovered.data.length, writeReason: writeFailure.reason };
  })(),
  leadAssignment: (() => {
    const agents = [
      { id: "agent-a", name: "Анна", role: "Агент", active: true, capacity: 2 },
      { id: "agent-b", name: "Борис", role: "Агент", active: true, capacity: 2 },
      { id: "agent-inactive", name: "Вера", role: "Агент", active: false, capacity: 2 },
      { id: "manager", name: "Руководитель", role: "Руководитель", active: true, capacity: 10 },
    ];
    const clients = [
      { id: "a1", ownerId: "agent-a", stageIndex: 0 },
      { id: "a2", ownerId: "agent-a", stageIndex: 1 },
    ];
    const fallbackAgent = { id: "current-user", name: "Текущий пользователь", role: "Руководитель" };
    const explicit = keyResolvePrototypeLeadAssignment({ clients, agents, requestedAgentId: "agent-a", preferredAgentId: "agent-b", fallbackAgent });
    const automatic = keyResolvePrototypeLeadAssignment({ clients, agents, preferredAgentId: "agent-a", fallbackAgent });
    const invalidExplicit = keyResolvePrototypeLeadAssignment({ clients, agents, requestedAgentId: "manager", preferredAgentId: "agent-a", fallbackAgent });
    const noCandidates = keyResolvePrototypeLeadAssignment({ clients, agents: [{ id: "inactive", role: "Агент", active: false }], fallbackAgent });
    return {
      explicit: { id: explicit.assignedAgent?.id, reason: explicit.reason, load: explicit.route.load, atCapacity: explicit.route.atCapacity },
      automatic: { id: automatic.assignedAgent?.id, reason: automatic.reason, load: automatic.route.load, atCapacity: automatic.route.atCapacity },
      invalidExplicit: { id: invalidExplicit.assignedAgent?.id, explicitAgent: invalidExplicit.explicitAgent?.id || null, reason: invalidExplicit.reason },
      noCandidates: { id: noCandidates.assignedAgent?.id, routeAgent: noCandidates.route.agent?.id || null },
    };
  })(),
  clientFiltering: (() => {
    const clients = [
      { id: "c1", name: "Анна Смирнова", phone: "+7 999 111-22-33", stageIndex: 0 },
      { id: "c2", name: "Борис Петров", phone: "+7 999 222-33-44", stageIndex: 4 },
      { id: "c3", name: "Вера Иванова", phone: "+7 999 333-44-55", stageIndex: 5 },
      { id: "c4", name: "Глеб Соколов", phone: "+7 999 444-55-66", stageIndex: 2 },
    ];
    return {
      all: keyFilterPrototypeClients(clients).map((client) => client.id),
      newOnly: keyFilterPrototypeClients(clients, "new").map((client) => client.id),
      showings: keyFilterPrototypeClients(clients, "showings").map((client) => client.id),
      stage: keyFilterPrototypeClients(clients, "stage:2").map((client) => client.id),
      queryByName: keyFilterPrototypeClients(clients, "all", "  ВЕРА  ").map((client) => client.id),
      queryByPhone: keyFilterPrototypeClients(clients, "all", "222-33").map((client) => client.id),
      combined: keyFilterPrototypeClients(clients, "showings", "борис").map((client) => client.id),
      unknownFilter: keyFilterPrototypeClients(clients, "unknown").map((client) => client.id),
    };
  })(),
  workQueue: (() => {
    const tasks = [
      { id: "due-late", time: "16:00", overdue: true, done: false },
      { id: "due-early", time: "09:00", overdue: true, done: false, day: "today", date: "2026-10-17" },
      { id: "due-early", time: "09:00", overdue: true, done: false, day: "today", date: "2026-10-17" },
      { id: "today-late", time: "15:00", overdue: false, done: false, day: "today" },
      { id: "today-early", time: "08:30", overdue: false, done: false, date: "2026-10-17" },
      { id: "tomorrow", time: "10:00", overdue: false, done: false, day: "tomorrow" },
      { id: "done-overdue", time: "07:00", overdue: true, done: true },
    ];
    const leads = [{ id: "lead-1" }];
    const stalled = [{ id: "stalled-1" }];
    const queue = keyBuildPrototypeWorkQueue({
      tasks, newLeads: leads, stalledClients: stalled, demoToday: "2026-10-17",
      timeToMinutes: (value) => { const [hours, minutes] = String(value).split(":").map(Number); return hours * 60 + minutes; }
    });
    const capped = keyBuildPrototypeWorkQueue({
      tasks: Array.from({ length: 15 }, (_, index) => ({ id: 'cap-' + index, time: "09:00", overdue: true, done: false })),
      demoToday: "2026-10-17",
      timeToMinutes: (value) => { const [hours, minutes] = String(value).split(":").map(Number); return hours * 60 + minutes; }
    });
    return { keys: queue.map((item) => item.key), priorities: queue.map((item) => item.priority), cappedLength: capped.length, capLastKey: capped[capped.length - 1]?.key };
  })(),
  externalEventDecision: (() => {
    const seen = new Set(["seen-event"]);
    const previous = { id: "event-10", source: "booking", clientId: "client-1", payload: { sequence: 10 } };
    const ledger = { "booking:client-1": previous };
    const makeEvent = (id, sequence, overrides = {}) => ({
      ok: true, id, source: "booking", clientId: "client-1", payload: { sequence }, ...overrides
    });
    return {
      invalid: keyDecideExternalEventDisposition({ ok: false, id: "bad" }, seen, ledger),
      duplicate: keyDecideExternalEventDisposition(makeEvent("seen-event", 11), seen, ledger),
      stale: keyDecideExternalEventDisposition(makeEvent("event-9", 9), seen, ledger),
      accept: keyDecideExternalEventDisposition(makeEvent("event-11", 11), seen, ledger),
      acceptsEqualSequence: keyDecideExternalEventDisposition(makeEvent("event-10b", 10), seen, ledger),
    };
  })(),
  fullLifecycle: keyFullLifecycleContractTests(),
  release: window.__KEY_RELEASE_GATE__(),
  propertyLifecycleApi: window.__KEY_PROPERTY_LIFECYCLE__,
  agentCommandRedTeam: window.KEYV39RedTeam.run(),
  marketingAttribution: (() => {
    const inbound = normalizeKEYInboundLeadPayload({
      name: "Тест",
      phone: "+79990000000",
      utm_source: "yandex",
      utm_medium: "cpc",
      utm_campaign: "k15_brand",
      utm_content: "brand_ad_01",
      utm_term: "жк к15",
      yclid: "test-click-id",
      landing_page: "https://example.test/k15",
      form_service: "external-form",
      form_submission_id: "submission-001",
      interest_type: "price",
      property: "K15"
    });
    const first = keyBuildLeadContext({ data: inbound, now: new Date("2026-10-17T10:00:00Z") });
    const later = keyBuildLeadContext({
      data: {
        ...inbound,
        marketingContext: {
          ...inbound.marketingContext,
          utmSource: "direct",
          firstTouch: { source: "direct", at: "2026-10-18T10:00:00Z" }
        }
      },
      existing: first,
      now: new Date("2026-10-18T10:00:00Z")
    });
    return { inbound, first, later };
  })()
};`;
const context = {
  window,
  document: {},
  console: {
    ...console,
    assert: (condition, ...args) => { if (!condition) throw new Error(`console.assert failed: ${args.join(' ')}`); },
  },
  React,
  require: (name) => {
    if (name === 'react') return Object.assign({ default: React }, React);
    if (name === 'lucide-react') return icons;
    throw new Error(`Unexpected module: ${name}`);
  },
  exports: {},
  module: { exports: {} },
  Date, Set, Map, WeakMap, Object, Array, String, Number, Boolean, Math, JSON, RegExp, Promise,
  Intl, URL, URLSearchParams, setTimeout, clearTimeout,
  performance: { now: () => 0 },
};
vm.createContext(context);
vm.runInContext(runtimeSource, context, { timeout: 20000, filename: 'KEY_OS_Event_Core_v45_7.runtime.cjs' });

const result = context.__KEY_AUDIT_RESULT__;
const attribution = result.marketingAttribution;
assert.equal(attribution.inbound.marketingContext.utmSource, 'yandex', 'standard utm_source must be normalized');
assert.equal(attribution.inbound.marketingContext.utmMedium, 'cpc', 'standard utm_medium must be normalized');
assert.equal(attribution.inbound.marketingContext.utmCampaign, 'k15_brand', 'standard utm_campaign must be normalized');
assert.equal(attribution.inbound.marketingContext.utmContent, 'brand_ad_01', 'standard utm_content must be normalized');
assert.equal(attribution.inbound.marketingContext.utmTerm, 'жк к15', 'standard utm_term must be normalized');
assert.equal(attribution.inbound.marketingContext.yclid, 'test-click-id', 'yclid must be preserved');
assert.equal(attribution.inbound.marketingContext.formSubmissionId, 'submission-001', 'external form submission id must be preserved');
assert.equal(attribution.first.firstTouch.source, 'yandex', 'first touch must be captured on initial lead');
assert.equal(attribution.later.firstTouch.source, 'yandex', 'first touch must not be overwritten by later sessions');
assert.equal(attribution.later.utmSource, 'direct', 'latest attribution may update without overwriting first touch');
assert.equal(result.phoneDuplicateCheck.sameFormattedNumber, true, 'duplicate phone check must ignore formatting differences');
assert.equal(result.phoneDuplicateCheck.foreignPrefixNotCollapsed, false, 'foreign prefixes must not be collapsed by last-ten-digit matching');
assert.equal(result.phoneDuplicateCheck.sameNationalFormat, true, '10-digit national format must match the Russian 11-digit form');
assert.equal(result.phoneDuplicateCheck.sameEightPrefix, true, '8-prefix Russian format must match the 7-prefix form');
assert.equal(result.phoneDuplicateCheck.differentNumber, false, 'different phone must not be flagged as duplicate');
assert.equal(result.phoneDuplicateCheck.emptyInput, false, 'empty input must not be flagged as duplicate');
assert.equal(result.phoneDuplicateCheck.emptyCollection, false, 'empty client collection must not contain duplicates');
assert.equal(result.storageRecovery.reason, 'unsupported_or_invalid_schema', 'unsupported local schema must be reported');
assert.equal(result.storageRecovery.backupCreated, true, 'unreadable local data must be preserved under a backup key');
assert.equal(result.storageRecovery.fallbackData, 0, 'fallback must not be replaced by unreadable data');
assert.equal(result.storageRecovery.writeReason, 'quota_exceeded', 'write failures must be returned to the caller');
assert.deepEqual(JSON.parse(JSON.stringify(result.leadAssignment.explicit)), { id: 'agent-a', reason: 'explicit_assignment', load: 0, atCapacity: false }, 'valid explicit assignment must override automatic routing and preserve explicit-assignment metadata');
assert.deepEqual(JSON.parse(JSON.stringify(result.leadAssignment.automatic)), { id: 'agent-b', reason: 'lead_routing', load: 0, atCapacity: false }, 'automatic routing must choose the available agent with lower active load');
assert.deepEqual(JSON.parse(JSON.stringify(result.leadAssignment.invalidExplicit)), { id: 'agent-b', explicitAgent: null, reason: 'lead_routing' }, 'manager or otherwise invalid explicit assignee must fall back to automatic routing');
assert.deepEqual(JSON.parse(JSON.stringify(result.leadAssignment.noCandidates)), { id: 'current-user', routeAgent: null }, 'current user remains fallback when no eligible agent exists');
const clientFiltering = Object.fromEntries(Object.entries(result.clientFiltering).map(([key, ids]) => [key, Array.from(ids)]));
assert.deepEqual(clientFiltering.all, ['c1', 'c2', 'c3', 'c4'], 'all filter must preserve client order');
assert.deepEqual(clientFiltering.newOnly, ['c1'], 'new filter must select stage zero');
assert.deepEqual(clientFiltering.showings, ['c2', 'c3'], 'showings filter must select stages four and five');
assert.deepEqual(clientFiltering.stage, ['c4'], 'explicit stage filter must select the requested stage');
assert.deepEqual(clientFiltering.queryByName, ['c3'], 'client query must trim and match case-insensitively by name');
assert.deepEqual(clientFiltering.queryByPhone, ['c2'], 'client query must match phone fragments');
assert.deepEqual(clientFiltering.combined, ['c2'], 'client stage filter and query must combine');
assert.deepEqual(clientFiltering.unknownFilter, ['c1', 'c2', 'c3', 'c4'], 'unknown filters retain existing permissive fallback');
assert.deepEqual(Array.from(result.workQueue.keys), [
  'task-due-early', 'task-due-late', 'task-today-early', 'task-today-late', 'lead-lead-1', 'stalled-stalled-1'
], 'work queue must prioritize overdue, then today tasks by time, then leads and stalled clients');
assert.deepEqual(Array.from(result.workQueue.priorities), [0, 0, 1, 1, 2, 3], 'work queue priority groups must remain stable');
assert.equal(result.workQueue.keys.filter((key) => key === 'task-due-early').length, 1, 'duplicate queue keys must collapse to one item');
assert.equal(result.workQueue.cappedLength, 12, 'work queue must remain capped at 12 items');
assert.equal(result.workQueue.capLastKey, 'task-cap-11', 'work queue cap must preserve sorted input order');
assert.equal(result.externalEventDecision.invalid.disposition, 'invalid', 'invalid external events must be rejected');
assert.equal(result.externalEventDecision.duplicate.disposition, 'duplicate', 'seen external event ids must be deduplicated');
assert.equal(result.externalEventDecision.stale.disposition, 'stale', 'older external event sequence must be marked stale');
assert.equal(result.externalEventDecision.stale.previousExternalEvent.id, 'event-10', 'stale decision must preserve prior ledger event');
assert.equal(result.externalEventDecision.accept.disposition, 'accept', 'newer external event sequence must be accepted');
assert.equal(result.externalEventDecision.accept.orderKey, 'booking:client-1', 'accepted event must use stable source/client order key');
assert.equal(result.externalEventDecision.acceptsEqualSequence.disposition, 'accept', 'equal external event sequence remains accepted for compatibility');
assert.equal(result.workflow.ok, true, 'workflow self-test must pass');
assert.equal(Array.from(result.workflow.results, (x) => x.name).join(','), 'lifecycle,selection_showing,transactions');
assert.ok(result.workflow.results.every((x) => x.ok), 'all workflow scenarios must pass');
assert.equal(result.fullLifecycle.ok, true, 'full lifecycle test must pass');
assert.equal(typeof result.propertyLifecycleApi, 'object', 'property lifecycle API must be exposed');
assert.equal(result.agentCommandRedTeam.failed, 0, `agent command red-team must pass: ${result.agentCommandRedTeam.results.filter((x) => !x.passed).map((x) => x.name).join(', ')}`);
const propertyApi = result.propertyLifecycleApi;
const invalidProperty = propertyApi.normalize({ title: "", complex: "", address: "", price: 0, area: 0, rooms: -1 });
const validProperty = propertyApi.normalize({ title: "Тестовая квартира", complex: "Тестовый ЖК", address: "Воронеж, тестовая, 1", price: "6500000", area: "42.5", rooms: "1", source: "Застройщик" }, null, new Date("2026-10-10T10:00:00.000Z"));
const badLifecycle = propertyApi.transition({ id: "pr-test", lifecycle: "active" }, "deleted");
const existingProperty = propertyApi.normalize({ title: "Изменённая квартира", complex: "Тестовый ЖК", address: "Воронеж, тестовая, 1", price: "6600000", area: "42.5", rooms: "1" }, { id: "pr-existing", createdAt: "2026-01-01T00:00:00.000Z", lifecycle: "active" }, new Date("2026-10-10T11:00:00.000Z"));
assert.equal(invalidProperty.ok, false, 'invalid property data must be rejected');
assert.equal(validProperty.ok, true, 'valid property data must be accepted');
assert.equal(validProperty.property.price, 6500000, 'property price must be normalized to number');
assert.equal(validProperty.property.lifecycle, 'active', 'new property must enter active lifecycle');
assert.equal(badLifecycle.ok, false, 'unknown lifecycle transition must be rejected');
assert.equal(existingProperty.property.id, 'pr-existing', 'editing must preserve property identity');
assert.equal(existingProperty.property.createdAt, '2026-01-01T00:00:00.000Z', 'editing must preserve creation timestamp');
const archived = propertyApi.transition(validProperty.property, 'archived', new Date('2026-10-10T12:00:00.000Z'));
assert.equal(archived.ok, true, 'valid archive transition must pass');
assert.equal(archived.property.lifecycle, 'archived', 'archive transition must change lifecycle');
assert.equal(validProperty.property.lifecycle, 'active', 'lifecycle transition must not mutate original object');
const restored = propertyApi.transition(archived.property, 'active', new Date('2026-10-10T13:00:00.000Z'));
assert.equal(restored.property.lifecycle, 'active', 'archived property must be restorable');
assert.equal(result.fullLifecycle.checks.length, 27, 'full lifecycle test must contain 27 checks');
assert.ok(result.fullLifecycle.checks.every((x) => x.ok), 'all full lifecycle checks must pass');
const repository = window.KEYPrototypeRepositoryV459;
assert.equal(typeof repository, 'object', 'prototype repository API must be exposed');
assert.equal(repository.version, 1, 'repository schema version must be explicit');
assert.equal(repository.key('clients'), 'key_os_prototype:v1:clients', 'repository keys must be namespaced and versioned');
assert.equal(repository.key('unknown'), null, 'unknown collections must be rejected');
const fallback = [{ id: 'fallback-client', name: 'Fallback' }];
assert.deepEqual(repository.read('clients', fallback), fallback, 'missing local data must use fallback seed data');
const savedClients = [{ id: 'client-1', name: 'Test Client' }];
assert.equal(repository.write('clients', savedClients).ok, true, 'valid collection must persist');
assert.deepEqual(JSON.parse(localStorage.getItem('key_os_prototype:v1:clients')).data, savedClients, 'saved envelope must contain collection data');
assert.deepEqual(repository.read('clients', fallback), savedClients, 'persisted collection must hydrate');
assert.equal(repository.write('clients', { id: 'bad' }).reason, 'invalid_collection_data', 'non-array data must be rejected');
assert.equal(repository.write('unknown', []).reason, 'unknown_collection', 'unknown collection writes must be rejected');
localStorage.setItem('key_os_prototype:v1:clients', '{bad-json');
assert.deepEqual(repository.read('clients', fallback), fallback, 'corrupt storage must fall back safely');
assert.equal(repository.remove('clients').ok, true, 'collection removal must succeed');
assert.deepEqual(repository.read('clients', fallback), fallback, 'removed collection must return fallback');

assert.equal(typeof window.KEYSemanticObjectLinkV451, 'undefined', 'deferred V45.1 API must not be active');
assert.equal(typeof window.KEYSemanticObjection, 'undefined', 'internal symbol is not exposed under an undocumented name');
assert.equal(typeof window.KEYSemanticObjectionV452, 'undefined', 'deferred V45.2 API must not be active');
assert.equal(typeof window.KEYSemanticNeedsV453, 'object', 'V45.3 API remains exposed');
assert.equal(typeof window.KEYSemanticNeedsCardV454, 'object', 'V45.4 API remains exposed');
assert.equal(typeof window.KEYSemanticRequirementHistoryV455, 'undefined', 'deferred V45.5 API must not be active');
assert.equal(typeof window.KEYSemanticRequirementDecisionsV456, 'undefined', 'deferred V45.6 API must not be active');
assert.equal(typeof window.KEYAgentCommandLayer, 'object', 'agent command API remains exposed');

assert.equal(typeof window.KEYVoiceInput, 'object', 'shared voice controller must be exposed');
assert.equal(typeof window.KEYVoiceInput.create, 'function', 'shared voice controller factory must be exposed');
assert.equal(typeof window.KEYVoiceActivity, 'undefined', 'V44 auto-structuring must not be active');
console.log('V46.6 minimal runtime smoke: PASS');
console.log('Client phone duplicate detection: 7 assertions passed');
console.log('Lead assignment decisions: 4 scenario groups passed');
console.log('Work queue priority/order/deduplication/cap: 5 assertions passed');
console.log(`Agent command red-team: ${result.agentCommandRedTeam.passed}/${result.agentCommandRedTeam.total}`);
console.log('Object lifecycle validation/transitions: 9 assertions passed');
console.log('Prototype repository: 13 assertions passed');
console.log('Workflow tests: 3/3; full lifecycle checks: 27/27');
console.log(`Release gate: ${result.release.release}, score ${result.release.score}; server persistence, auth, production AI and production QA remain blocked.`);
