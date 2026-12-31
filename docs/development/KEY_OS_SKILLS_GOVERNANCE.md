# KEY OS — Skills policy

**Status:** concise policy. Historical external-skill research is preserved in [archive/KEY_OS_SKILLS_GOVERNANCE_RESEARCH_2026-12-26.md](archive/KEY_OS_SKILLS_GOVERNANCE_RESEARCH_2026-12-26.md).

- Skills are optional task aids, not a required stage, agent identity, source of authority or substitute for engineering judgment.
- Use a skill only when it is available in the actual runtime and materially reduces effort or risk for the current Release Control item.
- Do not install or execute external scripts by default. Review exact source/revision, license, dependencies, permissions, network/data access and rollback before any authorized use.
- Do not load skill catalogues or perform skill discovery for routine implementation. Search only when an evidenced task gap exists.
- Adapt useful methods manually when activation is unavailable; state clearly that no skill was installed or executed.
- Skills cannot change product scope, owner decisions, permissions, tests, release gates or safety boundaries.
- Keep each first-party skill narrow, independently testable and tied to a concrete task trigger or repeated measured failure. Retire or revise it if it adds more overhead than it removes.

**Current repository state (2026-12-31):** the first-party Agent Skills pack under .agents/skills/ contains six task procedures: test-first-development, two-axis change review, donor reuse, systematic debugging, PostgreSQL migration review and browser-journey acceptance. The two new procedures adapt well-established public skills.sh workflow patterns to KEY OS constraints; no external package, installer or script was installed or executed. Repository integration is not proof of installation/activation in ChatGPT or any other runtime. Historical external research remains provenance/methodology evidence, not an external skill installation.

**Activation rule:** a compatible coding-agent runtime must load .agents/skills according to its own supported mechanism. In the current ChatGPT GitHub-connector session, no general skills.sh installer or runtime activation API is exposed. Apply the relevant first-party procedure manually from the repository source and state that honestly; never claim runtime activation or independent agents without observable evidence.

**Effectiveness rule:** for the next three completed vertical slices, record applicable skill, trigger, time spent, first-pass acceptance, rework, defects found and any overhead. Keep or revise each skill only when the evidence shows a net quality/efficiency benefit. Skills remain subordinate to AGENTS.md, Engineering Guide, Release Control and approved KOS contracts.
