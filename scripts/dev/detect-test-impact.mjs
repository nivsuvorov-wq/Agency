import { appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const LOCAL_ADMIN = 'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/';
const EVENT_CORE_SERVER = 'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/';

export function classifyChangedPaths(paths) {
  const result = { crm: false, provisioning: false, devcontainer: false, failSafe: false };
  if (!Array.isArray(paths) || paths.length === 0) {
    return { crm: true, provisioning: true, devcontainer: true, failSafe: true };
  }

  for (const rawPath of paths) {
    const path = String(rawPath || '').replaceAll('\\', '/');
    if (!path) continue;

    if (
      path.startsWith('.devcontainer/') ||
      path.startsWith('scripts/dev/') ||
      path === '.github/workflows/key-os-fast-feedback.yml'
    ) {
      result.crm = true;
      result.provisioning = true;
      result.devcontainer = true;
      continue;
    }

    if (path.startsWith(LOCAL_ADMIN)) {
      result.crm = true;
      continue;
    }

    if (path.startsWith(EVENT_CORE_SERVER)) {
      // Event Core changes can affect CRM API contracts as well as credential/provisioning flows.
      result.crm = true;
      result.provisioning = true;
      continue;
    }

    // Unknown paths fail closed: do not accidentally skip a relevant fast lane.
    result.crm = true;
    result.provisioning = true;
    result.devcontainer = true;
    result.failSafe = true;
  }

  if (!result.crm && !result.provisioning && !result.devcontainer) {
    return { crm: true, provisioning: true, devcontainer: true, failSafe: true };
  }
  return result;
}

function changedPaths(base, head) {
  if (!head || !base) throw new Error('diff_base_and_head_required');
  if (/^0+$/.test(base)) {
    return execFileSync('git', ['diff-tree', '--root', '--no-commit-id', '--name-only', '-r', head], { encoding: 'utf8' })
      .split(/\\r?\\n/)
      .filter(Boolean);
  }
  return execFileSync('git', ['diff', '--name-only', `${base}...${head}`], { encoding: 'utf8' })
    .split(/\\r?\\n/)
    .filter(Boolean);
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const [base, head] = process.argv.slice(2);
  let impact;
  let paths = [];
  try {
    paths = changedPaths(base, head);
    impact = classifyChangedPaths(paths);
  } catch (error) {
    impact = { crm: true, provisioning: true, devcontainer: true, failSafe: true };
    console.error(`Test impact detection failed; enabling all fast lanes: ${error.message}`);
  }

  const output = [
    `crm=${impact.crm}`,
    `provisioning=${impact.provisioning}`,
    `devcontainer=${impact.devcontainer}`
  ].join('\\n') + '\\n';

  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, output);
  process.stdout.write(JSON.stringify({ ...impact, changedPaths: paths }) + '\\n');
}
