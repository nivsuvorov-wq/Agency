import test from 'node:test';
import assert from 'node:assert/strict';
import { createCiTestReporter } from '../node-test-reporter.mjs';
import { classifyChangedPaths } from '../change-impact.mjs';
import { summarizeWorkflowRun } from '../summarize-workflow-run.mjs';
import { parseReportContent, compareReports, compareRuntimeOverlap, compareReportDirectories, validateReportDirectory } from '../compare-test-reports.mjs';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';

const env = {
  GITHUB_WORKFLOW: 'KEY OS committed source tree CI',
  GITHUB_WORKFLOW_REF: 'owner/repo/.github/workflows/key-os-source-tree-ci.yml@refs/heads/main',
  GITHUB_EVENT_NAME: 'push',
  GITHUB_REF: 'refs/heads/main',
  GITHUB_RUN_ID: '200',
  GITHUB_RUN_ATTEMPT: '1',
  GITHUB_SHA: 'b'.repeat(40),
  CI_SOURCE_SHA: 'a'.repeat(40),
  CI_TESTED_SHA: 'b'.repeat(40),
  GITHUB_JOB: 'baseline',
  CI_JOB_NAME: 'Source integrity, unit tests and build',
  CI_REPORT_SUITE: 'event-core-unit-contract',
  CI_RUNTIME_LABEL: '22.23.4'
};

async function collectReporter(events, overrides = {}) {
  const old = {};
  for (const key of Object.keys(env)) { old[key] = process.env[key]; process.env[key] = env[key]; }
  for (const [key, value] of Object.entries(overrides)) process.env[key] = value;
  try {
    const source = (async function* () { for (const event of events) yield event; })();
    const chunks = [];
    for await (const chunk of createCiTestReporter(source)) chunks.push(chunk);
    return chunks.join('');
  } finally {
    for (const key of Object.keys(env)) {
      if (old[key] === undefined) delete process.env[key];
      else process.env[key] = old[key];
    }
    for (const key of Object.keys(overrides)) if (!(key in env)) delete process.env[key];
  }
}

function report({ runId = '200', sha = 'b'.repeat(40), testedSha = null, suite = 'event-core-unit-contract', runtime = '22.23.4', nodeVersion = 'v22.23.4', eventName = 'push', ref = 'refs/heads/main', failures = [], testFiles = null, counts = null, complete = true, workflowFile = 'key-os-source-tree-ci.yml', jobKey = 'baseline' } = {}) {
  const metadata = {
    workflowName: 'KEY OS committed source tree CI', workflowFile, eventName, ref,
    runId, runAttempt: 1, headSha: sha, testedSha: testedSha ?? sha, jobKey,
    jobName: 'Source integrity, unit tests and build', suite,
    runtimeLabel: runtime, nodeVersion, missing: []
  };
  const records = [{ kind: 'run', schemaVersion: 1, metadata }];
  for (const item of failures) {
    const [file, nestingText, name] = item.split('::');
    const nesting = Number(nestingText);
    const fullName = name;
    const fullNameHash = createHash('sha256').update(fullName, 'utf8').digest('hex');
    records.push({ kind: 'failure', identity: `${file}::${nesting}::${fullNameHash}`, identityMissing: false, file, name, fullName, fullNameHash, nesting, line: 10, column: 1, error: { name: 'AssertionError', message: `failed ${item}`, stack: `at test (${item})` } });
  }
  if (testFiles !== null) {
    for (const file of [...testFiles].sort()) records.push({ kind: 'file', file });
  }
  const testCounts = counts ?? { tests: failures.length, passed: 0, failed: failures.length, cancelled: 0, skipped: 0, todo: 0 };
  records.push({
    kind: 'summary', complete, success: testCounts.failed === 0, counts: testCounts, durationMs: 1,
    failureRecords: failures.length, duplicateIdentities: [], eventIntegrityErrors: [], metadataMissing: [], reason: null,
    ...(testFiles === null ? {} : { fileCount: testFiles.length, fileInventoryComplete: testFiles.length > 0 })
  });
  return records.map(item => JSON.stringify(item)).join('\n') + '\n';
}

