import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { validatePostgresTestTarget } from '../src/postgres-test-safety.mjs';

const connectionString = process.env.KEY_OS_TEST_DATABASE_URL;
const allowDestructiveTests = process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS;
validatePostgresTestTarget({ connectionString, allowDestructiveTests });

const client = new pg.Client({
  connectionString,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  connectionTimeoutMillis: 5000,
  application_name: 'key-os-signed-contract-evidence-acceptance'
});

async function expectCode(label, operation, expectedCode) {
  await assert.rejects(operation, error => {
    assert.equal(error.code, expectedCode, label + ': unexpected PostgreSQL error');
    return true;
  }, label + ': operation unexpectedly succeeded');
}

async function createDeal(managerId, agentId, suffix) {
  const contact = await client.query(
    'INSERT INTO key_contacts(name,phone,email) VALUES($1,$2,$3) RETURNING id',
    ['Synthetic signed evidence ' + suffix, '+7999' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0'),
      'signed-evidence-' + suffix + '@example.test']
  );
  const leadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at,responsible_user_id)
     VALUES($1,$2,'signed-evidence-acceptance',$3,now(),$4)`,
    [leadId, contact.rows[0].id, suffix, agentId]
  );
  const deal = await client.query(
    `INSERT INTO key_deals(lead_id,contact_id,booking_agent_id,booked_at,created_by,idempotency_key)
     VALUES($1,$2,$3,now(),$4,$5) RETURNING id`,
    [leadId, contact.rows[0].id, agentId, managerId, 'signed-evidence-' + suffix]
  );
  return deal.rows[0].id;
}

async function createAttachment({ dealId, uploadedBy, managerId, suffix, review = 'approved', infected = false }) {
  const id = randomUUID();
  await client.query(
    `INSERT INTO key_crm_attachments
      (id,parent_type,parent_id,storage_key,original_filename,detected_media_type,byte_size,uploaded_by,idempotency_key)
     VALUES($1,'deal',$2,$3,'contract.pdf','application/pdf',1024,$4,$5)`,
    [id, dealId, 'signed-evidence/' + id, uploadedBy, 'signed-evidence-upload-' + suffix]
  );
  await client.query("UPDATE key_crm_attachments SET state='scanning' WHERE id=$1", [id]);
  if (infected) {
    await client.query(
      "UPDATE key_crm_attachments SET state='rejected',scan_result='infected',scanned_at=now() WHERE id=$1",
      [id]
    );
    return id;
  }
  await client.query(
    `UPDATE key_crm_attachments
     SET state='available',scan_result='clean',sha256_hex=$2,scanned_at=now(),review_status='pending'
     WHERE id=$1`,
    [id, 'a'.repeat(64)]
  );
  if (review === 'approved') {
    await client.query(
      "UPDATE key_crm_attachments SET review_status='approved',reviewed_by=$2,reviewed_at=now() WHERE id=$1",
      [id, managerId]
    );
  }
  return id;
}

async function insertSignedEvent({ dealId, actorId, attachmentId, signedAt = new Date().toISOString(), key }) {
  return client.query(
    `INSERT INTO key_deal_lifecycle_events
      (deal_id,sequence_no,actor_id,from_status,to_status,evidence_attachment_id,signed_at,idempotency_key)
     VALUES($1,2,$2,'booking_confirmed','contract_signed',$3,$4,$5)`,
    [dealId, actorId, attachmentId, signedAt, key]
  );
}

let stage = 'startup';
try {
  await client.connect();
  const live = await client.query("SELECT current_database() AS database, current_user AS username, current_setting('server_version_num')::int AS version_num");
  const identity = live.rows[0];
  if (identity.database !== 'keyos_test' || identity.username !== 'keyos_test' || identity.version_num < 160000 || identity.version_num >= 170000) {
    throw new Error('Signed-contract evidence acceptance requires the disposable keyos_test database on PostgreSQL 16.');
  }
  const ledger = await client.query('SELECT max(version)::integer AS version FROM key_schema_migrations');
  if (ledger.rows[0]?.version !== 46) throw new Error('Active migrations 001–046 must be applied before deferred signed-contract evidence acceptance.');

  stage = 'apply_deferred_migrations';
  const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const migrations = [
    'sql/deferred/pr151/056_deal_signed_contract_evidence.sql',
    'sql/deferred/pr154/071_deal_lifecycle_schema_alignment.sql',
    'sql/deferred/pr154/072_signed_contract_evidence_attachment_retention.sql',
    'sql/deferred/pr154/073_signed_contract_evidence_database_validation.sql'
  ];
  for (const relativePath of migrations) {
    stage = 'apply_deferred_migration:' + relativePath;
    const sql = await readFile(path.resolve(serverRoot, relativePath), 'utf8');
    await client.query({ text: sql, queryMode: 'simple' });
  }

  stage = 'seed_synthetic_actors_and_deals';
  const manager = await client.query(
    "INSERT INTO key_users(email,display_name,role,active) VALUES($1,'Signed Evidence Manager','manager',true) RETURNING id",
    ['signed-evidence-manager-' + randomUUID() + '@example.test']
  );
  const agent = await client.query(
    "INSERT INTO key_users(email,display_name,role,active) VALUES($1,'Signed Evidence Agent','agent',true) RETURNING id",
    ['signed-evidence-agent-' + randomUUID() + '@example.test']
  );
  const managerId = manager.rows[0].id;
  const agentId = agent.rows[0].id;
  const dealId = await createDeal(managerId, agentId, randomUUID());
  const otherDealId = await createDeal(managerId, agentId, randomUUID());

  stage = 'prepare_attachment_evidence';
  const approved = await createAttachment({ dealId, uploadedBy: agentId, managerId, suffix: randomUUID() });
  const wrongDeal = await createAttachment({ dealId: otherDealId, uploadedBy: agentId, managerId, suffix: randomUUID() });
  const pendingReview = await createAttachment({ dealId, uploadedBy: agentId, managerId, suffix: randomUUID(), review: 'pending' });
  const infected = await createAttachment({ dealId, uploadedBy: agentId, managerId, suffix: randomUUID(), infected: true });

  stage = 'assert_insert_review_bypass_is_blocked';
  await expectCode('pre-approved attachment INSERT bypass', () => client.query(
    `INSERT INTO key_crm_attachments
      (id,parent_type,parent_id,storage_key,original_filename,detected_media_type,byte_size,sha256_hex,state,
       uploaded_by,idempotency_key,scan_result,scanned_at,review_status,reviewed_by,reviewed_at)
     VALUES($1,'deal',$2,$3,'forged.pdf','application/pdf',1024,$4,'available',$5,$6,'clean',now(),'approved',$7,now())`,
    [randomUUID(), dealId, 'signed-evidence/forged-' + randomUUID(), 'b'.repeat(64), agentId,
      'signed-evidence-forged-' + randomUUID(), managerId]
  ), '42501');

  stage = 'assert_signed_event_guards';
  await expectCode('missing attachment', () => insertSignedEvent({
    dealId, actorId: managerId, attachmentId: null, key: 'signed-missing-' + randomUUID()
  }), '23514');
  await expectCode('missing signed timestamp', () => insertSignedEvent({
    dealId, actorId: managerId, attachmentId: approved, signedAt: null, key: 'signed-time-' + randomUUID()
  }), '23514');
  await expectCode('attachment belongs to another deal', () => insertSignedEvent({
    dealId, actorId: managerId, attachmentId: wrongDeal, key: 'signed-wrong-deal-' + randomUUID()
  }), '23514');
  await expectCode('attachment has no manager approval', () => insertSignedEvent({
    dealId, actorId: managerId, attachmentId: pendingReview, key: 'signed-pending-' + randomUUID()
  }), '23514');
  await expectCode('attachment scan is infected', () => insertSignedEvent({
    dealId, actorId: managerId, attachmentId: infected, key: 'signed-infected-' + randomUUID()
  }), '23514');
  await expectCode('agent cannot sign contract lifecycle event', () => insertSignedEvent({
    dealId, actorId: agentId, attachmentId: approved, key: 'signed-agent-' + randomUUID()
  }), '42501');

  stage = 'assert_valid_signed_event';
  const inserted = await insertSignedEvent({
    dealId, actorId: managerId, attachmentId: approved, key: 'signed-valid-' + randomUUID()
  });
  assert.equal(inserted.rowCount, 1);

  stage = 'assert_linked_evidence_is_immutable';
  await expectCode('linked review metadata mutation', () => client.query(
    "UPDATE key_crm_attachments SET review_note='tampered' WHERE id=$1", [approved]
  ), '55000');
  await expectCode('linked attachment deletion', () => client.query(
    'DELETE FROM key_crm_attachments WHERE id=$1', [approved]
  ), '55000');
  await expectCode('signed lifecycle event mutation', () => client.query(
    "UPDATE key_deal_lifecycle_events SET note='tampered' WHERE deal_id=$1 AND sequence_no=2", [dealId]
  ), '55000');

  const preserved = await client.query(
    `SELECT
       (SELECT count(*)::integer FROM key_deal_lifecycle_events WHERE deal_id=$1 AND to_status='contract_signed') AS signed_events,
       (SELECT count(*)::integer FROM key_crm_attachments WHERE id=$2 AND review_status='approved') AS approved_attachments`,
    [dealId, approved]
  );
  assert.equal(preserved.rows[0].signed_events, 1);
  assert.equal(preserved.rows[0].approved_attachments, 1);

  console.log(JSON.stringify({
    status: 'PASS',
    database: identity.database,
    postgresMajor: 16,
    deferredMigrations: migrations,
    assertions: [
      'existing lifecycle constraints are replaced without duplicate-name failure',
      'direct pre-approved attachment insertion is rejected',
      'contract signing requires an attachment and signed timestamp',
      'evidence must belong to the same deal and have a clean scan',
      'evidence must be manager-approved',
      'only an active manager can append contract_signed',
      'linked evidence and signed lifecycle history are immutable'
    ]
  }, null, 2));
} catch (error) {
  console.error(JSON.stringify({
    status: 'FAIL',
    stage,
    error: {
      name: error?.name || 'Error',
      code: error?.code || null,
      message: String(error?.message || error),
      constraint: error?.constraint || null,
      position: error?.position || null,
      detail: error?.detail || null,
      table: error?.table || null,
      routine: error?.routine || null
    }
  }, null, 2));
  process.exitCode = 2;
} finally {
  await client.end().catch(() => {});
}
