import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const serverSource = await readFile(new URL('../src/server.mjs', import.meta.url), 'utf8');

test('live ingress server wires the hardened createLeadRepository implementation', () => {
  assert.match(serverSource, /import\s*\{\s*createLeadRepository\s*\}\s*from\s*['"]\.\/repository\.mjs['"]/);
  assert.match(serverSource, /const\s+repository\s*=\s*createLeadRepository\(pool\)\s*;/);
  assert.doesNotMatch(serverSource, /const\s+repository\s*=\s*\{\s*async\s+acceptLead\s*\(/);
});
