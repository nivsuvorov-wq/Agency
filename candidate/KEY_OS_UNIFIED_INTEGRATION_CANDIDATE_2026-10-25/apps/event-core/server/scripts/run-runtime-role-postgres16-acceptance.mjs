import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import pg from 'pg';
import { runMigrations } from '../src/migration-runner.mjs';
import { assertLivePostgresTestTarget, validatePostgresTestTarget } from '../src/postgres-test-safety.mjs';
import { assertAuthSessionStore } from '../tests/auth-session-postgres-assertions.mjs';
import { assertEmployeeCredentialLifecycle } from '../tests/employee-credential-postgres-assertions.mjs';
import { assertEmployeeFirstLoginLifecycle } from '../tests/employee-first-login-postgres-assertions.mjs';
import { assertFirstAdminBootstrap } from '../tests/first-admin-bootstrap-postgres-assertions.mjs';
import { assertPostgresLoginRateLimiter } from '../tests/login-rate-limiter-postgres-assertions.mjs';
import { assertRealEstateCatalog } from '../tests/real-estate-catalog-postgres-assertions.mjs';
import { assertEventCoreHttpPostgresAcceptance } from '../tests/event-core-http-postgres-acceptance.mjs';
import { createBuyerMatchingRepository } from '../src/buyer-matching-repository.mjs';
import { createContactIdentityReviewRepository } from '../src/contact-identity-review-repository.mjs';
import { createCrmAttachmentRepository } from '../src/crm-attachment-repository.mjs';
import { createAttachmentStorageFromEnv } from '../src/attachment-storage-runtime.mjs';
import { createAttachmentScannerFromEnv } from '../src/attachment-scanner-runtime.mjs';

const runtimeRole = 'keyos_runtime_acceptance';
const migrationRole = 'keyos_migrator_acceptance';
const bootstrapRole = 'keyos_bootstrap_owner';
let acceptanceStage = 'startup';
const databaseName = 'keyos_test';
const testUrl = process.env.KEY_OS_TEST_DATABASE_URL;
const migrationUrl = process.env.DATABASE_MIGRATION_URL;
const runtimeUrl = process.env.DATABASE_URL;
const bootstrapUrl = process.env.KEY_OS_BOOTSTRAP_DATABASE_URL;
const allowDestructiveTests = process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS;

function sameTarget(a, b) {
  const x = new URL(a), y = new URL(b);
  return x.protocol === y.protocol && x.hostname === y.hostname &&
    (x.port || '5432') === (y.port || '5432') && x.pathname === y.pathname;
}
function ident(value) {
  if (!/^[a-z][a-z0-9_]*$/.test(value)) throw new Error('unsafe_static_identifier: ' + value);
  return '"' + value + '"';
}

