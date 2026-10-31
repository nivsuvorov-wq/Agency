const ALLOWED_AUDIO_TYPES = new Set([
  'audio/webm', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/mp4',
  'audio/x-m4a', 'audio/mp3', 'video/webm'
]);
const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
const MAX_PROVIDER_RESPONSE_BYTES = 64 * 1024;
const MAX_TEXT_LENGTH = 20_000;
const MAX_RATE_LIMIT_PRINCIPALS = 10_000;

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function assertIntegerRange(name, value, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new TypeError(`${name} must be an integer between ${min} and ${max}`);
  }
}

async function discardProviderBody(response) {
  try {
    if (response.body && !response.bodyUsed) await response.body.cancel();
  } catch {
    // The response may already be consumed or its stream may have failed.
  }
}

async function readBoundedJson(response, maxBytes = MAX_PROVIDER_RESPONSE_BYTES) {
  const declaredLength = response.headers?.get?.('content-length');
  if (declaredLength !== null && declaredLength !== undefined) {
    const length = Number(declaredLength);
    if (!Number.isSafeInteger(length) || length < 0 || length > maxBytes) {
      await discardProviderBody(response);
      throw new Error('provider_response_too_large');
    }
  }
  if (!response.body?.getReader) throw new Error('provider_response_body_unavailable');
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel('provider response exceeds limit').catch(() => {});
        throw new Error('provider_response_too_large');
      }
      chunks.push(Buffer.from(value));
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  }
  return JSON.parse(Buffer.concat(chunks, total).toString('utf8'));
}

export function getVoicePrincipal(headers = {}, { authToken = process.env.VOICE_API_TOKEN, trustProxyAuth = process.env.VOICE_TRUST_PROXY_AUTH === 'true' } = {}) {
  const authorization = String(headers.authorization || '');
  if (authToken && safeEqual(authorization, `Bearer ${authToken}`)) return 'service-token';
  if (trustProxyAuth && typeof headers['x-authenticated-user'] === 'string' && headers['x-authenticated-user'].trim()) {
    return headers['x-authenticated-user'].trim().slice(0, 160);
  }
  return '';
}

export function createVoiceTranscriptionHandler({
  apiKey = process.env.OPENAI_API_KEY,
  model = process.env.VOICE_TRANSCRIPTION_MODEL || 'gpt-transcribe',
  authToken = process.env.VOICE_API_TOKEN,
  trustProxyAuth = process.env.VOICE_TRUST_PROXY_AUTH === 'true',
  fetchImpl = globalThis.fetch,
  timeoutMs = 45_000,
  clock = () => Date.now(),
  rateLimit = 12,
  rateWindowMs = 60_000
} = {}) {
  assertIntegerRange('timeoutMs', timeoutMs, 1, 300_000);
  assertIntegerRange('rateLimit', rateLimit, 1, Number.MAX_SAFE_INTEGER);
  assertIntegerRange('rateWindowMs', rateWindowMs, 1, 86_400_000);
  if (typeof fetchImpl !== 'function') throw new TypeError('fetchImpl must be a function');
  const requests = new Map();

  return async function handle({ method = 'POST', headers = {}, body = Buffer.alloc(0) }) {
    const json = (status, payload) => ({ status, body: payload, headers: { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8' } });
    if (method !== 'POST') return json(405, { error: 'method_not_allowed' });
    if (!apiKey) return json(503, { error: 'voice_provider_not_configured' });
    const principal = getVoicePrincipal(headers, { authToken, trustProxyAuth });
    if (!principal) return json(401, { error: 'unauthorized' });

    const now = clock();
    const existing = requests.get(principal);
    if (!existing && requests.size >= MAX_RATE_LIMIT_PRINCIPALS) {
      for (const [key, value] of requests) {
        if (now - value.start >= rateWindowMs * 2) requests.delete(key);
      }
      if (requests.size >= MAX_RATE_LIMIT_PRINCIPALS) return json(503, { error: 'voice_capacity_exceeded', retryable: true });
    }
    const entry = existing || { start: now, count: 0 };
    if (now - entry.start >= rateWindowMs) { entry.start = now; entry.count = 0; }
    entry.count += 1;
    requests.set(principal, entry);
    if (entry.count > rateLimit) return json(429, { error: 'rate_limit_exceeded', retryable: true });
    if (!body || body.length === 0) return json(400, { error: 'empty_audio' });
    if (body.length > MAX_AUDIO_BYTES) return json(413, { error: 'audio_too_large', maxBytes: MAX_AUDIO_BYTES });

    const rawType = String(headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_AUDIO_TYPES.has(rawType)) return json(415, { error: 'unsupported_audio_type' });
    const ext = rawType.includes('webm') ? 'webm' : rawType.includes('ogg') ? 'ogg' : rawType.includes('wav') ? 'wav' : rawType.includes('mpeg') || rawType.includes('mp3') ? 'mp3' : 'm4a';
    const form = new FormData();
    form.append('file', new Blob([body], { type: rawType }), `voice.${ext}`);
    form.append('model', model);
    form.append('languages[]', 'ru');
    form.append('response_format', 'json');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}` },
        body: form,
        signal: controller.signal
      });
      if (!response.ok) {
        await discardProviderBody(response);
        return json(response.status === 429 ? 429 : response.status >= 500 ? 503 : 502, {
          error: response.status === 429 ? 'voice_provider_rate_limited' : 'voice_provider_failed',
          retryable: response.status === 429 || response.status >= 500
        });
      }
      const result = await readBoundedJson(response);
      const text = typeof result.text === 'string' ? result.text.trim().slice(0, MAX_TEXT_LENGTH) : '';
      if (!text) return json(502, { error: 'empty_transcription', retryable: true });
      return json(200, { text, language: 'ru', provider: 'openai', model });
    } catch (error) {
      if (error?.name === 'AbortError' || controller.signal.aborted) return json(504, { error: 'transcription_timeout', retryable: true });
      if (error?.message === 'provider_response_too_large') return json(502, { error: 'provider_response_too_large', retryable: false });
      return json(503, { error: 'voice_provider_unavailable', retryable: true });
    } finally {
      clearTimeout(timer);
      // Intentionally do not persist or log audio or transcript content.
    }
  };
}

export const VOICE_TRANSCRIPTION_MAX_BYTES = MAX_AUDIO_BYTES;
