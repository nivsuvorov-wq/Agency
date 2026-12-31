---
name: key-os-test-first-development
description: Use before implementing any new behavior, feature, bug fix, or behavior-changing refactor in KEY OS. Requires an observable failing behavior test before production code.
---

# KEY OS test-first development

## Trigger
Use for every behavior-changing implementation: new product capability, bug fix, API/state transition, authorization change, persistence behavior, migration-backed behavior, or refactor that can change observable outcomes.

Do not use for documentation-only edits, formatting-only changes, or inert configuration changes that cannot affect behavior. If a configuration change changes runtime behavior, use this skill.

## Procedure

1. **Pin the contract.** Read the active Release Control item and approved domain/architecture contract. Identify actors, preconditions, observable result, persistence/audit effects, failure behavior and explicit non-goals. Do not derive requirements from a test that conflicts with an approved contract.
2. **Trace the real boundary.** Find the mounted route/UI/API and owning Event Core service/repository. Reuse existing fixtures and harnesses. Avoid mock-only tests when the real boundary is available.
3. **Choose the smallest meaningful test.** Assert externally observable business behavior, including the relevant negative/authorization case. Avoid testing private implementation details or merely asserting that a function exists.
4. **Write the test before production code.** Use the repository's existing test conventions and exact command. Do not modify production implementation while authoring the test.
5. **Prove RED.** Run the test and record exact command, candidate/base SHA, failure identity and assertion. The failure must be caused by the missing/incorrect behavior. A syntax error, broken fixture, missing dependency or unrelated baseline failure is not valid RED evidence; repair the test setup and repeat.
6. **Implement the minimum.** Change the smallest owning layer(s) necessary. Preserve canonical ownership, server-side authorization, data minimization, transaction boundaries, idempotency and audit requirements.
7. **Prove GREEN.** Run the same focused test and confirm it passes. Then run all impact-required L0/L1 and applicable L2 checks; never treat an unrun or pending check as pass.
8. **Refactor only after GREEN.** Keep the behavior test passing. Add adjacent edge cases where the contract requires them; do not inflate coverage with tautological assertions.
9. **Compare failures correctly.** Classify failures against exact workflow/job/suite/runtime baseline identities. Do not weaken, skip, quarantine, delete or relabel tests to manufacture a pass.
10. **Report evidence.** Record the test, command, observed RED cause, GREEN result, additional checks, exact SHA and any remaining uncertainty in the PR and Release Control.

## Guardrails
- No production code before a valid failing behavior test.
- No test that only reproduces the chosen implementation; test the contract through a public boundary.
- No broad test run merely for ceremony; select by the existing impact policy, then run L3 at the applicable release/pilot gate.
- No test-selection planner recommendation authorizes skipping a required check.
- For migrations, apply the PostgreSQL migration review skill as well; TDD does not authorize applying migrations outside disposable test databases.
- If the required runtime/harness is unavailable, author the test, mark it AUTHORED_NOT_RUN, and do not claim RED/GREEN or implementation acceptance.
