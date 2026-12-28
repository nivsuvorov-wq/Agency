# KEY OS — developer tooling reference

**Status:** historical reference; not an active workflow or source of engineering policy.

The previous version described `scripts/dev/test-fast.sh`, `.github/workflows/key-os-fast-feedback.yml` and a developer-container setup. Those paths are absent from the current `main` tree and must not be treated as available commands, CI jobs or configured tooling.

Current execution, risk-based test selection, parallelism, CI diagnosis, security review, skills use and measurement are defined only by the [Engineering Guide](KEY_OS_ENGINEERING_GUIDE.md) and the active [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md).

For an active task, inspect the actual scripts and workflows in the current tree. Do not recreate the historical fast-feedback tooling unless Release Control identifies a measured feedback bottleneck and the proposed change proves isolated execution, exact failure propagation and net reduction in feedback time without weakening assurance.

No additional test lanes, Actions reruns, infrastructure or product scope are authorized by this reference.
