## Problem and outcome

- User / workflow affected:
- Confirmed problem and evidence:
- Expected user or business outcome:
- Scope and explicit non-goals:

## Product and architecture check

- [ ] I checked existing contracts, source-of-truth ownership and related decisions before adding a new mechanism.
- [ ] The solution is the simplest reliable option for this demonstrated need.
- [ ] Facts, assumptions, hypotheses and owner-approved decisions are clearly distinguished.
- [ ] This does not advance automation/AI/BI beyond the readiness of the underlying process and data.
- [ ] Data origin, accuracy, history, duplicate/conflict handling and failure behavior are addressed where relevant.
- [ ] Permissions are least-privilege and fail closed; sensitive actions have the required human approval.
- [ ] No secrets, real client personal data, production exports or database dumps are included.
- [ ] Financial values are traceable to source operations and documented formulas where relevant.

## Validation

- Tests/checks run (include exact command or CI run):
- Exact commit tested:
- Negative/failure scenarios covered:
- Known gaps / unavailable evidence:
- Rollback, migration or recovery considerations:

## Guardrail result

- [ ] PASS — requirements and evidence are sufficient.
- [ ] WARN — bounded risk/assumption documented below, with owner and review condition.
- [ ] BLOCK — do not merge/release until the critical issue is resolved.

WARN details / BLOCK resolution:
- Risk and possible impact:
- Mitigation / follow-up owner:
- Condition to close or revisit:

## Release and decision boundary

- [ ] No owner-only business, legal, financial, privacy or production decision is silently assumed.
- [ ] KEY OS release status and existing safety gates are unchanged unless explicitly authorized.
- [ ] Relevant documentation and `docs/INDEX.md` are updated when needed.

---
**Reminder:** a green CI run proves only the checks that actually ran against the exact commit and environment. Code presence does not prove runtime availability or production readiness.
