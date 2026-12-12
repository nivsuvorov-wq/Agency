import test from 'node:test';
import assert from 'node:assert/strict';
import { createCredentialLinkEmailDelivery } from '../src/credential-link-email-delivery.mjs';

const token = 'A'.repeat(43);
const expiresAt = new Date('2026-12-13T00:00:00Z');

test('email adapter loads recipient server-side and places token only in URL fragment', async () => {
  let loaded;
  let sent;
  const deliver = createCredentialLinkEmailDelivery({
    publicAppUrl: 'https://app.example.test',
    from: 'security@example.test',
    loadRecipient: async userId => { loaded = userId; return { email: 'employee@example.test' }; },
    sendEmail: async message => { sent = message; }
  });
  const result = await deliver({ userId: 'user-1', token, purpose: 'activation', expiresAt });
  assert.deepEqual(result, { delivered: true });
  assert.equal(loaded, 'user-1');
  assert.equal(sent.to, 'employee@example.test');
  assert.equal(sent.from, 'security@example.test');
  const link = new URL(sent.text.split('\n')[2]);
  assert.equal(link.origin, 'https://app.example.test');
  assert.equal(link.pathname, '/activate');
  assert.equal(new URLSearchParams(link.hash.slice(1)).get('token'), token);
  assert.equal(sent.text.includes('?token='), false);
});

test('password reset link has a distinct path and purpose', async () => {
  let sent;
  const deliver = createCredentialLinkEmailDelivery({
    publicAppUrl: 'https://app.example.test',
    from: 'security@example.test',
    loadRecipient: async () => ({ email: 'employee@example.test' }),
    sendEmail: async message => { sent = message; }
  });
  await deliver({ userId: 'user-1', token, purpose: 'password_reset', expiresAt });
  assert.equal(new URL(sent.text.split('\n')[2]).pathname, '/password-reset');
  assert.match(sent.subject, /Reset/);
});

test('adapter rejects non-HTTPS origins, malformed sender and missing provider functions', () => {
  const valid = {
    from: 'security@example.test',
    loadRecipient: async () => ({ email: 'employee@example.test' }),
    sendEmail: async () => {}
  };
  assert.throws(() => createCredentialLinkEmailDelivery({ ...valid, publicAppUrl: 'http://app.example.test' }), /https_origin/);
  assert.throws(() => createCredentialLinkEmailDelivery({ ...valid, publicAppUrl: 'https://app.example.test', from: 'bad' }), /sender_required/);
  assert.throws(() => createCredentialLinkEmailDelivery({ publicAppUrl: 'https://app.example.test', from: valid.from }), /provider_and_recipient/);
});

test('delivery fails closed when recipient lookup or provider fails', async () => {
  const deliver = createCredentialLinkEmailDelivery({
    publicAppUrl: 'https://app.example.test',
    from: 'security@example.test',
    loadRecipient: async () => ({ email: 'bad-address' }),
    sendEmail: async () => {}
  });
  await assert.rejects(deliver({ userId: 'user-1', token, purpose: 'activation', expiresAt }), /credential_recipient_unavailable/);
});
