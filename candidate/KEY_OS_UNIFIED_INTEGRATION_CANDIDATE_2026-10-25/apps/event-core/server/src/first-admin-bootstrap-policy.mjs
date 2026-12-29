const LOCAL_DATABASE_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const NON_PRODUCTION_DATABASE_NAME = /(^|[_-])(dev|development|test|testing|local)([_-]|$)/i;
const PRODUCTION_DATABASE_NAME = /(^|[_-])(prod|production|live|stage|staging)([_-]|$)/i;
const ALLOWED_NODE_ENVIRONMENTS = new Set(['', 'development', 'test']);

export function validateFirstAdminBootstrapTarget({
  nodeEnv,
  bootstrapEnv,
  databaseUrl
} = {}) {
  if (bootstrapEnv !== 'local') throw new Error('bootstrap_is_local_environment_only');
  const environment = typeof nodeEnv === 'string' ? nodeEnv.trim().toLowerCase() : '';
  if (!ALLOWED_NODE_ENVIRONMENTS.has(environment)) {
    throw new Error('bootstrap_node_environment_not_local');
  }

  let url;
  try { url = new URL(databaseUrl); }
  catch { throw new Error('bootstrap_database_url_invalid'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('bootstrap_database_url_protocol_invalid');
  }
  if (url.search || url.hash) {
    throw new Error('bootstrap_database_url_overrides_not_allowed');
  }
  if (!LOCAL_DATABASE_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error('bootstrap_database_host_must_be_loopback');
  }

  let databaseName;
  try { databaseName = decodeURIComponent(url.pathname.slice(1)); }
  catch { throw new Error('bootstrap_database_name_invalid'); }
  if (!databaseName || databaseName.includes('/') ||
      !NON_PRODUCTION_DATABASE_NAME.test(databaseName) ||
      PRODUCTION_DATABASE_NAME.test(databaseName)) {
    throw new Error('bootstrap_database_name_must_identify_non_production');
  }

  return Object.freeze({ host: url.hostname, databaseName });
}

export function validateFirstAdminBootstrapDatabaseIdentity({
  databaseName,
  expectedDatabaseName,
  roleName,
  sessionRoleName,
  expectedRoleName,
  isSuperuser,
  canCreateDatabase,
  canCreateRoles,
  canLogin,
  canBypassRls,
  canReplicate,
  inheritsRoles,
  hasRoleMembership
} = {}) {
  if (typeof databaseName !== 'string' || databaseName !== expectedDatabaseName ||
      typeof roleName !== 'string' || roleName !== expectedRoleName ||
      typeof sessionRoleName !== 'string' || sessionRoleName !== expectedRoleName) {
    throw new Error('bootstrap_connected_database_identity_mismatch');
  }
  if (typeof isSuperuser !== 'boolean' ||
      typeof canCreateDatabase !== 'boolean' ||
      typeof canCreateRoles !== 'boolean' ||
      typeof canLogin !== 'boolean' ||
      typeof canBypassRls !== 'boolean' ||
      typeof canReplicate !== 'boolean' ||
      typeof inheritsRoles !== 'boolean' ||
      typeof hasRoleMembership !== 'boolean') {
    throw new Error('bootstrap_database_role_privileges_unverifiable');
  }
  if (isSuperuser || canCreateDatabase || canCreateRoles || !canLogin ||
      canBypassRls || canReplicate || inheritsRoles || hasRoleMembership) {
    throw new Error('bootstrap_database_role_too_privileged');
  }
  return true;
}
