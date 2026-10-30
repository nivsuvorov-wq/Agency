# KEY OS V46.7 — Voice integration and interpretation candidate

Date: 2026-10-18

## Scope
A separate candidate based on the V46.6 source. V46.6 is preserved unchanged in the original archive.

### Integration fixes
- The shared voice controller exposes `getState()` and emits consistent state snapshots.
- The controller supports the current `onTranscript`/`onStateChange` contract and compatibility callbacks `onFinalText`, `onInterimText`, `onState`, and `onError`.
- The client composer now consumes the canonical transcript callback instead of expecting callback names the controller never emitted.
- Final transcript state is replaced with the controller's cumulative final text rather than concatenating the cumulative transcript repeatedly.
- Client-card state reflects the controller lifecycle; a transcript event no longer falsely forces the microphone state to `LISTENING`.
- Stale interim text is cleared when the browser emits a final result or no interim fragment.

### Voice interpretation
- Added `KEYVoiceIntelligence` with conservative intent classification, client-needs extraction through the existing semantic adapter, self-correction detection, conflict flags, and a review-needed hint.
- Self-corrections and conflicting/ambiguous facts are not automatically merged into empty client fields; semantic extraction is retained as evidence and deferred for review.
- The interpretation layer never mutates Event Core stage, state, or next action.
- UI shows a short review warning when transcript contains detected ambiguity or a self-correction.

## Important limitation
This is not yet Aqua Voice / ChatGPT / Gemini quality speech recognition. The current recognizer still relies on browser `SpeechRecognition`/`webkitSpeechRecognition`; this candidate repairs its integration and improves transcript interpretation after recognition. A model-backed audio transcription path requires a secure authenticated server endpoint, audio capture/upload, server-side provider credentials, privacy/retention controls, timeouts, quotas, and provider-failure tests. Do not put an API key in the browser bundle.

## Verification
- `npm run build`: PASS; component and assembled artifact checksums match manifest.
- `npm test`: PASS across existing regressions plus voice-intelligence tests.
- New tests cover controller/composer transcript propagation, state synchronization, intent, fact extraction, self-correction flags, and no Event Core mutation.
- No real microphone/browser/device test was run in this environment. Automated tests use a simulated SpeechRecognition implementation.

## Release decision
`INTERNAL_ONLY`. Do not use real client personal data. Browser/device QA, server-side model-backed transcription, authentication/RBAC, and production privacy controls remain open.
