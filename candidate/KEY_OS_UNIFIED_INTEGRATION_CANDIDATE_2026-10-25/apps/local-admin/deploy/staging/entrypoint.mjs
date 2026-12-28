import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStagingEnvironments, parseAllowedEmails, resolveQuickTunnelOrigin } from './staging-runtime.mjs';
import { createStagingProcessSupervisor } from './staging-process-supervisor.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const candidateRoot = path.resolve(here, '../../../../');
const localAdminDir = path.join(candidateRoot, 'apps/local-admin');
const eventCoreDir = path.join(candidateRoot, 'apps/event-core/server');
const caddyfile = path.join(here, 'Caddyfile');
let supervisor;
supervisor = createStagingProcessSupervisor({
  onUnexpectedExit(name, code, signal) {
    console.error(name + '_exited:' + (signal || code));
    void supervisor.shutdown(code === 0 ? 1 : (code || 1));
  },
  onUnexpectedError(name, error) {
    console.error(name + '_spawn_failed:' + error.code);
    void supervisor.shutdown(1);
  },
  setExitCode: code => { process.exitCode = code; }
});

function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

function spawnChild(name, command, args, options = {}) {
  supervisor.assertRunning();
  const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], ...options });
  supervisor.register(name, child);
  const forward = stream => stream.on('data', chunk => {
    if (name !== 'cloudflared') process.stdout.write('[' + name + '] ' + chunk.toString());
  });
  forward(child.stdout);
  forward(child.stderr);
  return child;
}

async function waitForTcp(host, port, label, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    supervisor.assertRunning();
    const connected = await new Promise(resolve => {
      const socket = net.createConnection({ host, port });
      socket.setTimeout(500);
      socket.once('connect', () => { socket.destroy(); resolve(true); });
      socket.once('error', () => resolve(false));
      socket.once('timeout', () => { socket.destroy(); resolve(false); });
    });
    if (connected) return;
    supervisor.assertRunning();
    await delay(200);
  }
  throw new Error(label + '_not_ready');
}

function waitForTunnelOrigin(child, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    let output = '';
    let settled = false;
    const finish = (error, origin) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.stdout.off('data', collect);
      child.stderr.off('data', collect);
      if (error) reject(error); else resolve(origin);
    };
    const collect = chunk => {
      output = (output + chunk.toString()).slice(-32768);
      try {
        const origin = resolveQuickTunnelOrigin(output);
        finish(null, origin);
      } catch (error) {
        if (error.message === 'quick_tunnel_origin_ambiguous') finish(error);
      }
    };
    const timer = setTimeout(() => finish(new Error('quick_tunnel_start_timeout')), timeoutMs);
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.once('error', error => finish(new Error('quick_tunnel_spawn_failed:' + (error.code || 'unknown'))));
    child.once('exit', (code, signal) => finish(new Error('quick_tunnel_exited_before_ready:' + (signal || code))));
  });
}

async function waitForEventCoreReadiness(timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    supervisor.assertRunning();
    const ready = await new Promise(resolve => {
      const request = http.get({ hostname: '127.0.0.1', port: 8787, path: '/ready', timeout: 6000 }, response => {
        response.resume();
        response.on('end', () => resolve(response.statusCode === 200));
      });
      request.on('timeout', () => request.destroy(new Error('request_timeout')));
      request.on('error', () => resolve(false));
    });
    if (ready) return;
    supervisor.assertRunning();
    await delay(250);
  }
  throw new Error('event_core_database_schema_not_ready');
}

async function waitForLocalAdminAuthProxy(origin) {
  const publicHost = new URL(origin).host;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    supervisor.assertRunning();
    try {
      const result = await new Promise((resolve, reject) => {
        const request = http.get({
          hostname: '127.0.0.1',
          port: 8080,
          path: '/api/runtime',
          headers: {
            host: publicHost,
            'CF-Connecting-IP': '127.0.0.1',
            'X-Forwarded-For': '203.0.113.99'
          },
          timeout: 1000
        }, response => {
          const chunks = [];
          response.on('data', chunk => chunks.push(chunk));
          response.on('end', () => resolve({ status: response.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
        });
        request.on('timeout', () => request.destroy(new Error('request_timeout')));
        request.on('error', reject);
      });
      const body = JSON.parse(result.body);
      if (result.status === 200 && body.authProxyEnabled === true && body.mode === 'EVENT_CORE_AUTH') return;
    } catch {}
    supervisor.assertRunning();
    await delay(250);
  }
  throw new Error('local_admin_auth_proxy_not_ready');
}

function shutdown(exitCode = 0) {
  return supervisor.shutdown(exitCode);
}

async function main() {
  const allowedEmails = parseAllowedEmails(process.env.KEY_STAGING_ALLOWED_EMAILS);
  // Validate all static credentials, database classification and Event Core policy before opening any public tunnel.
  buildStagingEnvironments(process.env, 'https://preflight.trycloudflare.com');
  const tunnelProcessEnv = {
    PATH: process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
    HOME: process.env.HOME || '/home/node',
    SSL_CERT_FILE: '/etc/ssl/certs/ca-certificates.crt',
    NO_AUTOUPDATE: 'true'
  };
  const caddy = spawnChild('caddy', 'caddy', ['run', '--config', caddyfile, '--adapter', 'caddyfile'], { env: tunnelProcessEnv });
  await waitForTcp('127.0.0.1', 8080, 'caddy');
  supervisor.assertRunning();

  const tunnelArgs = ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:8080', '--loglevel', 'info'];
  for (const email of allowedEmails) tunnelArgs.push('--allowed-mail', email);
  const cloudflared = spawnChild('cloudflared', 'cloudflared', tunnelArgs, { env: tunnelProcessEnv });
  const origin = await waitForTunnelOrigin(cloudflared);
  supervisor.assertRunning();

  const { eventCore, localAdmin } = buildStagingEnvironments(process.env, origin);
  spawnChild('event-core', process.execPath, ['src/server.mjs'], { cwd: eventCoreDir, env: eventCore });
  await waitForEventCoreReadiness();
  supervisor.assertRunning();

  spawnChild('local-admin', process.execPath, ['src/server.mjs'], { cwd: localAdminDir, env: localAdmin });
  await waitForLocalAdminAuthProxy(origin);
  supervisor.assertRunning();

  console.log('Protected synthetic staging is ready at ' + origin);
  console.log('Access is restricted by Cloudflare email PIN and KEY OS employee authentication.');
}

process.on('SIGTERM', () => { void shutdown(0); });
process.on('SIGINT', () => { void shutdown(0); });

main().catch(error => {
  if (supervisor.shuttingDown) return;
  console.error('staging_startup_failed:' + error.message);
  void shutdown(1);
});