const SELECT = {
  key_users: ['id','role','active','display_name','email'],
  key_user_credentials: ['user_id','username','username_normalized','password_hash','activated_at','provisioned_by','idempotency_key','version','must_change_password','temporary_password_expires_at'],
  key_user_activation_tokens: ['id','user_id','purpose','token_hash','expires_at','consumed_at','revoked_at'],
  key_user_auth_challenges: ['id','user_id','purpose','token_hash','expires_at','consumed_at','failed_attempts','credential_version'],
  key_user_mfa: ['user_id','state'],
  key_sessions: ['id','user_id','token_hash','csrf_token_hash','expires_at','idle_expires_at','revoked_at','last_seen_at'],
  key_login_rate_limit_buckets: ['bucket_hash','window_started_at','attempts','blocked_until','updated_at'],
  key_leads: ['lead_id','contact_id','provider','submission_id','raw_metadata','received_at','request_type','source','channel','property','interest_type','interest','status','lifecycle_version','qualification_status','disqualification_reason','responsible_user_id','next_action','next_action_at','assignment_version'],
  key_deals: ['id','lead_id','property_id','booking_agent_id','contact_id','booked_at'],
  key_lead_status_commands: ['actor_id','request_id','payload_hash','result'],
  key_lead_assignment_commands: ['actor_id','request_id','payload_hash','result'],
  key_tasks: ['id','contact_id','lead_id','interaction_id','title','description','assigned_to','created_by','due_at','priority','status','assignment_version','created_at','updated_at'],
  key_interactions: ['id','contact_id','lead_id','calendar_event_id','actor_id','idempotency_key','channel','direction','outcome','notes','occurred_at'],
  key_audit_events: ['id','actor_id','actor_type','event_type','entity_type','entity_id','request_id','occurred_at'],
  key_contacts: ['id','name','merged_into_contact_id','active_merge_event_id'],
  key_contact_points: ['id','contact_id','kind','display_value','normalized_value','normalization_version','is_primary','created_at'],
  key_contact_identity_review_cases: ['id','lead_id','provisional_contact_id','status','match_summary','created_at'],
  key_contact_identity_review_candidates: ['review_case_id','candidate_contact_id','matched_kinds'],
  key_contact_merge_events: ['id','review_case_id','source_contact_id','target_contact_id','actor_id','action','request_id','request_hash','reverses_event_id','created_at'],
  key_developers: ['id','name','legal_name','website','phone','email','description','status','created_by','updated_by','created_at','updated_at','version'],
  key_projects: ['id','developer_id','name','city','address','description','website','status','created_by','updated_by','created_at','updated_at','version'],
  key_properties: ['id','project_id','building','section','unit_number','rooms','area_sqm','floor','floors_total','price','currency','finishing','layout_url','description','external_availability','source_kind','source_label','source_note','availability_checked_at','price_checked_at','created_by','updated_by','created_at','updated_at','version'],
  key_calendar_events: ['id','lead_id','contact_id','title','description','starts_at','ends_at','status','location','event_purpose','responsible_agent_id','attendance_result','created_by','updated_by','version','created_at','updated_at'],
  key_calendar_event_attendees: ['event_id','user_id','response','removed_at','added_at'],
  key_calendar_event_properties: ['event_id','property_id','linked_by','removed_at','created_at'],
  key_calendar_event_command_idempotency: ['actor_id','request_id','command_type','event_id','payload_hash','result','created_at'],
  key_deal_lifecycle_events: ['id','deal_id','sequence_no','actor_id','from_status','to_status','note','idempotency_key','evidence_attachment_id','signed_at','created_at'],
  key_buyer_requirements: ['id','lead_id','property_type','city','districts','budget_min','budget_max','rooms_min','rooms_max','area_min_sqm','area_max_sqm','payment_methods','mortgage_preferred','desired_move_in','notes','status','created_by','updated_by','created_at','updated_at','property_type_explicit','criterion_importance'],
  key_buyer_shortlist_items: ['id','requirement_id','property_id','status','position','note','created_by','updated_by','created_at','updated_at'],
  key_crm_attachments: ['id','parent_type','parent_id','storage_key','original_filename','detected_media_type','byte_size','sha256_hex','state','uploaded_by','idempotency_key','scan_provider_ref','scan_result','created_at','verified_at','scanned_at','deleted_at','deleted_by','review_status','reviewed_by','reviewed_at','review_note'],
  key_finance_commission_bases: ['id','deal_id','deal_type','currency','expected_commission','expected_commission_confirmed','evidence_refs','partner_ref','partner_terms_version_ref','ddu_date','act_date','created_by','updated_by','idempotency_key','version','last_request_id','updated_at'],
  key_finance_commission_basis_evidence: ['commission_basis_id','attachment_id','linked_by','linked_at','request_id','idempotency_key'],
  key_finance_commission_basis_evidence_revocations: ['commission_basis_id','attachment_id','revoked_by','reason_code','revoked_at','request_id','idempotency_key'],
  key_finance_expenses: ['id','deal_id','status','amount','currency','category','incurred_date','planned_date','due_date','cost_type','cost_class','evidence_ref','created_by','idempotency_key','version','updated_at'],
  key_finance_movements: ['id','movement_date','movement_type','direction','amount','currency','deal_id','expense_id','agent_id','compensation_month','transfer_group_id','reversal_of_id','counterparty_ref','purpose','account_ref','evidence_ref','reconciliation_status','created_by','idempotency_key','version','created_at'],
  key_schema_migrations: ['version','filename','checksum_sha256']
};
const INSERT = {
  key_users: ['email','display_name','role','active'],
  key_user_credentials: ['user_id','username','password_hash','provisioned_by','updated_by','idempotency_key','version','last_request_id'],
  key_user_activation_tokens: ['user_id','purpose','token_hash','created_by','expires_at','request_id','last_request_id'],
  key_user_auth_challenges: ['user_id','purpose','token_hash','expires_at','credential_version','last_request_id'],
  key_sessions: ['user_id','token_hash','csrf_token_hash','expires_at','idle_expires_at'],
  key_login_rate_limit_buckets: ['bucket_hash','window_started_at','attempts','blocked_until','updated_at'],
  key_leads: ['lead_id','contact_id','provider','submission_id','external_lead_id','received_at','request_type','source','channel','utm_source','utm_medium','utm_campaign','utm_content','utm_term','yclid','landing_page','property','interest_type','interest','status','raw_metadata','created_at','updated_at'],
  key_lead_status_commands: ['actor_id','request_id','payload_hash','result'],
  key_lead_assignment_commands: ['actor_id','request_id','payload_hash','result'],
  key_lead_assignments: ['lead_id','previous_assignee_id','new_assignee_id','actor_id','request_id','reason'],
  key_task_assignments: ['task_id','lead_id','previous_assignee_id','new_assignee_id','actor_id','request_id'],
  key_tasks: ['contact_id','lead_id','interaction_id','title','description','assigned_to','created_by','due_at','priority'],
  key_interactions: ['contact_id','lead_id','actor_id','idempotency_key','channel','direction','outcome','notes','occurred_at'],
  key_audit_events: ['actor_id','event_type','entity_type','entity_id','before_state','after_state','request_id','occurred_at'],
  key_contacts: ['name','phone','email','first_touch','last_paid_touch','created_at','updated_at'],
  key_contact_points: ['contact_id','kind','display_value','normalized_value','normalization_version','is_primary'],
  key_contact_identity_review_cases: ['lead_id','provisional_contact_id','match_summary'],
  key_contact_identity_review_candidates: ['review_case_id','candidate_contact_id','matched_kinds'],
  key_contact_merge_events: ['source_contact_id','target_contact_id','actor_id','action','request_id','request_hash','reverses_event_id','review_case_id'],
  key_developers: ['name','legal_name','website','phone','email','description','status','created_by','updated_by'],
  key_projects: ['developer_id','name','city','address','description','website','status','created_by','updated_by'],
  key_properties: ['project_id','building','section','unit_number','rooms','area_sqm','floor','floors_total','price','currency','finishing','layout_url','description','external_availability','source_kind','source_label','source_note','availability_checked_at','price_checked_at','created_by','updated_by'],
  key_calendar_events: ['lead_id','contact_id','title','description','starts_at','ends_at','location','created_by','updated_by','event_purpose','responsible_agent_id'],
  key_calendar_event_attendees: ['event_id','user_id'],
  key_calendar_event_properties: ['event_id','property_id','linked_by'],
  key_calendar_event_command_idempotency: ['actor_id','request_id','command_type','event_id','payload_hash','result'],
  key_deal_lifecycle_events: ['deal_id','sequence_no','actor_id','from_status','to_status','note','idempotency_key','evidence_attachment_id','signed_at'],
  key_property_history: ['property_id','actor_id','event_type','before_state','after_state'],
  key_buyer_requirements: ['lead_id','property_type','city','districts','budget_min','budget_max','rooms_min','rooms_max','area_min_sqm','area_max_sqm','payment_methods','mortgage_preferred','desired_move_in','notes','status','property_type_explicit','criterion_importance','created_by','updated_by'],
  key_buyer_shortlist_items: ['requirement_id','property_id','position','note','created_by','updated_by'],
  key_crm_attachments: ['id','parent_type','parent_id','storage_key','original_filename','detected_media_type','byte_size','state','uploaded_by','idempotency_key'],
  key_crm_attachment_audit: ['attachment_id','actor_id','action','details'],
  key_finance_commission_bases: ['deal_id','deal_type','currency','expected_commission','expected_commission_confirmed','evidence_refs','partner_ref','partner_terms_version_ref','ddu_date','act_date','created_by','updated_by','idempotency_key','last_request_id'],
  key_finance_commission_basis_evidence: ['commission_basis_id','attachment_id','linked_by','request_id','idempotency_key'],
  key_finance_commission_basis_evidence_revocations: ['commission_basis_id','attachment_id','revoked_by','reason_code','request_id','idempotency_key'],
  key_finance_movements: ['movement_date','movement_type','direction','amount','currency','deal_id','expense_id','agent_id','compensation_month','transfer_group_id','reversal_of_id','counterparty_ref','purpose','account_ref','created_by','idempotency_key']
};
const UPDATE = {
  key_users: ['active','updated_at'],
  key_user_credentials: ['password_hash','activated_at','password_changed_at','must_change_password','temporary_password_expires_at','updated_by','version','last_request_id'],
  key_user_activation_tokens: ['consumed_at','consumed_by','revoked_at','revoked_by','last_request_id'],
  key_user_auth_challenges: ['failed_attempts','consumed_at','last_request_id'],
  key_sessions: ['last_seen_at','idle_expires_at','revoked_at'],
  key_login_rate_limit_buckets: ['window_started_at','attempts','blocked_until','updated_at'],
  key_leads: ['status','lifecycle_version','updated_at','responsible_user_id','assignment_version'],
  key_tasks: ['assigned_to','status','assignment_version','updated_at'],
  key_contacts: ['merged_into_contact_id','merged_at','merged_by','active_merge_event_id','updated_at'],
  key_contact_identity_review_cases: ['status','resolved_by','resolved_at','resolution_request_id','survivor_contact_id','merge_event_id'],
  key_developers: ['name','legal_name','website','phone','email','description','status','updated_by','updated_at','version'],
  key_projects: ['developer_id','name','city','address','description','website','status','updated_by','updated_at','version'],
  key_calendar_events: ['title','description','starts_at','ends_at','location','status','responsible_agent_id','attendance_result','updated_by','updated_at','version'],
  key_calendar_event_attendees: ['response','removed_at'],
  key_calendar_event_properties: ['linked_by','removed_at'],
  key_calendar_event_command_idempotency: ['result'],
  key_properties: ['project_id','building','section','unit_number','rooms','area_sqm','floor','floors_total','price','currency','finishing','layout_url','description','external_availability','source_kind','source_label','source_note','availability_checked_at','price_checked_at','updated_by','updated_at','version'],
  key_buyer_requirements: ['property_type','city','districts','budget_min','budget_max','rooms_min','rooms_max','area_min_sqm','area_max_sqm','payment_methods','mortgage_preferred','desired_move_in','notes','status','property_type_explicit','criterion_importance','updated_by','updated_at'],
  key_buyer_shortlist_items: ['status','position','note','updated_by','updated_at'],
  key_crm_attachments: ['state','storage_key','scan_result','sha256_hex','scanned_at','verified_at','review_status','reviewed_by','reviewed_at','review_note','deleted_at','deleted_by','scan_provider_ref'],
  key_finance_commission_bases: ['expected_commission_confirmed','evidence_refs','updated_by','updated_at','version','last_change_reason','last_request_id'],
  key_finance_movements: ['reconciliation_status','evidence_ref','reconciled_by','reconciled_at','reconciliation_request_id','version']
};

