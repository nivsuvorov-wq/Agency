# KEY OS — authorization positive/negative test inventory

**Date:** 2026-12-12  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Status:** TEST INVENTORY — existing test source inspected; no test command or CI was run.

## 1. Purpose

Define which authorization boundaries already have test source and which negative cases remain unproven. “Test exists” means source contains a test; it does not mean the test has passed on the current commit. This document must not be interpreted as runtime acceptance.

## 2. Existing test source inspected

| Test file | Existing coverage evidenced by test names/source | Remaining gap for authorization acceptance |
|---|---|---|
| `authz.test.mjs` | Trusted session and active user resolution; malformed/disabled/unknown roles; deny-by-default named actions; object-level access positive/negative and dependency failure | Map each route action to its test; no comprehensive route × role matrix |
| `lead-scope-repository.test.mjs` | Agent assignment predicate; manager agency scope; admin/operations denial; two-agent isolation; malformed IDs and DB failure | Expand wrong-agent tests across every lead-related route and projection |
| `contact-scope-repository.test.mjs` | Agent contact read through assigned lead; malformed/non-agent principal; contact outside assignment | Manager detail endpoint decision; cross-agent reassignment behavior and contact field projection |
| `task-scope-repository.test.mjs` | Executor OR current lead owner; single-record scope; agent-only transition graph; admin/operations and cross-agent denial; audit rollback | Verify all task route response fields and interaction with task reassignment |
| `crm-record-scope-filter-groups.test.mjs` | Mandatory ownership scope remains ANDed with nested OR filters; related-field scope; visible custom columns; unsupported columns rejected | Native PII/free-text projection by role; per-object wrong-agent list/detail cases |
| `crm-http.test.mjs` | Selected auth, CSRF, lead, task, contact, assignment, interaction, metadata, workflow, catalogue, booking, lifecycle and document-register route cases | Route-wide negative matrix; attachment list/upload/complete/download/delete scope; property attachment; generic native-field response exposure |
| `first-slice-crm-runtime.test.mjs` | Actual HTTP boundary for assignment, task completion, interaction and booking-policy cases | Runtime route coverage for attachments, generic records, calendar, deal reads and finance |
| `deal-document-register-repository.test.mjs` | Transaction pool requirement; due-date validation; invalid input/status; unsupported roles denied | Agent wrong-deal and wrong-item scope; manager agency scope; attachment same-deal enforcement; idempotency/replay and version conflicts |
| `deal-lifecycle-repository.test.mjs` | Signed-date requirement, optional evidence, lifecycle graph and legacy handoff rules | Wrong-agent deal scope, manager/agent transition matrix, evidence attachment ownership and cross-deal denial |
| `deal-repository.test.mjs` | Transaction pool and explicit creation policy; command input validation | No dedicated `deal-scope-repository.test.mjs` exists in the inspected test directory; booking wrong-role/lead/property/project conflict matrix needs explicit evidence |
| `crm-attachment-repository.test.mjs` | Agent vs manager list projection; preserves actionable review note/status for agents while omitting reviewer/uploader/verification metadata; role denial; deal-parent scope SQL | Property reads, cross-uploader delete, signed-download parent isolation and full attachment HTTP negative cases |
| `crm-attachment-repository-scan.test.mjs` | Clean/infected scan, scanner outage, integrity mismatch, quarantine, manager review after clean scan | Parent record scope, property reads, cross-uploader delete, field projection and signed-download parent isolation |
| `crm-attachment-scan-gate.test.mjs` | Scan/promote state gate, S3 prefix isolation, delete tombstone and active-scan behavior | Does not establish route/repository role scope or property/lead/deal parent authorization |
| `real-estate-catalog-repository.test.mjs` | SQL parameterization, repeatable-read page/count, filtering and property search | Agent/manager role matrix and developer phone/email projection |
| `crm-showing-feedback-repository.test.mjs` | Idempotent feedback, versioned correction, property belongs to showing, responsible agent and completed showing | HTTP route negative role/CSRF cases and response-field classification |
| `lead-assignment-repository.test.mjs` | Manager authorization, active target agent, row locking, task handoff, replay, rollback, trusted runtime principal | Route preview/commit exhaustive response projection and wrong-role cases for every HTTP method |

## 3. Required negative test cases

### Identity and roles

- AUTH-N01: no session, malformed session, inactive user, unknown role → 401/deny; no repository call.
- AUTH-N02: `admin` and `operations` attempt each first-slice CRM route → deny unless a separately approved policy exists.
- AUTH-N03: forged browser actor/role/owner fields → ignored or rejected; trusted principal remains authoritative.
- AUTH-N04: auth/session/user-store dependency outage → generic 503, not unscoped fallback or misleading 401.