function parse(input) { return parseReportContent(input, '<test-fixture>'); }

test('Node reporter emits compact failed-test identities, source location and summary', async () => {
  const cwdFile = path.join(process.cwd(), 'tests', 'sample.test.mjs');
  const events = [
    { type: 'test:start', data: { file: cwdFile, name: 'parent', line: 3, nesting: 0 } },
    { type: 'test:start', data: { file: cwdFile, name: 'child fails', line: 4, nesting: 1 } },
    { type: 'test:start', data: { file: cwdFile, name: 'suite wrapper', line: 2, nesting: 0 } },
    { type: 'test:start', data: { file: cwdFile, name: 'expected todo', line: 8, nesting: 0 } },
    { type: 'test:start', data: { file: cwdFile, name: 'passes', line: 9, nesting: 0 } },
    { type: 'test:pass', data: { file: cwdFile, name: 'passes', line: 9, nesting: 0, details: { type: 'test' } }},
    { type: 'test:fail', data: { file: cwdFile, name: 'child fails', line: 4, column: 2, nesting: 1, details: { type: 'test', error: Object.assign(new Error('token=secret-value user@example.com +7 999 123-45-67'), { name: 'AssertionError' }) } } },
    { type: 'test:fail', data: { file: cwdFile, name: 'parent', line: 3, nesting: 0, details: { type: 'test', error: new Error('1 subtest failed') } } },
    { type: 'test:fail', data: { file: cwdFile, name: 'suite wrapper', line: 2, nesting: 0, details: { type: 'suite', error: new Error('child failure') } } },
    { type: 'test:fail', data: { file: cwdFile, name: 'expected todo', line: 8, nesting: 0, todo: 'known', details: { type: 'test', error: new Error('todo failure') } } },
    { type: 'test:summary', data: { counts: { tests: 4, passed: 1, failed: 2, cancelled: 0, skipped: 0, todo: 1 }, success: false, duration_ms: 12 } }
  ];
  const output = await collectReporter(events, { CI_SOURCE_SHA: 'a'.repeat(40), CI_TESTED_SHA: 'b'.repeat(40) });
  const records = output.trim().split('\n').map(JSON.parse);
  assert.equal(records[0].kind, 'run');
  assert.equal(records[0].metadata.headSha, 'a'.repeat(40));
  assert.equal(records[0].metadata.testedSha, 'b'.repeat(40));
  assert.deepEqual(records.filter(x => x.kind === 'failure').map(x => x.identity), [
    `tests/sample.test.mjs::1::${createHash('sha256').update('parent > child fails').digest('hex')}`, `tests/sample.test.mjs::0::${createHash('sha256').update('parent').digest('hex')}`
  ]);
  const childFailure = records.find(x => x.kind === 'failure' && x.fullName === 'parent > child fails');
  assert.equal(childFailure.error.message.includes('[REDACTED]'), true);
  assert.equal(childFailure.error.message.includes('[EMAIL]'), true);
  assert.equal(childFailure.error.message.includes('[PHONE]'), true);
  const outcomes = records.filter(x => x.kind === 'test');
  assert.deepEqual(outcomes.map(x => x.outcome), ['passed', 'failed', 'failed']);
  assert.ok(outcomes.every(x => !Object.hasOwn(x, 'name') && !Object.hasOwn(x, 'fullName')));
  assert.equal(records.at(-1).testRecords, 3);
  assert.equal(records.at(-1).testOutcomeInventoryComplete, true);
  assert.deepEqual(records.filter(x => x.kind === 'file').map(x => x.file), ['tests/sample.test.mjs']);
  assert.equal(records.at(-1).fileInventoryComplete, true);
  assert.equal(records.at(-1).fileCount, 1);
  assert.equal(records.at(-1).complete, true);
});

test('Node reporter marks missing final summary incomplete', async () => {
  const output = await collectReporter([{ type: 'test:fail', data: { file: path.join(process.cwd(), 'tests', 'x.test.mjs'), name: 'x', nesting: 0, details: { type: 'test', error: new Error('x') } } }]);
  const last = JSON.parse(output.trim().split('\n').at(-1));
  assert.equal(last.complete, false);
  assert.equal(last.reason, 'missing_final_summary');
});

