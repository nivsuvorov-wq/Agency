# KEY OS V46.8 — Authorization Decision Register

Date: 2026-10-21  
Status: **DRAFT / NOT APPROVED / INTERNAL_ONLY**. This register documents decisions that must be made by the product owner. It does not activate permissions or authorize production use.

## Purpose

Keep the technical access rules aligned with the actual service model before any CRM route is mounted. Where business policy is unresolved, the implementation remains fail-closed and internal-only.

## Decisions and recommended safe defaults

| ID | Decision | Current candidate behavior / known gap | Recommended default for discussion | Blocks production? |
|---|---|---|---|---|
| AUTH-01 | Trusted session provider | `createPrincipalResolver` requires injected `resolveSession` and `loadUser`; no host adapter has been verified | Name the actual host/session provider; validate session server-side, load active user authoritatively, strip untrusted identity headers at ingress | Yes |
| AUTH-02 | Contact sharing across agents | Contact detail is readable when the agent has any explicitly assigned lead for that contact | Confirm whether a shared contact is visible to every agent assigned any lead for it, or whether visibility follows one primary owner/team | Yes |
| AUTH-03 | Task visibility predicate | Repository now requires an explicit allowlisted constructor policy: `lead_owner`, `task_assignee`, or `lead_owner_and_assignee`; no policy is designated as approved | Product owner must choose one and confirm the relationship between task assignment and lead ownership. Test fixtures select `lead_owner` only to preserve candidate regression behavior; this is not approval | Yes |
| AUTH-04 | Task assignment | The internal command validates that an assignee is active, but does not itself establish whether the actor may assign to that person | Default agent-created task to self; permit teammate assignment only after an explicit relationship/permission check | Yes before exposing task creation |
| AUTH-05 | Tasks without leads | Excluded from agent task scope | Keep denied until contact/task ownership and reassignment behavior are approved | Yes if such tasks must be supported |
| AUTH-06 | Manager/team scope | No team membership model or team-scoped repository exists | No access from role name alone; require authoritative team membership and SQL-scoped queries | Yes before manager access |
| AUTH-07 | Administrator data access | No broad admin data scope implemented | Separate user/configuration administration from reading client PII and notes; broad data access must be explicit and audited | Yes before admin CRM access |
| AUTH-08 | Operations role | No client-data access granted | Define operational tasks and minimum fields; deny notes, contact details, and exports unless separately approved | Yes before operations access |
| AUTH-09 | Search, counts, exports | Not implemented | Apply the same object scope as direct reads; deny exports by default and audit any future export permission | Yes before adding these endpoints |
| AUTH-10 | Task status transitions | Allowed values are validated, but no business transition graph is enforced | Approve whether cancelled tasks can be reopened, completed tasks can be cancelled, and who may perform each transition | Yes before production mutation |
| AUTH-11 | Audit ledger controls | Status mutation and audit insert are transactional; migration `006_audit_append_only.sql` adds triggers rejecting UPDATE/DELETE/TRUNCATE, but role grants, privileged bypass controls, retention, and review controls remain unresolved | Application role may append but not update/delete audit rows; define privileged access, retention, export, and backup coverage | Yes |
| AUTH-12 | CSRF, Origin, and rate limits | CRM PATCH now fails closed unless an injected `verifyMutationRequest` guard returns exactly `true`; actual host-specific CSRF/Origin validation and shared rate limiting are not implemented | Implement and test CSRF token + Origin validation against the real session mechanism; rate-limit at a shared production layer, not only process memory | Yes before mounting routes |
| AUTH-13 | Offboarding and reassignment | No complete policy for disabled agents, transfers, or orphaned leads/tasks | Disable login immediately; route ownership transfer through an authorized audited workflow; do not silently reassign records | Yes |
| AUTH-14 | Data retention and deletion | No approved retention/deletion schedule for contacts, notes, interactions, or audit events | Define legal/business retention, deletion exceptions, backups, and audit retention before production data use | Yes |
| AUTH-15 | New inbound lead assignment | Public webhook creates leads without `responsible_user_id`, so assigned-agent scoped lists do not show them | Do not auto-assign until routing rules, capacity, fallback, and audit semantics are approved. Proposed minimum: authorized operations/manager assigns via a future audited workflow; unassigned leads must be visible only in an explicitly authorized triage queue. This proposal is not approved and routes stay unmounted | Yes |

