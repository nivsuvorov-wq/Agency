---
name: key-os-systematic-debugging
description: Use for a reproducible defect, failed test, regression, unexpected runtime behavior, or CI failure linked to an active KEY OS journey.
---

# KEY OS systematic debugging

## Procedure
1. Pin exact branch, commit SHA, workflow/run/job/runtime and relevant source/test versions.
2. Reproduce the smallest failure with the existing supported test path and synthetic data.
3. Write one falsifiable root-cause hypothesis. Separate observed facts from assumptions.
4. Trace the real mounted path from UI/HTTP entrypoint through BFF, domain service, repository and database; verify current source rather than relying on old reports.
5. Add or identify a regression test that fails for the observed defect before changing implementation.
6. Change the smallest owning layer. Do not broaden contracts or alter unrelated behavior.
7. Run focused L0/L1 and impact-required L2 checks; compare exact failure identities against a valid same-suite/runtime baseline.
8. If two diagnostic iterations fail, stop speculative edits and gather the missing evidence.
9. Review negative paths, privacy, permissions, transaction rollback, retries and adjacent behavior.
10. Verify the exact candidate SHA before claiming resolution.

## CI constraints
Start with run/job/step summaries, annotations and structured reports. Do not retrieve whole-job logs for routine diagnosis. Never treat equal aggregate counts as equal failures. Pending, skipped, missing or incomplete evidence is unverified, not pass. Never weaken, delete, skip or relabel tests to obtain green CI.

## Required output
Observed failure signature; reproduction; root cause with source evidence; regression test; bounded fix; exact checks and SHA; residual uncertainty.
