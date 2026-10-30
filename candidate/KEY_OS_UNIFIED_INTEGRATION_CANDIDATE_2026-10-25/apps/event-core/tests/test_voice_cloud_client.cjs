'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'semantic', '06_voice_cloud_client_v46_8.js'), 'utf8');

function harness(mode = 'normal') {
  let live = 0;
  let opened = 0;
  const resolvers = [];
  let recorderInstance;
  const makeStream = () => {
    opened++;
    live++;
    let stopped = false;
    return { getTracks: () => [{ stop() { if (!stopped) { stopped = true; live--; } } }] };
  };
  class FakeMediaRecorder {
    static isTypeSupported(type) { return type === 'audio/webm;codecs=opus'; }
    constructor(stream, options) {
      if (mode === 'ctor-throws') throw new Error('NotSupportedError');
      this.stream = stream;
      this.state = 'inactive';
      this.mimeType = options.mimeType;
      recorderInstance = this;
    }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob(['fake-audio'], { type: this.mimeType }) });
      this.onstop?.();
    }
  }
  const getUserMedia = () => {
    if (mode === 'ctor-throws') return Promise.resolve(makeStream());
    if (mode === 'normal') return Promise.resolve(makeStream());
    return new Promise(resolve => resolvers.push(() => resolve(makeStream())));
  };
  const window = { KEYVoiceCloudConfig: { enabled: true, endpoint: '/api/voice/transcribe', getAuthHeaders: async () => ({ 'x-test-session': 'session' }) } };
  const context = {
    window, navigator: { mediaDevices: { getUserMedia } }, MediaRecorder: FakeMediaRecorder, Blob, FormData,
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ text: 'Клиент хочет квартиру.' }) }),
    console, Promise, String, Boolean, Error, setImmediate
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  return { window, resolvers, live: () => live, opened: () => opened, recorder: () => recorderInstance };
}

const tick = () => new Promise(resolve => setImmediate(resolve));

(async () => {
  const normal = harness('normal');
  const states = []; const transcripts = [];
  const client = normal.window.KEYVoiceCloud.createRecorder({ onStateChange: state => states.push(state.status), onTranscript: text => transcripts.push(text) });
  assert.equal(normal.window.KEYVoiceCloud.isEnabled(), true);
  await client.start();
  assert.equal(normal.recorder().state, 'recording');
  client.stop();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(states.includes('listening'));
  assert.ok(states.includes('processing'));
  assert.equal(transcripts[0], 'Клиент хочет квартиру.');
  assert.equal(normal.live(), 0, 'microphone tracks must be released after transcription');

  // A) MediaRecorder constructor throws after permission: every track must be stopped.
  const constructorFailure = harness('ctor-throws');
  const broken = constructorFailure.window.KEYVoiceCloud.createRecorder({});
  await assert.rejects(broken.start(), /NotSupportedError/);
  assert.equal(constructorFailure.live(), 0, 'constructor failure must not leak microphone tracks');

  // B) stop() while permission is pending cancels the pending start and releases the late stream.
  const cancelled = harness('prompt');
  const cancelledRecorder = cancelled.window.KEYVoiceCloud.createRecorder({});
  const pendingStart = cancelledRecorder.start();
  cancelledRecorder.stop();
  await tick();
  assert.equal(cancelled.resolvers.length, 1);
  cancelled.resolvers.forEach(resolve => resolve());
  assert.equal(await pendingStart, false);
  assert.equal(cancelled.live(), 0, 'cancelled permission request must release its stream');
  assert.equal(cancelledRecorder.getState().status, 'idle');

  // C) rapid duplicate starts share one pending promise and open one stream only.
  const duplicate = harness('prompt');
  const duplicateRecorder = duplicate.window.KEYVoiceCloud.createRecorder({});
  const firstStart = duplicateRecorder.start();
  const secondStart = duplicateRecorder.start();
  assert.equal(firstStart, secondStart, 'concurrent starts must return the same promise');
  await tick();
  assert.equal(duplicate.resolvers.length, 1);
  duplicate.resolvers.forEach(resolve => resolve());
  await Promise.all([firstStart, secondStart]);
  assert.equal(duplicate.opened(), 1, 'only one microphone stream may be opened');
  duplicateRecorder.stop();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(duplicate.live(), 0, 'one stop must release the only opened stream');

  console.log('Cloud voice client: PASS (recording, transcript, cleanup, constructor failure, pending cancellation, duplicate start)');
})().catch(error => { console.error(error); process.exitCode = 1; });