## Confirmed technical facts

- CRM routes are not mounted in `server/src/server.mjs`.
- The HTTP route factory receives an injected trusted principal resolver and scoped repositories.
- Lead reads are restricted in SQL to `responsible_user_id` of the active agent.
- Task repository requires explicit policy selection (`lead_owner`, `task_assignee`, or `lead_owner_and_assignee`) and uses that predicate for list, direct read, and status mutation. No policy is approved; test fixtures currently select `lead_owner` for regression continuity. Tasks without leads are excluded under all candidates.
- Contact detail reads are restricted in SQL by existence of at least one lead assigned to the current agent. Contact list/search is disabled.
- Task status update and audit insertion use one transaction; audit insertion failure rolls back the status change. Migration `006_audit_append_only.sql` adds UPDATE/DELETE/TRUNCATE rejection triggers; this is not protection against a database owner/superuser who can alter or disable triggers.
- Live PostgreSQL acceptance has not been completed in this environment.
- Inbound leads are not automatically assigned. `responsible_user_id` remains NULL unless an explicitly reviewed assignment workflow sets it; agent-scoped lists therefore do not show newly ingested leads by design until assignment policy is approved.

## Implementation gate

Do not mount CRM routes until:

1. AUTH-01 through AUTH-03 are explicitly resolved and documented.
2. The route policy and repository predicates agree, especially for task visibility and assignment.
3. A real session adapter is tested; client-provided identity/role/owner fields cannot elevate access.
4. Disposable PostgreSQL acceptance verifies migrations, isolation, and transaction rollback.
5. Audit access/retention, CSRF/origin, rate limits, privacy review, and backup/recovery checks are complete.

## Current decision

No business policy is inferred or treated as approved by this register. Keep release status `INTERNAL_ONLY`; preserve V45.9 as the rollback baseline.


## Current-main precedence — 2026-12-24 (G163)

This V46.8 register is a dated draft of earlier authorization decisions. Its statement that CRM routes are not mounted and its instruction to resolve AUTH-01–AUTH-03 before mounting any route are historical; current main has since mounted a limited first-slice CRM HTTP runtime and employee login/session source. That does not mean the complete authorization model is approved.

- Current route/action/role/source boundaries are in the Main Implementation Catalog, D-05 minimum action policy, authorization matrix and current route-scope trace.
- Current gaps remain: some named read actions are not explicitly invoked by handlers; contact detail is narrow agent-only through an assigned lead and is not exposed by Local Admin BFF; task read relies on repository predicates without a separate named read action; Buyer Matching read/action mapping is incomplete. Do not infer access from role names or route presence.
- MFA is deferred for all first-slice roles; /api/auth/mfa/* returns 404 mfa_deferred. The old register does not authorize mandatory MFA or broader role grants.
- Current product status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Gate A and runtime/security/browser/PostgreSQL acceptance remain NOT_RUN.

Disposition: KEEP this register as historical decision provenance. Do not use its old no-route statements as current routing truth or execute its old gate sequence. No permission, route, source or test was changed/run.
\n\n## Superseding owner decision — signed inbound provider leads — 2026-12-30\n\nThe historical statement below that inbound leads are not automatically assigned is superseded for newly accepted signed provider-webhook leads. They are assigned by deterministic, transaction-safe round-robin among active agent-role accounts only; no eligible agent means the lead remains unassigned. Manager reassignment remains a separate protected command. The merged trigger currently applies only to signed_provider_webhook intake. Whether manager-created/manual lead intake should also be auto-assigned remains OPEN pending explicit owner scope; existing agent/manager authorization rules remain unchanged. Normative source: Release Control MVP-06; implementation merged in PR #479, merge commit `1e25cfb73952530d5a1d50e90dabac4ed5e6b71f`. This does not enable public ingress or change release gates.\n