test('pair comparator separates new, persistent and cleared identities', () => {
  const baseline = parse(report({ runId: '100', sha: 'a'.repeat(40), failures: ['a::0::one', 'b::0::two'] }));
  const candidate = parse(report({ runId: '101', sha: 'b'.repeat(40), failures: ['b::0::two', 'c::0::three'] }));
  const result = compareReports(candidate, baseline);
  const id = (file, nesting, name) => `${file}::${nesting}::${createHash('sha256').update(name).digest('hex')}`;
  assert.deepEqual(result.new.map(x => x.identity), [id('c', 0, 'three')]);
  assert.deepEqual(result.persistent, [id('b', 0, 'two')]);
  assert.deepEqual(result.cleared, [id('a', 0, 'one')]);
});

test('empty complete report is distinct from a missing report', () => {
  const empty = parse(report({ runId: '101', sha: 'b'.repeat(40), failures: [] }));
  const baseline = parse(report({ runId: '100', sha: 'a'.repeat(40), failures: [] }));
  assert.deepEqual(compareReports(empty, baseline).new, []);
  assert.throws(() => parseReportContent('', 'missing'), { code: 'report_missing' });
});

test('pair comparator rejects self-comparison and runtime/suite/job mismatches', () => {
  const base = parse(report({ runId: '100', sha: 'a'.repeat(40) }));
  assert.throws(() => compareReports(parse(report({ runId: '100', sha: 'b'.repeat(40) })), base), { code: 'self_comparison' });
  assert.throws(() => compareReports(parse(report({ runId: '101', sha: 'b'.repeat(40), testedSha: 'a'.repeat(40) })), base), { code: 'self_comparison' });
  assert.throws(() => compareReports(parse(report({ runId: '101', sha: 'b'.repeat(40), runtime: '24', nodeVersion: 'v24.1.0' })), base), { code: 'job_identity_mismatch' });
  assert.throws(() => compareReports(parse(report({ runId: '101', sha: 'b'.repeat(40), suite: 'local-admin-unit-contract' })), base), { code: 'job_identity_mismatch' });
  assert.throws(() => compareReports(parse(report({ runId: '101', sha: 'b'.repeat(40), jobKey: 'other' })), base), { code: 'job_identity_mismatch' });
  assert.doesNotThrow(() => compareReports(parse(report({ runId: '101', sha: 'b'.repeat(40), eventName: 'pull_request', ref: 'refs/pull/455/merge' })), base));
});

test('pair comparator conservatively handles Node patch drift without claiming cleared failures', () => {
  const baseline = parse(report({
    runId: '100', sha: 'a'.repeat(40), runtime: '26', nodeVersion: 'v26.15.0',
    failures: ['old::0::old failure', 'shared::0::persistent failure']
  }));
  const candidate = parse(report({
    runId: '101', sha: 'b'.repeat(40), runtime: '26', nodeVersion: 'v26.15.1',
    failures: ['shared::0::persistent failure', 'new::0::new failure']
  }));
  const result = compareReports(candidate, baseline);
  const id = (file, nesting, name) => `${file}::${nesting}::${createHash('sha256').update(name).digest('hex')}`;
  assert.equal(result.status, 'compared_with_patch_drift');
  assert.equal(result.runtimeVersionMatch, false);
  assert.deepEqual(result.new.map(item => item.identity), [id('new', 0, 'new failure')]);
  assert.deepEqual(result.persistent, [id('shared', 0, 'persistent failure')]);
  assert.deepEqual(result.cleared, []);
  assert.deepEqual(result.unverifiedCleared, [id('old', 0, 'old failure')]);
});

test('pair comparator rejects Node minor drift and exact-label patch drift', () => {
  const baseline = parse(report({ runId: '100', sha: 'a'.repeat(40), runtime: '26', nodeVersion: 'v26.15.0' }));
  assert.throws(() => compareReports(
    parse(report({ runId: '101', sha: 'b'.repeat(40), runtime: '26', nodeVersion: 'v26.16.0' })),
    baseline
  ), { code: 'job_identity_mismatch' });
  assert.throws(() => parse(report({
    runId: '101', sha: 'b'.repeat(40), runtime: '22.23.4', nodeVersion: 'v22.23.5'
  })), { code: 'report_runtime_mismatch' });
});

