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
