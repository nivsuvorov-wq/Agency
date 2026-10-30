'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const { releasePath, releaseFileName } = require('./_release_path.cjs');

const root = path.join(__dirname, '..');
const sourcePath = path.join(root, 'core', 'KEY_OS_Core_Base.jsx');
const source = fs.readFileSync(sourcePath, 'utf8');
const release = fs.readFileSync(releasePath, 'utf8');

// Characterization checks for the current createClient implementation. These are
// intentionally narrow: they protect the behavior before any extraction/refactor.
const createClientStart = source.indexOf('  function createClient(data) {');
const createClientEnd = source.indexOf('\n  function signDoc', createClientStart);
assert.ok(createClientStart >= 0 && createClientEnd > createClientStart, 'createClient implementation must be locatable');
const createClient = source.slice(createClientStart, createClientEnd);

assert.match(createClient, /const nextAction = data\.nextAction\?\.text\s*\?\s*data\.nextAction\s*:\s*\{ text: "Позвонить клиенту", date: defaultLeadDate, time: defaultLeadTime, type: "call" \}/,
  'a lead without a supplied next action must receive a default call action');
assert.match(createClient, /const task = keyBuildPrototypeLeadFirstTask\(\{/,
  'createClient must delegate first-task projection to the pure helper');
assert.match(createClient, /client: newClient,\s*nextAction: newClient\.nextAction,\s*finalTime,\s*finalDate,\s*todayIso,\s*assignedAgent,\s*finalLeadContext,\s*isShowing,\s*taskId: "t" \+ Date\.now\(\),/,
  'createClient must pass the client, assigned owner, chosen time/date, SLA context and existing ID strategy');
assert.match(createClient, /setTasks\(\(prev\) => \[task, \.\.\.prev\]\);\s*recordKEYEvent\(KEY_EVENT_TYPES\.TASK_CREATED/,
  'task persistence and event recording must remain in their original lifecycle order');
assert.match(createClient, /const conflict = findSlotConflict\(tasks, todayIso, timeToMinutes\(timeValue\), 60, null, true\)/,
  'showing creation must check the requested slot for conflicts');
assert.match(createClient, /finalizeCreateClient\(time, pickedDate \|\| todayIso\);\s*setSlotConflict\(null\);/,
  'resolving a conflict must use the selected time and selected date');
assert.match(createClient, /return \{ ok: true, queued: true \}/,
  'conflicted showing creation must defer client/task creation until a slot is picked');
assert.match(createClient, /finalizeCreateClient\(timeValue\);\s*return \{ ok: true, queued: false \}/,
  'non-conflicting lead creation must complete immediately');

// Exercise the actual schedule functions from the assembled release bundle.
const transpiled = ts.transpileModule(release, {
  fileName: releaseFileName,
  reportDiagnostics: true,
  compilerOptions: {
    jsx: ts.JsxEmit.React,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  },
});
assert.equal((transpiled.diagnostics || []).length, 0, 'release must transpile before schedule regression tests');
const runtimeSource = `${transpiled.outputText}\n;globalThis.__SCHEDULE_TEST__ = { findSlotConflict, findFreeSlots, buildConflictSheetInfo, timeToMinutes, keyBuildPrototypeLeadFirstTask };`;
const dummyIcon = function DummyIcon() { return null; };
const icons = new Proxy({}, { get: () => dummyIcon });
const React = {
  createElement: (...args) => ({ jsx: args }), Fragment: Symbol('Fragment'),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {}, useRef: (current) => ({ current }), useMemo: (fn) => fn(),
};
const storage = new Map();
const localStorage = {
  getItem: (key) => storage.has(key) ? storage.get(key) : null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};
const window = { __KEY_CRM_STATE__: { clients: [], tasks: [] }, localStorage };
const context = {
  window, document: {}, console, React,
  require: (name) => {
    if (name === 'react') return Object.assign({ default: React }, React);
    if (name === 'lucide-react') return icons;
    throw new Error(`Unexpected module: ${name}`);
  },
  exports: {}, module: { exports: {} }, Date, Set, Map, WeakMap, Object, Array, String, Number,
  Boolean, Math, JSON, RegExp, Promise, Intl, URL, URLSearchParams, setTimeout, clearTimeout,
  performance: { now: () => 0 },
};
vm.createContext(context);
vm.runInContext(runtimeSource, context, { timeout: 20000, filename: 'KEY_OS_V46_5.schedule-regression.cjs' });
const schedule = context.__SCHEDULE_TEST__;
const date = '2026-10-20';
const client = { id: 'client-101', name: 'Тестовый клиент', phone: '+7 900 123-45-67' };
const assignedAgent = { id: 'agent-7', name: 'Агент Тестов' };
const leadContext = { slaDueAt: '2026-10-20T10:15:00.000Z' };
const showingTask = schedule.keyBuildPrototypeLeadFirstTask({
  client, nextAction: { text: 'Показ объекта' }, finalTime: '12:30', finalDate: date,
  todayIso: '2026-10-19', assignedAgent, finalLeadContext: leadContext,
  isShowing: true, taskId: 'task-showing-1',
});
assert.deepEqual(JSON.parse(JSON.stringify(showingTask)), {
  id: 'task-showing-1', title: 'Показ объекта', property: 'Тестовый клиент', time: '12:30',
  clientId: 'client-101', ownerId: 'agent-7', endTime: '13:30', day: date, date,
  kind: 'showing', clientName: 'Тестовый клиент', priority: 'high', assignee: 'Агент Тестов',
  done: false, overdue: false, desc: 'Первый контакт создан Lead Engine после поступления лида.',
  leadSlaDueAt: leadContext.slaDueAt, leadEngine: true,
}, 'showing first task must preserve its complete shape, client/owner linkage, one-hour duration and SLA metadata');
const callTaskProjection = schedule.keyBuildPrototypeLeadFirstTask({
  client, nextAction: { text: 'Позвонить клиенту' }, finalTime: '09:15', finalDate: '2026-10-19',
  todayIso: '2026-10-19', assignedAgent, finalLeadContext: leadContext,
  isShowing: false, taskId: 'task-call-1',
});
assert.deepEqual(JSON.parse(JSON.stringify(callTaskProjection)), {
  id: 'task-call-1', title: 'Позвонить клиенту', property: 'Тестовый клиент', time: '09:15',
  clientId: 'client-101', ownerId: 'agent-7', day: 'today', date: '2026-10-19',
  clientName: 'Тестовый клиент', contactName: 'Тестовый клиент', contactPhone: '+7 900 123-45-67',
  priority: 'high', assignee: 'Агент Тестов', done: false, overdue: false,
  desc: 'Первый контакт создан Lead Engine после поступления лида.',
  leadSlaDueAt: leadContext.slaDueAt, leadEngine: true,
}, "default call task must preserve contact details and use today alias for today's date");
assert.equal(schedule.keyBuildPrototypeLeadFirstTask({ client, nextAction: null, assignedAgent }), null,
  'missing next action must not produce a task projection');
const existingShowing = {
  id: 'existing-showing', title: 'Показ объекта А', time: '12:00', endTime: '13:00',
  date, day: date, kind: 'showing', done: false,
};
const overlapping = schedule.findSlotConflict([existingShowing], date, 12 * 60 + 30, 60, null, true);
assert.equal(overlapping?.type, 'overlap', 'an overlapping showing must be blocked');
assert.equal(overlapping?.task?.id, 'existing-showing', 'conflict result must identify the conflicting task');

const bufferConflict = schedule.findSlotConflict([existingShowing], date, 14 * 60, 60, null, true);
assert.equal(bufferConflict?.type, 'buffer', 'a showing inside the two-hour travel buffer must be blocked');

const freeSlots = schedule.findFreeSlots([existingShowing], date, 60, null, true, 6);
assert.ok(freeSlots.length > 0, 'conflict handling must offer alternative free slots when available');
for (const slot of freeSlots) {
  const start = schedule.timeToMinutes(slot);
  assert.equal(schedule.findSlotConflict([existingShowing], date, start, 60, null, true), null,
    `suggested slot ${slot} must not overlap or violate showing buffer`);
}

const callTask = { id: 'call-1', title: 'Позвонить клиенту', time: '12:00', date, day: date, done: false };
assert.equal(schedule.findSlotConflict([callTask], date, 12 * 60, 60, null, true), null,
  'call tasks must not block a showing slot');
const doneShowing = { ...existingShowing, id: 'done-showing', done: true };
assert.equal(schedule.findSlotConflict([doneShowing], date, 12 * 60, 60, null, true), null,
  'completed tasks must not block a slot');

const sheet = schedule.buildConflictSheetInfo([existingShowing], overlapping, date, 60, null, true, () => {});
assert.equal(sheet.date, date, 'conflict sheet must preserve the selected date');
assert.equal(sheet.durationMin, 60, 'conflict sheet must preserve the showing duration');
assert.equal(sheet.isShowing, true, 'conflict sheet must preserve showing semantics');
assert.ok(Array.isArray(sheet.freeSlots) && sheet.freeSlots.length > 0, 'conflict sheet must expose free-slot options');
assert.match(sheet.message, /показ/, 'conflict sheet must explain that a showing occupies the slot');

console.log('Lead first-task creation projection: 5 assertions passed');
console.log('Showing conflict and free-slot regression: 12 assertions passed');
