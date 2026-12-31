import { spawnSync } from 'node:child_process';

const TIER_ORDER = ['L0', 'L1', 'L2', 'L3'];

function normalizePath(value) {
  if (typeof value !== 'string' || value.length === 0 || value.includes('\0')) return null;
  const normalized = value.replaceAll(String.fromCharCode(92), '/').replace(/^\.\//, '');
  if (normalized.startsWith('/') || normalized.split('/').includes('..')) return null;
  return normalized;
}

export function classifyChangedPaths(paths) {
  if (!Array.isArray(paths)) throw new TypeError('paths must be an array');
  const decisions = [];
  for (const rawPath of paths) {
    const file = normalizePath(rawPath);
    if (!file) {
      decisions.push({ path: String(rawPath), tiers: TIER_ORDER, reason: 'invalid_path_fail_closed' });
      continue;
    }

    let tiers;
    let reason;
    if (/^(docs\/|README(?:\.|$)|CHANGELOG(?:\.|$))/.test(file)) {
      tiers = ['L0'];
      reason = 'documentation_only';
    } else if (file === 'AGENTS.md' || file === '.github/pull_request_template.md') {
      tiers = ['L0'];
      reason = 'process_documentation';
    } else if (file.startsWith('.agents/skills/')) {
      tiers = ['L0', 'L1'];
      reason = 'agent_skill_contract';
    } else if (file.startsWith('.github/workflows/') || file.startsWith('scripts/ci/')) {
      tiers = ['L0', 'L1', 'L2'];
      reason = 'ci_or_test_infrastructure';
    } else if (/\/(?:sql|migrations)\//.test(file) || /\.sql$/.test(file)) {
      tiers = ['L0', 'L1', 'L2', 'L3'];
      reason = 'database_schema_or_migration';
    } else if (/(?:^|\/)(?:auth|authz|session|identity|contact-identity)(?:[./_-]|$)/i.test(file) ||
               /(?:authz|authorization|permission|privacy|redact|audit|retention|object-field-metadata|field-visibility|role-projection|runtime-safety|auth-proxy|trusted-proxy|network-boundary|ingress|server\.mjs|login-rate-limit|rate-limiter|throttle|brute-force)/i.test(file)) {
      tiers = ['L0', 'L1', 'L2', 'L3'];
      reason = 'security_privacy_or_audit_boundary';
    } else if (/postgres|acceptance|concurrency|transaction|replay|idempotency/i.test(file)) {
      tiers = ['L0', 'L1', 'L2'];
      reason = 'database_or_concurrency_acceptance';
    } else if (/^candidate\/.*\/apps\/local-admin\/public\//.test(file)) {
      tiers = ['L0', 'L1'];
      reason = 'local_admin_browser_surface';
    } else if (/^candidate\/.*\/apps\/(?:event-core|local-admin)\//.test(file)) {
      tiers = ['L0', 'L1', 'L2'];
      reason = 'application_runtime_or_contract';
    } else if (/^candidate\//.test(file)) {
      tiers = TIER_ORDER;
      reason = 'unclassified_candidate_path_fail_closed';
    } else {
      tiers = TIER_ORDER;
      reason = 'unclassified_path_fail_closed';
    }
    decisions.push({ path: file, tiers, reason });
  }

  const required = new Set(['L0']);
  for (const decision of decisions) for (const tier of decision.tiers) required.add(tier);
  return {
    schemaVersion: 1,
    mode: 'advisory_only',
    failClosed: decisions.some(item => item.reason.endsWith('fail_closed')),
    tiers: TIER_ORDER.filter(tier => required.has(tier)),
    decisions
  };
}

function readBaseArgument(args) {
  const index = args.indexOf('--base');
  const base = index >= 0 ? args[index + 1] : null;
  if (!base || !/^[0-9a-f]{40}$/i.test(base)) {
    throw new Error('usage: node scripts/ci/change-impact.mjs --base <full-commit-sha>');
  }
  return base;
}

function main() {
  const base = readBaseArgument(process.argv.slice(2));
  const result = spawnSync('git', ['diff', '--name-only', '--diff-filter=ACMR', base + '...HEAD'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error((result.stderr || 'git diff failed').trim());
  const paths = result.stdout.split(/\r?\n/).filter(Boolean);
  process.stdout.write(JSON.stringify({ base, ...classifyChangedPaths(paths) }, null, 2) + '\n');
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  try { main(); }
  catch (error) {
    process.stderr.write('change-impact: ' + error.message + '\n');
    process.exitCode = 2;
  }
}
