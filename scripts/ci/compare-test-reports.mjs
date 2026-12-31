import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const REQUIRED_METADATA = [
  'workflowName', 'workflowFile', 'eventName', 'ref', 'runId', 'runAttempt',
  'headSha', 'testedSha', 'jobKey', 'jobName', 'suite', 'runtimeLabel', 'nodeVersion'
];

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function parseJsonLines(content, source = '<memory>') {
  if (typeof content !== 'string' || content.trim() === '') fail('report_missing', `${source}: report is empty or missing`);
  const records = [];
  for (const [index, line] of content.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    try { records.push(JSON.parse(line)); }
    catch { fail('report_parse_error', `${source}: invalid JSON on line ${index + 1}`); }
  }
  return records;
}

export function parseReportContent(content, source = '<memory>') {
  const records = parseJsonLines(content, source);
  if (records.some(record => !['run', 'failure', 'test', 'file', 'summary'].includes(record?.kind))) fail('report_schema_invalid', `${source}: unknown report record kind`);
  const runs = records.filter(record => record?.kind === 'run');
  const summaries = records.filter(record => record?.kind === 'summary');
  const failures = records.filter(record => record?.kind === 'failure');
  const testOutcomes = records.filter(record => record?.kind === 'test');
  const fileRecords = records.filter(record => record?.kind === 'file');
  if (runs.length !== 1 || summaries.length !== 1 || records[0]?.kind !== 'run' || records.at(-1)?.kind !== 'summary') {
    fail('report_incomplete', `${source}: expected exactly one first run record and one final summary record`);
  }
  const metadata = runs[0].metadata;
  if (runs[0].schemaVersion !== 1 || !metadata || typeof metadata !== 'object') {
    fail('report_schema_invalid', `${source}: unsupported report schema`);
  }
  const missing = REQUIRED_METADATA.filter(key => {
    const value = metadata[key];
    return value === null || value === undefined || value === '' || (key === 'runAttempt' && !Number.isInteger(value));
  });
  if (missing.length || !Array.isArray(metadata.missing) || metadata.missing.length !== 0 || metadata.runAttempt < 1) fail('report_metadata_incomplete', `${source}: missing or invalid metadata ${missing.join(', ')}`);
  const summary = summaries[0];
  if (summary.complete !== true || typeof summary.success !== 'boolean' || !Array.isArray(summary.eventIntegrityErrors) || summary.eventIntegrityErrors.length !== 0 || !Array.isArray(summary.metadataMissing) || summary.metadataMissing.length !== 0 || !summary.counts || !Number.isInteger(summary.counts.failed) ||
      !Number.isInteger(summary.counts.tests) || !Number.isInteger(summary.counts.passed) ||
      !Number.isInteger(summary.counts.cancelled) || !Number.isInteger(summary.counts.skipped) ||
      !Number.isInteger(summary.counts.todo) ||
      Object.values(summary.counts).some(value => Number.isInteger(value) && value < 0)) {
    fail('report_incomplete', `${source}: final test summary is incomplete`);
  }
  if (summary.counts.cancelled !== 0 || summary.counts.tests !== summary.counts.passed + summary.counts.failed +
      summary.counts.cancelled + summary.counts.skipped + summary.counts.todo ||
      summary.counts.failed !== failures.length || summary.failureRecords !== failures.length ||
      (summary.success === true && summary.counts.failed !== 0) ||
      (summary.success === false && summary.counts.failed === 0)) {
    fail('report_count_mismatch', `${source}: failure identities and final summary counts disagree`);
  }
  const seen = new Set();
  for (const failure of failures) {
    if (typeof failure.identity !== 'string' || failure.identity.length === 0 || failure.identityMissing ||
        typeof failure.file !== 'string' || failure.file.startsWith('/') || failure.file.split('/').includes('..') ||
        typeof failure.name !== 'string' || typeof failure.fullName !== 'string' || !Number.isInteger(failure.nesting) ||
        typeof failure.fullNameHash !== 'string' || !/^[0-9a-f]{64}$/.test(failure.fullNameHash)) {
      fail('report_identity_missing', `${source}: a failed test has no stable identity`);
    }
    const expectedIdentity = `${failure.file}::${failure.nesting}::${failure.fullNameHash}`;
    if (failure.identity !== expectedIdentity) fail('report_identity_invalid', `${source}: failed-test identity does not match its file/nesting/name digest`);
    if (seen.has(failure.identity)) fail('report_identity_ambiguous', `${source}: duplicate failed-test identity ${failure.identity}`);
    seen.add(failure.identity);
  }
  const testOutcomeInventoryComplete = summary.testOutcomeInventoryComplete === true;
  if (testOutcomeInventoryComplete) {
    const testSeen = new Set();
    const outcomeCounts = { passed: 0, failed: 0 };
    for (const outcome of testOutcomes) {
      if (!outcome || typeof outcome.identity !== 'string' || typeof outcome.file !== 'string' ||
          outcome.file.length === 0 || outcome.file.startsWith('/') || outcome.file.split('/').includes('..') ||
          !Number.isInteger(outcome.nesting) || outcome.nesting < 0 ||
          typeof outcome.fullNameHash !== 'string' || !/^[0-9a-f]{64}$/.test(outcome.fullNameHash) ||
          !['passed', 'failed'].includes(outcome.outcome)) {
        fail('report_test_outcome_invalid', `${source}: a test outcome has an invalid or incomplete identity`);
      }
      const expectedIdentity = `${outcome.file}::${outcome.nesting}::${outcome.fullNameHash}`;
      if (outcome.identity !== expectedIdentity) fail('report_test_outcome_invalid', `${source}: test outcome identity does not match its file/nesting/name digest`);
      if (testSeen.has(outcome.identity)) fail('report_test_outcome_ambiguous', `${source}: duplicate test outcome identity ${outcome.identity}`);
      testSeen.add(outcome.identity);
      outcomeCounts[outcome.outcome] += 1;
    }
    if (summary.testRecords !== testOutcomes.length || outcomeCounts.passed !== summary.counts.passed ||
        outcomeCounts.failed !== summary.counts.failed || testOutcomes.length !== summary.counts.passed + summary.counts.failed) {
      fail('report_test_outcome_count_mismatch', `${source}: test outcome inventory does not reconcile with summary counts`);
    }
    const failedOutcomeIdentities = new Set(testOutcomes.filter(item => item.outcome === 'failed').map(item => item.identity));
    const failedRecordIdentities = new Set(failures.map(item => item.identity));
    if (failedOutcomeIdentities.size !== failedRecordIdentities.size ||
        [...failedRecordIdentities].some(identity => !failedOutcomeIdentities.has(identity))) {
      fail('report_test_outcome_failure_mismatch', `${source}: failed outcomes do not reconcile with failure records`);
    }
  } else if (testOutcomes.length > 0 || summary.testRecords !== undefined || summary.testOutcomeInventoryComplete === false) {
    fail('report_test_outcome_incomplete', `${source}: test outcome inventory is present but not complete`);
  }
  const testFiles = fileRecords.map(record => record.file);
  const uniqueTestFiles = new Set(testFiles);
  if (fileRecords.some(record => typeof record.file !== 'string' || record.file.length === 0 ||
      record.file.startsWith('/') || record.file.split('/').includes('..')) ||
      uniqueTestFiles.size !== testFiles.length) {
    fail('report_file_inventory_invalid', `${source}: test-file inventory contains an unsafe or duplicate path`);
  }
  if (fileRecords.length > 0) {
    if (summary.fileInventoryComplete !== true || summary.fileCount !== fileRecords.length ||
        failures.some(failure => !uniqueTestFiles.has(failure.file))) {
      fail('report_file_inventory_incomplete', `${source}: test-file inventory does not reconcile with the summary and failures`);
    }
  } else if (summary.fileInventoryComplete === true || (summary.fileCount !== undefined && summary.fileCount !== 0)) {
    fail('report_file_inventory_incomplete', `${source}: summary claims a file inventory that is absent`);
  }
  const versionParts = nodeVersionParts(metadata.nodeVersion);
  const runtimeMajor = /^\\d+/.exec(metadata.runtimeLabel)?.[0];
  if (!runtimeMajor || versionParts.major !== Number(runtimeMajor)) fail('report_runtime_mismatch', `${source}: runtime label does not match process.version`);
  if (/^\\d+\\.\\d+\\.\\d+$/.test(metadata.runtimeLabel) &&
      String(metadata.nodeVersion).replace(/^v/, '') !== metadata.runtimeLabel) {
    fail('report_runtime_mismatch', `${source}: exact runtime label does not match process.version`);
  }
  if (!/^[0-9a-f]{40}$/i.test(metadata.headSha) || !/^[0-9a-f]{40}$/i.test(metadata.testedSha)) fail('report_sha_invalid', `${source}: source head/tested SHA is not a full 40-character SHA`);
  if (!/^\d+$/.test(String(metadata.runId))) fail('report_run_id_invalid', `${source}: run ID is invalid`);
  return { metadata, summary, failures, testOutcomes: testOutcomeInventoryComplete ? testOutcomes : null, testOutcomeInventoryComplete, testFiles: [...uniqueTestFiles].sort(), fileInventoryComplete: fileRecords.length > 0, failureSet: new Set(failures.map(item => item.identity)) };
}

