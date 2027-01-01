import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const workflows = [
  '.github/workflows/key-os-source-tree-ci.yml',
  '.github/workflows/key-os-first-crm-cycle-integration.yml',
  '.github/workflows/key-os-lead-assignment-spike.yml',
  'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/.github/workflows/postgres-acceptance.yml'
];

async function source(path) {
  return readFile(resolve(repositoryRoot, path), 'utf8');
}

function count(text, expression) {
  return [...text.matchAll(expression)].length;
}

test('every active PostgreSQL acceptance workflow uses a dynamically allocated host port', async () => {
  for (const path of workflows) {
    const yaml = await source(path);
    assert.doesNotMatch(yaml, /55432:5432|127\.0\.0\.1:55432/, path + ' must not reserve fixed host port 55432');
    assert.match(yaml, /- 5432\/tcp/, path + ' must request a dynamically mapped PostgreSQL port');
    assert.match(yaml, /\$\{\{\s*job\.services\.postgres\.ports\[5432\]\s*\}\}/,
      path + ' must consume the runner-assigned PostgreSQL host port');
  }
});

test('each PostgreSQL service mapping has a corresponding dynamic-port connection setting', async () => {
  for (const path of workflows) {
    const yaml = await source(path);
    const services = count(yaml, /- 5432\/tcp/g);
    const dynamicPorts = count(yaml, /job\.services\.postgres\.ports\[5432\]/g);
    assert.ok(services >= 1, path + ' must declare at least one PostgreSQL service');
    assert.ok(dynamicPorts >= services, path + ' must expose the assigned port to every host connection');
  }
});
