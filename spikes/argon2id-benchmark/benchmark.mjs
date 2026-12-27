import { performance } from 'node:perf_hooks';
import { release as osKernelRelease } from 'node:os';
import { createArgon2idAdapter } from '../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/argon2id-adapter.mjs';

// Reference candidate only. These values are explicit in the current auth-config
// fixture but have not been approved for any production deployment.
const parameters = Object.freeze({
  memoryCostKiB: 65536,
  timeCost: 3,
  parallelism: 2,
  hashLength: 32,
  saltLength: 16
});
const password = 'KEY-OS-synthetic-argon2-benchmark-only';
const warmupCount = 2;
const sequentialSamples = 8;
const concurrentBatchCount = 3;
const concurrencyLevels = [1, 2, 4, 8, 10];

function percentile(values, percentileValue) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(percentileValue * sorted.length) - 1)];
}

function summarize(values) {
  return {
    samples: values.length,
    p50Ms: Number(percentile(values, 0.50).toFixed(2)),
    p95Ms: Number(percentile(values, 0.95).toFixed(2)),
    minMs: Number(Math.min(...values).toFixed(2)),
    maxMs: Number(Math.max(...values).toFixed(2))
  };
}

async function measure(operation) {
  const start = performance.now();
  await operation();
  return performance.now() - start;
}

const adapter = createArgon2idAdapter(parameters);
let peakRssBytes = process.memoryUsage().rss;
const sampleRss = () => {
  peakRssBytes = Math.max(peakRssBytes, process.memoryUsage().rss);
};
const rssSampler = setInterval(sampleRss, 10);
const cpuStart = process.cpuUsage();
const wallStart = performance.now();

try {
  for (let i = 0; i < warmupCount; i++) await adapter.hashPassword(password);
  const encoded = await adapter.hashPassword(password);
  for (let i = 0; i < warmupCount; i++) await adapter.verifyPassword(encoded, password);

  const hashTimes = [];
  for (let i = 0; i < sequentialSamples; i++) {
    hashTimes.push(await measure(() => adapter.hashPassword(password)));
  }

  const verifyTimes = [];
  for (let i = 0; i < sequentialSamples; i++) {
    verifyTimes.push(await measure(() => adapter.verifyPassword(encoded, password)));
  }

  const concurrentVerify = [];
  for (const concurrency of concurrencyLevels) {
    const batchTimes = [];
    for (let batch = 0; batch < concurrentBatchCount; batch++) {
      const elapsedMs = await measure(() => Promise.all(
        Array.from({ length: concurrency }, () => adapter.verifyPassword(encoded, password))
      ));
      batchTimes.push(elapsedMs);
      sampleRss();
    }
    concurrentVerify.push({
      concurrency,
      batches: batchTimes.length,
      batchP50Ms: Number(percentile(batchTimes, 0.50).toFixed(2)),
      batchP95Ms: Number(percentile(batchTimes, 0.95).toFixed(2)),
      throughputP50OpsPerSecond: Number((concurrency * 1000 / percentile(batchTimes, 0.50)).toFixed(2))
    });
  }

  sampleRss();
  const cpu = process.cpuUsage(cpuStart);
  const wallMs = performance.now() - wallStart;
  const output = {
    classification: 'REFERENCE_ONLY_NOT_PRODUCTION_APPROVED',
    runtime: {
      node: process.version,
      platform: process.platform,
      architecture: process.arch,
      osKernelRelease: osKernelRelease()
    },
    parameters,
    workload: {
      warmupCount,
      sequentialSamples,
      concurrencyLevels,
      concurrentBatchCount,
      operations: 'synthetic hash and verify only; no account or customer data'
    },
    measurements: {
      hash: summarize(hashTimes),
      verify: summarize(verifyTimes),
      concurrentVerify,
      peakRssMiB: Number((peakRssBytes / 1024 / 1024).toFixed(1)),
      cpuUserMs: Number((cpu.user / 1000).toFixed(2)),
      cpuSystemMs: Number((cpu.system / 1000).toFixed(2)),
      totalWallMs: Number(wallMs.toFixed(2))
    }
  };
  process.stdout.write(JSON.stringify(output, null, 2) + '\n');
} finally {
  clearInterval(rssSampler);
}
