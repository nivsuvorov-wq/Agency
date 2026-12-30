const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost']);

/**
 * Proxy-injected identity headers are trustworthy only when this candidate is
 * reachable through a same-host reverse proxy. Fail closed rather than allowing
 * a public bind with VOICE_TRUST_PROXY_AUTH enabled.
 *
 * A remote/container proxy requires a separately reviewed source-IP/network
 * allowlist and must not use this loopback-only contract.
 */
/**
 * Event Core is reached through the same-host Local Admin BFF in the current
 * approved topology. No public or remote-interface ingress is authorized.
 * Enforce loopback independently of the optional voice proxy-auth feature.
 */
export function assertSafeEventCoreBinding(host) {
  const normalizedHost = typeof host === 'string' ? host.trim().toLowerCase() : '';
  if (!LOOPBACK_HOSTS.has(normalizedHost)) {
    const error = new Error('event_core_requires_loopback_bind');
    error.code = 'KEY_EVENT_CORE_BIND_UNSAFE';
    throw error;
  }
  return true;
}

export function assertSafeVoiceProxyBinding(host, trustProxyAuth) {
  if (trustProxyAuth !== true) return true;
  const normalizedHost = typeof host === 'string' ? host.trim().toLowerCase() : '';
  if (!LOOPBACK_HOSTS.has(normalizedHost)) {
    const error = new Error('voice_proxy_auth_requires_loopback_bind');
    error.code = 'KEY_VOICE_PROXY_AUTH_BIND_UNSAFE';
    throw error;
  }
  return true;
}
