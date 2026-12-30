---
name: key-os-browser-journey-acceptance
description: Use when a change affects a mounted browser workflow, navigation, forms, empty/error/loading states, session behavior, role-scoped UI, or multi-user interactions.
---

# KEY OS browser journey acceptance

## Procedure
1. Trace the current HTML entrypoint, loaded scripts, authentication/session reveal path, event listeners and actual render root on the candidate SHA.
2. Identify actor roles, owned records, permitted actions and explicit denial cases from approved KOS contracts.
3. Reuse the existing Chromium acceptance harness and fixtures. Do not create a second browser framework without measured need.
4. Drive the real mounted UI and real API/BFF path; use synthetic users and records only.
5. Cover the full state lifecycle: initial, loading, success, empty, validation error, authorization denial, server failure, stale response, retry and browser navigation where relevant.
6. For multi-agent journeys, verify own-record access and cross-agent denial, manager aggregate scope, concurrency, retries and audit attribution.
7. Assert visible user outcomes, not implementation-specific selectors or private function names unless the test is explicitly a source contract.
8. Check accessibility-relevant labels and readable error/empty states.
9. Reconcile browser assertions with PostgreSQL state and audit/history evidence when the changed boundary persists data.
10. Run exact-head Chromium acceptance and relevant post-merge evidence; do not infer pilot readiness from a synthetic browser pass alone.

## Required output
Mounted entrypoint and actor matrix; user-visible assertions; synthetic fixture scope; database/audit oracle; exact SHA and browser/runtime result; untested states.
