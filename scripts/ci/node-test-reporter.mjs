import path from 'node:path';
import { createHash } from 'node:crypto';

const REQUIRED_METADATA = [
  'workflowName', 'workflowFile', 'eventName', 'ref', 'runId', 'runAttempt',
  'headSha', 'testedSha', 'jobKey', 'jobName', 'suite', 'runtimeLabel', 'nodeVersion'
];

function relativeTestFile(file) {
  if (typeof file !== 'string' || file.length === 0) return null;
  const cwd = path.resolve(process.cwd());
  const absolute = path.resolve(file);
  const relative = path.relative(cwd, absolute).split(path.sep).join('/');
  if (!relative || relative === '..' || relative.startsWith('../') || path.isAbsolute(relative)) return null;
  return relative;
}

function redact(value, maxLength) {
  return String(value ?? '')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\b(password|passwd|token|secret|authorization|cookie|api[-_]?key)\s*[:=]\s*("[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1=[REDACTED]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[EMAIL]')
    .replace(/\+?\d[\d\s().-]{7,}\d/g, '[PHONE]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[JWT]')
    .slice(0, maxLength);
}

function errorSummary(error) {
  if (!error || typeof error !== 'object') return { name: null, message: null, stack: null };
  return {
    name: typeof error.name === 'string' ? redact(error.name, 120) : null,
    message: typeof error.message === 'string' ? redact(error.message, 1200) : null,
    stack: typeof error.stack === 'string' ? redact(error.stack, 5000) : null
  };
}

function readMetadata(env = process.env, nodeVersion = process.version) {
  const workflowRef = env.GITHUB_WORKFLOW_REF ?? '';
  const workflowPath = workflowRef.includes('/.github/workflows/')
    ? workflowRef.split('/.github/workflows/').at(-1).split('@')[0]
    : null;
  const metadata = {
    workflowName: env.GITHUB_WORKFLOW || null,
    workflowFile: workflowPath,
    eventName: env.GITHUB_EVENT_NAME || null,
    ref: env.GITHUB_REF || null,
    runId: env.GITHUB_RUN_ID || null,
    runAttempt: env.GITHUB_RUN_ATTEMPT ? Number(env.GITHUB_RUN_ATTEMPT) : null,
    headSha: env.CI_SOURCE_SHA || env.GITHUB_SHA || null,
    testedSha: env.CI_TESTED_SHA || env.GITHUB_SHA || null,
    jobKey: env.GITHUB_JOB || null,
    jobName: env.CI_JOB_NAME || null,
    suite: env.CI_REPORT_SUITE || null,
    runtimeLabel: env.CI_RUNTIME_LABEL || null,
    nodeVersion
  };
  const missing = REQUIRED_METADATA.filter(key => {
    const value = metadata[key];
    return value === null || value === undefined || value === '' || (key === 'runAttempt' && !Number.isInteger(value));
  });
  return { ...metadata, missing };
}

function eventKey(file, data) {
  if (!file || typeof data?.name !== 'string' || !Number.isInteger(data.line) || !Number.isInteger(data.nesting)) return null;
  return `${file}\u0000${data.line}\u0000${data.nesting}\u0000${data.name}`;
}

export async function* createCiTestReporter(source, options = {}) {
  const metadata = readMetadata(options.env ?? process.env, options.nodeVersion ?? process.version);
  const failures = [];
  const testOutcomes = [];
  const filesSeen = new Set();
  const eventIntegrityErrors = [];
  const stacksByFile = new Map();
  const pathsByEventKey = new Map();
  let finalSummary = null;
  yield `${JSON.stringify({ kind: 'run', schemaVersion: 1, metadata })}\n`;

  for await (const event of source) {
    if (event?.type === 'test:start') {
      const data = event.data ?? {};
      const file = relativeTestFile(data.file);
      const name = typeof data.name === 'string' && data.name.trim() ? data.name : null;
      const nesting = Number.isInteger(data.nesting) && data.nesting >= 0 ? data.nesting : null;
      const key = eventKey(file, data);
      if (!file || name === null || nesting === null || !key) {
        eventIntegrityErrors.push('invalid_test_start');
        continue;
      }
      filesSeen.add(file);
      const stack = stacksByFile.get(file) ?? [];
      stack.length = nesting;
      stack[nesting] = name;
      stacksByFile.set(file, stack);
      const fullName = stack.slice(0, nesting + 1).every(part => typeof part === 'string')
        ? stack.slice(0, nesting + 1).join(' > ')
        : null;
      if (fullName === null) eventIntegrityErrors.push('missing_test_ancestor');
      const queue = pathsByEventKey.get(key) ?? [];
      queue.push(fullName);
      pathsByEventKey.set(key, queue);
      continue;
    }

    if (event?.type === 'test:pass' || event?.type === 'test:fail') {
      const data = event.data ?? {};
      const file = relativeTestFile(data.file);
      const key = eventKey(file, data);
      const queue = key ? pathsByEventKey.get(key) : null;
      const fullName = queue?.length ? queue.shift() : null;
      if (key && queue?.length === 0) pathsByEventKey.delete(key);
      if (fullName === null) eventIntegrityErrors.push('test_result_without_start');

      const details = data.details ?? {};
      if (details.type === 'suite' || data.skip || data.todo) continue;
      const name = typeof data.name === 'string' && data.name.trim() ? data.name : null;
      const nesting = Number.isInteger(data.nesting) && data.nesting >= 0 ? data.nesting : null;
      const fullNameHash = fullName === null ? null : createHash('sha256').update(fullName, 'utf8').digest('hex');
      const identity = file && fullNameHash !== null && nesting !== null
        ? `${file}::${nesting}::${fullNameHash}`
        : null;
      if (identity === null) {
        eventIntegrityErrors.push('test_identity_missing');
      } else {
        const outcome = {
          kind: 'test',
          identity,
          file,
          nesting,
          fullNameHash,
          outcome: event.type === 'test:pass' ? 'passed' : 'failed'
        };
        testOutcomes.push(outcome);
        yield `${JSON.stringify(outcome)}\n`;
      }
      if (event.type !== 'test:fail') continue;

      const failure = {
        kind: 'failure',
        identity,
        identityMissing: identity === null,
        file,
        name: name === null ? null : redact(name, 500),
        fullName: fullName === null ? null : redact(fullName, 1000),
        fullNameHash,
        nesting,
        line: Number.isInteger(data.line) ? data.line : null,
        column: Number.isInteger(data.column) ? data.column : null,
        error: errorSummary(details.error)
      };
      failures.push(failure);
      yield `${JSON.stringify(failure)}\n`;
      continue;
    }

    if (event?.type === 'test:summary' && !event.data?.file) {
      const data = event.data ?? {};
      finalSummary = {
        complete: true,
        success: data.success === true,
        counts: data.counts ?? null,
        durationMs: Number.isFinite(data.duration_ms) ? data.duration_ms : null
      };
    }
  }

  const duplicateIdentities = failures
    .filter(item => item.identity !== null)
    .map(item => item.identity)
    .filter((identity, index, values) => values.indexOf(identity) !== index);
  const duplicateTestIdentities = testOutcomes
    .map(item => item.identity)
    .filter((identity, index, values) => values.indexOf(identity) !== index);
  if ([...pathsByEventKey.values()].some(queue => queue.length > 0)) eventIntegrityErrors.push('test_start_without_result');
  const counts = finalSummary?.counts;
  const countConsistent = Boolean(counts && Number.isInteger(counts.failed) && counts.failed === failures.length &&
    Number.isInteger(counts.tests) && Number.isInteger(counts.passed) &&
    Number.isInteger(counts.cancelled) && Number.isInteger(counts.skipped) && Number.isInteger(counts.todo) &&
    counts.tests === counts.passed + counts.failed + counts.cancelled + counts.skipped + counts.todo);
  const testOutcomeCounts = {
    passed: testOutcomes.filter(item => item.outcome === 'passed').length,
    failed: testOutcomes.filter(item => item.outcome === 'failed').length
  };
  const testOutcomeInventoryComplete = Boolean(counts && testOutcomes.length === counts.passed + counts.failed &&
    testOutcomeCounts.passed === counts.passed && testOutcomeCounts.failed === counts.failed &&
    duplicateTestIdentities.length === 0 && eventIntegrityErrors.length === 0);
  for (const file of [...filesSeen].sort()) yield `${JSON.stringify({ kind: 'file', file })}\n`;

  const summary = {
    kind: 'summary',
    fileCount: filesSeen.size,
    fileInventoryComplete: filesSeen.size > 0,
    testRecords: testOutcomes.length,
    testOutcomeInventoryComplete,
    testOutcomeCounts,
    complete: Boolean(finalSummary && filesSeen.size > 0 && metadata.missing.length === 0 && eventIntegrityErrors.length === 0 &&
      failures.every(item => item.identity !== null) && duplicateIdentities.length === 0 &&
      duplicateTestIdentities.length === 0 && testOutcomeInventoryComplete &&
      countConsistent && counts.cancelled === 0 &&
      (finalSummary.success ? counts.failed === 0 : counts.failed > 0)),
    success: finalSummary?.success ?? null,
    counts: finalSummary?.counts ?? null,
    durationMs: finalSummary?.durationMs ?? null,
    failureRecords: failures.length,
    duplicateIdentities: [...new Set(duplicateIdentities)],
    duplicateTestIdentities: [...new Set(duplicateTestIdentities)],
    eventIntegrityErrors: [...new Set(eventIntegrityErrors)],
    metadataMissing: metadata.missing,
    reason: finalSummary ? null : 'missing_final_summary'
  };
  yield `${JSON.stringify(summary)}\n`;
}

export default createCiTestReporter;