export function parseReportFile(filePath) {
  return parseReportContent(fs.readFileSync(filePath, 'utf8'), filePath);
}

function metadataKey(report) {
  const m = report.metadata;
  // Patch versions are handled separately: identity comparisons remain conservative when only a patch changes.
  return [m.workflowName, m.workflowFile, m.jobKey, m.jobName, m.suite, m.runtimeLabel].join('\u0000');
}

function nodeVersionParts(value) {
  const match = /^v?(\\d+)\\.(\\d+)\\.(\\d+)(?:[-+].*)?$/.exec(String(value ?? ''));
  if (!match) fail('report_runtime_mismatch', 'Node process.version must be a semantic major.minor.patch version');
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

function assertRuntimePair(candidate, baseline) {
  const c = candidate.metadata;
  const b = baseline.metadata;
  const candidateVersion = nodeVersionParts(c.nodeVersion);
  const baselineVersion = nodeVersionParts(b.nodeVersion);
  if (candidateVersion.major !== baselineVersion.major || candidateVersion.minor !== baselineVersion.minor) {
    fail('job_identity_mismatch', 'candidate and baseline Node major/minor versions do not match');
  }
  if (/^\\d+\\.\\d+\\.\\d+$/.test(c.runtimeLabel) &&
      (String(c.nodeVersion).replace(/^v/, '') !== c.runtimeLabel ||
       String(b.nodeVersion).replace(/^v/, '') !== c.runtimeLabel)) {
    fail('job_identity_mismatch', 'an exact-version runtime label requires an exact process.version match');
  }
}

function assertPair(candidate, baseline) {
  const c = candidate.metadata;
  const b = baseline.metadata;
  if (metadataKey(candidate) !== metadataKey(baseline)) fail('job_identity_mismatch', 'candidate and baseline workflow/job/suite/runtime labels do not match');
  assertRuntimePair(candidate, baseline);
  if (c.runId === b.runId || c.testedSha === b.testedSha) fail('self_comparison', 'candidate and baseline must have different run IDs and tested SHAs');
  if (Number(c.runId) <= Number(b.runId)) fail('run_order_invalid', 'candidate run ID must be later than baseline run ID');
}

export function compareReports(candidate, baseline) {
  assertPair(candidate, baseline);
  const runtimeVersionMatch = candidate.metadata.nodeVersion === baseline.metadata.nodeVersion;
  const newFailures = [];
  const persistentFailures = [];
  const absentFromCandidate = [];
  for (const identity of candidate.failureSet) {
    if (baseline.failureSet.has(identity)) persistentFailures.push(identity);
    else newFailures.push(identity);
  }
  for (const identity of baseline.failureSet) {
    if (!candidate.failureSet.has(identity)) absentFromCandidate.push(identity);
  }
  const candidateFailures = new Map(candidate.failures.map(item => [item.identity, item]));
  return {
    status: runtimeVersionMatch ? 'compared' : 'compared_with_patch_drift',
    runtimeVersionMatch,
    runtimeVersionDrift: runtimeVersionMatch ? null : { baseline: baseline.metadata.nodeVersion, candidate: candidate.metadata.nodeVersion },
    identity: {
      workflowName: candidate.metadata.workflowName,
      workflowFile: candidate.metadata.workflowFile,
      eventName: candidate.metadata.eventName,
      ref: candidate.metadata.ref,
      jobKey: candidate.metadata.jobKey,
      jobName: candidate.metadata.jobName,
      suite: candidate.metadata.suite,
      runtimeLabel: candidate.metadata.runtimeLabel,
      nodeVersion: candidate.metadata.nodeVersion,
      baselineNodeVersion: baseline.metadata.nodeVersion,
      candidateNodeVersion: candidate.metadata.nodeVersion
    },
    baseline: { runId: baseline.metadata.runId, headSha: baseline.metadata.headSha, testedSha: baseline.metadata.testedSha, counts: baseline.summary.counts },
    candidate: { runId: candidate.metadata.runId, headSha: candidate.metadata.headSha, testedSha: candidate.metadata.testedSha, counts: candidate.summary.counts },
    new: newFailures.sort().map(identity => candidateFailures.get(identity)),
    persistent: persistentFailures.sort(),
    cleared: runtimeVersionMatch ? absentFromCandidate.sort() : [],
    unverifiedCleared: runtimeVersionMatch ? [] : absentFromCandidate.sort()
  };
}

function sameRunFamily(reports) {
  const first = reports[0].metadata;
  const fields = ['workflowName', 'workflowFile', 'eventName', 'ref', 'runId', 'runAttempt', 'headSha', 'testedSha', 'jobKey', 'jobName', 'suite'];
  for (const report of reports.slice(1)) {
    for (const field of fields) if (report.metadata[field] !== first[field]) fail('runtime_group_mismatch', `cross-runtime reports disagree on ${field}`);
  }
}

export function compareRuntimeOverlap(reports, expectedRuntimeLabels = ['22.23.4', '24', '26']) {
  if (!Array.isArray(reports) || reports.length !== expectedRuntimeLabels.length || reports.length < 2) {
    fail('runtime_group_incomplete', 'cross-runtime comparison requires exactly one complete report per expected runtime');
  }
  sameRunFamily(reports);
  const byRuntime = new Map();
  for (const report of reports) {
    const label = report.metadata.runtimeLabel;
    if (!expectedRuntimeLabels.includes(label) || byRuntime.has(label)) fail('runtime_group_ambiguous', `unexpected or duplicate runtime ${label}`);
    byRuntime.set(label, report);
  }
  if (expectedRuntimeLabels.some(label => !byRuntime.has(label))) fail('runtime_group_incomplete', 'one or more expected runtime reports are missing');
  const sets = expectedRuntimeLabels.map(label => byRuntime.get(label).failureSet);
  const union = new Set(sets.flatMap(set => [...set]));
  const intersection = new Set([...sets[0]].filter(identity => sets.every(set => set.has(identity))));
  const runtimeOnly = {};
  const sharedPartial = {};
  for (const label of expectedRuntimeLabels) runtimeOnly[label] = [];
  for (const identity of union) {
    const present = expectedRuntimeLabels.filter((label, index) => sets[index].has(identity));
    if (present.length === 1) runtimeOnly[present[0]].push(identity);
    else if (present.length > 1 && present.length < expectedRuntimeLabels.length) sharedPartial[identity] = present;
  }
  for (const label of expectedRuntimeLabels) runtimeOnly[label].sort();
  return {
    status: 'compared',
    suite: reports[0].metadata.suite,
    runId: reports[0].metadata.runId,
    headSha: reports[0].metadata.headSha,
    testedSha: reports[0].metadata.testedSha,
    runtimes: expectedRuntimeLabels.map(label => ({ label, nodeVersion: byRuntime.get(label).metadata.nodeVersion, failed: byRuntime.get(label).failureSet.size })),
    intersection: [...intersection].sort(),
    union: [...union].sort(),
    runtimeOnly,
    sharedPartial
  };
}

function loadDirectory(directory) {
  const files = [];
  function visit(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const target = path.join(current, entry.name);
      if (entry.isDirectory()) visit(target);
      else if (entry.isFile() && entry.name.endsWith('.jsonl')) files.push(target);
    }
  }
  visit(directory);
  return files.sort().map(file => parseReportFile(file));
}


