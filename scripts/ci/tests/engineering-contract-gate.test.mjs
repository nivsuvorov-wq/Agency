import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validatePullRequest, readChangedPaths } from '../engineering-contract-gate.mjs';

const complete = {
  number: 12,
  created_at: '2026-12-30T18:00:00Z',
  body: [
    '## Engineering contract',
    '- Release Control item: MVP-06',
    '- Work start (UTC): 2026-12-30T17:59:00Z',
    '- Change impact: L0 + L1 + L2',
    '- Required checks: L0 syntax/unit; L1 affected contracts; L2 PostgreSQL acceptance',
    '- Baseline/evidence: baseline 52527629421abcdef0123456789abcdef0123456; candidate evidence pending exact-head CI',
    '- Existing branch/PR reuse: checked; no overlapping open PR',
    '- Exceptions: none'
  ].join('\n')
};

test('accepts a complete functional engineering contract against changed paths', () => {
  const result = validatePullRequest(complete, ['scripts/ci/engineering-contract-gate.mjs']);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.impactResult.tiers, ['L0', 'L1', 'L2']);
});

test('rejects missing task, work-start timestamp, impact, checks, baseline and reuse evidence', () => {
  const result = validatePullRequest({ number: 1, body: '' });
  assert.equal(result.errors.length, 7);
});

test('rejects invalid or post-creation work-start timestamps', () => {
  const missing = { ...complete, body: complete.body.replace(/- Work start \(UTC\):.*\n/, '') };
  assert.ok(validatePullRequest(missing, ['scripts/ci/gate.mjs']).errors.some(error => error.includes('Work start (UTC)')));
  const malformed = { ...complete, body: complete.body.replace('2026-12-30T17:59:00Z', '2026-12-30T17:59:00+02:00') };
  assert.ok(validatePullRequest(malformed, ['scripts/ci/gate.mjs']).errors.some(error => error.includes('valid UTC ISO-8601')));
  const future = { ...complete, body: complete.body.replace('2026-12-30T17:59:00Z', '2026-12-30T18:01:00Z') };
  assert.ok(validatePullRequest(future, ['scripts/ci/gate.mjs']).errors.some(error => error.includes('later than pull request creation')));
});

test('functional changes require L0 and L1', () => {
  const pr = { ...complete, body: complete.body.replace('L0 + L1 + L2', 'L0 + L2') };
  assert.ok(validatePullRequest(pr, ['scripts/ci/gate.mjs']).errors.some(error => error.includes('L1')));
});

test('rejects under-declared L3 for security-sensitive changed paths', () => {
  const result = validatePullRequest(complete, ['candidate/keyos/apps/event-core/server/src/auth/session.mjs']);
  assert.ok(result.errors.some(error => error.includes('L3')));
});

test('requires L3 for object-field metadata role-visibility boundaries', () => {
  const path = 'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/object-field-metadata-repository.mjs';
  const result = validatePullRequest(complete, [path]);
  assert.ok(result.errors.some(error => error.includes('L3')));
  assert.equal(result.impactResult.decisions[0].reason, 'security_privacy_or_audit_boundary');
});

test('rejects DOCS_ONLY when executable files are changed', () => {
  const body = complete.body.replace('L0 + L1 + L2', 'DOCS_ONLY');
  const pr = { ...complete, body };
  assert.ok(validatePullRequest(pr, ['scripts/ci/gate.mjs']).errors.some(error => error.includes('DOCS_ONLY is not permitted')));
});

test('accepts a justified documentation-only change', () => {
  const body = [
    '- Release Control item: DOCS-ONLY: correct an existing canonical instruction',
    '- Work start (UTC): 2026-12-30T17:59:00Z',
    '- Change impact: DOCS_ONLY',
    '- Required checks: NOT_APPLICABLE: prose-only change',
    '- Baseline/evidence: NOT_APPLICABLE: no executable source changed',
    '- Existing branch/PR reuse: checked; no overlapping open PR',
    '- Exceptions: none'
  ].join('\n');
  const result = validatePullRequest({ body, created_at: '2026-12-30T18:00:00Z' }, ['docs/engineering-guide.md', 'AGENTS.md']);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.impactResult.tiers, ['L0']);
});

test('unclassified paths require every tier and fail closed', () => {
  const result = validatePullRequest(complete, ['unknown/path/custom-runtime.mjs']);
  assert.equal(result.impactResult.failClosed, true);
  assert.ok(result.errors.some(error => error.includes('L3')));
});

test('rejects empty or invalid changed-path evidence', () => {
  assert.throws(() => readChangedPaths('bad-sha'));
});


test('contract gate runs its focused tests while the CI tooling workflow owns the full suite', () => {
  const gateWorkflow = readFileSync(new URL('../../../.github/workflows/engineering-contract-gate.yml', import.meta.url), 'utf8');
  const toolingWorkflow = readFileSync(new URL('../../../.github/workflows/key-os-ci-tools.yml', import.meta.url), 'utf8');
  assert.match(gateWorkflow, /node --test scripts\\/ci\\/tests\\/engineering-contract-gate\\.test\\.mjs/);
  assert.doesNotMatch(gateWorkflow, /node --test scripts\\/ci\\/tests\\/\\*\\.test\\.mjs/);
  assert.match(toolingWorkflow, /scripts\\/ci\\/tests\\/\\*\\.test\\.mjs/);
});
