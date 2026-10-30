import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceTranscriptionHandler, VOICE_TRANSCRIPTION_MAX_BYTES } from '../src/voice-transcription.mjs';

const headers = { authorization: 'Bearer test-token', 'content-type': 'audio/webm' };
const audio = Buffer.from('fake-audio');

test('voice transcription rejects missing auth and unsupported content types', async () => {
  const handler = createVoiceTranscriptionHandler({ apiKey: 'test-api-key', authToken: 'test-token', fetchImpl: async () => { throw new Error('must not call provider'); } });
  assert.equal((await handler({ headers: { 'content-type': 'audio/webm' }, body: audio })).status, 401);
  assert.equal((await handler({ headers: { ...headers, 'content-type': 'application/json' }, body: audio })).status, 415);
});

test('voice transcription sends bounded audio to provider and returns text without storing it', async () => {
  let request;
  const handler = createVoiceTranscriptionHandler({
    apiKey: 'test-api-key', authToken: 'test-token',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, status: 200, json: async () => ({ text: 'Клиент хочет квартиру рядом со школой.' }) };
    }
  });
  const result = await handler({ headers, body: audio });
  assert.equal(result.status, 200);
  assert.equal(result.body.text, 'Клиент хочет квартиру рядом со школой.');
  assert.equal(request.url, 'https://api.openai.com/v1/audio/transcriptions');
  assert.equal(request.options.headers.authorization, 'Bearer test-api-key');
  assert.equal(request.options.body.get('model'), 'gpt-transcribe');
  assert.equal(request.options.body.get('languages[]'), 'ru');
  assert.equal(VOICE_TRANSCRIPTION_MAX_BYTES, 20 * 1024 * 1024);
});

test('voice transcription maps provider errors safely and applies per-principal rate limits', async () => {
  const fail = createVoiceTranscriptionHandler({ apiKey: 'test-api-key', authToken: 'test-token', fetchImpl: async () => ({ ok: false, status: 500, json: async () => ({ secret: 'must not leak' }) }) });
  const failed = await fail({ headers, body: audio });
  assert.equal(failed.status, 503);
  assert.equal(JSON.stringify(failed.body).includes('must not leak'), false);
  const limited = createVoiceTranscriptionHandler({ apiKey: 'test-api-key', authToken: 'test-token', rateLimit: 1, fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ text: 'ok' }) }) });
  assert.equal((await limited({ headers, body: audio })).status, 200);
  assert.equal((await limited({ headers, body: audio })).status, 429);
});