export function validateReportDirectory(directory, expectedSuites = ['local-admin-unit-contract', 'event-core-unit-contract'], expectedRuntimes = ['22.23.4', '24', '26']) {
  const reports = loadDirectory(directory);
  if (reports.length === 0) fail('job_pair_incomplete', 'current run: no reports found');
  const first = reports[0].metadata;
  const fields = ['workflowName', 'workflowFile', 'eventName', 'ref', 'runId', 'runAttempt', 'headSha', 'testedSha', 'jobKey', 'jobName'];
  for (const report of reports.slice(1)) {
    for (const field of fields) if (report.metadata[field] !== first[field]) fail('run_family_mismatch', 'current run: reports disagree on ' + field);
  }
  const indexed = new Map();
  for (const report of reports) {
    const key = report.metadata.suite + '\u0000' + report.metadata.runtimeLabel;
    if (indexed.has(key)) fail('job_pair_ambiguous', 'current run: duplicate report for ' + key.replace('\u0000', ' / '));
    indexed.set(key, report);
  }
  const expectedKeys = expectedSuites.flatMap(suite => expectedRuntimes.map(runtime => suite + '\u0000' + runtime));
  for (const key of expectedKeys) if (!indexed.has(key)) fail('job_pair_incomplete', 'missing current-run report for ' + key.replace('\u0000', ' / '));
  if (indexed.size !== expectedKeys.length) fail('job_pair_unexpected', 'current run: unexpected suite/runtime report present');
  const overlaps = expectedSuites.map(suite => compareRuntimeOverlap(expectedRuntimes.map(runtime => indexed.get(suite + '\u0000' + runtime)), expectedRuntimes));
  return {
    status: 'validated',
    run: {
      workflowName: first.workflowName, workflowFile: first.workflowFile,
      eventName: first.eventName, ref: first.ref, runId: first.runId,
      runAttempt: first.runAttempt, headSha: first.headSha, testedSha: first.testedSha,
      jobKey: first.jobKey, jobName: first.jobName
    },
    reports: expectedKeys.map(key => {
      const report = indexed.get(key);
      return {
        suite: report.metadata.suite, runtimeLabel: report.metadata.runtimeLabel,
        nodeVersion: report.metadata.nodeVersion, counts: report.summary.counts
      };
    }),
    crossRuntime: overlaps.map(overlap => ({
      suite: overlap.suite,
      runtimes: overlap.runtimes,
      intersectionCount: overlap.intersection.length,
      unionCount: overlap.union.length,
      runtimeOnlyCounts: Object.fromEntries(Object.entries(overlap.runtimeOnly).map(([label, identities]) => [label, identities.length])),
      sharedPartialCount: Object.keys(overlap.sharedPartial).length
    }))
  };
}

