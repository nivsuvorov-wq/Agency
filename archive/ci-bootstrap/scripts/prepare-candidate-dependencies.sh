#!/usr/bin/env bash
set -euo pipefail

CANDIDATE_ROOT="${1:?candidate root path is required}"
WORKSPACE="${GITHUB_WORKSPACE:?GITHUB_WORKSPACE is required}"
LOCK_ROOT="${WORKSPACE}/ci/lockfiles"

test -d "${CANDIDATE_ROOT}/apps/event-core"
test -d "${CANDIDATE_ROOT}/apps/local-admin"

node --input-type=module - "${CANDIDATE_ROOT}" "${LOCK_ROOT}" <<'NODE'
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const lockRoot = process.argv[3];
const specs = [
  ['apps/event-core/package.json', 'devDependencies', 'typescript', '5.6.3', 'apps/event-core/package-lock.json', 'devDependencies'],
  ['apps/event-core/server/package.json', 'dependencies', 'pg', '8.16.3', 'apps/event-core/server/package-lock.json', 'dependencies'],
  ['apps/local-admin/package.json', 'dependencies', 'pg', '8.16.3', 'apps/local-admin/package-lock.json', 'dependencies']
];

for (const [manifestPath, section, name, version, lockPath, lockSection] of specs) {
  const manifestFile = path.join(root, manifestPath);
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  if (!manifest[section] || !(name in manifest[section])) {
    throw new Error(`Expected dependency ${section}.${name} missing in ${manifestPath}`);
  }
  manifest[section][name] = version;
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');

  const lockFile = path.join(lockRoot, lockPath);
  const lock = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
  const rootPackage = lock.packages?.[''];
  if (lock.lockfileVersion !== 3 || rootPackage?.[lockSection]?.[name] !== version) {
    throw new Error(`Lockfile mismatch for ${manifestPath}: expected ${name}@${version}`);
  }
  fs.copyFileSync(lockFile, path.join(root, lockPath));
}
NODE

printf 'Prepared exact dependency manifests and lockfiles in %s\n' "${CANDIDATE_ROOT}"
