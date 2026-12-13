import test from 'node:test';
import assert from 'node:assert/strict';
import { createCredentialEmailRelay } from '../src/credential-email-relay.mjs';

const config = {
  endpoint: 'https://relay.example.test/v1/send',
  bearerToken: 'x'.repeat(32),
  publicAppOrigin: 'https://agency.example'
};
const command = {
  recipientEmail: 'agent@example.test',
  token: 'A'.repeat(43),
  purpose: 'activation',
  expiresAt: new Date(Date.now() + 1800000)
};

test('relay sends the one-time token only in a fragment URL to the configured HTTPS mail relay', async () => {
  let request;
  let bodyCancelled = false;
  const deliver = createCredentialEmailRelay({
    ...config,
    fetchImpl: async (url, options) => {
      request = { url: String(url), options };
      return { ok: true, status: 202, body: { cancel: async () => { bodyCancelled = true; } } };
    }
  });
  const result = await deliver(command);
  assert.deepEqual(result, { delivered: true });
  assert.equal(request.url, config.endpoint);
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.redirect, 'error');
  assert.equal(bodyCancelled, true, 'unused provider response body is discarded');
  assert.equal(request.options.headers.authorization, 'Bearer ' + config.bearerToken);
  const payload = JSON.parse(request.options.body);
  assert.equal(payload.to, command.recipientEmail);
  assert.match(payload.text, /https:\/\/agency\.example\/activate#token=A{43}/);
  assert.equal(payload.text.includes('?token='), false);
});

test('relay rejects invalid recipients, token shapes and non-HTTPS endpoints before network access', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return { ok: true }; };
  assert.throws(() => createCredentialEmailRelay({ ...config, endpoint: 'http://relay.example.test', fetchImpl }), /invalid_credential_mail_relay_url/);
  assert.throws(() => createCredentialEmailRelay({ ...config, endpoint: 'https://relay.example.test/send?token=secret', fetchImpl }), /invalid_credential_mail_relay_url/);
  const deliver = createCredentialEmailRelay({ ...config, fetchImpl });
  await assert.rejects(deliver({ ...command, recipientEmail: 'not-an-email' }), /credential_delivery_recipient_unavailable/);
  await assert.rejects(deliver({ ...command, token: 'bad' }), /credential_delivery_token_invalid/);
  assert.equal(calls, 0);
});

test('relay rejects provider failures without returning provider response content', async () => {
  let bodyCancelled = false;
  const deliver = createCredentialEmailRelay({
    ...config,
    fetchImpl: async () => ({ ok: false, status: 500, body: { cancel: async () => { bodyCancelled = true; } }, text: async () => 'secret provider internals' })
  });
  await assert.rejects(deliver(command), /credential_mail_relay_rejected/);
  assert.equal(bodyCancelled, true);
});