export function compareReportDirectories(candidateDirectory, baselineDirectory, expectedSuites = ['local-admin-unit-contract', 'event-core-unit-contract'], expectedRuntimes = ['22.23.4', '24', '26']) {
  const candidateReports = loadDirectory(candidateDirectory);
  const baselineReports = loadDirectory(baselineDirectory);
  const expectedKeys = expectedSuites.flatMap(suite => expectedRuntimes.map(runtime => `${suite}\u0000${runtime}`));
  function assertDirectoryRunFamily(reports, side) {
    if (reports.length === 0) fail('job_pair_incomplete', `${side}: no reports found`);
    const first = reports[0].metadata;
    const fields = ['workflowName', 'workflowFile', 'eventName', 'ref', 'runId', 'runAttempt', 'headSha', 'testedSha', 'jobKey', 'jobName'];
    for (const report of reports.slice(1)) {
      for (const field of fields) if (report.metadata[field] !== first[field]) fail('run_family_mismatch', `${side}: reports disagree on ${field}`);
    }
  }
  assertDirectoryRunFamily(candidateReports, 'candidate');
  assertDirectoryRunFamily(baselineReports, 'baseline');
  function indexReports(reports, side) {
    const map = new Map();
    for (const report of reports) {
      const key = `${report.metadata.suite}\u0000${report.metadata.runtimeLabel}`;
      if (map.has(key)) fail('job_pair_ambiguous', `${side}: duplicate report for ${key.replace('\u0000', ' / ')}`);
      map.set(key, report);
    }
    return map;
  }
  const candidates = indexReports(candidateReports, 'candidate');
  const baselines = indexReports(baselineReports, 'baseline');
  for (const key of expectedKeys) {
    if (!candidates.has(key) || !baselines.has(key)) fail('job_pair_incomplete', `missing exact candidate/baseline report for ${key.replace('\u0000', ' / ')}`);
  }
  if (candidates.size !== expectedKeys.length || baselines.size !== expectedKeys.length) fail('job_pair_unexpected', 'unexpected suite/runtime report present');
  const pairs = expectedKeys.map(key => compareReports(candidates.get(key), baselines.get(key)));
  const overlaps = expectedSuites.map(suite => compareRuntimeOverlap(expectedRuntimes.map(runtime => candidates.get(`${suite}\u0000${runtime}`)), expectedRuntimes));
  const baselineOverlaps = expectedSuites.map(suite => compareRuntimeOverlap(expectedRuntimes.map(runtime => baselines.get(`${suite}\u0000${runtime}`)), expectedRuntimes));
  const runtimePatchDrift = pairs.some(pair => pair.status === 'compared_with_patch_drift');
  return { status: runtimePatchDrift ? 'compared_with_runtime_patch_drift' : 'compared', pairs, crossRuntimeCandidate: overlaps, crossRuntimeBaseline: baselineOverlaps };
}

function usage() {
  process.stderr.write('Usage: node compare-test-reports.mjs validate <report-dir>\n       node compare-test-reports.mjs <candidate-report-dir> <baseline-report-dir>\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  try {
    const [, , modeOrCandidate, baselineOrDirectory] = process.argv;
    if (modeOrCandidate === 'validate' && baselineOrDirectory) {
      const result = validateReportDirectory(baselineOrDirectory);
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } else if (modeOrCandidate && baselineOrDirectory) {
      const result = compareReportDirectories(modeOrCandidate, baselineOrDirectory);
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      if (result.pairs.some(pair => pair.new.length > 0)) process.exitCode = 1;
    } else { usage(); process.exitCode = 2; }
  } catch (error) {
    process.stderr.write(`${error.code ?? 'comparison_error'}: ${error.message}\n`);
    process.exitCode = 2;
  }
}