test('report parser validates a complete test-file inventory while accepting legacy reports', () => {
  const withInventory = parse(report({
    testFiles: ['tests/auth.test.mjs', 'tests/crm.test.mjs'],
    counts: { tests: 2, passed: 2, failed: 0, cancelled: 0, skipped: 0, todo: 0 }
  }));
  assert.deepEqual(withInventory.testFiles, ['tests/auth.test.mjs', 'tests/crm.test.mjs']);
  assert.equal(withInventory.fileInventoryComplete, true);
  assert.equal(parse(report()).fileInventoryComplete, false);
  assert.throws(() => parse(report({ testFiles: ['../outside.test.mjs'] })), { code: 'report_file_inventory_invalid' });
  assert.throws(() => parse(report({ testFiles: ['tests/a.test.mjs', 'tests/a.test.mjs'] })), { code: 'report_file_inventory_invalid' });
});

test('report parser validates hashed test outcome inventories and keeps legacy reports readable', () => {
  const file = 'tests/sample.test.mjs';
  const passedName = 'passes';
  const failedName = 'fails';
  const passedHash = createHash('sha256').update(passedName, 'utf8').digest('hex');
  const failedHash = createHash('sha256').update(failedName, 'utf8').digest('hex');
  const passedIdentity = `${file}::0::${passedHash}`;
  const failedIdentity = `${file}::0::${failedHash}`;
  const records = report({
    failures: [`${file}::0::${failedName}`],
    testFiles: [file],
    counts: { tests: 2, passed: 1, failed: 1, cancelled: 0, skipped: 0, todo: 0 }
  }).trim().split('\n').map(JSON.parse);
  records.splice(records.length - 1, 0,
    { kind: 'test', identity: passedIdentity, file, nesting: 0, fullNameHash: passedHash, outcome: 'passed' },
    { kind: 'test', identity: failedIdentity, file, nesting: 0, fullNameHash: failedHash, outcome: 'failed' }
  );
  Object.assign(records.at(-1), {
    testRecords: 2,
    testOutcomeInventoryComplete: true,
    testOutcomeCounts: { passed: 1, failed: 1 }
  });
  const parsed = parse(records.map(item => JSON.stringify(item)).join('\n') + '\n');
  assert.equal(parsed.testOutcomeInventoryComplete, true);
  assert.deepEqual(parsed.testOutcomes.map(item => item.outcome), ['passed', 'failed']);

  const mismatch = structuredClone(records);
  mismatch.at(-1).testRecords = 3;
  assert.throws(() => parse(mismatch.map(item => JSON.stringify(item)).join('\n') + '\n'), { code: 'report_test_outcome_count_mismatch' });

  const duplicate = structuredClone(records);
  duplicate.splice(duplicate.length - 1, 0, { ...duplicate.find(item => item.kind === 'test' && item.outcome === 'passed') });
  duplicate.at(-1).testRecords = 3;
  assert.throws(() => parse(duplicate.map(item => JSON.stringify(item)).join('\n') + '\n'), { code: 'report_test_outcome_ambiguous' });
  assert.equal(parse(report()).testOutcomeInventoryComplete, false);

  const failureMismatch = structuredClone(records);
  const failedOutcome = failureMismatch.find(item => item.kind === 'test' && item.outcome === 'failed');
  failedOutcome.file = 'tests/other.test.mjs';
  failedOutcome.fullNameHash = 'b'.repeat(64);
  failedOutcome.identity = `${failedOutcome.file}::${failedOutcome.nesting}::${failedOutcome.fullNameHash}`;
  assert.throws(() => parse(failureMismatch.map(item => JSON.stringify(item)).join('\n') + '\n'),
    { code: 'report_test_outcome_failure_mismatch' });
});

