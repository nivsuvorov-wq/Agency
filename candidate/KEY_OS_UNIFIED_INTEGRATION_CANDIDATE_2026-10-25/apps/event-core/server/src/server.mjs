import { Pool } from 'pg';
import { createHash } from 'node:crypto';
import { createIngressHandler } from './adapter.mjs';
import { createVoiceTranscriptionHandler, getVoicePrincipal, VOICE_TRANSCRIPTION_MAX_BYTES } from './voice-transcription.mjs';
import { createKeyHttpServer } from './http-server.mjs';
import { createLeadRepository } from './repository.mjs';
import { assertSafeVoiceProxyBinding } from './runtime-safety.mjs';
import { readEmployeeAuthConfig } from './employee-auth-config.mjs';
import { createEmployeeLoginRuntime } from './employee-login-runtime.mjs';
import { createEmployeeCredentialRuntime } from './employee-credential-runtime.mjs';
import { createEmployeeCredentialAuthorizationPolicies } from './employee-credential-authorization.mjs';
import { createEmployeeCredentialPublicHttpHandler } from './employee-credential-public-http.mjs';
import { createEmployeeCredentialIssueHttpHandler } from './employee-credential-issue-http.mjs';
import { createEmployeeProvisionHttpHandler } from './employee-provision-http.mjs';
import { createCredentialEmailRelay } from './credential-email-relay.mjs';
import { createPwnedPasswordRangeChecker } from './pwned-password-range-checker.mjs';
import { createFirstSliceCrmRuntime } from './first-slice-crm-runtime.mjs';
import { createAttachmentStorageFromEnv } from './attachment-storage-runtime.mjs';
import { createAttachmentScannerFromEnv } from './attachment-scanner-runtime.mjs';

const required = ['DATABASE_URL', 'FORM_WEBHOOK_SECRET', 'INTERNAL_API_TOKEN'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}
const host = process.env.HOST || '127.0.0.1';
assertSafeVoiceProxyBinding(host, process.env.VOICE_TRUST_PROXY_AUTH === 'true');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true } });
const repository = createLeadRepository(pool);
const ingress = createIngressHandler({ repository, providerSecrets: { [process.env.FORM_PROVIDER_ID || 'external-form']: process.env.FORM_WEBHOOK_SECRET } });
const voiceTranscription = createVoiceTranscriptionHandler();

