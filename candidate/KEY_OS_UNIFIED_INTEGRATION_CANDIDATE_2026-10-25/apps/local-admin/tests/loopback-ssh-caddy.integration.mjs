import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';
import { readFile } from 'node:fs/promises';

const caddyfile = await readFile(new URL('./fixtures/Caddyfile.loopback-ssh', import.meta.url), 'utf8');
assert.match(caddyfile, /bind\\s+127\\.0\\.0\\.1/, 'test edge must bind only to loopback');
assert.match(caddyfile, /tls\\s+internal/, 'test edge must use a local TLS certificate');
assert.match(caddyfile, /reverse_proxy\\s+127\\.0\\.0\\.1:4173/, 'test edge must proxy only to loopback Local Admin');
assert.match(caddyfile, /header_up\\s+X-Forwarded-For\\s+\\{http\\.request\\.remote\\.host\\}/,
  'test edge must replace all inbound XFF values with its immediate peer address');

const upstreamRequests = [];
const upstream = http.createServer((request, response) => {
  upstreamRequests.push({ rawHeaders: request.rawHeaders, headers: request.headers });
  response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  response.end(JSON.stringify(upstreamRequests.at(-1)));
});

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function request(headers = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: '127.0.0.1',
      port: 8443,
      path: '/',
      method: 'GET',
      servername: 'localhost',
      rejectUnauthorized: false,
      agent: false,
      headers: { host: 'localhost:8443', ...headers }
    }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({
        status: response.statusCode,
        body: Buffer.concat(chunks).toString('utf8')
      }));
    });
    req.setTimeout(1500, () => req.destroy(new Error('caddy_request_timeout')));
    req.once('error', reject);
    req.end();
  });
}

async function waitForCaddy(timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = 'no response';
  while (Date.now() < deadline) {
    try {
      const response = await request();
      if (response.status === 200) return;
      lastError = 'HTTP ' + response.status;
    } catch (error) {
      lastError = error?.message || String(error);
    }
    await delay(100);
  }
  throw new Error('loopback_caddy_not_ready:' + lastError);
}

function forwardedXff(rawHeaders) {
  const values = [];
  for (let index = 0; index < rawHeaders.length; index += 2) {
    if (String(rawHeaders[index]).toLowerCase() === 'x-forwarded-for') {
      values.push(rawHeaders[index + 1]);
    }
  }
  return values;
}

try {
  await listen(upstream, 4173);
  await waitForCaddy();
  upstreamRequests.length = 0;

  const response = await request({
    'X-Forwarded-For': ['203.0.113.99', '203.0.113.100'],
    'CF-Connecting-IP': '198.51.100.42',
    'X-Real-IP': '203.0.113.101',
    'Forwarded': 'for=203.0.113.102',
    'True-Client-IP': '203.0.113.103',
    'X-Client-IP': '203.0.113.104',
    'X-Forwarded-Proto': 'http',
    'X-Forwarded-Host': 'attacker.invalid'
  });
  assert.equal(response.status, 200);
  const forwarded = JSON.parse(response.body);
  assert.deepEqual(forwardedXff(forwarded.rawHeaders), ['127.0.0.1'],
    'Local Admin must receive exactly one canonical XFF containing the loopback SSH peer');
  assert.equal(forwarded.headers.host, 'localhost:8443', 'the exact HTTPS host must pass through unchanged');
  for (const name of ['cf-connecting-ip', 'x-real-ip', 'forwarded', 'true-client-ip', 'x-client-ip']) {
    assert.equal(forwarded.headers[name], undefined, name + ' must not reach Local Admin');
  }
  assert.notEqual(forwarded.headers['x-forwarded-proto'], 'http',
    'client-supplied X-Forwarded-Proto must not override the HTTPS edge');
  assert.notEqual(forwarded.headers['x-forwarded-host'], 'attacker.invalid',
    'client-supplied X-Forwarded-Host must not override the exact host');

  const duplicate = await request({
    'X-Forwarded-For': ['192.0.2.10', '192.0.2.11'],
    'X-Real-IP': '192.0.2.12'
  });
  assert.equal(duplicate.status, 200);
  assert.deepEqual(forwardedXff(JSON.parse(duplicate.body).rawHeaders), ['127.0.0.1'],
    'duplicate or forged inbound XFF values must be replaced, not appended');

  console.log('PASS: loopback SSH Caddy edge terminates TLS and replaces spoofed client-IP headers with one trusted loopback peer');
} finally {
  upstream.closeAllConnections?.();
  await new Promise(resolve => upstream.close(resolve));
}
