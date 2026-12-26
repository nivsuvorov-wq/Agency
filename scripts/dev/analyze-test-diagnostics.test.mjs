import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeDiagnosticText, buildFailureReport } from './analyze-test-diagnostics.mjs';

const sample = [
  'not ok 1 - rejects invalid employee state',
  '  ---',
  '  failureType: testCodeFailure',
  '  error: |',
  '    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal',
  '  code: ERR_ASSERTION',
  '  stack: |',
  '    at TestContext.<anonymous> (/workspace/candidate/apps/event-core/server/tests/employee.test.mjs:42:8)',
  '  ...',
  'not ok 2 - rejects invalid employee state for manager',
  '  ---',
  '  error: |',
  '    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal',
  '  code: ERR_ASSERTION',
  '  stack: |',
  '    at TestContext.<anonymous> (/workspace/candidate/apps/event-core/server/tests/employee.test.mjs:58:8)',
  '  ...',
  '# tests 4',
  '# pass 2',
  '# fail 2',
  '# skipped 0'
].join('\n');

test('extracts TAP totals and failure details', () => {
  const result = analyzeDiagnosticText(sample, 'event-core-server-tests.log');
  assert.deepEqual(result.totals, { tests: 4, pass: 2, fail: 2, skipped: 0 });
  assert.equal(result.failures.length, 2);
  assert.equal(result.failures[0].category, 'assertion');
  assert.equal(result.failures[0].location, 'candidate/apps/event-core/server/tests/employee.test.mjs');
});

test('clusters repeated failures with the same category, location and error signature', () => {
  const result = analyzeDiagnosticText(sample, 'event-core-server-tests.log');
  const report = buildFailureReport([result]);
  assert.match(report, /Distinct failure signatures: \*\*1\*\*/);
  assert.match(report, /assertion — 2 occurrence/);
  assert.match(report, /rejects invalid employee state for manager/);
});

test('classifies syntax and missing-module failures separately', () => {
  const syntax = analyzeDiagnosticText('not ok 1 - parse source\nSyntaxError: Unexpected token', 'syntax.log');
  const module = analyzeDiagnosticText('not ok 1 - import module\nError [ERR_MODULE_NOT_FOUND]: Cannot find package', 'module.log');
  assert.equal(syntax.failures[0].category, 'syntax');
  assert.equal(module.failures[0].category, 'module-resolution');
});

test('report makes no passing claim when diagnostic files are absent', () => {
  const report = buildFailureReport([]);
  assert.match(report, /No TAP/);
  assert.match(report, /Interpretation guardrails/);
});

test('parses Node spec reporter summaries and detailed failure locations', () => {
  const spec = [
    '✖ fails with a typed error (1.234ms)',
    'ℹ tests 3',
    'ℹ pass 2',
    'ℹ fail 1',
    'ℹ skipped 0',
    'test at /home/runner/work/Agency/candidate/apps/event-core/server/tests/domain.test.mjs:42:1',
    '✖ fails with a typed error (1.234ms)',
    '  AssertionError [ERR_ASSERTION]: expected domain error',
    '  code: ERR_ASSERTION',
    '      at TestContext.<anonymous> (file:///home/runner/work/Agency/candidate/apps/event-core/server/tests/domain.test.mjs:42:8)'
  ].join('\n');
  const result = analyzeDiagnosticText(spec, 'artifact-node-24/event-core-server-tests.log');
  assert.deepEqual(result.totals, { tests: 3, pass: 2, fail: 1, skipped: 0 });
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].category, 'assertion');
  assert.equal(result.failures[0].location, 'candidate/apps/event-core/server/tests/domain.test.mjs:42');
  assert.match(result.failures[0].error, /AssertionError/);
  assert.equal(result.source, 'artifact-node-24/event-core-server-tests.log');
});


test('reports when extracted failures do not match the test runner failure total', () => {
  const incomplete = analyzeDiagnosticText([
    'not ok 1 - first failure',
    '  AssertionError [ERR_ASSERTION]: expected one',
    '# tests 5',
    '# pass 2',
    '# fail 3',
    '# skipped 0'
  ].join('\\n'), 'incomplete.log');
  const report = buildFailureReport([incomplete]);
  assert.match(report, /Diagnostic extraction warnings/);
  assert.match(report, /reporter says 3 failed test\\(s\\), but the analyzer extracted 1/);
  assert.match(report, /this report is incomplete/);
});

test('does not warn when extracted failures match the test runner failure total', () => {
  const complete = analyzeDiagnosticText([
    'not ok 1 - first failure',
    '  AssertionError [ERR_ASSERTION]: expected one',
    '# tests 1',
    '# pass 0',
    '# fail 1',
    '# skipped 0'
  ].join('\\n'), 'complete.log');
  const report = buildFailureReport([complete]);
  assert.doesNotMatch(report, /Diagnostic extraction warnings/);
  assert.match(report, /Extraction check/);
  assert.match(report, /matched/);
});