async function grantMap(client, map, kind) {
  for (const [table, columns] of Object.entries(map)) {
    const result = await client.query(
      'SELECT column_name FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2',
      ['public', table]
    );
    const present = new Set(result.rows.map(row => row.column_name));
    const missing = columns.filter(column => !present.has(column));
    if (missing.length) throw new Error('Missing columns in ' + table + ': ' + missing.join(', '));
    const list = [...new Set(columns)].map(ident).join(', ');
    await client.query('GRANT ' + kind + ' (' + list + ') ON TABLE public.' + ident(table) + ' TO ' + ident(runtimeRole));
  }
}
async function grantRuntime(client) {
  await client.query('GRANT USAGE ON SCHEMA public TO ' + ident(runtimeRole));
  await grantMap(client, SELECT, 'SELECT');
  await grantMap(client, INSERT, 'INSERT');
  await grantMap(client, UPDATE, 'UPDATE');
  await client.query('GRANT DELETE ON TABLE public.key_login_rate_limit_buckets TO ' + ident(runtimeRole));

  await client.query('GRANT SELECT ON TABLE public.key_contact_identity_roots, public.key_contact_identity_point_values TO ' + ident(runtimeRole));
  await client.query('GRANT EXECUTE ON FUNCTION public.key_crm_interaction_replay_audit_counts(uuid,text,uuid,uuid) TO ' + ident(runtimeRole));
  await client.query('GRANT EXECUTE ON FUNCTION public.key_crm_deal_replay_audit_count(uuid,text,uuid) TO ' + ident(runtimeRole));
  await client.query('GRANT EXECUTE ON FUNCTION public.key_crm_lead_activity_events(uuid,uuid,integer) TO ' + ident(runtimeRole));
  await client.query('GRANT EXECUTE ON FUNCTION public.key_audit_append_security_event(text,text,text) TO ' + ident(runtimeRole));
  await client.query('GRANT EXECUTE ON FUNCTION public.key_catalog_command_prune() TO ' + ident(runtimeRole));
  await client.query('GRANT EXECUTE ON FUNCTION public.key_catalog_command_begin(uuid,text,text,text) TO ' + ident(runtimeRole));
  await client.query('GRANT EXECUTE ON FUNCTION public.key_catalog_command_complete(uuid,text,uuid,jsonb) TO ' + ident(runtimeRole));
  await client.query('GRANT USAGE ON SEQUENCE public.key_audit_events_id_seq TO ' + ident(runtimeRole));
}

async function grantBuyerMatchingRuntime(client) {
  // The migration connection owns migration 032's SECURITY DEFINER routines.
  // Keep the existing guard-owned schema/table grants separate.
  await client.query('GRANT EXECUTE ON FUNCTION public.key_buyer_command_prune() TO ' + ident(runtimeRole));
  await client.query('GRANT EXECUTE ON FUNCTION public.key_buyer_command_begin(uuid,uuid,text,text,text) TO ' + ident(runtimeRole));
  await client.query('GRANT EXECUTE ON FUNCTION public.key_buyer_command_complete(uuid,uuid,text,text,text,jsonb) TO ' + ident(runtimeRole));
}

