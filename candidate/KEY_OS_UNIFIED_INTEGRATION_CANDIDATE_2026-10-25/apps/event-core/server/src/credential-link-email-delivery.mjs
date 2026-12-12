/**
 * Vendor-neutral credential email adapter.
 * loadRecipient must read the current recipient address from the canonical user store.
 * sendEmail is a host-owned provider adapter; this module never logs or returns tokens.
 */
export function createCredentialLinkEmailDelivery({
  publicAppUrl,
  from,
  loadRecipient,
  sendEmail
} = {}) {
  let base;
  try { base = new URL(publicAppUrl); }
  catch { throw new TypeError('credential_public_app_url_required'); }
  if (base.protocol !== 'https:' || base.username || base.password ||
      base.search || base.hash || base.pathname !== '/') {
    throw new TypeError('credential_public_app_url_must_be_https_origin');
  }
  if (typeof from !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) {
    throw new TypeError('credential_email_sender_required');
  }
  if (typeof loadRecipient !== 'function' || typeof sendEmail !== 'function') {
    throw new TypeError('credential_email_provider_and_recipient_lookup_required');
  }

  return async function deliverCredentialLink({ userId, token, purpose, expiresAt } = {}) {
    if (typeof userId !== 'string' || !userId ||
        typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token) ||
        !['activation', 'password_reset'].includes(purpose) ||
        !(expiresAt instanceof Date) || !Number.isFinite(expiresAt.getTime())) {
      throw new TypeError('invalid_credential_delivery_command');
    }
    const recipient = await loadRecipient(userId);
    if (!recipient || typeof recipient.email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient.email)) {
      throw new Error('credential_recipient_unavailable');
    }
    const link = new URL(purpose === 'activation' ? '/activate' : '/password-reset', base);
    // Fragment keeps the one-time token out of HTTP request paths, access logs and Referer.
    link.hash = new URLSearchParams({ token }).toString();
    const action = purpose === 'activation' ? 'activate your KEY OS account' : 'reset your KEY OS password';
    const expires = expiresAt.toISOString();
    await sendEmail(Object.freeze({
      from,
      to: recipient.email,
      subject: purpose === 'activation' ? 'Activate your KEY OS account' : 'Reset your KEY OS password',
      text: `Use this one-time link to ${action}:\n\n${link.toString()}\n\nThis link expires at ${expires}. If you did not request this, you can ignore this email.`
    }));
    return Object.freeze({ delivered: true });
  };
}
