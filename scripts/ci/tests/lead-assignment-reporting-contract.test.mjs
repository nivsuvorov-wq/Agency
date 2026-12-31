import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const integrationWorkflow = readFileSync(new URL('../../../.github/workflows/key-os-first-crm-cycle-integration.yml', import.meta.url), 'utf8');
const standaloneWorkflow = readFileSync(new URL('../../../.github/workflows/key-os-lead-assignment-spike.yml', import.meta.url), 'utf8');
const metricsWorkflow = readFileSync(new URL('../../../.github/workflows/key-os-engineering-process-metrics.yml', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../../../spikes/lead-assignment/package.json', import.meta.url), 'utf8'));

test('both lead-assignment unit executions emit comparable hashed outcome inventories', () => {
  assert.equal(packageJson.scripts.test, 'node --test');
  for (const workflow of [integrationWorkflow, standaloneWorkflow]) {
    assert.match(workflow, /CI_REPORT_SUITE: lead-assignment-unit-contract/);
    assert.match(workflow, /CI_RUNTIME_LABEL: '22\.23\.4'/);
    assert.match(workflow, /CI_SOURCE_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/);
    assert.match(workflow, /CI_TESTED_SHA: \$\{\{ github\.sha \}\}/);
    assert.match(workflow, /npm test --/);
    assert.match(workflow, /--test-reporter="\$GITHUB_WORKSPACE\/scripts\/ci\/node-test-reporter\.mjs"/);
    assert.match(workflow, /--test-reporter-destination="\$RUNNER_TEMP\/ci-reports\/lead-assignment\.jsonl"/);
    assert.match(workflow, /name: ci-test-report-lead-assignment-\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}/);
    assert.match(workflow, /if-no-files-found: ignore/);
  }
});

test('workflow-run metrics collects lead-assignment reports and observes the standalone workflow', () => {
  assert.match(metricsWorkflow, /- KEY OS lead assignment spike CI/);
  assert.match(metricsWorkflow, /ci-test-report-\(\?:local-admin\|event-core\|ci-tooling\|lead-assignment\)-/);
});
