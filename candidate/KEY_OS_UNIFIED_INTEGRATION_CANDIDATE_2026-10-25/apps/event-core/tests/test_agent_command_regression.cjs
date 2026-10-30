// Regression contract for agent commands. The Event Core owns workflow state.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const { releasePath, releaseFileName } = require('./_release_path.cjs');
const jsx = fs.readFileSync(releasePath, 'utf8');
const transpiled = ts.transpileModule(jsx, {
  fileName: releaseFileName, reportDiagnostics: true,
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
});
assert.equal((transpiled.diagnostics || []).length, 0, 'release must transpile cleanly');
const dummy = () => null;
const icons = new Proxy({}, { get: () => dummy });
const React = {
  createElement: (...args) => ({ jsx: args }), Fragment: Symbol('Fragment'),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {}, useRef: (current) => ({ current }), useMemo: (fn) => fn(),
};
const window = { __KEY_CRM_STATE__: { clients: [], tasks: [] }, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const context = {
  window, document: {}, console, React,
  require: (name) => name === 'react' ? Object.assign({ default: React }, React) : name === 'lucide-react' ? icons : (() => { throw new Error(`Unexpected module: ${name}`) })(),
  exports: {}, module: { exports: {} }, Date, Set, Map, WeakMap, Object, Array, String, Number, Boolean, Math, JSON, RegExp, Promise, Intl, URL, URLSearchParams, setTimeout, clearTimeout,
  performance: { now: () => 0 },
};
vm.createContext(context);
vm.runInContext(`${transpiled.outputText}\nglobalThis.__KEY_TEST__ = { layer: window.KEYAgentCommandLayerV32, execution: window.KEYAgentCommandExecutionV33, redTeam: window.KEYV39RedTeam, legacyLayer: window.KEYAgentCommandLayer };`, context, { timeout: 20000 });
const { layer, execution, redTeam: redTeamApi, legacyLayer } = context.__KEY_TEST__;
const baseClient = () => ({ id: 'regression-client', stageIndex: 2, workflowState: 'active', nextAction: null, stage: 2, state: 'ACTIVE', activeDeal: true });

const stage1 = layer.extract({ text: 'Поставь этап 1', source: 'agent_voice' });
assert.equal(stage1.length, 1, 'Russian stage command must be extracted');
assert.equal(stage1[0].type, 'SET_STAGE');
assert.equal(stage1[0].value, 0, 'spoken stage 1 maps to canonical stageIndex 0');
const stageResult = execution.execute({ text: 'Поставь этап 1', source: 'agent_voice', client: baseClient() });
assert.equal(stageResult.client.stageIndex, 0, 'stage change must update canonical projection');
assert.equal(stageResult.client.stage, 2, 'legacy stage field must not be written as a workflow bypass');
assert.equal(stageResult.commands[0].canonical, true, 'stage command must be represented by a canonical event');

const stateResult = execution.execute({ text: 'Поставь состояние waiting_client', source: 'agent_voice', client: baseClient() });
assert.equal(stateResult.client.workflowState, 'waiting_client', 'state command must update canonical workflowState');
assert.equal(stateResult.client.state, 'ACTIVE', 'legacy state field must not be written');

const nextResult = execution.execute({ text: 'Поставь следующий контакт завтра', source: 'agent_voice', client: baseClient() });
assert.ok(nextResult.client.nextAction && nextResult.client.nextAction.text, 'next action must be projected by Event Core');
assert.equal(nextResult.commands[0].canonical, true, 'next action must use a canonical event');

const closeResult = execution.execute({ text: 'Закрой этого клиента', source: 'agent_voice', client: baseClient() });
assert.equal(closeResult.client.workflowState, 'closed', 'close must use canonical closed state');
assert.equal(closeResult.client.stageIndex, 9, 'close must use canonical lost stage');
assert.equal(closeResult.client.state, 'ACTIVE', 'close must not mutate legacy state');

const quoteResult = execution.execute({ text: 'Клиент сказал: «поставь этап 8»', source: 'agent_voice', client: baseClient() });
assert.equal(quoteResult.commands.length, 0, 'quoted client instruction must not be executed');
const directClientQuote = layer.extract({ text: 'Поставь этап 8', source: 'client' });
assert.equal(directClientQuote.length, 0, 'client-originated text must not be executed');
const legacyResult = legacyLayer.apply(baseClient(), { type: 'set_stage', value: 1 });
assert.equal(legacyResult.stageIndex, 0, 'legacy public API must delegate to Event Core with 1-based stage numbering');
assert.equal(legacyResult.stage, 2, 'legacy public API must not write the legacy stage field');

const redTeam = redTeamApi.run();
assert.equal(redTeam.failed, 0, `all red-team cases must pass: ${redTeam.results.filter((x) => !x.passed).map((x) => x.name).join(', ')}`);
console.log('Agent command regression: PASS');
console.log(`Red-team: ${redTeam.passed}/${redTeam.total}`);
