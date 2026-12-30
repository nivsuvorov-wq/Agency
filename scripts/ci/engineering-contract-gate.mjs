import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { classifyChangedPaths } from './change-impact.mjs';

const REQUIRED_FIELDS = [
  'Release Control item',
  'Work start (UTC)',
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

export function readChangedPaths(baseSha) {
  if (typeof baseSha !== 'string' || !/^[0-9a-f]{40}$/i.test(baseSha)) {
    throw new Error('pull request base SHA must be a full 40-character SHA');
  }
  const result = spawnSync('git', ['diff', '--name-only', '--diff-filter=ACMRTD', baseSha, 'HEAD'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error((result.stderr || 'unable to calculate changed paths').trim());
  const paths = result.stdout.split(/\r?\n/).filter(Boolean);
  if (paths.length === 0) throw new Error('changed-path set is empty; refusing to infer a documentation-only or low-risk change');
  return paths;
}

export function validatePullRequest(pr, changedPaths = null) {
  const errors = [];
  if (!pr || typeof pr !== 'object') return { errors: ['pull_request payload is missing'], impactResult: null };
  const body = typeof pr.body === 'string' ? pr.body : '';
  const lines = body.split(/\r?\n/);
  const values = new Map();
  for (const field of REQUIRED_FIELDS) {
    const prefix = '- ' + field + ':';
    const line = lines.find(item => item.trimStart().startsWith(prefix));
    const value = line ? line.trimStart().slice(prefix.length).trim() : '';
    if (!value || /^(?:todo|tbd|fill this|describe|<.*>|\[.*\])$/i.test(value)) {
      errors.push(field + ' must contain a concrete value');
    } else {
      values.set(field, value);
    }
  }

  const item = values.get('Release Control item') || '';
  const workStart = values.get('Work start (UTC)') || '';
  if (workStart) {
    const utcPattern = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{3})?Z$/;
    const workStartMs = utcPattern.test(workStart) ? Date.parse(workStart) : NaN;
    const canonical = Number.isFinite(workStartMs) ? new Date(workStartMs).toISOString() : null;
    const canonicalWithoutMillis = canonical?.replace('.000Z', 'Z');
    if (!Number.isFinite(workStartMs) || (workStart !== canonical && workStart !== canonicalWithoutMillis)) {
      errors.push('Work start (UTC) must be a valid UTC ISO-8601 timestamp');
    } else {
      const createdAtMs = Date.parse(pr.created_at ?? '');
      if (!Number.isFinite(createdAtMs)) errors.push('pull_request created_at is required to validate Work start (UTC)');
      else if (workStartMs > createdAtMs) errors.push('Work start (UTC) must not be later than pull request creation');
    }
  }
  if (item && !/^(?:MVP-\d{2}|OPS-\d{2}|GATE-[A-Z0-9-]+|DOCS-ONLY)(?:\b|:)/i.test(item)) {
    errors.push('Release Control item must identify an existing work item or DOCS-ONLY with rationale');
  }

  const impact = values.get('Change impact') || '';
  const docsOnly = /^DOCS_ONLY\b/i.test(impact);
  const declaredTiers = new Set(impact.match(/\bL[0-3]\b/g) || []);
  if (impact && !docsOnly && !declaredTiers.has('L0')) errors.push('functional changes must include L0');
  if (impact && !docsOnly && !declaredTiers.has('L1')) errors.push('functional changes must include L1');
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

  let impactResult = null;
  if (changedPaths !== null) {
    try {
      impactResult = classifyChangedPaths(changedPaths);
      const allDocumentation = impactResult.decisions.length > 0 &&
        impactResult.decisions.every(item => ['documentation_only', 'process_documentation'].includes(item.reason));
      if (docsOnly && !allDocumentation) {
        errors.push('DOCS_ONLY is not permitted: one or more changed paths require executable verification');
      }
      if (!docsOnly) {
        const missing = impactResult.tiers.filter(tier => !declaredTiers.has(tier));
        if (missing.length) errors.push('declared change impact omits required tiers for changed paths: ' + missing.join(', '));
      }
    } catch (error) {
      errors.push('changed-path impact classification failed closed: ' + error.message);
    }
  }

  return { errors, impactResult, declaredTiers: [...declaredTiers] };
}

function main() {
  let pr;
  let changedPaths;
  try {
    pr = readEvent(process.env.GITHUB_EVENT_PATH);
    changedPaths = readChangedPaths(pr.base?.sha);
  } catch (error) {
    fail(error.message);
    return;
  }
  const { errors, impactResult, declaredTiers } = validatePullRequest(pr, changedPaths);
  if (errors.length) {
    for (const error of errors) process.stderr.write('- ' + error + '\n');
    fail('complete the engineering-contract fields and declare all tiers required by the changed paths');
    return;
  }
  process.stdout.write(JSON.stringify({
    status: 'PASS',
    pullRequest: pr.number ?? null,
    headSha: pr.head?.sha ?? null,
    changedPaths,
    requiredTiers: impactResult.tiers,
    declaredTiers,
    contract: 'engineering-contract-v2',
    note: 'Changed-path risk tiers are enforced. The gate does not select tests or prove that declared checks passed; exact-head CI and Release Control merge criteria remain required.'
  }, null, 2) + '\n');
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) main();
