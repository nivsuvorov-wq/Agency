## Problem and outcome

- User / workflow affected:
- Confirmed problem and evidence:
- Expected user or business outcome:
- Scope and explicit non-goals:

## Engineering contract

- Release Control item: [MVP-06 / OPS-xx / DOCS-ONLY: rationale]
- Work start (UTC): [YYYY-MM-DDTHH:mm:ssZ — timestamp when this Release Control item was selected]
- Change impact: [L0 + L1; add L2/L3 when applicable, or DOCS_ONLY]
- Required checks: [exact checks; use AUTHORED_NOT_RUN when planned but not yet executed]
- Baseline/evidence: [full 40-character baseline SHA and relevant run IDs, or NOT_APPLICABLE: reason]
- Existing branch/PR reuse: [checked; identify candidate or state none]
- Exceptions: [none, or explicit bounded exception and authority]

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
