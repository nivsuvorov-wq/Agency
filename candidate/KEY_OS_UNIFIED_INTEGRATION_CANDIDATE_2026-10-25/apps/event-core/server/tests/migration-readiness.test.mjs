import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMigrationReadinessHandler,
  loadExpectedMigrationChecksums
} from '../src/migration-readiness.mjs';

const expected = [
  { version: 1, filename: '001_init.sql', checksum: 'a'.repeat(64) },
  { version: 2, filename: '002_next.sql', checksum: 'b'.repeat(64) }
];

function fakePool(rows) {
  const calls = [];
  return {
    calls,
    async query(sql) { calls.push(sql); return { rows }; }
  };
}

test('loads the complete active migration manifest and hashes the committed SQL files', async () => {
  const migrations = await loadExpectedMigrationChecksums();
  assert.equal(migrations.length, 46);
  assert.equal(migrations[0].version, 1);
  assert.equal(migrations[0].filename, '001_init.sql');
  assert.equal(migrations.at(-1).version, 46);
  assert.equal(migrations.at(-1).filename, '046_commission_basis_confirmation_evidence_guard.sql');
  assert.ok(migrations.every(item => /^[a-f0-9]{64}$/.test(item.checksum)));
});

test('readiness passes only when every ordered migration filename and checksum matches', async () => {
  const pool = fakePool([
    { version: 1, filename: '001_init.sql', checksum_sha256: 'a'.repeat(64) },
    { version: 2, filename: '002_next.sql', checksum_sha256: 'b'.repeat(64) + '  ' }
  ]);
  const check = createMigrationReadinessHandler({ pool, expectedMigrations: expected });

  assert.equal(await check(), true);
  assert.equal(pool.calls.length, 1);
  assert.match(pool.calls[0], /FROM public\.key_schema_migrations ORDER BY version/);
});

test('readiness fails closed for missing, reordered, renamed or checksum-drifted migration history', async () => {
  const variants = [
    [{ version: 1, filename: '001_init.sql', checksum_sha256: 'a'.repeat(64) }],
    [
      { version: 2, filename: '002_next.sql', checksum_sha256: 'b'.repeat(64) },
      { version: 1, filename: '001_init.sql', checksum_sha256: 'a'.repeat(64) }
    ],
    [
      { version: 1, filename: '001_init.sql', checksum_sha256: 'a'.repeat(64) },
      { version: 2, filename: 'renamed.sql', checksum_sha256: 'b'.repeat(64) }
    ],
    [
      { version: 1, filename: '001_init.sql', checksum_sha256: 'c'.repeat(64) },
      { version: 2, filename: '002_next.sql', checksum_sha256: 'b'.repeat(64) }
    ]
  ];
  for (const rows of variants) {
    assert.equal(await createMigrationReadinessHandler({ pool: fakePool(rows), expectedMigrations: expected })(), false);
  }
});

test('readiness handler requires a query-capable pool and a contiguous checksummed manifest', () => {
  assert.throws(() => createMigrationReadinessHandler({ expectedMigrations: expected }), /pool_required/);
  assert.throws(() => createMigrationReadinessHandler({ pool: fakePool([]), expectedMigrations: [] }), /manifest_required/);
  assert.throws(() => createMigrationReadinessHandler({
    pool: fakePool([]),
    expectedMigrations: [{ version: 2, filename: '002_next.sql', checksum: 'b'.repeat(64) }]
  }), /manifest_required/);
});