async function assertAcl(client) {
  const identity = await client.query(
    'SELECT current_database() db,current_user role_name,r.rolsuper,r.rolcreatedb,r.rolcreaterole,r.rolinherit,r.rolbypassrls,r.rolreplication,r.rolcanlogin,' +
    'has_database_privilege(current_user,current_database(),\'CREATE\') db_create,' +
    'has_schema_privilege(current_user,\'public\',\'USAGE\') schema_usage,' +
    'has_schema_privilege(current_user,\'public\',\'CREATE\') schema_create,' +
    'EXISTS(SELECT 1 FROM pg_auth_members WHERE member=(current_user::regrole)::oid) membership,' +
    'EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=\'public\' AND c.relowner=(current_user::regrole)::oid) owns_relation,' +
    '(SELECT nspowner=(current_user::regrole)::oid FROM pg_namespace WHERE nspname=\'public\') owns_schema,' +
    '(SELECT datdba=(current_user::regrole)::oid FROM pg_database WHERE datname=current_database()) owns_database ' +
    'FROM pg_roles r WHERE r.rolname=current_user'
  );
  const row = identity.rows[0];
  if (!row || row.db !== databaseName || row.role_name !== runtimeRole ||
      row.rolsuper || row.rolcreatedb || row.rolcreaterole || row.rolbypassrls || row.rolreplication || !row.rolcanlogin || !row.rolinherit ||
      row.db_create || !row.schema_usage || row.schema_create || row.membership ||
      row.owns_relation || row.owns_schema || row.owns_database) {
    throw new Error('Runtime identity/ownership boundary failed: ' + JSON.stringify(row));
  }

  const views = await client.query(
    'SELECT c.relname,c.relowner::regrole::text owner,c.reloptions FROM pg_class c ' +
    'JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=\'public\' ' +
    'AND c.relname IN (\'key_contact_identity_roots\',\'key_contact_identity_point_values\',\'key_audit_event_runtime_projection\') ORDER BY c.relname'
  );
  if (views.rowCount !== 3 || views.rows.some(v => v.owner !== migrationRole ||
      (v.reloptions || []).some(x => x === 'security_invoker=true'))) {
    throw new Error('Identity view ownership/security mismatch: ' + JSON.stringify(views.rows));
  }

  const seq = await client.query(
    'SELECT has_sequence_privilege(current_user,\'public.key_audit_events_id_seq\',\'USAGE\') audit_usage,' +
    'has_sequence_privilege(current_user,\'public.key_audit_events_id_seq\',\'SELECT\') audit_select,' +
    'has_sequence_privilege(current_user,\'public.key_audit_events_id_seq\',\'UPDATE\') audit_update,' +
    'has_sequence_privilege(current_user,\'public.key_lead_events_id_seq\',\'USAGE\') legacy_usage,' +
    'has_sequence_privilege(current_user,\'public.key_background_job_attempts_id_seq\',\'USAGE\') queue_usage'
  );
  const s = seq.rows[0];
  if (!s.audit_usage || s.audit_select || s.audit_update || s.legacy_usage || s.queue_usage) {
    throw new Error('Runtime sequence ACL failed: ' + JSON.stringify(s));
  }

  const tables = await client.query(
    'SELECT c.relname,has_table_privilege(current_user,c.oid,\'SELECT\') s,' +
    'has_table_privilege(current_user,c.oid,\'INSERT\') i,has_table_privilege(current_user,c.oid,\'UPDATE\') u,' +
    'has_table_privilege(current_user,c.oid,\'DELETE\') d,has_table_privilege(current_user,c.oid,\'TRUNCATE\') t ' +
    'FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace ' +
    'WHERE n.nspname=\'public\' AND c.relkind IN (\'r\',\'p\') ORDER BY c.relname'
  );
  const unexpected = tables.rows.filter(t => t.s || t.i || t.u || t.t ||
    (t.d && t.relname !== 'key_login_rate_limit_buckets'));
  if (unexpected.length) throw new Error('Unexpected table-level ACLs: ' + JSON.stringify(unexpected));

  for (const [table, allowed] of Object.entries(SELECT)) {
    const result = await client.query(
      'SELECT column_name,has_column_privilege(current_user,format(\'%I.%I\',\'public\',$1::text),column_name,\'SELECT\') allowed ' +
      'FROM information_schema.columns WHERE table_schema=\'public\' AND table_name=$1',
      [table]
    );
    const expected = new Set(allowed);
    const bad = result.rows.filter(c => Boolean(c.allowed) !== expected.has(c.column_name));
    if (bad.length) throw new Error('SELECT ACL mismatch on ' + table + ': ' + JSON.stringify(bad));
  }
  for (const [map, kind] of [[INSERT,'INSERT'],[UPDATE,'UPDATE']]) {
    for (const [table, allowed] of Object.entries(map)) {
      const result = await client.query(
        'SELECT column_name,has_column_privilege(current_user,format(\'%I.%I\',\'public\',$1::text),column_name,\'' + kind + '\') allowed ' +
        'FROM information_schema.columns WHERE table_schema=\'public\' AND table_name=$1',
        [table]
      );
      const expected = new Set(allowed);
      const bad = result.rows.filter(c => Boolean(c.allowed) !== expected.has(c.column_name));
      if (bad.length) throw new Error(kind + ' ACL mismatch on ' + table + ': ' + JSON.stringify(bad));
    }
  }
  const sensitiveAcl = await client.query(
    'SELECT has_column_privilege(current_user,\'public.key_audit_events\',\'before_state\',\'SELECT\') audit_before,' +
    'has_column_privilege(current_user,\'public.key_audit_events\',\'after_state\',\'SELECT\') audit_after,' +
    'has_table_privilege(current_user,\'public.key_property_history\',\'SELECT\') history_table_select,' +
    'has_table_privilege(current_user,\'public.key_audit_event_runtime_projection\',\'SELECT\') audit_projection_select,' +
    'has_function_privilege(current_user,\'public.key_crm_interaction_replay_audit_counts(uuid,text,uuid,uuid)\',\'EXECUTE\') audit_replay_function_execute,' +
     'has_function_privilege(current_user,\'public.key_crm_deal_replay_audit_count(uuid,text,uuid)\',\'EXECUTE\') deal_audit_count_function_execute,' +
    'has_function_privilege(current_user,\'public.key_crm_lead_activity_events(uuid,uuid,integer)\',\'EXECUTE\') audit_activity_function_execute,' +
    'has_function_privilege(current_user,\'public.key_audit_append_security_event(text,text,text)\',\'EXECUTE\') security_audit_function_execute,' +
    'has_function_privilege(current_user,\'public.key_buyer_command_prune()\',\'EXECUTE\') buyer_command_prune_execute,' +
    'has_function_privilege(current_user,\'public.key_buyer_command_begin(uuid,uuid,text,text,text)\',\'EXECUTE\') buyer_command_begin_execute,' +
    'has_function_privilege(current_user,\'public.key_buyer_command_complete(uuid,uuid,text,text,text,jsonb)\',\'EXECUTE\') buyer_command_complete_execute,' +
    'EXISTS(SELECT 1 FROM information_schema.columns c WHERE c.table_schema=\'public\' AND c.table_name=\'key_buyer_command_idempotency\' AND ' +
    '(has_column_privilege(current_user,format(\'%I.%I\',c.table_schema,c.table_name),c.column_name,\'SELECT\') OR ' +
    'has_column_privilege(current_user,format(\'%I.%I\',c.table_schema,c.table_name),c.column_name,\'INSERT\') OR ' +
    'has_column_privilege(current_user,format(\'%I.%I\',c.table_schema,c.table_name),c.column_name,\'UPDATE\'))) buyer_command_direct_access,' +
    'EXISTS(SELECT 1 FROM information_schema.columns c WHERE c.table_schema=\'public\' AND c.table_name=\'key_catalog_commands\' AND ' +
    '(has_column_privilege(current_user,format(\'%I.%I\',c.table_schema,c.table_name),c.column_name,\'SELECT\') OR ' +
    'has_column_privilege(current_user,format(\'%I.%I\',c.table_schema,c.table_name),c.column_name,\'INSERT\') OR ' +
    'has_column_privilege(current_user,format(\'%I.%I\',c.table_schema,c.table_name),c.column_name,\'UPDATE\'))) command_direct_access'
  );
  const sensitive = sensitiveAcl.rows[0];
  if (sensitive.audit_before || sensitive.audit_after || sensitive.history_table_select || sensitive.audit_projection_select ||
      !sensitive.audit_replay_function_execute || !sensitive.deal_audit_count_function_execute || !sensitive.audit_activity_function_execute || !sensitive.security_audit_function_execute ||
      !sensitive.buyer_command_prune_execute || !sensitive.buyer_command_begin_execute || !sensitive.buyer_command_complete_execute ||
      sensitive.command_direct_access || sensitive.buyer_command_direct_access) {
    throw new Error('Sensitive payload/direct command ACL must remain unavailable: ' + JSON.stringify(sensitive));
  }


  const directExec = await client.query(
    'SELECT p.oid::regprocedure::text routine FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace ' +
    'CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl,acldefault(\'f\',p.proowner))) acl ' +
    'WHERE n.nspname=\'public\' AND acl.grantee=(current_user::regrole)::oid AND acl.privilege_type=\'EXECUTE\''
  );
  const expectedDirectExec = new Set([
    'key_catalog_command_prune()',
    'key_catalog_command_begin(uuid,text,text,text)',
    'key_catalog_command_complete(uuid,text,uuid,jsonb)',
    'key_buyer_command_prune()',
    'key_buyer_command_begin(uuid,uuid,text,text,text)',
    'key_buyer_command_complete(uuid,uuid,text,text,text,jsonb)',
    'key_crm_interaction_replay_audit_counts(uuid,text,uuid,uuid)',
    'key_crm_deal_replay_audit_count(uuid,text,uuid)',
    'key_crm_lead_activity_events(uuid,uuid,integer)',
    'key_audit_append_security_event(text,text,text)'
  ]);
  const actualDirectExec = new Set(directExec.rows.map(row => row.routine.replace(/^public\./, '')));
  if (directExec.rowCount !== expectedDirectExec.size || actualDirectExec.size !== expectedDirectExec.size ||
      [...actualDirectExec].some(routine => !expectedDirectExec.has(routine))) {
    throw new Error('Unexpected direct function EXECUTE: ' + JSON.stringify(directExec.rows));
  }
  const definer = await client.query(
    'SELECT p.proname,p.proowner::regrole::text owner,p.proconfig ' +
    'FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace ' +
    'WHERE n.nspname=\'public\' AND p.prosecdef=true ORDER BY p.proname'
  );
  const expectedDefiners = new Set(['key_user_credentials_audit','key_catalog_command_prune','key_catalog_command_begin','key_catalog_command_complete','key_buyer_command_prune','key_buyer_command_begin','key_buyer_command_complete','key_crm_interaction_replay_audit_counts','key_crm_deal_replay_audit_count','key_crm_lead_activity_events','key_audit_append_security_event','key_os_assign_inbound_lead_round_robin']);
  if (definer.rowCount !== expectedDefiners.size ||
      definer.rows.some(row => {
        const expectedSearchPath = row.proname === 'key_user_credentials_audit'
          ? 'search_path=pg_catalog, pg_temp'
          : 'search_path=pg_catalog, public, pg_temp';
        const actualSearchPaths = (row.proconfig || []).map(setting => setting.replaceAll('"', '').replace(/\s+/g, ' ').trim());
        return !expectedDefiners.has(row.proname) || row.owner !== migrationRole ||
          !actualSearchPaths.includes(expectedSearchPath);
      })) {
    throw new Error('Unexpected SECURITY DEFINER routine boundary: ' + JSON.stringify(definer.rows));
  }
  const definerTrigger = await client.query(
    'SELECT t.tgname FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid ' +
    'JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_proc p ON p.oid=t.tgfoid ' +
    'WHERE NOT t.tgisinternal AND n.nspname=\'public\' AND c.relname=\'key_user_credentials\' ' +
    'AND p.proname=\'key_user_credentials_audit\''
  );
  if (definerTrigger.rowCount !== 1) {
    throw new Error('SECURITY DEFINER audit function must be attached only to credential lifecycle trigger: ' + JSON.stringify(definerTrigger.rows));
  }

  await expectDenied(client,'runtime cannot read Buyer Matching command ledger','SELECT actor_id FROM public.key_buyer_command_idempotency LIMIT 1');
  await expectDenied(client,'runtime cannot mutate Buyer Matching command ledger',"UPDATE public.key_buyer_command_idempotency SET response_snapshot=NULL");
  await expectDenied(client,'runtime cannot read attachment audit payload','SELECT details FROM public.key_crm_attachment_audit LIMIT 1');
  await expectDenied(client,'runtime cannot delete attachments','DELETE FROM public.key_crm_attachments');
  await expectDenied(client,'runtime cannot update commission evidence links','UPDATE public.key_finance_commission_basis_evidence SET linked_at=now()');
  await expectDenied(client,'runtime cannot delete commission evidence links','DELETE FROM public.key_finance_commission_basis_evidence');
  await expectDenied(client,'runtime cannot update commission evidence revocations',"UPDATE public.key_finance_commission_basis_evidence_revocations SET reason_code='other'");
  await expectDenied(client,'runtime cannot delete commission evidence revocations','DELETE FROM public.key_finance_commission_basis_evidence_revocations');
  await expectDenied(client,'runtime cannot update attachment audit',"UPDATE public.key_crm_attachment_audit SET details='{}'::jsonb");
  await expectDenied(client,'runtime cannot delete attachment audit','DELETE FROM public.key_crm_attachment_audit');
  return { identity: row, views: views.rows, sequences: s, baseTablesChecked: tables.rowCount };
}

