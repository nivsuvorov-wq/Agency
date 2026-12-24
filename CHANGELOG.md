# Changelog

> **Current status (2026-12-24):** repository visibility is `PUBLIC`; product status is `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Public visibility does not grant production approval or authorize real client data. Current inventory snapshot: 917 tracked files; see the current source manifest and Release Control for authoritative counts and work status.

## 2026-12-24 — Repository inventory and status reconciliation

- Continued the repository-wide §3C inventory through checkpoints G135–G141: archive provenance, internal release snapshots and checksums, isolated spike clusters, seven active workflow definitions, package/configuration surfaces, governance documents and public repository metadata.
- Reconciled the candidate workspace README with current main: Event Core is the canonical CRM backend/API/persistence owner; Local Admin is UI/BFF-only; source-level composition is not production readiness.
- Reconciled current public repository visibility with the internal-product / not-production-ready boundary.
- Confirmed that the repository root currently has no `LICENSE` or `SECURITY.md`. No license grant or vulnerability-reporting contact/channel is inferred. These require explicit owner/legal/security decisions before adding claims or terms.
- Confirmed the complete `.github/` directory listing contains only `pull_request_template.md` and `workflows/`; the `ISSUE_TEMPLATE/` directory is absent. The workflows directory contains exactly seven YAML files.
- No tests, GitHub Actions, package installation, runtime, database, migrations or deployment were run as part of this documentation inventory.

## Historical notes from earlier repository snapshots

The following entries preserve the original change notes. They describe earlier work and are not an assertion that those items remain unreleased or that the repository is private/internal-only today.

- Establish private repository foundation and working conventions.
- Add repository map, security defaults and source-package provenance notes.
- Preserve KEY OS release boundary as INTERNAL_ONLY.
- Harden Event Core voice provider responses with streamed size limits, cancellation, timeout/configuration guards and bounded process-local limiting.
- Remove forced test-process exit so Event Core/server tests must shut down naturally.
- Add MVP readiness and code-health audit; preserve the INTERNAL_ONLY release boundary.
- Reconcile candidate snapshot documentation with the current Event Core / Local Admin ownership boundary and later PostgreSQL 16 CI evidence.
- Align candidate package and lockfile Node engine declarations at `>=22`; refresh and verify the lockfile integrity manifest.
- Audit the main tree and add a source/wiring catalog plus machine-readable manifest for the 2026-12-14 snapshot.
- Refresh root README, repository index, agent instructions, Local Admin README/manifest and technical status; mark pre-integration source baselines as historical.
- Record the BFF catalogue routing gap and distinguish mounted source from modules that are present but not runtime-wired.
- Record the 905-file intermediate inventory and the 15 automatic checks that failed before runner/steps started; no code-test result was inferred.