// CRM/auth are opt-in. With the flag absent or false, the existing candidate
// starts with its previous routes only. Enabling them requires every operational
// security parameter; no Argon2, rate-limit, session or origin defaults are guessed.
const authConfig = readEmployeeAuthConfig(process.env);
let authRuntime = null;
let crmRuntime = null;
let credentialRuntime = null;
let credentialCompletionHandler = null;
let credentialIssueHandler = null;
let employeeProvisionHandler = null;
let attachmentStorageClose = null;
if (authConfig) {
  const resolveTrustedClientKey = request => {
    const address = request?.remoteAddress;
    if (typeof address !== 'string' || !address.trim()) throw new Error('trusted_socket_peer_unavailable');
    return address;
  };
  authRuntime = await createEmployeeLoginRuntime({
    pool,
    argon2Parameters: authConfig.argon2Parameters,
    rateLimitPolicy: authConfig.rateLimitPolicy,
    sessionPolicy: authConfig.sessionPolicy,
    allowedOrigins: authConfig.allowedOrigins,
    maxLoginBodyBytes: authConfig.maxLoginBodyBytes,
    // Use the socket peer only. Never trust X-Forwarded-For or another client header.
    resolveTrustedClientKey
  });
  credentialRuntime = createEmployeeCredentialRuntime({
    pool,
    argon2Parameters: authConfig.argon2Parameters,
    isCommonOrCompromised: createPwnedPasswordRangeChecker({ timeoutMs: 4000 }),
    authorizationPolicies: createEmployeeCredentialAuthorizationPolicies({
      authorizeAction: authRuntime.authorizeAction
    })
  });
  credentialCompletionHandler = createEmployeeCredentialPublicHttpHandler({
    credentialRepository: credentialRuntime.credentialRepository,
    allowedOrigins: authConfig.allowedOrigins,
    maxBodyBytes: authConfig.maxCredentialCompletionBodyBytes,
    consumeRateLimit: async request => {
      const token = request?.body?.token;
      if (typeof token !== 'string' || !token) return false;
      const digest = createHash('sha256').update(token, 'utf8').digest('hex');
      return authRuntime.rateLimiter.consume({
        username: 'cred.' + digest.slice(0, 52),
        clientKey: resolveTrustedClientKey(request)
      });
    }
  });
  if (authConfig.credentialEmailRelay) {
    const deliverCredentialLink = createCredentialEmailRelay(authConfig.credentialEmailRelay);
    const consumeCredentialIssueRateLimit = async (request, principal, purpose) => {
      const subject = createHash('sha256')
        .update(principal.userId + ':' + purpose + ':' + new URL(request.url, 'https://key-os.local').pathname)
        .digest('hex');
      return authRuntime.rateLimiter.consume({
        username: 'cred.' + subject.slice(0, 52),
        clientKey: resolveTrustedClientKey(request)
      });
    };
    credentialIssueHandler = createEmployeeCredentialIssueHttpHandler({
      credentialRepository: credentialRuntime.credentialRepository,
      resolvePrincipal: authRuntime.resolvePrincipal,
      authorizeAction: authRuntime.authorizeAction,
      verifyMutationRequest: authRuntime.verifyMutationRequest,
      tokenTtlSeconds: authConfig.credentialTokenTtlSeconds,
      consumeRateLimit: consumeCredentialIssueRateLimit,
      deliverCredentialLink
    });
    employeeProvisionHandler = createEmployeeProvisionHttpHandler({
      credentialRepository: credentialRuntime.credentialRepository,
      resolvePrincipal: authRuntime.resolvePrincipal,
      authorizeAction: authRuntime.authorizeAction,
      verifyMutationRequest: authRuntime.verifyMutationRequest,
      tokenTtlSeconds: authConfig.credentialTokenTtlSeconds,
      consumeRateLimit: consumeCredentialIssueRateLimit,
      deliverCredentialLink
    });
  }
  const attachmentStorageRuntime = await createAttachmentStorageFromEnv(process.env);
  attachmentStorageClose = typeof attachmentStorageRuntime.close === 'function'
    ? attachmentStorageRuntime.close
    : null;
  const attachmentStorage = attachmentStorageRuntime.storage || attachmentStorageRuntime;
  const attachmentScanner = createAttachmentScannerFromEnv(process.env, {
    storageEnabled: attachmentStorage.enabled === true
  });
  crmRuntime = createFirstSliceCrmRuntime({
    pool, authRuntime, attachmentStorage, attachmentScanner
  });
}

const server = createKeyHttpServer({
  ingress,
  voiceTranscription,
  getVoicePrincipal,
  maxAudioBytes: VOICE_TRANSCRIPTION_MAX_BYTES,
  internalApiToken: process.env.INTERNAL_API_TOKEN,
  crmHandler: crmRuntime?.handleCrmRequest ?? null,
  employeeLoginHandler: authRuntime?.handleLoginRequest ?? null,
  employeeLogoutHandler: authRuntime?.handleLogoutRequest ?? null,
  employeeCredentialCompletionHandler: credentialCompletionHandler,
  employeeCredentialIssueHandler: credentialIssueHandler,
  employeeProvisionHandler,
  loginMaxBodyBytes: authConfig?.maxLoginBodyBytes,
  credentialCompletionMaxBodyBytes: authConfig?.maxCredentialCompletionBodyBytes
});
const port = Number(process.env.PORT || 8787);
server.listen(port, host, () => console.log(
  `KEY Event Core candidate listening on ${host}:${port} (employee auth and CRM ${authRuntime ? 'mounted' : 'disabled'})`
));
const shutdown = async () => {
  server.close();
  await attachmentStorageClose?.();
  await pool.end();
  process.exit(0);
};
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
