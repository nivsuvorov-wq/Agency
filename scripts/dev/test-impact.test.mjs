import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyChangedPaths } from './detect-test-impact.mjs';

const localAdmin = 'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/crm-ui.js';
const eventCore = 'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs';

test('Local Admin-only changes select the CRM lane', () => {
  assert.deepEqual(classifyChangedPaths([localAdmin]), {
    crm: true, provisioning: false, devcontainer: false, failSafe: false
  });
});

test('Event Core server changes select both CRM and provisioning lanes', () => {
  assert.deepEqual(classifyChangedPaths([eventCore]), {
    crm: true, provisioning: true, devcontainer: false, failSafe: false
  });
});

test('developer tooling changes select both fast lanes and configuration validation', () => {
  assert.deepEqual(classifyChangedPaths(['scripts/dev/test-fast.sh']), {
    crm: true, provisioning: true, devcontainer: true, failSafe: false
  });
  assert.deepEqual(classifyChangedPaths(['.devcontainer/devcontainer.json']), {
    crm: true, provisioning: true, devcontainer: true, failSafe: false
  });
});

test('unknown paths fail safe by selecting all fast lanes', () => {
  assert.deepEqual(classifyChangedPaths(['candidate/unknown/new-module.mjs']), {
    crm: true, provisioning: true, devcontainer: true, failSafe: true
  });
});

test('empty or invalid change sets fail safe', () => {
  assert.deepEqual(classifyChangedPaths([]), {
    crm: true, provisioning: true, devcontainer: true, failSafe: true
  });
  assert.deepEqual(classifyChangedPaths(null), {
    crm: true, provisioning: true, devcontainer: true, failSafe: true
  });
});
