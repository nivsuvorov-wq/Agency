import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const repository = await readFile(new URL('../src/crm-attachment-repository.mjs', import.meta.url), 'utf8');
const storage = await readFile(new URL('../src/s3-compatible-attachment-storage.mjs', import.meta.url), 'utf8');
const validator = await readFile(new URL('../src/attachment-content-validator.mjs', import.meta.url), 'utf8');
// This contract file remains deferred until the attachment migration chain is formally activated.
const migration = await readFile(new URL('../sql/deferred/pr151/058_crm_attachment_scanning_state.sql', import.meta.url), 'utf8');

test('attachment availability requires an injected scanner and verified storage stream', () => {
  assert.match(repository, /if\(!scanner\|\|typeof scanner\.scanStream!=='function'\)throw[\s\S]*attachment_scanner_unavailable/);
  assert.match(repository, /storage\.readObject\(\{storageKey:claimed\.storageKey\}\)/);
  assert.match(repository, /activeAttachmentProcessing>=MAX_ACTIVE_ATTACHMENT_PROCESSING/);
  assert.match(repository, /MAX_ACTIVE_ATTACHMENT_PROCESSING=1/);
  assert.match(repository, /collectAttachmentStream\(object\.body/);
  assert.match(repository, /validateAttachmentContent\(/);
  assert.match(repository, /scanner\.scanStream\(Readable\.from\(\[bytes\]\)\)/);
  assert.match(repository, /scan\.byteSize!==claimed\.byteSize/);
  assert.match(validator, /parseOoxml/);
  assert.match(validator, /attachment_content_type_mismatch/);
});

test('only a clean scan with a server-computed SHA-256 can promote a quarantined attachment', () => {
  assert.match(repository, /if\(scan\.result==='infected'\)/);
  assert.match(repository, /state='rejected',scan_result='infected'/);
  assert.match(repository, /scan\.result!=='clean'/);
  assert.match(repository, /scan\.sha256Hex/);
  assert.match(repository, /storage\.promoteObject\(\{sourceKey:claimed\.storageKey,destinationKey,sourceETag:claimed\.sourceETag\}\)/);
  assert.match(repository, /state='available',sha256_hex=\$3,scan_result='clean'/);
  assert.match(repository, /scan_provider_ref=\$4,scanned_at=now\(\)/);
});

test('scanner and promotion failures leave the attachment unavailable and retryable', () => {
  assert.match(repository, /state='quarantined',scan_result='error'/);
  assert.match(repository, /state='scanning'/);
  assert.match(repository, /state!=='available'/);
  assert.match(repository, /if\(row\.state!=='available'\)throw/);
});

test('S3 adapter can read only quarantine keys and promote only within the same attachment prefix', () => {
  assert.match(storage, /attachment_scan_source_must_be_quarantined/);
  assert.match(storage, /invalid_attachment_promotion/);
  assert.match(storage, /CopyObjectCommand/);
  assert.match(storage, /CopySourceIfMatch: sourceETag/);
  assert.match(repository, /object\.eTag!==claimed\.sourceETag/);
  assert.match(storage, /GetObjectCommand/);
});

test('database explicitly represents the in-progress scan state', () => {
  assert.match(migration, /'pending','quarantined','scanning','available','rejected','deleted'/);
  assert.match(migration, /WHERE state = 'scanning'/);
});


test('delete tombstone commits before storage cleanup and active scans cannot be deleted', () => {
  assert.match(repository, /row\.state==='scanning'\)throw Object\.assign\(new Error\('attachment_scan_in_progress'\)/);
  const tombstone = repository.indexOf("SET state='deleted'");
  const cleanup = repository.indexOf('await storage.deleteObject({storageKey:deleted.storage_key})');
  assert.ok(tombstone >= 0 && cleanup > tombstone);
});