async function expectDenied(client, label, sql) {
  try { await client.query(sql); }
  catch (error) { if (error.code === '42501') return; throw new Error(label + ': expected 42501, got ' + (error.code || error.message)); }
  throw new Error(label + ': unexpectedly succeeded');
}

async function buyerMatchingRuntime(owner, pool) {
  const actor = randomUUID(), contact = (await owner.query(
    'INSERT INTO key_contacts(name,phone,email) VALUES(\'Runtime Buyer\',\'+7 999 111-22-33\',$1) RETURNING id',
    ['runtime-buyer-' + randomUUID() + '@example.test']
  )).rows[0].id;
  const lead = randomUUID();
  await owner.query('INSERT INTO key_users(id,email,display_name,role) VALUES($1,$2,\'Runtime Buyer Manager\',\'manager\')',
    [actor,'runtime-buyer-manager-' + actor + '@example.test']);
  await owner.query(
    'INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at,request_type) VALUES($1,$2,\'runtime-buyer\',$3,now(),\'purchase\')',
    [lead,contact,randomUUID()]
  );
  const developer=randomUUID(), project=randomUUID(), property=randomUUID();
  await owner.query('INSERT INTO key_developers(id,name,status,created_by,updated_by) VALUES($1,\'Runtime Buyer Developer\',\'active\',$2,$2)',[developer,actor]);
  await owner.query('INSERT INTO key_projects(id,developer_id,name,city,status,created_by,updated_by) VALUES($1,$2,\'Runtime Buyer Project\',\'Воронеж\',\'active\',$3,$3)',[project,developer,actor]);
  try {
    await owner.query('INSERT INTO key_properties(id,project_id,unit_number,rooms,area_sqm,price,currency,external_availability,source_kind,source_label,availability_checked_at,price_checked_at,created_by,updated_by) VALUES($1,$2,\'RUNTIME-42\',2,58.5,7500000,\'RUB\',\'available\',\'developer\',\'runtime-test\',now(),now(),$3,$3)',[property,project,actor]);
  } catch (error) {
    const constraints = await owner.query("SELECT conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid='public.key_properties'::regclass ORDER BY conname");
    console.error('BUYER PROPERTY FIXTURE: ' + JSON.stringify({property,project,actor,areaSqm:58.5,price:7500000}));
    console.error('BUYER PROPERTY CONSTRAINTS: ' + JSON.stringify(constraints.rows));
    throw error;
  }
  const repo=createBuyerMatchingRepository(pool), principal={userId:actor,role:'manager',active:true};
  async function expectIdempotencyConflict(action,label){
    try{await action();}catch(error){if(error?.status===409&&error?.code==='KEY_BUYER_MATCHING_IDEMPOTENCY_CONFLICT')return;throw new Error(label+': unexpected error '+(error?.code||error?.message));}
    throw new Error(label+': expected 409 conflict');
  }
  const savePayload={city:'Воронеж',budgetMin:5000000,budgetMax:9000000,roomsMin:2,propertyTypeExplicit:true,criterionImportance:{city:'required',budget:'preferred'},requestId:randomUUID()};
  const saved=await repo.save(principal,lead,savePayload);
  const saveReplay=await repo.save(principal,lead,savePayload);
  if(!isDeepStrictEqual(JSON.parse(JSON.stringify(saveReplay)),JSON.parse(JSON.stringify(saved)))) throw new Error('Buyer Matching save replay did not return the original response');
  await expectIdempotencyConflict(()=>repo.save(principal,lead,{...savePayload,city:'Липецк'}),'Buyer Matching save payload conflict');
  if(saved?.requirement?.city!=='Воронеж') throw new Error('Buyer Matching requirement save failed');
  const suggestions=await repo.suggest(principal,lead,{limit:10});
  if(!suggestions.items.some(item=>item.id===property)) throw new Error('Buyer Matching suggestion failed');
  const addPayload={requestId:randomUUID(),note:'runtime acceptance'};
  const added=await repo.addProperty(principal,lead,property,addPayload);
  const addReplay=await repo.addProperty(principal,lead,property,addPayload);
  if(!isDeepStrictEqual(JSON.parse(JSON.stringify(addReplay)),JSON.parse(JSON.stringify(added)))||addReplay.duplicate!==false) throw new Error('Buyer Matching add replay did not return the original response');
  if(!added?.item?.id) throw new Error('Buyer Matching shortlist insert failed');
  const read=await repo.get(principal,lead);
  if(!read?.items?.some(item=>item.id===added.item.id)) throw new Error('Buyer Matching shortlist read failed');
  const propertyState=await owner.query('SELECT id,external_availability,availability_checked_at,project_id FROM key_properties WHERE id=$1',[property]);
  const requirementState=await owner.query('SELECT id,status FROM key_buyer_requirements WHERE lead_id=$1',[lead]);
  console.log('BUYER UPDATE PRECONDITIONS: '+JSON.stringify({property:propertyState.rows[0],requirement:requirementState.rows[0],added:added.item}));
  const updateRequestId=randomUUID();
  const updatePayload={status:'interested',note:'runtime acceptance update',requestId:updateRequestId};
  const updated=await repo.updateItem(principal,lead,added.item.id,updatePayload);
  const updateReplay=await repo.updateItem(principal,lead,added.item.id,updatePayload);
  if(!isDeepStrictEqual(JSON.parse(JSON.stringify(updateReplay)),JSON.parse(JSON.stringify(updated)))) throw new Error('Buyer Matching update replay did not return the original response');
  await expectIdempotencyConflict(()=>repo.updateItem(principal,lead,added.item.id,{status:'rejected',note:'changed payload',requestId:updateRequestId}),'Buyer Matching update payload conflict');
  console.log('BUYER UPDATE RESULT: '+JSON.stringify(updated));
  if(updated?.status!=='interested') throw new Error('Buyer Matching shortlist update failed');
  console.log('PASS: Buyer Matching requirement, suggestion, shortlist and audit under runtime role');
}

