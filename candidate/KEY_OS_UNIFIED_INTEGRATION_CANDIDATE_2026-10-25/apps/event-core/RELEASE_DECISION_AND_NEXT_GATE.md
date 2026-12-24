# KEY OS V46.0 — QA decision and next gate

Date: 2026-10-17

## Decision
**Core-workflow QA: ACCEPTED (project-owner confirmation).** The project owner confirms that all previously listed browser checks passed, including voice/text entry, transcript editing, saving, reopening the client card, duplicate checks, next-action behavior, and microphone/error fallback behavior.

**Automated regression suite: PASS.** Re-run on 2026-10-17 from the candidate workspace:
- Minimal assembly integrity: PASS
- Runtime smoke: PASS
- Agent command regression/red-team: 12/12
- Object lifecycle: 9 assertions
- Prototype repository: 13 assertions
- Workflow tests: 3/3; full lifecycle checks: 27/27
- Shared voice controller: PASS
- Event result sheet simulation and unsupported-browser fallback: PASS

Owner-reported manual QA is recorded as such; it was not independently performed by the assistant in its runtime.

## Release status
V46.0 can proceed to **controlled integration/release-candidate review**. Do not label it production-ready or deploy it with real client data yet.

Reasons:
- The repository is localStorage-only and prototype-only.
- Server persistence, authentication/authorization (RBAC), multi-user synchronization, backups/recovery, privacy/retention controls, and production AI are unresolved.
- Mobile and broad browser/device compatibility testing is not documented as complete.

## Safe integration plan
1. Preserve `KEY_OS_V45_9_Agent_Command_Fix.zip` unchanged as the rollback baseline.
2. Keep the V46.0 candidate archive and release JSX immutable; record checksums.
3. Integrate only the approved minimal-core changes into a separate release branch/workspace.
4. Rebuild and run `npm test` after integration.
5. Compare the integrated artifact to the tested candidate; investigate any unexplained source or manifest drift.
6. Do not introduce deferred V44/V45 modules or additional AI features during this integration.
7. Keep release gate `INTERNAL_ONLY` until the production blockers above have been addressed and verified.

## Artifact checksum
`release/KEY_OS_Event_Core_v46_0_Minimal.jsx`
SHA-256: `f74d1ae87462d132c1b553ed48ddb164fb074008f96d11b8352173e9e574f45c`
Size: 493,808 bytes

## Next product step
After the controlled integration review, prioritize requirements for reliable server-side storage and access control before adding more automation. The intended product principle remains: the agent records a client interaction naturally; KEY OS preserves context and agreements and makes the next action clear, without making the agent manage the system.

## V46.6 candidate update — 2026-10-18

V46.6 extracts first-task object construction from `createClient` into `keyBuildPrototypeLeadFirstTask`. Automated regression suite passes, including new task projection and schedule-conflict checks. This is not a production approval: browser QA for this candidate has not been performed, and localStorage-only persistence, server auth/RBAC, multi-user consistency, backup/recovery and privacy/retention review remain blockers. Keep `INTERNAL_ONLY` and do not use real client personal data. Details: `audit/KEY_OS_V46_6_Lead_First_Task_Projection.md`.

## V46.8 cloud voice transcription candidate — 2026-10-18

Added a private server-side `/api/voice/transcribe` endpoint using OpenAI Audio Transcriptions (`gpt-transcribe` default), an opt-in browser `MediaRecorder` client, a 20 MiB request limit, content-type allowlist, authentication-before-buffering, per-principal process-local rate limit, provider timeout and safe error mapping. Audio and transcript are not persisted or logged by the handler. The returned text reuses the V46.7 review-first interpretation path and does not mutate Event Core state by itself.

Automated regression suite passes, including new tests for auth, MIME validation, upstream request construction, safe provider errors, rate limiting and client state/transcript callbacks. Provider calls are mocked; no credentials, deployment, live mic QA or browser/device QA were available.

**Decision: INTERNAL_ONLY.** Before staging enablement, the host application must connect real session authentication and CSRF protections to the trusted reverse proxy, strip client-supplied identity headers, set the server-only provider key, complete consent/privacy/retention review, and run real browser/device tests. Do not place `VOICE_API_TOKEN` or `OPENAI_API_KEY` in frontend code. See `audit/KEY_OS_V46_8_Cloud_Voice_Integration.md`.


## Current-main precedence — 2026-12-24 (G163)

The V46.0/V46.8 QA and release decisions above apply only to the historical browser/localStorage candidate and its recorded owner-reported/manual and automated checks. They do not describe the current Event Core CRM release state or current acceptance.

- The V46 browser app remains a preserved localStorage prototype, not the canonical CRM runtime. Current backend source/wiring is in the Main Implementation Catalog and Event Core server README.
- Current product status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Current Node/Actions/PostgreSQL/browser/runtime/deployment acceptance is NOT_RUN unless exact-SHA evidence is separately recorded in Release Control.
- No production approval or new staging enablement follows from this historical QA decision. Use Release Control §3C for the only active work order and release gates.

Disposition: KEEP as historical V46 candidate QA provenance; do not treat it as current release approval or execute its old integration sequence.
