import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmHttpHandler } from '../src/crm-http.mjs';

const managerId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const agentId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const dealId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const basisId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const attachmentId = 'e8b0d1e2-1234-4234-9234-123456789abc';

function harness({ role = 'manager', allow = () => true } = {}) {
  const calls = [];
  const principal = { userId: role === 'manager' ? managerId : agentId, role, active: true };
  const attachmentRepository = {
    async createUploadIntent(p, input) { calls.push(['upload', p.role, input]); return { attachment: { id: attachmentId, state: 'pending' }, upload: { url: 'https://storage.invalid/upload', expiresIn: 120, headers: { 'content-type': 'application/pdf', 'x-amz-server-side-encryption': 'AES256' } } }; },
    async list(p, parentType, parentId, options) { calls.push(['list', p.role, { parentType, parentId, ...options }]); return [{ id: attachmentId, state: 'available', review_status: 'pending' }]; },
    async listReviewQueue(p, input) { calls.push(['queue', p.role, input]); return [{ id: attachmentId, review_status: 'pending' }]; },
    async completeUpload(p, id) { calls.push(['complete', p.role, id]); return { id, state: 'available', scan_result: 'clean', review_status: 'pending' }; },
    async review(p, id, input) { calls.push(['review', p.role, id, input]); return { id, review_status: input.decision }; },
    async createDownload(p, id) { calls.push(['download', p.role, id]); return { url: 'https://storage.invalid/download', expiresIn: 120 }; },
    async delete(p, id) { calls.push(['delete', p.role, id]); return { id, state: 'deleted' }; }
  };
  const commissionBasisEvidenceRepository = {
    async list(p, input) { calls.push(['evidence-list', p.role, input]); return [{ attachment_id: attachmentId, revoked: false }]; },
    async link(p, input) { calls.push(['evidence-link', p.role, input]); return { commissionBasisId: basisId, attachmentId: input.attachmentId, duplicate: false }; },
    async confirm(p, input) { calls.push(['evidence-confirm', p.role, input]); return { commissionBasisId: basisId, confirmed: true, duplicate: false }; },
    async revoke(p, input) { calls.push(['evidence-revoke', p.role, input]); return { commissionBasisId: basisId, attachmentId: attachmentId, revoked: true, duplicate: false }; }
  };
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => principal,
    leadRepository: {},
    taskRepository: {},
    attachmentRepository,
    commissionBasisEvidenceRepository,
    attachmentsEnabled: true,
    authorizeAction: async (p, action) => allow(p, action),
    verifyMutationRequest: async () => true
  });
  return { handler, calls, principal };
}

test('deal attachment upload returns a private signed PUT contract with required headers', async () => {
  const f = harness();
  const response = await f.handler({
    method: 'POST',
    url: '/api/crm/deals/' + dealId + '/attachments',
    requestId: 'upload-request-01',
    body: { filename: 'commission.pdf', mediaType: 'application/pdf', byteSize: 1234, idempotencyKey: 'upload-idempotency-01' }
  });
  assert.equal(response.status, 201);
  assert.equal(response.body.item.attachment.id, attachmentId);
  assert.equal(response.body.item.upload.headers['x-amz-server-side-encryption'], 'AES256');
  assert.deepEqual(f.calls[0], ['upload', 'manager', {
    parentType: 'deal', parentId: dealId, filename: 'commission.pdf', mediaType: 'application/pdf',
    byteSize: 1234, idempotencyKey: 'upload-idempotency-01'
  }]);
});