async function contactIdentityRuntime(owner,pool) {
  const manager=randomUUID();
  await owner.query('INSERT INTO key_users(id,email,display_name,role) VALUES($1,$2,\'Runtime Identity Manager\',\'manager\')',[manager,'runtime-identity-'+manager+'@example.test']);
  const source=(await owner.query('INSERT INTO key_contacts(name,phone,email) VALUES(\'Runtime Source\',\'+7 900 000-11-11\',$1) RETURNING id',['source-'+manager+'@example.test'])).rows[0].id;
  const target=(await owner.query('INSERT INTO key_contacts(name,phone,email) VALUES(\'Runtime Target\',\'+7 900 000-22-22\',$1) RETURNING id',['target-'+manager+'@example.test'])).rows[0].id;
  const lead=randomUUID();
  await owner.query('INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at) VALUES($1,$2,\'runtime-identity\',$3,now())',[lead,source,randomUUID()]);
  await owner.query('INSERT INTO key_contact_points(contact_id,kind,display_value,normalized_value,normalization_version,is_primary) VALUES($1,\'phone\',\'+7 900 000-11-11\',\'+79000001111\',\'ru-v1\',true),($2,\'phone\',\'+7 900 000-11-11\',\'+79000001111\',\'ru-v1\',true)',[source,target]);
  const review=(await owner.query('INSERT INTO key_contact_identity_review_cases(lead_id,provisional_contact_id,match_summary) VALUES($1,$2,$3::jsonb) RETURNING id',[lead,source,JSON.stringify({phoneMatches:1,emailMatches:0,candidateCount:1})])).rows[0].id;
  await owner.query('INSERT INTO key_contact_identity_review_candidates(review_case_id,candidate_contact_id,matched_kinds) VALUES($1,$2,ARRAY[\'phone\']::text[])',[review,target]);
  const repo=createContactIdentityReviewRepository(pool);
  const principal={userId:manager,role:'manager',active:true,authMethod:'server-session',sessionIdHash:'a'.repeat(64)};
  const cases=await repo.listOpenCases(principal,{limit:10});
  if(!cases.some(item=>item.caseId===review&&item.participants.length===2)) throw new Error('Contact identity review list failed');
  const merged=await repo.mergeReviewCase(principal,{reviewCaseId:review,survivorContactId:target,requestId:randomUUID()});
  if(!merged?.mergeEventIds?.length) throw new Error('Contact identity merge failed');
  const active=await repo.listActiveMerges(principal,{limit:10});
  if(!active.some(item=>item.mergeEventId===merged.mergeEventIds[0])) throw new Error('Contact identity active merge read failed');
  const reversed=await repo.unmergeContact(principal,{mergeEventId:merged.mergeEventIds[0],requestId:randomUUID()});
  if(!reversed?.unmergeEventId) throw new Error('Contact identity unmerge failed');
  console.log('PASS: contact identity review, merge, unmerge and audit under runtime role');
}

