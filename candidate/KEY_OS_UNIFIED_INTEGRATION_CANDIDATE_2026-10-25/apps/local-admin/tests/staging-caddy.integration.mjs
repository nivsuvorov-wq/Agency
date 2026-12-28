import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';

const upstreamRequests = [];
const upstream = http.createServer((request, response) => {
  upstreamRequests.push({
    rawHeaders: request.rawHeaders,
    headers: request.headers
  });
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(JSON.stringify(upstreamRequests.at(-1)));
});

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
}

function waitForCaddy(timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.createConnection({ host: '127.0.0.1', port: 8080 });
      socket.once('connect', () => { socket.destroy(); resolve(); });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() >= deadline) reject(new Error('caddy_not_ready'));
        else setTimeout(attempt, 100);
      });
    };
    attempt();
  });
}

function request(headers) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port: 8080,
      path: '/',
      method: 'GET',
      headers: { host: 'staging-test.trycloudflare.com', ...headers }
    }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({
        status: response.statusCode,
        body: Buffer.concat(chunks).toString('utf8')
      }));
    });
    req.once('error', reject);
    req.end();
  });
}

try {
  await listen(upstream, 4173);
  await waitForCaddy();

  const missing = await request({ 'X-Forwarded-For': '203.0.113.99' });
  assert.equal(missing.status, 403, 'missing Cloudflare client identity must be rejected');
  assert.equal(upstreamRequests.length, 0, 'missing identity must not reach Local Admin');

  const response = await request({
    'CF-Connecting-IP': '198.51.100.42',
    'X-Forwarded-For': ['203.0.113.99', '203.0.113.100'],
    'X-Real-IP': '203.0.113.101',
    'Forwarded': 'for=203.0.113.102',
    'True-Client-IP': '203.0.113.103',
    'X-Client-IP': '203.0.113.104'
  });
  assert.equal(response.status, 200);
  const forwarded = JSON.parse(response.body);
  const xffValues = [];
  for (let index = 0; index < forwarded.rawHeaders.length; index += 2) {
    if (forwarded.rawHeaders[index].toLowerCase() === 'x-forwarded-for') {
      xffValues.push(forwarded.rawHeaders[index + 1]);
    }
  }
  assert.equal(forwarded.headers.host, 'staging-test.trycloudflare.com', 'public Quick Tunnel Host must pass through Caddy unchanged');
  assert.deepEqual(xffValues, ['198.51.100.42'], 'upstream must receive one canonical CF-derived XFF value');
  for (const name of ['cf-connecting-ip', 'x-real-ip', 'forwarded', 'true-client-ip', 'x-client-ip']) {
    assert.equal(forwarded.headers[name], undefined, name + ' must not reach Local Admin');
  }

  const duplicateCloudflareIdentity = await request({
    'CF-Connecting-IP': ['198.51.100.42', '198.51.100.43'],
    'X-Forwarded-For': '203.0.113.99'
  });
  assert.equal(duplicateCloudflareIdentity.status, 200);
  const duplicateForwarded = JSON.parse(duplicateCloudflareIdentity.body).headers['x-forwarded-for'];
  assert.equal(typeof duplicateForwarded, 'string');
  assert.match(duplicateForwarded, /,/,
    'repeated CF-Connecting-IP values must remain visibly non-canonical so Local Admin rejects them');

  console.log('PASS: Caddy rejects missing CF identity, overwrites forged XFF and preserves duplicate CF identity as invalid chain');
} finally {
  await new Promise(resolve => upstream.close(resolve));
}
