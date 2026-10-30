#!/usr/bin/env bash
set -euo pipefail

CANDIDATE_ROOT="${1:?candidate root path is required}"
WORKSPACE="${GITHUB_WORKSPACE:?GITHUB_WORKSPACE is required}"
LOCK_ROOT="${WORKSPACE}/ci/lockfiles"

test -d "${CANDIDATE_ROOT}/apps/event-core"
test -d "${CANDIDATE_ROOT}/apps/local-admin"
(
  cd "${LOCK_ROOT}"
  sha256sum --check --strict SHA256SUMS
)

node --input-type=module - "${CANDIDATE_ROOT}" <<'NODE'
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const pins = [
  ['apps/event-core/package.json', 'devDependencies', 'typescript', '5.6.3'],
  ['apps/event-core/server/package.json', 'dependencies', 'pg', '8.16.3'],
  ['apps/local-admin/package.json', 'dependencies', 'pg', '8.16.3']
];

for (const [relativePath, section, name, version] of pins) {
  const file = path.join(root, relativePath);
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!pkg[section] || !(name in pkg[section])) {
    throw new Error(`Expected dependency ${section}.${name} missing in ${relativePath}`);
  }
  pkg[section][name] = version;
  fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n');
}

const locks = [
  ['apps/event-core/package-lock.json', 'apps/event-core/package-lock.json'],
  ['apps/event-core/server/package-lock.json', 'apps/event-core/server/package-lock.json'],
  ['apps/local-admin/package-lock.json', 'apps/local-admin/package-lock.json']
];
for (const [source, destination] of locks) {
  fs.copyFileSync(path.join(process.env.GITHUB_WORKSPACE, 'ci/lockfiles', source), path.join(root, destination));
}
NODE

printf 'Prepared exact dependency manifests and verified lockfiles in %s\n' "${CANDIDATE_ROOT}"
