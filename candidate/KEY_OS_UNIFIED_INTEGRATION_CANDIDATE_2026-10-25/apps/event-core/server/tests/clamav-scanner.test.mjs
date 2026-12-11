import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { createHash } from 'node:crypto';
import { createClamAvScanner } from '../src/clamav-scanner.mjs';

async function serverFor(reply) {
  const server = net.createServer(socket => {
    let input = Buffer.alloc(0);
    socket.on('data', chunk => {
      input = Buffer.concat([input, chunk]);
      const marker = input.indexOf(Buffer.from('zINSTREAM\0'));
      if (marker < 0) return;
      let offset = marker + 10;
      while (offset + 4 <= input.length) {
        const size = input.readUInt32BE(offset);
        offset += 4;
        if (size === 0) {
          socket.end(reply);
          return;
        }
        if (offset + size > input.length) return;
        offset += size;
      }
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { server, port: server.address().port };
}

test('ClamAV INSTREAM returns clean verdict and server-computed SHA-256', async () => {
  const { server, port } = await serverFor('stream: OK\0');
  try {
    const bytes = Buffer.from('%PDF-1.7 sample contract');
    const result = await createClamAvScanner({ host: '127.0.0.1', port }).scanStream((async function*(){ yield bytes.subarray(0, 5); yield bytes.subarray(5); })());
    assert.equal(result.result, 'clean');
    assert.equal(result.provider, 'clamd');
    assert.equal(result.byteSize, bytes.length);
    assert.equal(result.sha256Hex, createHash('sha256').update(bytes).digest('hex'));
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('ClamAV INSTREAM marks infected content unavailable', async () => {
  const { server, port } = await serverFor('stream: Eicar-Test-Signature FOUND\0');
  try {
    const result = await createClamAvScanner({ host: '127.0.0.1', port }).scanStream((async function*(){ yield Buffer.from('test'); })());
    assert.equal(result.result, 'infected');
    assert.match(result.providerRef, /Eicar-Test-Signature/);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('ClamAV scanner rejects empty streams and invalid configuration', async () => {
  assert.throws(() => createClamAvScanner({ host: '' }), /clamav_host_required/);
  const { server, port } = await serverFor('stream: OK\0');
  try {
    await assert.rejects(createClamAvScanner({ host: '127.0.0.1', port }).scanStream((async function*(){})()), /attachment_stream_empty/);
  } finally { await new Promise(resolve => server.close(resolve)); }
});


test('ClamAV scanner bounds concurrent streams and fails excess requests closed', async () => {
  const { server, port } = await serverFor('stream: OK\\0');
  try {
    const scanner = createClamAvScanner({ host: '127.0.0.1', port, maxConcurrentScans: 1 });
    const first = scanner.scanStream((async function*(){ yield Buffer.from('first'); })());
    await assert.rejects(
      scanner.scanStream((async function*(){ yield Buffer.from('second'); })()),
      error => error?.status === 503 && error?.message === 'clamav_busy'
    );
    const result = await first;
    assert.equal(result.result, 'clean');
  } finally { await new Promise(resolve => server.close(resolve)); }
});
