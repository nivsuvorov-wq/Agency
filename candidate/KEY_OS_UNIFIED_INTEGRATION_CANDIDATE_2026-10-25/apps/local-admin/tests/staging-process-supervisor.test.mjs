import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createStagingProcessSupervisor } from '../deploy/staging/staging-process-supervisor.mjs';

class FakeChild extends EventEmitter {
  constructor() {
    super();
    this.exitCode = null;
    this.signalCode = null;
    this.kills = [];
  }

  kill(signal) {
    this.kills.push(signal);
    if (this.exitCode !== null || this.signalCode !== null) return false;
    this.signalCode = signal;
    queueMicrotask(() => {
      this.emit('exit', null, signal);
      this.emit('close', null, signal);
    });
    return true;
  }

  crash(code = 1) {
    this.exitCode = code;
    this.emit('exit', code, null);
    queueMicrotask(() => this.emit('close', code, null));
  }
}

const immediateDelay = async () => {};

test('unexpected child exit shuts down sibling processes and raises exit status', async () => {
  let supervisor;
  const exits = [];
  supervisor = createStagingProcessSupervisor({
    setExitCode: code => exits.push(code),
    delayImpl: immediateDelay,
    onUnexpectedExit: (_name, code) => { void supervisor.shutdown(code || 1); }
  });
  const tunnel = supervisor.register('cloudflared', new FakeChild());
  const caddy = supervisor.register('caddy', new FakeChild());

  tunnel.crash(1);
  await supervisor.shutdown(1);

  assert.deepEqual(caddy.kills, ['SIGTERM']);
  assert.equal(supervisor.shuttingDown, true);
  assert.equal(exits.at(-1), 1);
  assert.throws(() => supervisor.assertRunning(), /staging_startup_interrupted/);
});

test('registration after shutdown is rejected and the late child is terminated', async () => {
  const supervisor = createStagingProcessSupervisor({ delayImpl: immediateDelay });
  await supervisor.shutdown(0);
  const lateChild = new FakeChild();

  assert.throws(() => supervisor.register('late-service', lateChild), /staging_startup_interrupted/);
  assert.deepEqual(lateChild.kills, ['SIGTERM']);
});

test('child exit caused by graceful shutdown is not classified as an unexpected failure', async () => {
  let supervisor;
  const exitCodes = [];
  const unexpectedExits = [];
  supervisor = createStagingProcessSupervisor({
    setExitCode: code => exitCodes.push(code),
    delayImpl: immediateDelay,
    onUnexpectedExit: (name, code, signal) => {
      unexpectedExits.push({ name, code, signal });
      void supervisor.shutdown(1);
    }
  });
  const child = supervisor.register('event-core', new FakeChild());

  await supervisor.shutdown(0);

  assert.deepEqual(child.kills, ['SIGTERM']);
  assert.deepEqual(unexpectedExits, []);
  assert.equal(exitCodes.at(-1), 0);
});

test('shutdown is shared across repeated signals and upgrades a prior zero exit code', async () => {
  const exitCodes = [];
  const supervisor = createStagingProcessSupervisor({
    setExitCode: code => exitCodes.push(code),
    delayImpl: immediateDelay
  });

  const first = supervisor.shutdown(0);
  const second = supervisor.shutdown(1);
  assert.equal(first, second);
  await first;
  assert.equal(exitCodes.at(-1), 1);
});

test('shutdown escalates to SIGKILL when a child ignores SIGTERM', async () => {
  const child = new FakeChild();
  child.kill = function (signal) { this.kills.push(signal); return true; };
  const supervisor = createStagingProcessSupervisor({
    delayImpl: immediateDelay,
    terminateTimeoutMs: 1,
    killTimeoutMs: 1
  });
  supervisor.register('stuck-service', child);

  await supervisor.shutdown(1);
  assert.deepEqual(child.kills, ['SIGTERM', 'SIGKILL']);
});
