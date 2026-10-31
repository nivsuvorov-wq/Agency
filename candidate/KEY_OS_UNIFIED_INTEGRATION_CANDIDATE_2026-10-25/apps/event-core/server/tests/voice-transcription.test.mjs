import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceTranscriptionHandler, VOICE_TRANSCRIPTION_MAX_BYTES } from '../src/voice-transcription.mjs';

const headers = { authorization: 'Bearer test-token', 'content-type': 'audio/webm' };
const audio = Buffer.from('fake-audio');
const providerResponse = (payload, status = 200) => new Response(JSON.stringify(payload), {
  status, headers: { 'content-type': 'application/json' }
});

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
      return providerResponse({ text: 'Клиент хочет квартиру рядом со школой.' });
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

test('voice transcription maps provider errors safely and cancels unread provider bodies', async () => {
  let cancelled = false;
  const fail = createVoiceTranscriptionHandler({
    apiKey: 'test-api-key', authToken: 'test-token',
    fetchImpl: async () => ({
      ok: false, status: 500, bodyUsed: false,
      body: { cancel: async () => { cancelled = true; } }
    })
  });
  const failed = await fail({ headers, body: audio });
  assert.equal(failed.status, 503);
  assert.equal(cancelled, true);
  assert.equal(JSON.stringify(failed.body).includes('secret'), false);
});

test('voice transcription applies per-principal rate limits', async () => {
  const limited = createVoiceTranscriptionHandler({
    apiKey: 'test-api-key', authToken: 'test-token', rateLimit: 1,
    fetchImpl: async () => providerResponse({ text: 'ok' })
  });
  assert.equal((await limited({ headers, body: audio })).status, 200);
  assert.equal((await limited({ headers, body: audio })).status, 429);
});

test('voice transcription rejects oversized streamed provider responses and cancels the stream', async () => {
  let cancelled = false;
  const handler = createVoiceTranscriptionHandler({
    apiKey: 'test-api-key', authToken: 'test-token',
    fetchImpl: async () => new Response(new ReadableStream({
      start(controller) { controller.enqueue(new Uint8Array(65 * 1024)); },
      cancel() { cancelled = true; }
    }), { status: 200 })
  });
  const result = await handler({ headers, body: audio });
  assert.equal(result.status, 502);
  assert.equal(result.body.error, 'provider_response_too_large');
  assert.equal(cancelled, true);
});

test('voice transcription rejects declared oversized provider responses before parsing', async () => {
  const handler = createVoiceTranscriptionHandler({
    apiKey: 'test-api-key', authToken: 'test-token',
    fetchImpl: async () => ({
      ok: true, status: 200,
      headers: new Headers({ 'content-length': String(65 * 1024) }),
      body: new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode('{}')); } }),
      bodyUsed: false
    })
  });
  assert.equal((await handler({ headers, body: audio })).status, 502);
});

test('voice transcription preserves timeout when provider response streaming stalls', async () => {
  const handler = createVoiceTranscriptionHandler({
    apiKey: 'test-api-key', authToken: 'test-token', timeoutMs: 5,
    fetchImpl: async (_url, options) => new Response(new ReadableStream({
      pull(controller) {
        options.signal.addEventListener('abort', () => {
          controller.error(Object.assign(new Error('aborted'), { name: 'AbortError' }));
        }, { once: true });
      }
    }), { status: 200 })
  });
  const result = await handler({ headers, body: audio });
  assert.equal(result.status, 504);
  assert.equal(result.body.error, 'transcription_timeout');
});

test('voice transcription validates timeout and limiter configuration', () => {
  for (const options of [
    { timeoutMs: 0 }, { timeoutMs: 300_001 }, { timeoutMs: 1.5 },
    { rateLimit: 0 }, { rateLimit: Number.MAX_SAFE_INTEGER + 1 },
    { rateWindowMs: 0 }, { rateWindowMs: 86_400_001 }
  ]) assert.throws(() => createVoiceTranscriptionHandler(options), TypeError);
});

test('voice transcription caps in-memory principals and prunes expired identities', async () => {
  let now = 1_000;
  const handler = createVoiceTranscriptionHandler({
    apiKey: 'test-api-key', authToken: null, trustProxyAuth: true,
    rateLimit: 1, rateWindowMs: 60_000, clock: () => now,
    fetchImpl: async () => { throw new Error('empty body should not call provider'); }
  });
  for (let i = 0; i < 10_000; i++) {
    const result = await handler({ headers: { ...headers, 'x-authenticated-user': `user-${i}` }, body: Buffer.alloc(0) });
    assert.equal(result.status, 400);
  }
  const full = await handler({ headers: { ...headers, 'x-authenticated-user': 'new-user' }, body: Buffer.alloc(0) });
  assert.equal(full.status, 503);
  assert.equal(full.body.error, 'voice_capacity_exceeded');
  now += 120_001;
  const afterExpiry = await handler({ headers: { ...headers, 'x-authenticated-user': 'new-user' }, body: Buffer.alloc(0) });
  assert.equal(afterExpiry.status, 400);
});