test('incomplete summaries, count mismatches, cancelled tests and duplicate identities fail closed', () => {
  const base = parse(report({ runId: '100', sha: 'a'.repeat(40) }));
  assert.throws(() => parse(report({ complete: false })), { code: 'report_incomplete' });
  assert.throws(() => parse(report({ failures: ['a::0::x'], counts: { tests: 1, passed: 0, failed: 0, cancelled: 0, skipped: 0, todo: 0 } })), { code: 'report_count_mismatch' });
  assert.throws(() => parse(report({ failures: ['a::0::x'], counts: { tests: 2, passed: 0, failed: 1, cancelled: 1, skipped: 0, todo: 0 } })), { code: 'report_count_mismatch' });
  assert.throws(() => parse(report({ failures: ['a::0::x', 'a::0::x'] })), { code: 'report_identity_ambiguous' });
  assert.throws(() => parse(report({ failures: ['a::0::x'], counts: { tests: 1, passed: 0, failed: 1, cancelled: 0, skipped: 0, todo: 0 } }).replace(/"identity":"a::0::[0-9a-f]{64}"/, '"identity":null')), { code: 'report_identity_missing' });
  assert.throws(() => compareReports(parse(report({ runId: '99', sha: 'b'.repeat(40) })), base), { code: 'run_order_invalid' });
});

test('cross-runtime overlap reports intersection, union and runtime-only identities', () => {
  const reports = [
    parse(report({ runId: '200', sha: 'b'.repeat(40), runtime: '22.23.4', nodeVersion: 'v22.23.4', failures: ['shared::0::x', 'node22::0::a', 'partial::0::p'] })),
    parse(report({ runId: '200', sha: 'b'.repeat(40), runtime: '24', nodeVersion: 'v24.0.0', failures: ['shared::0::x', 'node24::0::b', 'partial::0::p'] })),
    parse(report({ runId: '200', sha: 'b'.repeat(40), runtime: '26', nodeVersion: 'v26.0.0', failures: ['shared::0::x'] }))
  ];
  const result = compareRuntimeOverlap(reports);
  const id = (file, name) => `${file}::0::${createHash('sha256').update(name).digest('hex')}`;
  assert.deepEqual(result.intersection, [id('shared', 'x')]);
  assert.deepEqual(result.union, [id('node22', 'a'), id('node24', 'b'), id('partial', 'p'), id('shared', 'x')]);
  assert.deepEqual(result.runtimeOnly['22.23.4'], [id('node22', 'a')]);
  assert.deepEqual(result.runtimeOnly['24'], [id('node24', 'b')]);
  assert.deepEqual(result.sharedPartial[id('partial', 'p')], ['22.23.4', '24']);
});

test('cross-runtime overlap rejects missing, duplicate and cross-run reports', () => {
  const reports = [
    parse(report({ runId: '200', sha: 'b'.repeat(40), runtime: '22.23.4', nodeVersion: 'v22.23.4' })),
    parse(report({ runId: '200', sha: 'b'.repeat(40), runtime: '24', nodeVersion: 'v24.0.0' })),
    parse(report({ runId: '201', sha: 'c'.repeat(40), runtime: '26', nodeVersion: 'v26.0.0' }))
  ];
  assert.throws(() => compareRuntimeOverlap(reports), { code: 'runtime_group_mismatch' });
  assert.throws(() => compareRuntimeOverlap(reports.slice(0, 2)), { code: 'runtime_group_incomplete' });
});

