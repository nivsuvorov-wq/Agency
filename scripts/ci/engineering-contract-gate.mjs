import fs from 'node:fs';

const REQUIRED_FIELDS = [
  'Release Control item',
  'Change impact',
  'Required checks',
  'Baseline/evidence',
  'Existing branch/PR reuse',
  'Exceptions'
];

function fail(message) {
  process.stderr.write('engineering-contract-gate: BLOCK — ' + message + '\n');
  process.exitCode = 1;
}

function readEvent(path) {
  if (!path) throw new Error('GITHUB_EVENT_PATH is required');
  const event = JSON.parse(fs.readFileSync(path, 'utf8'));
  if (!event || typeof event !== 'object' || !event.pull_request) {
    throw new Error('this gate requires a pull_request event payload');
  }
  return event.pull_request;
}

export function validatePullRequest(pr) {
  const errors = [];
  if (!pr || typeof pr !== 'object') return ['pull_request payload is missing'];
  const body = typeof pr.body === 'string' ? pr.body : '';
  const lines = body.split(/\r?\n/);
  const values = new Map();
  for (const field of REQUIRED_FIELDS) {
    const prefix = '- ' + field + ':';
    const line = lines.find(item => item.trimStart().startsWith(prefix));
    const value = line ? line.trimStart().slice(prefix.length).trim() : '';
    if (!value || /^(?:todo|tbd|fill this|describe|<.*>|\\[.*\\])$/i.test(value)) {
      errors.push(field + ' must contain a concrete value');
    } else {
      values.set(field, value);
    }
  }

  const item = values.get('Release Control item') || '';
  if (item && !/^(?:MVP-\d{2}|OPS-\d{2}|GATE-[A-Z0-9-]+|DOCS-ONLY)(?:\b|:)/i.test(item)) {
    errors.push('Release Control item must identify an existing work item or DOCS-ONLY with rationale');
  }

  const impact = values.get('Change impact') || '';
  const docsOnly = /^DOCS_ONLY\b/i.test(impact);
  if (impact && !docsOnly && !/\bL0\b/.test(impact)) errors.push('functional changes must include L0');
  if (impact && !docsOnly && !/\bL1\b/.test(impact)) errors.push('functional changes must include L1');
  if (docsOnly && !/^DOCS-ONLY\b/i.test(item)) errors.push('DOCS_ONLY impact requires Release Control item DOCS-ONLY');

  const checks = values.get('Required checks') || '';
  if (docsOnly && checks && !/^NOT_APPLICABLE\s*:/i.test(checks)) {
    errors.push('DOCS_ONLY changes must explain why checks are NOT_APPLICABLE');
  }
  if (!docsOnly && checks && /^(?:none|not run|n\/a)\b/i.test(checks)) {
    errors.push('functional changes must identify required checks; use AUTHORED_NOT_RUN for checks not yet executed');
  }

  const baseline = values.get('Baseline/evidence') || '';
  if (baseline && !/^NOT_APPLICABLE\s*:/i.test(baseline) && !/\b[0-9a-f]{40}\b/i.test(baseline)) {
    errors.push('baseline/evidence must include a full commit SHA or NOT_APPLICABLE with a reason');
  }

  const reuse = values.get('Existing branch/PR reuse') || '';
  if (reuse && !/^(?:checked|none|not applicable)\b/i.test(reuse)) {
    errors.push('branch/PR reuse must begin with checked, none, or not applicable');
  }

  return errors;
}

function main() {
  let pr;
  try {
    pr = readEvent(process.env.GITHUB_EVENT_PATH);
  } catch (error) {
    fail(error.message);
    return;
  }
  const errors = validatePullRequest(pr);
  if (errors.length) {
    for (const error of errors) process.stderr.write('- ' + error + '\n');
    fail('complete the engineering-contract fields in the pull request body');
    return;
  }
  process.stdout.write(JSON.stringify({
    status: 'PASS',
    pullRequest: pr.number ?? null,
    headSha: pr.head?.sha ?? null,
    contract: 'engineering-contract-v1',
    note: 'Metadata completeness only; exact-SHA CI evidence and Release Control merge criteria remain independently required.'
  }, null, 2) + '\n');
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) main();
