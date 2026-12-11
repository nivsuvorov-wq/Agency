import net from 'node:net';
import { createHash } from 'node:crypto';

const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_STREAM_BYTES = 50 * 1024 * 1024;

function requiredHost(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 253) {
    throw new TypeError('clamav_host_required');
  }
  return value.trim();
}

function positiveInteger(value, name, max) {
  if (!Number.isInteger(value) || value < 1 || value > max) throw new TypeError('invalid_' + name);
  return value;
}

/**
 * Minimal clamd INSTREAM client. File bytes are streamed directly from private
 * object storage to clamd; they are never written to local disk or logged.
 */
export function createClamAvScanner({ host, port = 3310, timeoutMs = DEFAULT_TIMEOUT_MS, maxConcurrentScans = 2 } = {}) {
  const targetHost = requiredHost(host);
  const targetPort = positiveInteger(port, 'clamav_port', 65535);
  const timeout = positiveInteger(timeoutMs, 'clamav_timeout_ms', 120_000);
  const concurrencyLimit = positiveInteger(maxConcurrentScans, 'clamav_max_concurrent_scans', 16);
  let activeScans = 0;

  return Object.freeze({
    provider: 'clamd',
    async scanStream(source) {
      if (!source || typeof source[Symbol.asyncIterator] !== 'function') {
        throw new TypeError('attachment_stream_required');
      }
      if (activeScans >= concurrencyLimit) throw Object.assign(new Error('clamav_busy'), { status: 503 });
      activeScans += 1;
      try {
      const socket = net.createConnection({ host: targetHost, port: targetPort });
      let response = '';
      let responseResolve;
      let responseReject;
      const responsePromise = new Promise((resolve, reject) => {
        responseResolve = resolve;
        responseReject = reject;
      });
      let settled = false;
      responsePromise.catch(() => {});
      const fail = error => {
        if (settled) return;
        settled = true;
        responseReject(error);
      };
      const deadline = setTimeout(() => {
        const error = new Error('clamav_timeout');
        socket.destroy(error);
        fail(error);
      }, timeout);
      deadline.unref?.();
      socket.setTimeout(timeout, () => {
        const error = new Error('clamav_timeout');
        socket.destroy(error);
        fail(error);
      });
      socket.on('error', error => fail(error));
      socket.on('close', () => { if (!settled) fail(new Error('clamav_connection_closed')); });
      socket.on('data', chunk => {
        response += chunk.toString('utf8');
        if (response.length > 4096) {
          const error = new Error('clamav_invalid_response');
          socket.destroy(error);
          fail(error);
          return;
        }
        if (response.includes('\0') || response.includes('\n')) {
          if (!settled) {
            settled = true;
            responseResolve(response.replace(/[\0\r\n]+$/g, '').trim());
          }
        }
      });

      const waitForDrain = () => new Promise((resolve, reject) => {
        socket.once('drain', resolve);
        socket.once('error', reject);
      });
      const write = async chunk => {
        if (!socket.write(chunk)) await waitForDrain();
      };

      try {
        await new Promise((resolve, reject) => {
          socket.once('connect', resolve);
          socket.once('error', reject);
        });
        await write(Buffer.from('zINSTREAM\0', 'ascii'));

        const hash = createHash('sha256');
        let byteSize = 0;
        for await (const value of source) {
          const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value);
          if (!chunk.length) continue;
          byteSize += chunk.length;
          if (byteSize > MAX_STREAM_BYTES) throw new Error('attachment_stream_too_large');
          hash.update(chunk);
          for (let offset = 0; offset < chunk.length; offset += 64 * 1024) {
            const part = chunk.subarray(offset, Math.min(offset + 64 * 1024, chunk.length));
            const length = Buffer.allocUnsafe(4);
            length.writeUInt32BE(part.length, 0);
            await write(Buffer.concat([length, part]));
          }
        }
        if (byteSize < 1) throw new Error('attachment_stream_empty');
        await write(Buffer.alloc(4));
        const result = await responsePromise;
        clearTimeout(deadline);
        socket.end();

        if (/\bFOUND\b/i.test(result)) {
          return Object.freeze({ result: 'infected', provider: 'clamd', providerRef: result.slice(0, 512), sha256Hex: hash.digest('hex'), byteSize });
        }
        if (!/:\s*OK$/i.test(result)) throw new Error('clamav_scan_failed');
        return Object.freeze({ result: 'clean', provider: 'clamd', providerRef: 'clamd:clean', sha256Hex: hash.digest('hex'), byteSize });
      } catch (error) {
        clearTimeout(deadline);
        socket.destroy();
        if (error?.message === 'attachment_stream_too_large' || error?.message === 'attachment_stream_empty') throw error;
        throw Object.assign(new Error('clamav_unavailable'), { cause: error });
      }
      } finally {
        activeScans -= 1;
      }
    }
  });
}
