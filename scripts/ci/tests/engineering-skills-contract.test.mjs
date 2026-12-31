import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { classifyChangedPaths } from '../change-impact.mjs';
import { buildTestImpactPlan } from '../test-impact-plan.mjs';

const skillUrl = new URL('../../../.agents/skills/test-driven-development/SKILL.md', import.meta.url);
const readRoot = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');

test('KEY OS TDD skill exists and defines an enforceable RED-GREEN-REFACTOR cycle', () => {
  assert.ok(existsSync(skillUrl), 'missing repository-owned test-driven-development skill');
  const skill = readFileSync(skillUrl, 'utf8');
  assert.match(skill, /^name: key-os-test-driven-development$/m);
  assert.match(skill, /RED[\s\S]*GREEN[\s\S]*REFACTOR/);
  assert.match(skill, /fails for the expected reason/i);
  assert.match(skill, /minimal implementation/i);
  assert.match(skill, /must not delete, skip, weaken, quarantine or relabel tests/i);
});

test('repository entry instructions route behavior changes through the TDD skill', () => {
  const agents = readRoot('AGENTS.md');
  const readme = readRoot('.agents/skills/README.md');
  const guide = readRoot('docs/development/KEY_OS_ENGINEERING_GUIDE.md');
  assert.match(agents, /test-driven-development/);
  assert.match(readme, /test-driven-development/);
  assert.match(guide, /RED[\s\S]*GREEN[\s\S]*REFACTOR/);
});

test('agent skill definitions are classified as bounded process-contract changes', () => {
  const result = classifyChangedPaths(['.agents/skills/test-driven-development/SKILL.md']);
  assert.deepEqual(result.tiers, ['L0', 'L1']);
  assert.equal(result.decisions[0].reason, 'agent_skill_contract');
  assert.equal(result.failClosed, false);
});

test('CI impact plan includes the TDD skill contract test and automatically checks skill changes', () => {
  const plan = buildTestImpactPlan(['.agents/skills/test-driven-development/SKILL.md']);
  assert.ok(plan.recommendedChecks.some(check => check.key.endsWith(':ci-tooling') && check.automatic));
  assert.ok(plan.recommendedTestTargets.some(target =>
    target.testFiles.includes('scripts/ci/tests/engineering-skills-contract.test.mjs')
  ));
  const workflow = readRoot('.github/workflows/key-os-ci-tools.yml');
  assert.match(workflow, /\.agents\/skills\/\*\*/);
});
