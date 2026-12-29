import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateFirstAdminBootstrapDatabaseIdentity,
  validateFirstAdminBootstrapTarget
} from '../src/first-admin-bootstrap-policy.mjs';

const localUrl = 'postgres://key_runtime:local-secret@localhost:5432/key_os_dev';

test('bootstrap target accepts a loopback development database with local bootstrap opt-in', () => {
  assert.deepEqual(
    validateFirstAdminBootstrapTarget({
      nodeEnv: 'development',
      bootstrapEnv: 'local',
      databaseUrl: localUrl
    }),
    { host: 'localhost', databaseName: 'key_os_dev' }
  );
  assert.equal(Object.isFrozen(validateFirstAdminBootstrapTarget({
    nodeEnv: undefined, bootstrapEnv: 'local', databaseUrl: localUrl
  })), true);
});

test('bootstrap target rejects remote hosts, unsupported environments and production-like database names', () => {
  const cases = [
    [{ nodeEnv: 'production', bootstrapEnv: 'local', databaseUrl: localUrl }, /node_environment_not_local/],
    [{ nodeEnv: 'staging', bootstrapEnv: 'local', databaseUrl: localUrl }, /node_environment_not_local/],
    [{ nodeEnv: 'development', bootstrapEnv: 'staging', databaseUrl: localUrl }, /local_environment_only/],
    [{ nodeEnv: 'development', bootstrapEnv: 'local', databaseUrl: 'postgres://u:p@db.internal:5432/key_os_dev' }, /host_must_be_loopback/],
    [{ nodeEnv: 'development', bootstrapEnv: 'local', databaseUrl: 'postgres://u:p@localhost:5432/key_os_dev?host=db.internal' }, /url_overrides_not_allowed/],
    [{ nodeEnv: 'development', bootstrapEnv: 'local', databaseUrl: 'postgres://u:p@localhost:5432/key_os_dev#other-db' }, /url_overrides_not_allowed/],
    [{ nodeEnv: 'development', bootstrapEnv: 'local', databaseUrl: 'postgres://u:p@localhost:5432/key_os_prod' }, /database_name_must_identify_non_production/],
    [{ nodeEnv: 'development', bootstrapEnv: 'local', databaseUrl: 'postgres://u:p@localhost:5432/key_os_prod_dev' }, /database_name_must_identify_non_production/],
    [{ nodeEnv: 'development', bootstrapEnv: 'local', databaseUrl: 'mysql://u:p@localhost:3306/key_os_dev' }, /protocol_invalid/],
    [{ nodeEnv: 'development', bootstrapEnv: 'local', databaseUrl: 'not-a-url' }, /url_invalid/]
  ];
  for (const [input, expected] of cases) {
    assert.throws(() => validateFirstAdminBootstrapTarget(input), expected);
  }
});

test('bootstrap target accepts only explicitly named local test databases', () => {
  const result = validateFirstAdminBootstrapTarget({
    nodeEnv: 'test',
    bootstrapEnv: 'local',
    databaseUrl: 'postgresql://key_runtime:secret@127.0.0.1:5432/key_os_test'
  });
  assert.equal(result.databaseName, 'key_os_test');
});

test('bootstrap verifies connected database identity and least-privileged role attributes', () => {
  assert.equal(validateFirstAdminBootstrapDatabaseIdentity({
    databaseName: 'key_os_dev',
    expectedDatabaseName: 'key_os_dev',
    roleName: 'keyos_bootstrap_owner',
    sessionRoleName: 'keyos_bootstrap_owner',
    expectedRoleName: 'keyos_bootstrap_owner',
    isSuperuser: false,
    canCreateDatabase: false,
    canCreateRoles: false,
    canLogin: true,
    canBypassRls: false,
    canReplicate: false,
    inheritsRoles: false,
    hasRoleMembership: false
  }), true);
});

test('bootstrap refuses mismatched database identity, superuser and role escalation privileges', () => {
  const base = {
    databaseName: 'key_os_dev',
    expectedDatabaseName: 'key_os_dev',
    roleName: 'keyos_bootstrap_owner',
    sessionRoleName: 'keyos_bootstrap_owner',
    expectedRoleName: 'keyos_bootstrap_owner',
    isSuperuser: false,
    canCreateDatabase: false,
    canCreateRoles: false,
    canLogin: true,
    canBypassRls: false,
    canReplicate: false,
    inheritsRoles: false,
    hasRoleMembership: false
  };
  assert.throws(() => validateFirstAdminBootstrapDatabaseIdentity({
    ...base, databaseName: 'key_os_prod'
  }), /identity_mismatch/);
  assert.throws(() => validateFirstAdminBootstrapDatabaseIdentity({
    ...base, isSuperuser: true
  }), /role_too_privileged/);
  assert.throws(() => validateFirstAdminBootstrapDatabaseIdentity({
    ...base, canCreateDatabase: true
  }), /role_too_privileged/);
  assert.throws(() => validateFirstAdminBootstrapDatabaseIdentity({
    ...base, canCreateRoles: true
  }), /role_too_privileged/);
  assert.throws(() => validateFirstAdminBootstrapDatabaseIdentity({
    ...base, canCreateRoles: undefined
  }), /privileges_unverifiable/);
  assert.throws(() => validateFirstAdminBootstrapDatabaseIdentity({ ...base, roleName: 'keyos_runtime_acceptance' }), /identity_mismatch/);
  assert.throws(() => validateFirstAdminBootstrapDatabaseIdentity({ ...base, sessionRoleName: 'keyos_runtime_acceptance' }), /identity_mismatch/);
});