test('report directories pair by explicit suite/runtime keys and reject missing or duplicate jobs', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keyos-ci-reports-'));
  const candidateDir = path.join(root, 'candidate');
  const baselineDir = path.join(root, 'baseline');
  mkdirSync(candidateDir); mkdirSync(baselineDir);
  const suites = ['local-admin-unit-contract', 'event-core-unit-contract'];
  const runtimes = ['22.23.4', '24', '26'];
  try {
    for (const suite of suites) for (const runtime of runtimes) {
      const major = runtime.split('.')[0];
      const suffix = runtime === '22.23.4' ? '22.23.4' : `${major}.0.0`;
      const candidateArtifactDir = path.join(candidateDir, `ci-test-report-${suite}-${runtime}`);
      const baselineArtifactDir = path.join(baselineDir, `ci-test-report-${suite}-${runtime}`);
      mkdirSync(candidateArtifactDir); mkdirSync(baselineArtifactDir);
      writeFileSync(path.join(candidateArtifactDir, 'report.jsonl'), report({ runId: '200', sha: 'b'.repeat(40), suite, runtime, nodeVersion: `v${suffix}`, eventName: 'pull_request', ref: 'refs/pull/455/merge', failures: [] }));
      writeFileSync(path.join(baselineArtifactDir, 'report.jsonl'), report({ runId: '100', sha: 'a'.repeat(40), suite, runtime, nodeVersion: `v${suffix}`, failures: [] }));
    }
    const result = compareReportDirectories(candidateDir, baselineDir);
    assert.equal(result.pairs.length, 6);
    const validation = validateReportDirectory(candidateDir);
    assert.equal(validation.status, 'validated');
    assert.equal(validation.reports.length, 6);
    assert.equal(validation.crossRuntime.length, 2);
    const cli = spawnSync(process.execPath, [new URL('../compare-test-reports.mjs', import.meta.url).pathname, candidateDir, baselineDir], { encoding: 'utf8' });
    assert.equal(cli.status, 0, cli.stderr);
    assert.equal(JSON.parse(cli.stdout).pairs.length, 6);
    const validateCli = spawnSync(process.execPath, [new URL('../compare-test-reports.mjs', import.meta.url).pathname, 'validate', candidateDir], { encoding: 'utf8' });
    assert.equal(validateCli.status, 0, validateCli.stderr);
    assert.equal(JSON.parse(validateCli.stdout).status, 'validated');
    assert.equal(result.crossRuntimeCandidate.length, 2);
    assert.equal(result.crossRuntimeBaseline.length, 2);
    rmSync(path.join(candidateDir, 'ci-test-report-event-core-unit-contract-26'), { recursive: true, force: true });
    assert.throws(() => compareReportDirectories(candidateDir, baselineDir), { code: 'job_pair_incomplete' });
    assert.throws(() => validateReportDirectory(candidateDir), { code: 'job_pair_incomplete' });
    const duplicateDir = path.join(candidateDir, 'duplicate-artifact');
    mkdirSync(duplicateDir);
    writeFileSync(path.join(duplicateDir, 'duplicate.jsonl'), report({ runId: '200', sha: 'b'.repeat(40), suite: 'event-core-unit-contract', runtime: '24', nodeVersion: 'v24.0.0', eventName: 'pull_request', ref: 'refs/pull/455/merge', failures: [] }));
    assert.throws(() => compareReportDirectories(candidateDir, baselineDir), { code: 'job_pair_ambiguous' });
    assert.throws(() => validateReportDirectory(candidateDir), { code: 'job_pair_ambiguous' });
  } finally { rmSync(root, { recursive: true, force: true }); }
});


test('change impact classifier keeps documentation-only changes at L0', () => {
  const result = classifyChangedPaths(['docs/releases/RC.md', 'README.md']);
  assert.deepEqual(result.tiers, ['L0']);
  assert.equal(result.failClosed, false);
  assert.ok(result.decisions.every(item => item.reason === 'documentation_only'));
});

test('change impact classifier selects database and security tiers conservatively', () => {
  const result = classifyChangedPaths([
    'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/migrations/031_example.sql',
    'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs',
    'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/app.js'
  ]);
  assert.deepEqual(result.tiers, ['L0', 'L1', 'L2', 'L3']);
  assert.equal(result.decisions[0].reason, 'database_schema_or_migration');
  assert.equal(result.decisions[1].reason, 'security_privacy_or_audit_boundary');
  assert.equal(result.decisions[2].reason, 'local_admin_browser_surface');
});

test('network bind, trusted-proxy and BFF entrypoint changes require L3 classification', () => {
  const root = 'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25';
  const result = classifyChangedPaths([
    root + '/apps/event-core/server/src/runtime-safety.mjs',
    root + '/apps/event-core/server/src/server.mjs',
    root + '/apps/local-admin/src/event-core-auth-proxy.mjs',
    root + '/apps/local-admin/src/server.mjs'
  ]);
  assert.deepEqual(result.tiers, ['L0', 'L1', 'L2', 'L3']);
  assert.ok(result.decisions.every(item => item.reason === 'security_privacy_or_audit_boundary'));
  assert.equal(result.failClosed, false);
});

