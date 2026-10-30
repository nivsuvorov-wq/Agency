# Contributing

## Before changing code
1. Read the relevant README, architecture notes, decision records and audit findings.
2. Identify whether the target is a historical snapshot, active candidate or approved component.
3. Define outcome, dependencies, risks and acceptance checks.
4. Never mix unrelated changes or silently replace a baseline.

## Branches and commits
Use short-lived `feat/`, `fix/`, `docs/` and `chore/` branches. Keep commits focused. Open a pull request for review; do not push experiments directly to `main`.

## Quality and safety
- Add or update tests for behavior changes.
- Use synthetic data only.
- Do not commit secrets, keys, personal data, production dumps or local state.
- Build/test success alone is not evidence of production readiness.
- Record failed checks and known limitations honestly.

## Pull request checklist
- [ ] Scope and rationale are clear.
- [ ] Source provenance is preserved.
- [ ] Tests/checks and results are recorded.
- [ ] Security/privacy implications are reviewed.
- [ ] Documentation and decision records are updated.
- [ ] No secrets or real client data are included.
- [ ] Release status has not changed without approval.
