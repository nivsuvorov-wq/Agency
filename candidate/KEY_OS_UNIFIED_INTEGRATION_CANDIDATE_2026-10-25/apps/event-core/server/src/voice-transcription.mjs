const ALLOWED_AUDIO_TYPES = new Set([
  'audio/webm', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/mp4',
  'audio/x-m4a', 'audio/mp3', 'video/webm'
]);
const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
const MAX_TEXT_LENGTH = 20_000;

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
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
  const requests = new Map();
  return async function handle({ method = 'POST', headers = {}, body = Buffer.alloc(0) }) {
    const json = (status, payload) => ({ status, body: payload, headers: { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8' } });
    if (method !== 'POST') return json(405, { error: 'method_not_allowed' });
    if (!apiKey) return json(503, { error: 'voice_provider_not_configured' });

    // Either a server-to-server bearer token or a user identity injected by a trusted
    // reverse proxy after session authentication. Never trust these proxy headers from
    // direct public traffic; bind this service privately and strip inbound copies at proxy.
    const principal = getVoicePrincipal(headers, { authToken, trustProxyAuth });
    if (!principal) return json(401, { error: 'unauthorized' });

    const now = clock();
    if (requests.size > 10_000) { for (const [key, value] of requests) if (now - value.start > rateWindowMs * 2) requests.delete(key); }
    const entry = requests.get(principal) || { start: now, count: 0 };
    if (now - entry.start >= rateWindowMs) { entry.start = now; entry.count = 0; }
    entry.count += 1;
    requests.set(principal, entry);
    if (entry.count > rateLimit) return json(429, { error: 'rate_limit_exceeded', retryable: true });
    if (body.length === 0) return json(400, { error: 'empty_audio' });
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
        // Do not return provider payloads, which may contain operational detail.
        return json(response.status === 429 ? 429 : response.status >= 500 ? 503 : 502, {
          error: response.status === 429 ? 'voice_provider_rate_limited' : 'voice_provider_failed', retryable: response.status === 429 || response.status >= 500
        });
      }
      const result = await response.json();
      const text = typeof result.text === 'string' ? result.text.trim().slice(0, MAX_TEXT_LENGTH) : '';
      if (!text) return json(502, { error: 'empty_transcription', retryable: true });
      return json(200, { text, language: 'ru', provider: 'openai', model });
    } catch (error) {
      if (error?.name === 'AbortError') return json(504, { error: 'transcription_timeout', retryable: true });
      return json(503, { error: 'voice_provider_unavailable', retryable: true });
    } finally {
      clearTimeout(timer);
      // Intentionally do not persist or log audio or transcript content.
    }
  };
}

export const VOICE_TRANSCRIPTION_MAX_BYTES = MAX_AUDIO_BYTES;
