const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function httpsUrl(value, field) {
  let parsed;
  try { parsed = new URL(value); } catch { throw new TypeError('invalid_' + field); }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new TypeError('invalid_' + field);
  }
  return parsed;
}

/**
 * Provider-neutral HTTPS relay contract. The relay is an explicitly configured
 * deployment dependency; no vendor or endpoint is guessed by the application.
 * It receives only the recipient, message and one-time link. The token is never
 * returned to the browser or written to application logs.
 */
export function createCredentialEmailRelay({ endpoint, bearerToken, publicAppOrigin, fetchImpl = globalThis.fetch } = {}) {
  const relayUrl = httpsUrl(endpoint, 'credential_mail_relay_url');
  if (typeof bearerToken !== 'string' || bearerToken.trim().length < 24 || bearerToken.length > 4096) {
    throw new TypeError('invalid_credential_mail_relay_token');
  }
  let appOrigin;
  try {
    appOrigin = new URL(publicAppOrigin);
  } catch {
    throw new TypeError('invalid_credential_public_app_origin');
  }
  if (appOrigin.protocol !== 'https:' || appOrigin.origin !== publicAppOrigin ||
      appOrigin.username || appOrigin.password || appOrigin.search || appOrigin.hash) {
    throw new TypeError('invalid_credential_public_app_origin');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('credential_mail_fetch_required');

  return async function deliverCredentialLink({ recipientEmail, token, purpose, expiresAt } = {}) {
    if (typeof recipientEmail !== 'string' || recipientEmail.length > 254 || !EMAIL.test(recipientEmail)) {
      throw new TypeError('credential_delivery_recipient_unavailable');
    }
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      throw new TypeError('credential_delivery_token_invalid');
    }
    if (purpose !== 'activation' && purpose !== 'password_reset') {
      throw new TypeError('credential_delivery_purpose_invalid');
    }
    const expiry = new Date(expiresAt);
    if (Number.isNaN(expiry.getTime()) || expiry <= new Date()) {
      throw new TypeError('credential_delivery_expiry_invalid');
    }

    const route = purpose === 'activation' ? '/activate' : '/password-reset';
    const link = new URL(route, appOrigin.origin);
    link.hash = new URLSearchParams({ token }).toString();
    const subject = purpose === 'activation'
      ? 'Активация учётной записи KEY OS'
      : 'Сброс пароля KEY OS';
    const action = purpose === 'activation' ? 'активировать учётную запись' : 'задать новый пароль';
    const text = [
      'Для KEY OS запрошено действие: ' + action + '.',
      '',
      'Откройте ссылку и задайте пароль длиной не менее 12 символов:',
      link.toString(),
      '',
      'Ссылка действует до: ' + expiry.toISOString() + '.',
      'Если вы не ожидали это письмо, обратитесь к администратору.'
    ].join('\n');

    const response = await fetchImpl(relayUrl, {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
      headers: {
        authorization: 'Bearer ' + bearerToken,
        'content-type': 'application/json',
        accept: 'application/json'
      },
      body: JSON.stringify({ to: recipientEmail, subject, text })
    });
    if (!response || !response.ok) {
      try { await response?.body?.cancel(); } catch { /* discard provider body without exposing it */ }
      throw new Error('credential_mail_relay_rejected');
    }
    try { await response.body?.cancel(); } catch { /* response payload is intentionally unused */ }
    return Object.freeze({ delivered: true });
  };
}