async function main() {
  if(!testUrl||!migrationUrl||!runtimeUrl||!bootstrapUrl) throw new Error('all four isolated database URLs are required');
  validatePostgresTestTarget({connectionString:testUrl,allowDestructiveTests});
  if(!sameTarget(testUrl,migrationUrl)||!sameTarget(testUrl,runtimeUrl)||!sameTarget(testUrl,bootstrapUrl)) throw new Error('all roles must target the exact disposable loopback database');
  if(new URL(bootstrapUrl).username!==bootstrapRole||new URL(bootstrapUrl).username===new URL(runtimeUrl).username||new URL(bootstrapUrl).username===new URL(migrationUrl).username) throw new Error('bootstrap URL must use the dedicated non-runtime, non-migration login role');
  if(process.env.KEY_OS_MIGRATION_ENV!=='test'||process.env.KEY_OS_MIGRATION_CONFIRM_DATABASE!==databaseName||
     process.env.KEY_OS_MIGRATION_ROLE!==migrationRole||process.env.KEY_OS_RUNTIME_ROLE!==runtimeRole) throw new Error('exact test role/environment confirmation is required');

  const guard=new pg.Client({connectionString:testUrl,ssl:false,application_name:'key-os-runtime-acl-guard'});
  const migrator=new pg.Client({connectionString:migrationUrl,ssl:false,application_name:'key-os-runtime-acl-migrator'});
  const runtime=new pg.Client({connectionString:runtimeUrl,ssl:false,application_name:'key-os-runtime-acl-runtime'});
  const ownerPool=new pg.Pool({connectionString:testUrl,ssl:false,max:4,application_name:'key-os-runtime-acl-fixtures'});
  const runtimePool=new pg.Pool({connectionString:runtimeUrl,ssl:false,max:4,application_name:'key-os-runtime-acl-app'});
  const bootstrapPool=new pg.Pool({connectionString:bootstrapUrl,ssl:false,max:2,application_name:'key-os-owner-bootstrap'});
  try {
    await guard.connect();
    const target=await assertLivePostgresTestTarget(guard,{connectionString:testUrl,allowDestructiveTests});
    console.log('DISPOSABLE TARGET VERIFIED: PostgreSQL 16 ' + target.database + ' ' + target.serverAddress);
    await migrator.connect(); await runtime.connect();
    const bootstrapIdentity = await guard.query(
      "SELECT r.rolcanlogin,r.rolsuper,r.rolcreatedb,r.rolcreaterole,r.rolbypassrls,r.rolreplication,r.rolinherit," +
      "EXISTS(SELECT 1 FROM pg_auth_members WHERE member=r.oid OR roleid=r.oid) AS has_role_membership " +
      "FROM pg_roles r WHERE r.rolname=$1",
      [bootstrapRole]
    );
    const bootstrapRoleState = bootstrapIdentity.rows[0];
    if (!bootstrapRoleState || !bootstrapRoleState.rolcanlogin || bootstrapRoleState.rolsuper ||
        bootstrapRoleState.rolcreatedb || bootstrapRoleState.rolcreaterole || bootstrapRoleState.rolbypassrls ||
        bootstrapRoleState.rolreplication || bootstrapRoleState.rolinherit || bootstrapRoleState.has_role_membership) {
      throw new Error('Bootstrap login must be NOINHERIT, non-privileged and have no role memberships: ' + JSON.stringify(bootstrapRoleState));
    }
    const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
    const migrationsDir=path.resolve(root,'sql'), manifestPath=path.resolve(root,'sql/migrations.manifest.json');
    const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
    const version=manifest.migrations.length;
    acceptanceStage='migration_installation';
    await migrator.query('SET search_path TO public');
    const migrated=await runMigrations({client:migrator,migrationsDir,manifestPath,environment:'test',
      confirmedDatabase:databaseName,expectedMigrationRole:migrationRole,runtimeDatabaseUrl:runtimeUrl});
    if(migrated.applied.length!==version||migrated.alreadyApplied!==0) throw new Error('expected clean migration 001 through final manifest version');
    acceptanceStage='runtime_acl_setup_and_verification';
    await grantRuntime(guard);
    await grantBuyerMatchingRuntime(migrator);
    const acl=await assertAcl(runtime);
    console.log('PASS: exact per-column ACL, ownership, view, sequence and routine checks: '+JSON.stringify({relations:acl.baseTablesChecked,views:acl.views,sequences:acl.sequences}));
    await expectDenied(runtime,'runtime cannot read raw audit before_state','SELECT before_state FROM public.key_audit_events LIMIT 0');
    await expectDenied(runtime,'runtime cannot read raw audit after_state','SELECT after_state FROM public.key_audit_events LIMIT 0');
    await expectDenied(runtime,'runtime cannot read property history JSON','SELECT before_state FROM public.key_property_history LIMIT 0');
    await expectDenied(runtime,'runtime cannot read replay snapshots directly','SELECT response_snapshot FROM public.key_catalog_commands LIMIT 0');
    await expectDenied(runtime,'runtime cannot insert catalogue command directly',"INSERT INTO public.key_catalog_commands(actor_id,request_id,command_type,payload_hash) VALUES(gen_random_uuid(),'acl-probe','developer.create',repeat('a',64))");
    await expectDenied(runtime,'runtime cannot update catalogue command directly',"UPDATE public.key_catalog_commands SET response_snapshot=NULL WHERE false");
    await expectDenied(runtime,'runtime cannot query the broad minimized audit view','SELECT id,after_state,changed_fields_label FROM public.key_audit_event_runtime_projection LIMIT 0');

    console.log('RUN: runtime cannot assume bootstrap-only role');
    await expectDenied(runtime, 'runtime cannot assume bootstrap-only role', 'SET ROLE keyos_bootstrap_owner');
    console.log('RUN: trusted first-admin bootstrap and forged runtime provenance rejection');
    const bootstrapFixtureUserId = await assertFirstAdminBootstrap(guard, bootstrapPool, runtimePool);
    // Remove only the synthetic bootstrap principal so later credential/offboarding
    // acceptance starts from its original one-admin fixture. Audit rows remain for review.
    await guard.query('DELETE FROM key_user_credentials WHERE user_id=$1', [bootstrapFixtureUserId]);
    const removedBootstrapUser = await guard.query('DELETE FROM key_users WHERE id=$1', [bootstrapFixtureUserId]);
    if (removedBootstrapUser.rowCount !== 1) throw new Error('synthetic bootstrap fixture cleanup failed');
    await expectDenied(runtime, 'runtime cannot directly forge system bootstrap audit actor',
      `INSERT INTO public.key_audit_events
         (actor_id, actor_type, event_type, entity_type, entity_id, before_state, after_state, request_id)
       VALUES (NULL, 'system.bootstrap', 'auth.employee.provisioned', 'employee_credential',
               gen_random_uuid(), '{}'::jsonb, '{}'::jsonb, 'runtime-forged-system-bootstrap')`);
    console.log('PASS: bootstrap audit actor is trigger-only; runtime role cannot set actor_type directly');

    console.log('RUN: minimized anonymous security audit events');
    const securityAuditRequestId = randomUUID();
    await runtime.query(
      'SELECT public.key_audit_append_security_event($1,$2,$3)',
      ['auth.login.failed', 'invalid_credentials', securityAuditRequestId]
    );
    const securityAuditRow = await guard.query(
      'SELECT actor_id,actor_type,event_type,entity_type,before_state,after_state,request_id FROM public.key_audit_events WHERE request_id=$1',
      [securityAuditRequestId]
    );
    if (securityAuditRow.rowCount !== 1 ||
        securityAuditRow.rows[0].actor_id !== null ||
        securityAuditRow.rows[0].actor_type !== 'system.security' ||
        securityAuditRow.rows[0].event_type !== 'auth.login.failed' ||
        securityAuditRow.rows[0].entity_type !== 'security_event' ||
        JSON.stringify(securityAuditRow.rows[0].before_state) !== '{}' ||
        JSON.stringify(securityAuditRow.rows[0].after_state) !== JSON.stringify({ reasonCode: 'invalid_credentials' }) ||
        securityAuditRow.rows[0].request_id !== securityAuditRequestId) {
      throw new Error('Minimized anonymous security audit event did not persist its exact allowlisted envelope.');
    }
    const rateLimitAuditRequestId = randomUUID();
    await runtime.query(
      'SELECT public.key_audit_append_security_event($1,$2,$3)',
      ['auth.login.rate_limited', 'rate_limit_exceeded', rateLimitAuditRequestId]
    );
    const rateLimitAuditRow = await guard.query(
      'SELECT actor_id,actor_type,event_type,entity_type,before_state,after_state,request_id FROM public.key_audit_events WHERE request_id=$1',
      [rateLimitAuditRequestId]
    );
    if (rateLimitAuditRow.rowCount !== 1 ||
        rateLimitAuditRow.rows[0].actor_id !== null ||
        rateLimitAuditRow.rows[0].actor_type !== 'system.security' ||
        rateLimitAuditRow.rows[0].event_type !== 'auth.login.rate_limited' ||
        rateLimitAuditRow.rows[0].entity_type !== 'security_event' ||
        JSON.stringify(rateLimitAuditRow.rows[0].before_state) !== '{}' ||
        JSON.stringify(rateLimitAuditRow.rows[0].after_state) !== JSON.stringify({ reasonCode: 'rate_limit_exceeded' }) ||
        rateLimitAuditRow.rows[0].request_id !== rateLimitAuditRequestId) {
      throw new Error('Minimized anonymous rate-limit audit event did not persist its exact allowlisted envelope.');
    }
    await expectDenied(runtime, 'runtime cannot directly forge system security audit actor',
      `INSERT INTO public.key_audit_events
         (actor_id, actor_type, event_type, entity_type, entity_id, before_state, after_state, request_id)
       VALUES (NULL, 'system.security', 'auth.login.failed', 'security_event',
               gen_random_uuid(), '{}'::jsonb, '{"reasonCode":"invalid_credentials"}'::jsonb, 'runtime-forged-security-event')`);
    let invalidSecurityEventRejected = false;
    try {
      await runtime.query(
        'SELECT public.key_audit_append_security_event($1,$2,$3)',
        ['auth.login.failed', 'unknown_username', randomUUID()]
      );
    } catch (error) {
      invalidSecurityEventRejected = error.code === '22023';
    }
    if (!invalidSecurityEventRejected) throw new Error('Security audit function accepted an unapproved reason code.');
    console.log('PASS: minimized anonymous security audit event envelope and direct-forgery rejection');

    console.log('RUN: auth session lifecycle');
    await assertAuthSessionStore(guard,runtimePool);
    console.log('RUN: employee credential lifecycle');
    await assertEmployeeCredentialLifecycle(guard,runtimePool);
    console.log('RUN: temporary-password first login');
    await assertEmployeeFirstLoginLifecycle(guard,runtimePool);
    console.log('RUN: login rate limiting');
    await assertPostgresLoginRateLimiter(guard,runtimePool);
    console.log('RUN: real-estate catalogue CRUD');
    try { await assertRealEstateCatalog(guard,runtimePool); }
    catch (error) {
      const constraints = await guard.query("SELECT conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid='public.key_properties'::regclass ORDER BY conname");
      console.error('CATALOG PROPERTY CONSTRAINTS: ' + JSON.stringify(constraints.rows));
      throw error;
    }
    console.log('PASS: real-estate catalogue CRUD');
    acceptanceStage='buyer_matching_runtime_role_acceptance';
    console.log('RUN: Buyer Matching');
    await buyerMatchingRuntime(ownerPool,runtimePool);
    acceptanceStage='contact_identity_runtime_role_acceptance';
    console.log('RUN: contact identity');
    await contactIdentityRuntime(ownerPool,runtimePool);
    acceptanceStage='node_http_crm_runtime_role_acceptance';
    console.log('RUN: Node HTTP CRM lifecycle/assignment/handoff');
    let attachmentRepository = null;
    if (process.env.KEY_ATTACHMENT_S3_ENABLED === 'true') {
      const { storage } = await createAttachmentStorageFromEnv(process.env);
      if (!storage?.enabled) throw new Error('real-service attachment acceptance requires enabled private S3 storage');
      const scanner = createAttachmentScannerFromEnv(process.env, { storageEnabled: storage.enabled });
      if (!scanner || scanner.provider !== 'clamd') throw new Error('real-service attachment acceptance requires ClamAV');
      attachmentRepository = createCrmAttachmentRepository(runtimePool, { storage, scanner });
      console.log('RUN: authenticated commission evidence journey with private S3 and ClamAV');
    }
    await assertEventCoreHttpPostgresAcceptance({
      pool: runtimePool, fixturePool: ownerPool, observerPool: ownerPool, attachmentRepository
    });

    await expectDenied(runtime,'runtime cannot read inactive deals','SELECT * FROM public.key_deals LIMIT 0');
    await expectDenied(runtime,'runtime cannot read inactive finance','SELECT * FROM public.key_finance_movements LIMIT 0');
    await expectDenied(runtime,'runtime cannot read background queue','SELECT * FROM public.key_background_jobs LIMIT 0');
    await expectDenied(runtime,'runtime cannot write MFA','UPDATE public.key_user_mfa SET state=state WHERE false');
    await expectDenied(runtime,'runtime cannot mutate lead assignment history','UPDATE public.key_lead_assignments SET reason=reason WHERE false');
    await expectDenied(runtime,'runtime cannot delete lead assignment history','DELETE FROM public.key_lead_assignments WHERE false');
    await expectDenied(runtime,'runtime cannot delete task assignment history','DELETE FROM public.key_task_assignments WHERE false');
    await expectDenied(runtime,'runtime cannot mutate property history','DELETE FROM public.key_property_history WHERE false');
    await expectDenied(runtime,'runtime cannot mutate merge history','UPDATE public.key_contact_merge_events SET action=action WHERE false');
    await expectDenied(runtime,'runtime cannot truncate audit','TRUNCATE TABLE public.key_audit_events');
    await expectDenied(runtime,'runtime cannot set audit sequence','SELECT setval(\'public.key_audit_events_id_seq\',1,false)');
    await expectDenied(runtime,'runtime cannot read allocator state','SELECT * FROM public.key_lead_assignment_rotation_state LIMIT 0');
    await expectDenied(runtime,'runtime cannot update allocator state','UPDATE public.key_lead_assignment_rotation_state SET updated_at=updated_at WHERE false');
    await expectDenied(runtime,'runtime cannot forge system assignment history actor',"INSERT INTO public.key_lead_assignments (lead_id,previous_assignee_id,new_assignee_id,actor_id,actor_type,request_id,reason) VALUES ('00000000-0000-4000-8000-000000000001',NULL,'00000000-0000-4000-8000-000000000002',NULL,'system.automation','inbound:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',NULL)");
    await expectDenied(runtime,'runtime cannot forge system audit actor',"INSERT INTO public.key_audit_events (actor_id,actor_type,event_type,entity_type,entity_id,before_state,after_state,request_id) VALUES (NULL,'system.automation','lead.assigned','lead','00000000-0000-4000-8000-000000000001','{}'::jsonb,'{\"responsibleUserId\":\"00000000-0000-4000-8000-000000000002\",\"assignmentVersion\":2}'::jsonb,'inbound:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')");
    await expectDenied(runtime,'runtime cannot assume migration role','SET ROLE keyos_migrator_acceptance');
    await expectDenied(runtime,'runtime cannot create roles','CREATE ROLE keyos_runtime_escalation_probe');
    await expectDenied(runtime,'runtime cannot create public table','CREATE TABLE public.runtime_acl_escape(id integer)');

    const ledger=await runtime.query('SELECT version,filename,checksum_sha256 FROM public.key_schema_migrations ORDER BY version');
    if(ledger.rowCount!==version) throw new Error('runtime readiness-ledger SELECT did not return the full manifest');
    console.log(JSON.stringify({status:'PASS',scope:'full first-slice runtime privilege acceptance',database:databaseName,
      postgresVersion:16,migrationRole,runtimeRole,migrations:version,readinessLedgerRows:ledger.rowCount,
      positiveSuites:['first-admin bootstrap audit','auth sessions','employee credentials','temporary-password first login','login rate limiting',
        'catalogue CRUD','Buyer Matching','contact identity review/merge/unmerge','Node HTTP CRM lifecycle/assignment/handoff'],
      negativePrivilegeProbes:23,bootstrapRole,privilegeModel:'column-level SELECT/INSERT/UPDATE; audit JSON unavailable directly; scoped audit reads only through two fixed-purpose SECURITY DEFINER functions; bounded DELETE only for rate-limit cleanup; audit sequence USAGE only'},null,2));
  } finally {
    await runtimePool.end().catch(()=>{}); await bootstrapPool.end().catch(()=>{}); await ownerPool.end().catch(()=>{});
    await runtime.end().catch(()=>{}); await migrator.end().catch(()=>{}); await guard.end().catch(()=>{});
  }
}
main().catch(async error=>{
  console.error('FAIL: '+(error.stack||error.message));
  const reportPath=process.env.KEY_OS_ACCEPTANCE_REPORT_PATH;
  if(reportPath){
    try{
      await writeFile(reportPath,JSON.stringify({
        status:'failed',stage:acceptanceStage,
        error:{
          name:error?.name||'Error',code:error?.code||null,message:String(error?.message||error),
          constraint:error?.constraint||null,detail:error?.detail||null,
          schema:error?.schema||null,table:error?.table||null,routine:error?.routine||null
        }
      },null,2));
    }catch(reportError){console.error('Could not write structured acceptance report:',reportError?.message||reportError);}
  }
  process.exitCode=2;
});