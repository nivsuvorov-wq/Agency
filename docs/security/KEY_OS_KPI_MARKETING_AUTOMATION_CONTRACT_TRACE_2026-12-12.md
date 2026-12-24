# KEY OS — KPI, marketing and automation contract trace

**Date:** 2026-12-12  
**Branch:** \`feature/key-os-phase2-won-milestone-ui\`  
**Status:** STATIC SOURCE TRACE / TWO SOURCE FIXES APPLIED / TESTS NOT RUN  
**Product:** \`INTERNAL_ONLY\`

## 1. Evidence

- Local Admin \`public/app.js\`: \`a7461fd8f06150096c36c814623e885009e70962\`.
- Event Core \`crm-http.mjs\`: \`cecc871419edb29c2d40a892471c4c13aee14c93\`.
- \`agent-kpi-repository.mjs\` after fix: \`321be6fd64d16c90bffac2ba37c2aceb5457ef00\`.
- \`crm-marketing-spend-repository.mjs\` after fix: \`b2fc85fc05a0659eba134f5a8d7b79a2f018e318\`.
- \`crm-workflow-engine-repository.mjs\`: \`810ab11c9a5a42d1754a055accef84023b6cebf3\`.
- \`crm-workflow-automation-repository.mjs\`: \`298a4c8dfdeee68637d5192e20336e11818fb2f7\`.
- Added tests:
  - \`tests/agent-kpi-repository.test.mjs\`: \`100038418b63f7ed41199c6327c388834f4808cf\`.
  - \`tests/crm-marketing-spend-repository.test.mjs\`: \`42bf6d5daf685b2bd04f3ccf7be453f493abdfc8\`.

## 2. KPI contracts

- UI reads agents, plans and performance using \`periodMonth=YYYY-MM-01\`.
- Plan creation sends \`agentId\`, \`periodMonth\`, a list of metric/number targets and \`idempotencyKey\`.
- HTTP route allowlist matches these fields; repository validates manager role, active target agent, month boundary, unique metric set and numeric target bounds.
- KPI plan creation is transactionally serialized per agent and month and creates a new plan version.

### Defect found and fixed — KPI idempotency payload mismatch

Before the fix, a retry using an existing actor-scoped idempotency key checked only agent and month. It returned the prior plan as a duplicate even if one or more target values had changed. The UI retains the same key after a failed request, so editing targets and retrying could silently return the old plan.

**Fix:** existing plan targets are now loaded and compared as a metric/value set. Same key + same agent/month/targets returns duplicate; same key with changed target set returns 409 \`idempotency_conflict\`. Target order does not affect equivalence.

Added unit coverage for same-payload replay and changed-target conflict. Test is authored, **NOT_RUN**.

## 3. Marketing spend contracts

- UI sends \`spendDate\`, \`source\`, \`channel\`, \`campaign\`, \`amount\`, \`currency\`, \`note\`.
- HTTP route accepts these fields and delegates to a manager-only repository.
- Repository validates ISO date, bounded text, currency and positive amount; write and audit share one transaction.
- Marketing spend read path uses \`from/to\`; analytics uses the same period shape.

### Defect found and fixed — binary floating-point decimal validation

Before the fix, the repository checked \`Math.round(n*100)===n*100\`. JavaScript represents some ordinary decimal values in binary such that \`1.15*100\` becomes \`114.99999999999999\` and \`2.55*100\` becomes \`254.99999999999997\`. The UI converts the form amount to Number before sending, so valid two-decimal inputs could be rejected.

**Fix:** amount validation now validates the canonical decimal string with at most two fractional digits, checks the numeric cap, and pads the fractional part to exactly two digits without multiplying a binary float.

Added tests for valid values (including 1.15 and 2.55), invalid excess precision, zero, negative and over-cap amounts. Test is authored, **NOT_RUN**.

### Marketing spend retry gap

The marketing spend command has no idempotency key in its UI payload, HTTP contract or repository schema. If the insert commits but the response is lost, a user retry can create a second spend entry. Track as **MKT-RETRY-01 / P1**. A durable request key requires a schema/unique-constraint design and migration; do not treat a UI-only key as sufficient.

## 4. Automation contracts

- Workflow definition create sends \`requestId\`, and the repository validates it, requires manager principal, uses it as the unique command key, and compares the existing definition on replay.
- Workflow definition update validates the same definition contract and uses a row lock plus audit record.
- Workflow execution sends only \`limit\`; HTTP bounds it and repository requires manager. Runs are deduplicated by workflow/source-event identity.
- SLA policy update sends \`policyKey\`, \`enabled\`, \`thresholdMinutes\`, \`requestId\`; repository limits policy keys and threshold and records audit.
- Preview/list reads are manager-guarded by their repositories.

No definite UI payload mismatch was identified in the inspected KPI, marketing-spend and automation mutation paths.

### Automation retry note

SLA policy update records \`requestId\` in audit but does not deduplicate by it. Repeating an identical policy update can create another audit event. This does not bypass policy validation or manager authorization, but retry semantics should be made explicit. Track as **AUTO-RETRY-01 / P2** unless audit-volume policy requires stronger deduplication.

## 5. Follow-up IDs

1. **KPI-IDEMP-01 / FIXED IN SOURCE:** compare complete target set on duplicate plan request; test authored/not run.
2. **MKT-AMOUNT-01 / FIXED IN SOURCE:** avoid binary float arithmetic for decimal validation; test authored/not run.
3. **MKT-RETRY-01 / P1:** add durable marketing-spend command idempotency and unique DB constraint.
4. **AUTO-RETRY-01 / P2:** decide whether repeated SLA policy writes should deduplicate audit by requestId.
5. **KPI-READ-01 / P1:** complete KPI performance SQL, cohort and period-boundary audit.
6. **MKT-READ-01 / P1:** reconcile marketing spend ledger, analytics aggregation and ROMI denominator/source semantics.

## 6. Verification boundaries

- Static source review and source edits only.
- Added tests are authored, **NOT_RUN**.
- No CI/GitHub Actions launched or rerun.
- No PostgreSQL, migrations, browser acceptance, deployment or real data.
- The marketing spend idempotency schema gap remains open; no migration was created or run.
- No claim of production readiness or runtime acceptance.


## Current-main route and product-status reconciliation — 2026-12-24

This trace is evidence from `feature/key-os-phase2-won-milestone-ui`, not proof that its KPI/marketing/automation endpoints or UI are available on current `main`. Its source SHAs and test paths above are branch provenance. The two source fixes described here (KPI full-target idempotency and decimal-string marketing-spend validation) do not imply those modules were merged or mounted.

Current-main implementation catalog §§4.8–4.10, source manifest and cross-module source-wiring audit take precedence:
- Finance, marketing spend/analytics, sales analytics and agent KPI modules are source/candidate artifacts outside the first-slice runtime composition; no corresponding KPI/marketing route family is present in current CRM HTTP or Local Admin BFF/UI.
- The marketing attribution integration spec and webhook route described in candidate Event Core README/server README are candidate-branch artifacts, not a current-main inbound form integration.
- The KPI/marketing metric, spend, idempotency, cohort and ROMI follow-ups remain design/source-review items. Tests mentioned above remain authored but NOT_RUN. No live campaign, spend, attribution, agent scorecard, ROMI or workflow automation is accepted on current main.
- The root CFO Cockpit remains isolated and is not the source of live KPI or finance data.

**Correct disposition:** KEEP this trace as branch-level payload/source-defect provenance; do not use it as current-main route inventory or runtime acceptance. Current repository visibility is `PUBLIC`; product status is `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. No source, schema, route, UI, test, Actions, runtime, database, migration or deployment was changed or executed.