test('login rate-limit enforcement and cleanup paths require L3 security classification', () => {
  const root = 'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25';
  const result = classifyChangedPaths([
    root + '/apps/event-core/server/src/login-rate-limiter.mjs',
    root + '/apps/event-core/server/src/login-rate-limit-cleanup-scheduler.mjs',
    root + '/apps/event-core/server/tests/login-rate-limit-cleanup-scheduler.test.mjs'
  ]);
  assert.deepEqual(result.tiers, ['L0', 'L1', 'L2', 'L3']);
  assert.ok(result.decisions.every(item => item.reason === 'security_privacy_or_audit_boundary'));
  assert.equal(result.failClosed, false);
});

test('change impact classifier fails closed for unknown candidate and invalid paths', () => {
  const result = classifyChangedPaths([
    'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/unmapped/file.bin',
    '../outside/repository'
  ]);
  assert.deepEqual(result.tiers, ['L0', 'L1', 'L2', 'L3']);
  assert.equal(result.failClosed, true);
  assert.ok(result.decisions.every(item => item.reason.endsWith('fail_closed')));
});

test('change impact classifier does not mistake application tests for documentation', () => {
  const result = classifyChangedPaths([
    'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/tests/lead-scope-repository.test.mjs'
  ]);
  assert.deepEqual(result.tiers, ['L0', 'L1', 'L2']);
  assert.equal(result.decisions[0].reason, 'application_runtime_or_contract');
});


test('workflow run summary reports only failed and unfinished jobs', () => {
  const result = summarizeWorkflowRun({
    id: 321,
    name: 'KEY OS CI',
    status: 'completed',
    conclusion: 'failure',
    headSha: 'a'.repeat(40),
    jobs: [
      { name: 'unit', status: 'completed', conclusion: 'failure', steps: [{ name: 'unit tests', conclusion: 'failure' }] },
      { name: 'postgres', status: 'completed', conclusion: 'success', steps: [] },
      { name: 'queued security check', status: 'queued', conclusion: null, steps: [] },
      { name: 'optional', status: 'completed', conclusion: 'skipped', steps: [] }
    ]
  });
  assert.deepEqual(result.counts, { total: 4, successful: 1, skipped: 1, neutral: 0, failed: 1, unfinished: 1 });
  assert.equal(result.failedJobs[0].name, 'unit');
  assert.deepEqual(result.failedJobs[0].failedSteps, ['unit tests']);
  assert.equal(result.unfinishedJobs[0].name, 'queued security check');
  assert.equal(JSON.stringify(result).includes('logs_url'), false);
});

test('workflow run summary treats unknown and conclusion-less completed jobs as unfinished', () => {
  const result = summarizeWorkflowRun({
    jobs: [
      { name: 'unknown status', status: 'mystery', conclusion: null },
      { name: 'missing conclusion', status: 'completed', conclusion: null },
      { name: 'unknown conclusion', status: 'completed', conclusion: 'future_state' }
    ]
  });
  assert.equal(result.counts.unfinished, 3);
  assert.equal(result.counts.failed, 0);
});

test('workflow run summary rejects malformed input', () => {
  assert.throws(() => summarizeWorkflowRun(null), /must be an object/);
  assert.throws(() => summarizeWorkflowRun({ jobs: {} }), /jobs must be an array/);
});


test('workflow run summary separates neutral terminal jobs from unfinished jobs', () => {
  const result = summarizeWorkflowRun({
    jobs: [
      { name: 'neutral', status: 'completed', conclusion: 'neutral', steps: [] },
      { name: 'still running', status: 'in_progress', conclusion: 'failure', steps: [{ name: 'test step', conclusion: 'failure' }] }
    ]
  });
  assert.deepEqual(result.counts, { total: 2, successful: 0, skipped: 0, neutral: 1, failed: 0, unfinished: 1 });
  assert.equal(result.failedJobs.length, 0);
});
