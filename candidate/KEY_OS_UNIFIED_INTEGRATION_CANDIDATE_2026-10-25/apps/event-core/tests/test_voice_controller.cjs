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
assert.equal((transpiled.diagnostics || []).length, 0, 'minimal candidate must transpile cleanly');
let recognitionInstance;
class FakeSpeechRecognition {
  constructor() { recognitionInstance = this; }
  start() { this.onstart?.(); }
  stop() { this.onend?.(); }
  emit(text, isFinal = true) {
    this.onresult?.({ resultIndex: 0, results: [{ 0: { transcript: text }, isFinal }] });
  }
}
const dummy = () => null;
const React = {
  createElement: (...args) => ({ jsx: args }), Fragment: Symbol('Fragment'),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {}, useRef: (current) => ({ current }), useMemo: (fn) => fn(),
};
const window = { SpeechRecognition: FakeSpeechRecognition, __KEY_CRM_STATE__: { clients: [], tasks: [] }, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const context = {
  window, document: {}, console, React,
  require: (name) => name === 'react' ? Object.assign({ default: React }, React) : name === 'lucide-react' ? new Proxy({}, { get: () => dummy }) : (() => { throw new Error(`Unexpected module: ${name}`) })(),
  exports: {}, module: { exports: {} }, Date, Set, Map, WeakMap, Object, Array, String, Number, Boolean, Math, JSON, RegExp, Promise, Intl, URL, URLSearchParams, setTimeout, clearTimeout,
  performance: { now: () => 0 },
};
vm.createContext(context);
vm.runInContext(`${transpiled.outputText}\nglobalThis.__VOICE_TEST__ = window.KEYVoiceInput.create({ language: 'ru-RU', continuous: false, interimResults: true, onTranscript: (text) => { globalThis.__TRANSCRIPT__ = text; }, onStateChange: (state) => { globalThis.__VOICE_STATE__ = state.status; } });`, context, { timeout: 20000 });
const controller = context.__VOICE_TEST__;
assert.equal(controller.supported, true);
assert.equal(controller.start(), true);
assert.equal(context.__VOICE_STATE__, 'listening');
recognitionInstance.emit('Клиент выбирает двухкомнатную квартиру');
assert.equal(context.__TRANSCRIPT__, 'Клиент выбирает двухкомнатную квартиру');
controller.stop();
assert.equal(context.__VOICE_STATE__, 'ready');
console.log('Shared voice controller: PASS (start, transcript, stop)');
