import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { createTochkaStatementArchiveStorage } from '../src/tochka-statement-archive-storage.mjs';

class PutObjectCommand { constructor(input) { this.input = input; } }
class HeadObjectCommand { constructor(input) { this.input = input; } }
class GetObjectCommand { constructor(input) { this.input = input; } }

function fixture() {
  const calls = [];
  const client = {
    async send(command) {
      calls.push(command);
      if (command instanceof PutObjectCommand) return { ETag: 'etag-1' };
      if (command instanceof HeadObjectCommand) return {
        ContentLength: 18, ContentType: 'application/json',
        Metadata: { content_sha256: 'a'.repeat(64) },
        ServerSideEncryption: 'AES256', ETag: 'etag-1'
      };
      return {
        Body: Readable.from([Buffer.from('{"statement":true}')]),
        ContentLength: 18, ContentType: 'application/json',
        Metadata: { content_sha256: 'a'.repeat(64) }
      };
    }
  };
  return {
    calls,
    storage: createTochkaStatementArchiveStorage({
      client, bucket: 'private-bank-archive',
      commands: { PutObjectCommand, HeadObjectCommand, GetObjectCommand },
      enabled: true
    })
  };
}

test('archive storage is disabled by default and exposes no delete or public URL method', async () => {
  const storage = createTochkaStatementArchiveStorage();
  assert.equal(storage.enabled, false);
  assert.equal('deleteStatementArtifact' in storage, false);
  assert.equal('createDownloadUrl' in storage, false);
  await assert.rejects(storage.putStatementArtifact({}), error => error.code === 'TOCHKA_STATEMENT_ARCHIVE_DISABLED');
});

test('archive stores private JSON under deterministic opaque key with conditional immutable write', async () => {
  const { storage, calls } = fixture();
  const result = await storage.putStatementArtifact({
    accountId: 'tochka-account-001',
    statementId: 'statement-001',
    body: Buffer.from('{"statement":true}')
  });
  const command = calls[0];
  assert.ok(command instanceof PutObjectCommand);
  assert.equal(command.input.Bucket, 'private-bank-archive');
  assert.match(command.input.Key, /^key-os\/private\/bank-statements\/tochka\/[a-f0-9]{64}\/[a-f0-9]{64}\.json$/);
  assert.equal(command.input.IfNoneMatch, '*');
  assert.equal(command.input.ServerSideEncryption, 'AES256');
  assert.equal(command.input.ContentType, 'application/json');
  assert.equal(command.input.Metadata.provider, 'tochka');
  assert.equal(result.immutableWriteRequested, true);
  assert.equal(result.storageKey, command.input.Key);
  assert.equal(result.contentSha256.length, 64);
});

test('archive metadata and read access accept only generated statement keys', async () => {
  const { storage, calls } = fixture();
  const stored = await storage.putStatementArtifact({
    accountId: 'account-001', statementId: 'statement-002', body: Buffer.from('{}')
  });
  const head = await storage.headStatementArtifact({ storageKey: stored.storageKey });
  const read = await storage.readStatementArtifact({ storageKey: stored.storageKey });
  assert.equal(head.serverSideEncryption, 'AES256');
  assert.equal(head.contentType, 'application/json');
  assert.equal(read.contentType, 'application/json');
  assert.equal(calls.length, 3);
  await assert.rejects(storage.headStatementArtifact({ storageKey: 'key-os/private/attachments/not-valid/blob' }),
    /invalid_statement_archive_key/);
});

test('archive rejects unsupported content, invalid identities and oversized payloads', async () => {
  const { storage, calls } = fixture();
  await assert.rejects(storage.putStatementArtifact({
    accountId: 'a', statementId: 's', body: Buffer.from('{}'), contentType: 'text/plain'
  }), /statement_archive_json_only/);
  await assert.rejects(storage.putStatementArtifact({
    accountId: 'a', statementId: 's', body: 'not bytes'
  }), /invalid_statement_archive_body/);
  await assert.rejects(storage.putStatementArtifact({
    accountId: 'a', statementId: 's', body: Buffer.from('not json')
  }), /statement_archive_invalid_json/);
  await assert.rejects(storage.putStatementArtifact({
    accountId: 'a', statementId: 's', body: Buffer.alloc(20 * 1024 * 1024 + 1)
  }), /invalid_statement_archive_body/);
  assert.equal(calls.length, 0);
});


test('archive treats a pre-existing identical artifact as idempotent and rejects content collisions', async () => {
  const body = Buffer.from('{"statement":true}');
  const contentSha256 = createHash('sha256').update(body).digest('hex');
  let existingDigest = contentSha256;
  const calls = [];
  const client = {
    async send(command) {
      calls.push(command);
      if (command instanceof PutObjectCommand) {
        const error = new Error('precondition failed');
        error.name = 'PreconditionFailed';
        throw error;
      }
      if (command instanceof HeadObjectCommand) {
        return { Metadata: { content_sha256: existingDigest }, ContentLength: body.length, ETag: 'existing-etag' };
      }
      throw new Error('unexpected_command');
    }
  };
  const storage = createTochkaStatementArchiveStorage({
    client, bucket: 'private-bank-archive',
    commands: { PutObjectCommand, HeadObjectCommand, GetObjectCommand },
    enabled: true
  });
  const same = await storage.putStatementArtifact({ accountId: 'account-1', statementId: 'statement-1', body });
  assert.equal(same.alreadyExists, true);
  assert.equal(same.contentSha256, contentSha256);
  assert.equal(calls.length, 2);

  existingDigest = 'f'.repeat(64);
  await assert.rejects(
    storage.putStatementArtifact({ accountId: 'account-1', statementId: 'statement-1', body }),
    error => error.code === 'TOCHKA_STATEMENT_ARCHIVE_IDENTITY_CONFLICT'
  );
  assert.equal(calls.length, 4);
});
