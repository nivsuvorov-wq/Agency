# KEY OS — Skills policy

**Status:** concise policy. Historical external-skill research is preserved in [archive/KEY_OS_SKILLS_GOVERNANCE_RESEARCH_2026-12-26.md](archive/KEY_OS_SKILLS_GOVERNANCE_RESEARCH_2026-12-26.md).

- Skills are optional task aids, not a required stage, agent identity, source of authority or substitute for engineering judgment.
- Use a skill only when it is available in the actual runtime and materially reduces effort or risk for the current Release Control item.
- Do not install or execute external scripts by default. Review exact source/revision, license, dependencies, permissions, network/data access and rollback before any authorized use.
- Do not load skill catalogues or perform skill discovery for routine implementation. Search only when an evidenced task gap exists.
- Adapt useful methods manually when activation is unavailable; state clearly that no skill was installed or executed.
- Skills cannot change product scope, owner decisions, permissions, tests, release gates or safety boundaries.
- Keep any future first-party skill narrow, independently testable and tied to a repeated measured failure. Retire it if it adds more overhead than it removes.

**Current runtime fact:** this repository contains no active first-party `SKILL.md` pack. The 2026-12-26 external research was not an installation or activation.
