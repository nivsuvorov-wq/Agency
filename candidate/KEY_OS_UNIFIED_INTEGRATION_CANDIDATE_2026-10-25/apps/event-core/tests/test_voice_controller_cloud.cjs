'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { releasePath, releaseFileName } = require('./_release_path.cjs');
const jsx = fs.readFileSync(releasePath, 'utf8');
const transpiled = ts.transpileModule(jsx, {
  fileName: releaseFileName, reportDiagnostics: true,
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true }
});
assert.equal((transpiled.diagnostics || []).length, 0, 'active release must transpile before cloud-controller tests');

const React = {
  createElement: (...args) => ({ jsx: args }), Fragment: Symbol('Fragment'),
  useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {}, useRef: current => ({ current }), useMemo: fn => fn()
};
const icons = new Proxy({}, { get: () => () => null });

function makeContext({ cloudEnabled, getUserMedia, SpeechRecognition } = {}) {
  let recorderInstance;
  class FakeMediaRecorder {
    static isTypeSupported(type) { return type === 'audio/webm;codecs=opus'; }
    constructor(stream, options) { this.stream = stream; this.mimeType = options.mimeType; this.state = 'inactive'; recorderInstance = this; }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob(['audio'], { type: this.mimeType }) });
      this.onstop?.();
    }
  }
  const window = {
    KEYVoiceCloudConfig: { enabled: Boolean(cloudEnabled), getAuthHeaders: async () => ({ 'x-test-session': 'test' }) },
    __KEY_CRM_STATE__: { clients: [], tasks: [] },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }
  };
  if (SpeechRecognition) window.SpeechRecognition = SpeechRecognition;
  const context = {
    window, document: {}, console, React, MediaRecorder: FakeMediaRecorder,
    navigator: { mediaDevices: { getUserMedia: getUserMedia || (async () => ({ getTracks: () => [{ stop() {} }] })) } },
    Blob, FormData, fetch: async () => ({ ok: true, status: 200, json: async () => ({ text: 'Клиент хочет квартиру.' }) }),
    require: name => name === 'react' ? Object.assign({ default: React }, React) : name === 'lucide-react' ? icons : (() => { throw new Error(`Unexpected module: ${name}`); })(),
    exports: {}, module: { exports: {} }, Date, Set, Map, WeakMap, Object, Array, String, Number, Boolean, Math, JSON, RegExp, Promise, Intl, URL, URLSearchParams, setTimeout, clearTimeout, setImmediate,
    performance: { now: () => 0 }
  };
  vm.createContext(context);
  vm.runInContext(transpiled.outputText + '\nglobalThis.__VOICE_API__ = window.KEYVoiceInput;', context, { timeout: 20000 });
  return { context, api: context.__VOICE_API__, getRecorder: () => recorderInstance };
}

(async () => {
  // Cloud provider is supported without browser SpeechRecognition.
  const states = []; const transcripts = [];
  const cloud = makeContext({ cloudEnabled: true });
  const controller = cloud.api.create({ onStateChange: state => states.push(state), onTranscript: text => transcripts.push(text) });
  assert.equal(controller.supported, true);
  assert.equal(controller.getState().provider, 'cloud');
  assert.equal(controller.start(), true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(controller.getState().status, 'listening');
  controller.stop();
  assert.equal(controller.getState().status, 'processing');
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(transcripts.includes('Клиент хочет квартиру.'), 'cloud transcript must reach appendFinal/onTranscript');
  assert.ok(states.some(state => state.status === 'processing'));
  assert.equal(controller.getValue(), 'Клиент хочет квартиру.');

  // Controller contract with a stub cloud provider: no SpeechRecognition is required,
  // duplicate start does not create another recorder, transcript flows to appendFinal.
  const stubbed = makeContext({ cloudEnabled: false });
  let recorderCreations = 0;
  let stubOptions;
  stubbed.context.window.KEYVoiceCloud = {
    isEnabled: () => true,
    createRecorder: options => {
      recorderCreations++;
      stubOptions = options;
      return {
        start: () => { options.onStateChange({ status: 'listening' }); return Promise.resolve(true); },
        stop: () => {
          options.onStateChange({ status: 'processing' });
          options.onTranscript('Контакт готов', { final: true });
          options.onStateChange({ status: 'ready' });
          options.onComplete?.();
        }
      };
    }
  };
  const stubController = stubbed.api.create({});
  assert.equal(stubController.supported, true, 'cloud is supported without SpeechRecognition');
  assert.equal(stubController.getState().provider, 'cloud');
  assert.equal(stubController.start(), true);
  assert.equal(stubController.start(), true, 'repeated controller start must not create another recorder');
  assert.equal(recorderCreations, 1);
  stubController.stop();
  assert.equal(stubController.getValue(), 'Контакт готов');

  // Permission failure is surfaced as controller error.
  const failed = makeContext({ cloudEnabled: true, getUserMedia: async () => { throw new Error('permission_denied'); } });
  const failedController = failed.api.create({});
  assert.equal(failedController.start(), true, 'cloud start dispatch remains asynchronous');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(failedController.getState().status, 'error');
  assert.match(failedController.getState().error, /permission_denied/);

  // Disabled cloud mode preserves the legacy browser path.
  let recognition;
  class FakeSpeechRecognition {
    constructor() { recognition = this; }
    start() { this.onstart?.(); }
    stop() { this.onend?.(); }
    emit(text) { this.onresult?.({ resultIndex: 0, results: [{ 0: { transcript: text }, isFinal: true }] }); }
  }
  const browser = makeContext({ cloudEnabled: false, SpeechRecognition: FakeSpeechRecognition });
  const browserController = browser.api.create({});
  assert.equal(browserController.supported, true);
  assert.equal(browserController.getState().provider, 'browser');
  assert.equal(browserController.start(), true);
  recognition.emit('Старый путь работает');
  assert.equal(browserController.getValue(), 'Старый путь работает');
  browserController.stop();
  console.log('Cloud voice controller: PASS (cloud support, transcript, processing, start error, browser fallback)');
})().catch(error => { console.error(error); process.exitCode = 1; });
