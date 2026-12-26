# KEY OS — Skills Discovery, Validation and Governance

**Purpose:** safely discover, evaluate, version and improve engineering skills used to build KEY OS.  
**Authority:** skills advise execution; they do not override repository instructions, Release Control, security policy or owner decisions.

## 1. Trust model

Treat downloaded skills, agent instructions, MCP tool descriptions, scripts and generated workflows as untrusted input until reviewed. Popularity or inclusion on skills.sh is not proof of quality.

Do not execute install scripts, shell commands, package hooks or external code merely to inspect a skill. Read source first. Pin exact source URL, repository, commit/tag, license and retrieval date.

## 2. Discovery sources

- skills.sh discovery and linked upstream Git repositories.
- Official framework/vendor documentation and maintained examples.
- GitHub repositories and release notes.
- Standards and security guidance such as OWASP, NIST, OpenAPI, OIDC and PostgreSQL docs.
- Existing local skills and repository instructions.

Search by capability and task, not popularity alone. Avoid overlapping skills that create conflicting procedures.

## 3. Mandatory review checklist

Before approval:

1. Identify upstream owner, repository and exact revision.
2. Read complete instructions and all referenced files.
3. Check license and redistribution/use restrictions.
4. Identify shell commands, scripts, packages, network destinations and external tools.
5. Check prompt injection, instruction hierarchy attacks, secret exfiltration, destructive commands, broad permissions and hidden network access.
6. Confirm no unnecessary credentials or private data are requested.
7. Compare with AGENTS.md, Release Control, Developer Feedback Loop and product guardrails.
8. Run a harmless representative task in sandbox/read-only mode.
9. Define objective success criteria and regression tests.
10. Record version, owner, scope, limitations, review date and rollback.

Reject skills that bypass review, hide failures, disable tests, change protected branches, expose secrets, silently install software or claim unobserved tool access/results.

## 4. Lifecycle

DISCOVERED → SOURCE_REVIEWED → SANDBOX_TESTED → APPROVED → MONITORED → UPDATED or REVOKED.

An update is a new revision and must be reviewed again. Approval is scoped to a capability and permission set, not blanket access.

## 5. Local catalogue format

For each approved skill record name/capability, skills.sh page, upstream repository, exact commit/tag, retrieval date, license, reviewed files and hashes where practical, tool/permission requirements, security findings, test task and result, approved scope, prohibited actions, maintainer, next review date and rollback instructions.

## 6. First-party KEY OS skills to prioritize

- Repository and Release Control navigation.
- Donor due diligence and license/security triage.
- Architecture decision and API contract review.
- PostgreSQL migration and data-integrity review.
- Authentication/session/authorization threat review.
- CRM role-scope and negative-path test design.
- CI failure diagnosis and regression repair.
- Browser acceptance and evidence capture.
- Release readiness and rollback verification.

A first-party skill must define purpose, prerequisites, inputs, exact workflow, outputs, failure handling, safety constraints, tests and version history. Keep skills narrow and composable.

## 7. Recursive skill improvement

Capture task type, time, quality, rework, errors, reviewer corrections and safety incidents. Propose changes only when repeated evidence shows a gap. Test old and new revisions on the same representative cases. Adopt only if quality is non-inferior and efficiency improves measurably. Retain the prior revision for rollback.

Skills cannot edit their own approval status, widen their permissions, alter release gates or self-install into trusted locations.