### Record scope

- AUTH-N10: agent A reads/updates agent B lead, contact, task, interaction, deal, timeline, buyer requirement, shortlist, showing feedback and attachment → no data or mutation.
- AUTH-N11: reassignment from A to B immediately changes current-owner access for lead-derived records; test before/after in one transactionally consistent fixture.
- AUTH-N12: manager reads agency/unassigned lead and its related records; agent cannot read unassigned lead.
- AUTH-N13: relation source is in scope but target is not (and inverse) → deny without exposing target existence.
- AUTH-N14: task executor differs from current lead owner → read is permitted only under the explicit executor-OR-owner rule; status mutation remains assignee/transition constrained.
- AUTH-N15: deal's booking agent differs from current lead owner → current behavior denies the former agent; test this behavior only after FIELD-03 is approved.

### Attachments and documents

- AUTH-N20: agent lists/downloads attachment for another agent's lead/contact/deal → deny.
- AUTH-N21: agent reads property attachment not connected to assigned work → expected result is blocked on FIELD-02 policy approval.
- AUTH-N22: agent tries to review an attachment or access review queue → deny; manager can review only a clean available attachment.
- AUTH-N23: agent tries to delete an attachment uploaded by another employee on an otherwise accessible parent → expected result is blocked on attachment deletion policy approval.
- AUTH-N24: attachment parent changes/mismatches between list, detail, download and deal-document link → deny; a deal document item may link only a clean existing attachment on that same deal.
- AUTH-N25: authorized deal agent receives attachment list → assert `review_note` and status are available as actionable feedback, while reviewer/uploader/verification identifiers are absent from the response; manager projection remains extended. Regression test authored in `crm-attachment-repository.test.mjs`, NOT_RUN.
- AUTH-N26: signed-contract evidence attachment cannot be deleted while referenced by lifecycle event.
- AUTH-N27: document item create/transition/link require CSRF verifier, named action, deal scope, strict payload and idempotency/version behavior.

### Field and response projection

- AUTH-N30: each object response asserts only approved native fields for agent and manager.
- AUTH-N31: hidden custom fields are absent from columns, values, filters, sorts, groups and relation projections for each role.
- AUTH-N32: contact phone/email, task description, interaction notes, deal booking agent and developer phone/email obey the approved data classification.
- AUTH-N33: error responses for out-of-scope IDs do not reveal existence, field values, versions, filenames or signed URLs.

### Mutation and method boundaries

- AUTH-N40: every mutation without verifier or with failed verifier → 403 before repository call.
- AUTH-N41: unsupported method, unknown query key, unknown body key and unknown path suffix → 405/400/404 as contracted; no repository call.
- AUTH-N42: stale version, duplicate idempotency key with changed payload, and exact replay → conflict/replay semantics per command contract.
- AUTH-N43: manager-only catalogue, finance, KPI, operations, automation and metadata writes reject agent/admin/operations at HTTP and repository layers.

## 4. Prioritized gaps

| Priority | Work | Why |
|---|---|---|
| P0 | Attachment parent-scope and field-projection tests | Current repository source exposes review metadata to agents and allows property attachment reads without assignment scope; policy decisions are open. |
| P0 | Deal-scope and deal-document repository tests | Deal scope is security-critical; no dedicated deal-scope test file is present in the inspected directory. |
| P0 | Generic native-field projection tests | Current fixed projections include PII and free text; custom-field visibility tests do not prove native field policy. |
| P0 | Wrong-agent tests across all lead-derived routes | Existing lead/contact/task tests are useful but do not cover every route family. |
| P1 | Manager contact and developer contact visibility tests | API/field policy decisions need an explicit expected result. |
| P1 | Full method/query/body negative contract matrix | Prevent route and BFF contract drift. |

## 5. Execution restrictions and status

- Existing tests are source-authored, not confirmed passing in this audit.
- No local test command was run.
- No CI/GitHub Actions were launched; owner instruction against CI remains in force.
- No PostgreSQL, migration, browser or deployment acceptance was performed.
- Convert each approved policy decision into an explicit expected result before adding or changing tests. Do not write tests that encode an unapproved business/security rule.


## 6. Attachment field-projection test update — 2026-12-12

Added `crm-attachment-repository.test.mjs` to cover the role-specific attachment list projection. The agent test asserts that actionable review feedback remains available and `reviewed_by`, `reviewed_at`, `uploaded_by` and `verified_at` are not selected or returned. The manager test asserts the existing extended projection remains. It also checks the deal parent scope predicate and rejects the operations role before database access. Test NOT_RUN.


Current regression test blob: `2cca03298309549c3960145e4de8d14a20e514ed`.
