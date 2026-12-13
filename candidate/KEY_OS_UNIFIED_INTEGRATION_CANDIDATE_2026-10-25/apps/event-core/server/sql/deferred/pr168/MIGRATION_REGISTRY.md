# Candidate SQL migration registry

**Status:** internal candidate only. This registry is the explicit migration allowlist for the candidate schema. It is not approval to apply migrations to production.

## Ordered migrations

Apply only these files, in this exact order, after the required backup and schema preflight:

1. `001_init.sql`
2. `002_phone_key_normalization.sql`
3. `003_crm_interactions_tasks.sql`
4. `004_responsible_user_fk.sql`
5. `005_crm_audit_events.sql`
6. `006_audit_append_only.sql`
7. `007_phone_key_ru_normalization.sql`
8. `008_scope_list_order_indexes.sql`
9. `009_relational_integrity_constraints.sql`
10. `010_task_assignment_version.sql`
11. `011_crm_deals.sql`
12. `012_finance_core.sql`
13. `013_employee_sessions.sql`
14. `014_employee_credentials.sql`
15. `015_argon2_phc_parameter_order.sql`
16. `016_login_rate_limit_buckets.sql`
17. `017_lead_assignment.sql`
18. `018_employee_mfa_state.sql`
19. `019_employee_auth_challenges.sql`
20. `020_real_estate_catalog.sql`

Migration 020 depends on the canonical `key_users` identity table, `key_audit_events` ledger, and append-only audit controls established earlier in the chain.

## Manual preflight files — never auto-apply

These files are read-only/manual diagnostics and are deliberately excluded from the ordered migration list:

- `004_responsible_user_preflight.sql`
- `007_phone_key_ru_normalization_preflight.sql`
- `009_relational_integrity_preflight.sql`

Run a preflight only as a separate reviewed step. It must not be picked up by a migration runner, wildcard, or numeric-prefix glob.

## Runner rules

- Do not discover migrations with `*.sql`, numeric-prefix globs, or directory order.
- Use this registry as an explicit allowlist and preserve this order.
- A migration is not considered accepted merely because it exists or is idempotent on a disposable schema.
- The current PostgreSQL acceptance runner applies the ordered chain explicitly and applies migration 020 twice to test idempotent reapplication. That runner has been prepared but not executed.
- No migration in this candidate directory is approved for production use. Production release requires separate schema ownership, backup/restore rehearsal, role/privilege review, and signed release approval.