test('deal attachment listing, review queue, scan completion, review, download and delete are routed', async () => {
  const f = harness();
  const list = await f.handler({ method: 'GET', url: '/api/crm/deals/' + dealId + '/attachments?limit=20' });
  assert.equal(list.status, 200);
  assert.equal(list.body.items[0].id, attachmentId);
  const queue = await f.handler({ method: 'GET', url: '/api/crm/attachments/review-queue?limit=20' });
  assert.equal(queue.status, 200);
  const complete = await f.handler({ method: 'POST', url: '/api/crm/attachments/' + attachmentId + '/complete', requestId: 'scan-request-01' });
  assert.equal(complete.status, 200);
  assert.equal(complete.body.item.review_status, 'pending');
  const review = await f.handler({ method: 'POST', url: '/api/crm/attachments/' + attachmentId + '/review', requestId: 'review-request-01', body: { reviewStatus: 'approved' } });
  assert.equal(review.status, 200);
  assert.equal(review.body.item.review_status, 'approved');
  const download = await f.handler({ method: 'GET', url: '/api/crm/attachments/' + attachmentId + '/download' });
  assert.equal(download.status, 200);
  assert.equal(download.body.item.url, 'https://storage.invalid/download');
  const deleted = await f.handler({ method: 'DELETE', url: '/api/crm/attachments/' + attachmentId, requestId: 'delete-request-01' });
  assert.equal(deleted.status, 200);
  assert.deepEqual(f.calls.map(x => x[0]), ['list', 'queue', 'complete', 'review', 'download', 'delete']);
});

test('commission evidence link, list, confirm and revoke are routed with request and idempotency data', async () => {
  const f = harness();
  const base = '/api/crm/deals/' + dealId + '/finance/commission-basis/' + basisId;
  const listed = await f.handler({ method: 'GET', url: base + '/evidence' });
  assert.equal(listed.status, 200);
  const linked = await f.handler({
    method: 'POST', url: base + '/evidence', requestId: 'link-request-01',
    body: { attachmentId, idempotencyKey: 'link-idempotency-01' }
  });
  assert.equal(linked.status, 201);
  const confirmed = await f.handler({ method: 'POST', url: base + '/confirm', requestId: 'confirm-request-01' });
  assert.equal(confirmed.status, 200);
  const revoked = await f.handler({
    method: 'POST', url: base + '/evidence/' + attachmentId + '/revoke', requestId: 'revoke-request-01',
    body: { reason: 'Replacement document supplied.', idempotencyKey: 'revoke-idempotency-01' }
  });
  assert.equal(revoked.status, 200);
  assert.deepEqual(f.calls.map(x => x[0]), ['evidence-list', 'evidence-link', 'evidence-confirm', 'evidence-revoke']);
  assert.equal(f.calls[1][2].requestId, 'link-request-01');
  assert.equal(f.calls[1][2].idempotencyKey, 'link-idempotency-01');
  assert.equal(f.calls[2][2].requestId, 'confirm-request-01');
  assert.equal(f.calls[3][2].reason, 'Replacement document supplied.');
});

test('agent cannot review, link, confirm or revoke commission evidence even when routes are reachable', async () => {
  const f = harness({ role: 'agent', allow: (_p, action) => action === 'deal.read' || action === 'crm.attachment.upload' });
  const base = '/api/crm/deals/' + dealId + '/finance/commission-basis/' + basisId;
  const review = await f.handler({ method: 'POST', url: '/api/crm/attachments/' + attachmentId + '/review', requestId: 'review-request-02', body: { reviewStatus: 'approved' } });
  const link = await f.handler({ method: 'POST', url: base + '/evidence', requestId: 'link-request-02', body: { attachmentId, idempotencyKey: 'link-idempotency-02' } });
  const confirm = await f.handler({ method: 'POST', url: base + '/confirm', requestId: 'confirm-request-02' });
  const revoke = await f.handler({ method: 'POST', url: base + '/evidence/' + attachmentId + '/revoke', requestId: 'revoke-request-02', body: { reason: 'x', idempotencyKey: 'revoke-idempotency-02' } });
  assert.deepEqual([review.status, link.status, confirm.status, revoke.status], [403, 403, 403, 403]);
  assert.equal(f.calls.length, 0);
});

test('mutations reject missing CSRF/request verification before repository calls', async () => {
  const f = harness();
  // This handler is constructed with an affirmative verifier; an absent verifier must fail closed.
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => f.principal, leadRepository: {}, taskRepository: {},
    attachmentRepository: { async createUploadIntent() { throw new Error('must_not_run'); } },
    authorizeAction: async () => true
  });
  const response = await handler({
    method: 'POST', url: '/api/crm/deals/' + dealId + '/attachments',
    requestId: 'upload-request-02',
    body: { filename: 'commission.pdf', mediaType: 'application/pdf', byteSize: 1234, idempotencyKey: 'upload-idempotency-02' }
  });
  assert.equal(response.status, 403);
});
