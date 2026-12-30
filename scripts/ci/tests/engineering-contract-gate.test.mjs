import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePullRequest } from '../engineering-contract-gate.mjs';

const complete = {
  number: 12,
  body: `## Engineering contract
- Release Control item: MVP-06
- Change impact: L0 + L1 + L2
- Required checks: L0 syntax/unit; L1 affected contracts; L2 PostgreSQL acceptance
- Baseline/evidence: baseline 52527629421abcdef0123456789abcdef0123456; candidate evidence pending exact-head CI
- Existing branch/PR reuse: checked; no overlapping open PR
- Exceptions: none
`
};

test('accepts a complete functional engineering contract', () => {
  assert.deepEqual(validatePullRequest(complete), []);
});

test('rejects missing task, impact, checks, baseline and reuse evidence', () => {
  const errors = validatePullRequest({ number: 1, body: '' });
  assert.equal(errors.length, 6);
});

test('functional changes require L0 and L1', () => {
  const pr = { ...complete, body: complete.body.replace('L0 + L1 + L2', 'L0 + L2') };
  assert.ok(validatePullRequest(pr).some(error => error.includes('L1')));
});

test('documentation-only changes require an explicit exemption and rationale', () => {
  const body = `- Release Control item: DOCS-ONLY: correct an existing canonical instruction
- Change impact: DOCS_ONLY
- Required checks: NOT_APPLICABLE: prose-only change
- Baseline/evidence: NOT_APPLICABLE: no executable source changed
- Existing branch/PR reuse: checked; no overlapping PR
- Exceptions: none
`;
  assert.deepEqual(validatePullRequest({ body }), []);
});

test('rejects docs-only exemption for functional work and malformed baseline', () => {
  const body = complete.body
    .replace('MVP-06', 'DOCS-ONLY: typo')
    .replace('L0 + L1 + L2', 'DOCS_ONLY')
    .replace('L0 syntax/unit; L1 affected contracts; L2 PostgreSQL acceptance', 'NOT_APPLICABLE: docs')
    .replace('52527629421', 'unknown');
  const errors = validatePullRequest({ body });
  assert.ok(errors.some(error => error.includes('DOCS_ONLY impact')));
  assert.ok(errors.some(error => error.includes('full commit SHA')));
});

test('unclassified or placeholder values fail closed', () => {
  const body = complete.body.replace('MVP-06', 'TODO').replace('checked; no overlapping open PR', 'TODO');
  assert.ok(validatePullRequest({ body }).length >= 2);
});

test('missing pull request payload fails closed', () => {
  assert.deepEqual(validatePullRequest(null), ['pull_request payload is missing']);
});

test('rejects untouched template placeholders', () => {
  const body = complete.body.replace('MVP-06', '[MVP-06 / OPS-xx / DOCS-ONLY: rationale]');
  assert.ok(validatePullRequest({ body }).some(error => error.includes('Release Control item')));
});
