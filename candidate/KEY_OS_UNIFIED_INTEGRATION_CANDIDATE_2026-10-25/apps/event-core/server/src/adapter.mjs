import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';

const text = (v, max = 500) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const safeUrl = (value) => {
  const raw = text(value, 2000);
  if (!raw) return '';
  try {
    const u = new URL(raw);
    if (!['http:', 'https:'].includes(u.protocol)) return '';
    // Do not persist URL fragments. Reject obvious PII-bearing query parameters.
    for (const key of [...u.searchParams.keys()]) {
      if (/^(name|phone|email|e-mail|firstname|lastname|full_name)$/i.test(key)) u.searchParams.delete(key);
    }
    u.hash = '';
    return u.toString();
  } catch { return ''; }
};

export function verifyHmac(rawBody, signatureHeader, secret) {
  if (!rawBody || !signatureHeader || !secret) return false;
  const supplied = String(signatureHeader).replace(/^sha256=/i, '').trim();
  if (!/^[a-f0-9]{64}$/i.test(supplied)) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(supplied, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function normalizeExternalLead(input, provider) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('invalid_payload');
  // The authenticated webhook route is the source of provider identity.
  // Never let an untrusted payload move a submission into another provider's idempotency namespace.
  const formService = text(provider, 100);
  const submissionId = text(input.formSubmissionId || input.form_submission_id || input.submissionId || input.id, 200);
  const externalLeadId = text(input.externalLeadId || input.external_lead_id || '', 200);
  if (!formService || !submissionId) throw new Error('missing_submission_identity');

  const phone = text(input.phone, 80);
  const email = text(input.email, 254).toLowerCase();
  const name = text(input.name, 200);
  if (!phone && !email) throw new Error('missing_contact_channel');

  const utm = {
    source: text(input.utm_source || input.utmSource, 200),
    medium: text(input.utm_medium || input.utmMedium, 200),
    campaign: text(input.utm_campaign || input.utmCampaign, 300),
    content: text(input.utm_content || input.utmContent, 300),
    term: text(input.utm_term || input.utmTerm, 500),
    yclid: text(input.yclid, 500),
    landingPage: safeUrl(input.landing_page || input.landingPage)
  };
  const hasPaidAttribution = Boolean(utm.source || utm.medium || utm.campaign || utm.content || utm.term || utm.yclid);
  const receivedAtCandidate = text(input.receivedAt || input.received_at, 50);
  const receivedAt = receivedAtCandidate && Number.isFinite(Date.parse(receivedAtCandidate))
    ? new Date(receivedAtCandidate).toISOString() : new Date().toISOString();

  return {
    leadId: randomUUID(),
    provider: formService,
    submissionId,
    externalLeadId,
    receivedAt,
    contact: { name, phone, email },
    source: text(input.source, 100),
    channel: text(input.channel, 100),
    utm,
    hasPaidAttribution,
    property: text(input.property || input.interest_object, 100) || 'K15',
    interestType: text(input.interest_type || input.interestType, 100),
    interest: text(input.interest, 1000),
    // Do not copy arbitrary provider payloads into logs or persistent records.
    status: 'new'
  };
}

export function createIngressHandler({ repository, providerSecrets = {}, clock = () => new Date() }) {
  return async function handle({ provider, rawBody, headers }) {
    const secret = providerSecrets[provider];
    if (!secret) return { status: 404, body: { error: 'provider_not_configured' } };
    if (!verifyHmac(rawBody, headers['x-key-signature'] || headers['x-webhook-signature'], secret)) {
      return { status: 401, body: { error: 'invalid_signature' } };
    }
    let input;
    try { input = JSON.parse(rawBody); }
    catch { return { status: 400, body: { error: 'invalid_json' } }; }
    let lead;
    try { lead = normalizeExternalLead(input, provider); }
    catch (e) { return { status: 422, body: { error: e.message } }; }
    lead.receivedAt = new Date(clock()).toISOString();
    try {
      // Repository must enforce a unique key on (provider, submission_id) transactionally.
      const result = await repository.acceptLead(lead);
      return {
        status: result.duplicate ? 200 : 202,
        body: { accepted: true, duplicate: Boolean(result.duplicate), leadId: result.leadId || lead.leadId }
      };
    } catch (error) {
      // Identity conflicts need manual review; do not retry them as infrastructure failures.
      if (error?.code === 'KEY_CONTACT_IDENTITY_CONFLICT') {
        return { status: 409, body: { error: 'contact_identity_conflict', retryable: false } };
      }
      if (error?.code === 'KEY_PROVIDER_SUBMISSION_IDEMPOTENCY_CONFLICT') {
        return { status: 409, body: { error: 'submission_idempotency_conflict', retryable: false } };
      }
      // Do not return PII or raw provider payload in error responses.
      return { status: 503, body: { error: 'persistence_unavailable', retryable: true } };
    }
  };
}
