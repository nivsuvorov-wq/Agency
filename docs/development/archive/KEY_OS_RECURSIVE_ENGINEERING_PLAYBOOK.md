# KEY OS — Recursive Engineering Playbook

**Purpose:** improve the product-development system through a controlled, evidence-based feedback loop.  
**Relationship:** operational companion to the Engineering Transformation Plan and Developer Feedback Loop; not a separate backlog.

## Loop

### 1. Observe
Collect facts from the exact active task: changed files, test outcomes, workflow/job durations, queue wait, failures, retries, review feedback and defects found later.

### 2. Diagnose
Name the bottleneck and classify it: product design, implementation, dependency, tooling, test coverage, CI infrastructure, context retrieval or coordination. Separate observed cause from hypothesis.

### 3. Form a falsifiable hypothesis
Example: running two isolated contract lanes concurrently will reduce median feedback time by 25% without increasing flakes or resource contention. Avoid vague claims such as "use more agents" or "spend more tokens".

### 4. Design a bounded experiment
Specify baseline, representative task set, one change, expected benefit, quality guardrails, permissions, independent verification and rollback trigger.

### 5. Execute in isolation
Use a sandbox, separate branch or temporary environment. No direct mutation of main, production data, release policy or credentials. Parallel work requires independent files/resources and deterministic isolation.

### 6. Verify
Run relevant L0–L3 checks under the Developer Feedback Loop. Compare correctness, security, test results, runtime behavior and elapsed time. Missing evidence is not success.

### 7. Decide
ADOPT if benefit is repeatable and quality is maintained; REVISE if evidence is mixed; REVERT if guardrails regress; DEFER if sample size is insufficient.

### 8. Institutionalize
Update the relevant first-party skill, script, template or documentation. Add regression tests for automation. Record provenance and version. Update the existing Release Control only if active execution or release evidence changes.

## Multi-agent coordination

- Orchestrator owns decomposition, dependencies, exact branch/head and final evidence.
- Specialists receive bounded tasks with explicit files, read/write scope, expected output and stop conditions.
- Each change has one writer. Shared contracts and migrations are serialized.
- Independent reviewers verify behavior; implementers do not self-certify high-risk changes.
- Parallelize independent research/read-only inspections first; serialize shared-file edits and database migrations.
- Do not claim parallel agents unless the runtime actually supports them.

## Quality and safety invariants

- No test deletion, skip, filter, quarantine, weakened assertion or removed gate for speed.
- No unreviewed external code or skill installation.
- No production deploy, production migration, real customer data or financial action without explicit approval.
- No autonomous modification of governing instructions, permissions or owner policy.
- No self-approval of security-sensitive changes.
- Preserve exact-SHA evidence and rollback.

## Stop conditions

Stop if an experiment touches unknown data, requests broader credentials, causes unexplained test failures, changes security boundaries, introduces license ambiguity, modifies protected refs or lacks a reproducible baseline. Escalate only the specific decision/access that cannot safely be resolved autonomously.
