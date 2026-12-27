# Argon2id reference benchmark

This benchmark measures the current explicit Argon2id candidate on GitHub-hosted Ubuntu 22.04 runners across Node 22, 24 and 26.

**It is not a production parameter approval.** The candidate values (64 MiB memory, time cost 3, parallelism 2, 32-byte output, 16-byte salt) are copied from the current first-slice auth configuration fixture. They remain unapproved for deployment.

The benchmark reports:
- sequential hash and verify p50/p95 latency;
- concurrent verify batch latency and throughput at concurrency 1, 2, 4, 8 and 10;
- peak process RSS and process CPU time;
- Node version, OS and architecture.

It uses only a synthetic password and generated PHC hash. It does not read accounts, production configuration, secrets or customer data. It does not change application policy or enforce latency thresholds.

CI runner measurements are reference data only. Production values still require benchmarking on the selected deployment image, architecture, memory limit and CPU allocation, plus an explicit owner decision. No production config, migration, service or deployment is changed.
