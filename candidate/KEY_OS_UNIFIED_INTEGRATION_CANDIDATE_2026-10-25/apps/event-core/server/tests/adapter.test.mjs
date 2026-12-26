import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { normalizeExternalLead, verifyHmac, createIngressHandler } from '../src/adapter.mjs';

const sample = {
  formService: 'form-test', formSubmissionId: 'sub-001', name: 'Test Person', phone: '+7 (999) 000-00-00',
  utm_source: 'yandex', utm_medium: 'cpc', utm_campaign: 'k15_brand', utm_content: 'brand_ad_01',
  utm_term: 'жк к15', yclid: 'click-123', landing_page: 'https://example.test/k15?utm_source=yandex#section',
  property: 'K15', interest_type: 'price'
};

test('normalizes canonical form payload and strips PII query params from landing URL', () => {
  const lead = normalizeExternalLead(sample, 'fallback');
  assert.equal(lead.provider, 'fallback'); // Route identity wins over payload formService.
  const spoofed = normalizeExternalLead({ ...sample, formService: 'another-provider', form_service: 'also-another' }, 'verified-route');
  assert.equal(spoofed.provider, 'verified-route');
  assert.equal(lead.submissionId, 'sub-001');
  assert.equal(lead.utm.campaign, 'k15_brand');
  assert.equal(lead.utm.landingPage, 'https://example.test/k15?utm_source=yandex');
  assert.equal(lead.hasPaidAttribution, true);
});

test('rejects payload without stable submission ID and contact channel', () => {
  assert.throws(() => normalizeExternalLead({ name: 'Test', phone: '123' }, 'form'), /missing_submission_identity/);
  assert.throws(() => normalizeExternalLead({ formSubmissionId: 'x' }, 'form'), /missing_contact_channel/);
});

test('verifies HMAC signature', () => {
  const body = JSON.stringify(sample); const secret = 'test-secret';
  const signature = createHmac('sha256', secret).update(body).digest('hex');
  assert.equal(verifyHmac(body, `sha256=${signature}`, secret), true);
  assert.equal(verifyHmac(body, `sha256=${signature}`, 'wrong'), false);
});

test('ingress rejects bad signature and safely accepts duplicate delivery', async () => {
  const body = JSON.stringify(sample); const secret = 'test-secret';
  let calls = 0;
  const handler = createIngressHandler({
    repository: { async acceptLead(lead) { calls++; return { duplicate: true, leadId: 'existing-id' }; } },
    providerSecrets: { 'form-test': secret }, clock: () => new Date('2026-10-17T10:00:00Z')
  });
  const denied = await handler({ provider: 'form-test', rawBody: body, headers: { 'x-key-signature': 'bad' } });
  assert.equal(denied.status, 401);
  assert.equal(calls, 0);
  const signature = createHmac('sha256', secret).update(body).digest('hex');
  const accepted = await handler({ provider: 'form-test', rawBody: body, headers: { 'x-key-signature': signature } });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.duplicate, true);
  assert.equal(accepted.body.leadId, 'existing-id');
  assert.equal(calls, 1);
});


test('identity conflicts are returned as non-retryable 409 responses', async () => {
  const body = JSON.stringify(sample); const secret = 'test-secret';
  const handler = createIngressHandler({
    repository: { async acceptLead() { const error = new Error('contact_identity_conflict'); error.code = 'KEY_CONTACT_IDENTITY_CONFLICT'; throw error; } },
    providerSecrets: { 'form-test': secret }
  });
  const signature = createHmac('sha256', secret).update(body).digest('hex');
  const response = await handler({ provider: 'form-test', rawBody: body, headers: { 'x-key-signature': signature } });
  assert.equal(response.status, 409);
  assert.deepEqual(response.body, { error: 'contact_identity_conflict', retryable: false });
});

test('provider submission idempotency conflicts are non-retryable 409 responses', async () => {
  const body = JSON.stringify(sample); const secret = 'test-secret';
  const handler = createIngressHandler({
    repository: { async acceptLead() {
      const error = new Error('provider_submission_idempotency_conflict');
      error.code = 'KEY_PROVIDER_SUBMISSION_IDEMPOTENCY_CONFLICT';
      throw error;
    } },
    providerSecrets: { 'form-test': secret }
  });
  const signature = createHmac('sha256', secret).update(body).digest('hex');
  const response = await handler({ provider: 'form-test', rawBody: body, headers: { 'x-key-signature': signature } });
  assert.equal(response.status, 409);
  assert.deepEqual(response.body, { error: 'submission_idempotency_conflict', retryable: false });
});


test('provider adapter characterization: trims/lowercases but does not validate identifier syntax', () => {
  const lead = normalizeExternalLead({
    formSubmissionId: 'syntax-characterization',
    phone: 'letters-only',
    email: '  NOT-AN-EMAIL  '
  }, 'form-test');
  assert.equal(lead.contact.phone, 'letters-only');
  assert.equal(lead.contact.email, 'not-an-email');
  // This is the current adapter boundary, not an approved validation policy.
  // The downstream identity normalizer may still reject an unnormalizable phone.
});
