# Changelog

## Unreleased
- Establish private repository foundation and working conventions.
- Add repository map, security defaults and source-package provenance notes.
- Preserve KEY OS release boundary as INTERNAL_ONLY.
- Harden Event Core voice provider responses with streamed size limits, cancellation, timeout/configuration guards and bounded process-local limiting.
- Remove forced test-process exit so Event Core/server tests must shut down naturally.
- Add MVP readiness and code-health audit; preserve the INTERNAL_ONLY release boundary.
- Reconcile candidate snapshot documentation with the current Event Core / Local Admin ownership boundary and later PostgreSQL 16 CI evidence.
- Align candidate package and lockfile Node engine declarations at `>=22`; refresh and verify the lockfile integrity manifest.
