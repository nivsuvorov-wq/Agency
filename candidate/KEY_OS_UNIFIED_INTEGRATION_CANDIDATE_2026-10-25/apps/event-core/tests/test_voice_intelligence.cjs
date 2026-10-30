'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const { releasePath, releaseFileName } = require('./_release_path.cjs');
const file = releasePath;
const jsx = fs.readFileSync(file, 'utf8');
const transpiled = ts.transpileModule(jsx, {
  fileName: path.basename(file), reportDiagnostics: true,
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true }
});
assert.equal((transpiled.diagnostics || []).length, 0, 'voice intelligence candidate must transpile cleanly');
const React = { createElement: (...args) => ({ jsx: args }), Fragment: Symbol('Fragment'), useState: x => [typeof x === 'function' ? x() : x, () => {}], useEffect: () => {}, useRef: x => ({ current: x }), useMemo: fn => fn() };
let recognitionInstance;
class FakeSpeechRecognition { constructor() { recognitionInstance = this; } start() { this.onstart?.(); } stop() { this.onend?.(); } emit(text, isFinal = true) { this.onresult?.({ resultIndex: 0, results: [{ 0: { transcript: text }, isFinal }] }); } }
const window = { SpeechRecognition: FakeSpeechRecognition, __KEY_CRM_STATE__: { clients: [], tasks: [] }, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const context = { window, document: {}, console, React, require: name => name === 'react' ? Object.assign({ default: React }, React) : name === 'lucide-react' ? new Proxy({}, { get: () => (() => null) }) : (() => { throw new Error(`Unexpected module: ${name}`); })(), exports: {}, module: { exports: {} }, Date, Set, Map, WeakMap, Object, Array, String, Number, Boolean, Math, JSON, RegExp, Promise, Intl, URL, URLSearchParams, setTimeout, clearTimeout, performance: { now: () => 0 } };
vm.createContext(context);
vm.runInContext(`${transpiled.outputText}\nglobalThis.__VOICE_API__ = window.KEYVoiceIntelligence; globalThis.__VOICE_UI__ = window.KEYClientVoice;`, context, { timeout: 20000 });
const api = context.__VOICE_API__;
assert.ok(api, 'voice intelligence API should be registered');
const command = api.interpret({ text: 'Поставь следующий контакт завтра' });
assert.equal(command.intent.type, 'agent_command');
assert.equal(command.safety.eventCoreMutation, false);
const note = api.interpret({ text: 'Клиент выбирает трехкомнатную квартиру до 10 миллионов рублей, школа рядом, парковка не нужна' });
assert.equal(note.intent.type, 'client_interaction_note');
assert.ok(note.facts.budgetMax, 'budget should be extracted');
assert.ok(note.signals.length > 0, 'need signals should be extracted');
assert.equal(note.safety.workflowTransition, false);
const correction = api.interpret({ text: 'Клиент хочет двушку до 8 миллионов, нет, точнее, трешку до 10 миллионов' });
assert.equal(correction.correction.detected, true);
assert.equal(correction.needsReview, true, 'self-correction must be flagged for review');
const ui = context.__VOICE_UI__;
const seen = [];
const composer = ui.create({ onInput: value => seen.push(value) });
assert.equal(composer.getButtonState().state, 'IDLE');
assert.equal(composer.getButtonState().disabled, false, 'supported browser should enable microphone');
assert.equal(composer.toggleVoice(), true);
assert.equal(composer.getButtonState().state, 'LISTENING');
recognitionInstance.emit('Клиент хочет квартиру рядом со школой');
assert.equal(composer.getText(), 'Клиент хочет квартиру рядом со школой', 'final transcript must reach the composer exactly once');
assert.ok(seen.includes('Клиент хочет квартиру рядом со школой'), 'transcript must reach the UI callback');
composer.stopVoice();
assert.equal(composer.getButtonState().state, 'READY');
(async () => {
  const result = await context.window.KEYVoiceInput.execute({
    text: 'Клиент хочет двушку до 8 миллионов, нет, точнее, трешку до 10 миллионов',
    client: { id: 'review-test-client', name: 'Test', needs: {} },
    source: 'agent_voice'
  });
  assert.equal(result.voiceInterpretation.needsReview, true, 'execution result must carry review flag');
  assert.equal(result.semanticNeedsDeferred, true, 'ambiguous semantic updates must be deferred');
  assert.equal(result.clientNeedsUpdated, false, 'ambiguous speech must not silently update client needs');
  console.log('Voice intelligence: PASS (intent, facts, corrections, review flags, semantic update deferral, composer transcript/state integration)');
})().catch(error => { console.error(error); process.exitCode = 1; });
