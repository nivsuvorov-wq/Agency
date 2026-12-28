import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStagingEnvironments, parseAllowedEmails, resolveQuickTunnelOrigin, waitForStagingReadiness } from './staging-runtime.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const candidateRoot = path.resolve(here, '../../../../');
const localAdminDir = path.join(candidateRoot, 'apps/local-admin');
const eventCoreDir = path.join(candidateRoot, 'apps/event-core/server');
const caddyfile = path.join(here, 'Caddyfile');
const children = new Set();
let shuttingDown = false;

function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

function spawnChild(name, command, args, options = {}) {
  const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], ...options });
  children.add(child);
  const forward = stream => stream.on('data', chunk => {
    if (name !== 'cloudflared') process.stdout.write('[' + name + '] ' + chunk.toString());
  });
  forward(child.stdout);
  forward(child.stderr);
  child.on('exit', (code, signal) => {
    children.delete(child);
    if (!shuttingDown) {
      console.error(name + '_exited:' + (signal || code));
      void shutdown(code === 0 ? 1 : (code || 1));
    }
  });
  child.on('error', error => {
    console.error(name + '_spawn_failed:' + error.code);
    void shutdown(1);
  });
  return child;
}

async function waitForTcp(host, port, label, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const connected = await new Promise(resolve => {
      const socket = net.createConnection({ host, port });
      socket.setTimeout(500);
      socket.once('connect', () => { socket.destroy(); resolve(true); });
      socket.once('error', () => resolve(false));
      socket.once('timeout', () => { socket.destroy(); resolve(false); });
    });
    if (connected) return;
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
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    const timer = setTimeout(() => finish(new Error('quick_tunnel_start_timeout')), timeoutMs);
    child.once('exit', (code, signal) => finish(new Error('quick_tunnel_exited_before_ready:' + (signal || code))));
  });
}

async function requestThroughCaddy({ path, origin, headers = {}, timeoutMs = 1000 }) {
  const publicHost = new URL(origin).host;
  return new Promise((resolve, reject) => {
    const request = http.get({
      hostname: '127.0.0.1',
      port: 8080,
      path,
      headers: {
        host: publicHost,
        'CF-Connecting-IP': '127.0.0.1',
        'X-Forwarded-For': '203.0.113.99',
        ...headers
      },
      timeout: timeoutMs
    }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => {
        let body;
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
        catch { reject(new Error('staging_readiness_invalid_response')); return; }
        resolve({ statusCode: response.statusCode, body });
      });
    });
    request.on('timeout', () => request.destroy(new Error('staging_readiness_request_timeout')));
    request.on('error', reject);
  });
}

async function waitForLocalAdminAuthProxy(origin) {
  await waitForStagingReadiness({ origin, requestImpl: requestThroughCaddy });
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  const active = [...children];
  for (const child of active) {
    try { child.kill('SIGTERM'); } catch {}
  }
  await Promise.race([Promise.all(active.map(child => new Promise(resolve => child.once('exit', resolve)))), delay(5000)]);
  for (const child of children) {
    try { child.kill('SIGKILL'); } catch {}
  }
  process.exitCode = exitCode;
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

  const tunnelArgs = ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:8080', '--loglevel', 'info'];
  for (const email of allowedEmails) tunnelArgs.push('--allowed-mail', email);
  const cloudflared = spawnChild('cloudflared', 'cloudflared', tunnelArgs, { env: tunnelProcessEnv });
  const origin = await waitForTunnelOrigin(cloudflared);

  const { eventCore, localAdmin } = buildStagingEnvironments(process.env, origin);
  spawnChild('event-core', process.execPath, ['src/server.mjs'], { cwd: eventCoreDir, env: eventCore });
  await waitForTcp('127.0.0.1', 8787, 'event_core');

  spawnChild('local-admin', process.execPath, ['src/server.mjs'], { cwd: localAdminDir, env: localAdmin });
  await waitForLocalAdminAuthProxy(origin);

  console.log('Protected synthetic staging is ready at ' + origin);
  console.log('Access is restricted by Cloudflare email PIN and KEY OS employee authentication.');
}

process.on('SIGTERM', () => { void shutdown(0); });
process.on('SIGINT', () => { void shutdown(0); });

main().catch(error => {
  console.error('staging_startup_failed:' + error.message);
  void shutdown(1);
});
