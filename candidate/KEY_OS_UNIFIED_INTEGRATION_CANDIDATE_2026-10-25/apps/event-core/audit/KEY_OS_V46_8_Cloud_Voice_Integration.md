# KEY OS V46.8 — Cloud voice integration candidate

## Scope
- Preserves V46.7 and adds an opt-in MediaRecorder client and a server-side audio transcription endpoint.
- Uses `gpt-transcribe` by default and keeps the provider key server-side.
- Uploads bounded raw audio (20 MiB max), accepts an explicit MIME allowlist, applies per-principal process-local rate limiting and a provider timeout.
- Does not persist audio or transcript. Returns transcript text into the existing voice input callback; existing V46.7 semantic interpretation can flag corrections/conflicts for review.
- No direct mutation of Event Core stage/state/nextAction from transcription output.

## Security design
- No provider key or shared API token is shipped in frontend code.
- Route denies unauthenticated requests. Authentication is either server-to-server bearer token or user identity injected by a trusted session-aware reverse proxy.
- Service defaults to binding `127.0.0.1`; proxy-auth mode is unsafe if publicly reachable or if inbound `X-Authenticated-User` headers are not stripped and overwritten.
- No raw audio/transcript logging or storage in the handler.

## Verification and limitations
- Automated tests cover auth rejection, content type, provider request construction, safe error mapping, per-principal rate limit, and browser client callback/state path.
- Does not establish production readiness: no OpenAI key, no live provider call, no real microphone/browser/device QA, no session/CSRF integration, no deployed proxy, and no legal/privacy approval.
- `VOICE_TRUST_PROXY_AUTH` requires a real host-app authentication integration before it can be enabled.
- Current server process also requires the existing database and webhook environment variables because the overall ingress service has not been split into independent services.

## Release status
`INTERNAL_ONLY` — candidate for staging integration after the authentication boundary is supplied by the host application.
