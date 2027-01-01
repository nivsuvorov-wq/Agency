import { Pool } from 'pg';
import { createIngressHandler } from './adapter.mjs';
import { createVoiceTranscriptionHandler, getVoicePrincipal, VOICE_TRANSCRIPTION_MAX_BYTES } from './voice-transcription.mjs';
import { createKeyHttpServer } from './http-server.mjs';
import { createLeadRepository } from './repository.mjs';
import { createEmployeeLoginRuntime } from './employee-login-runtime.mjs';
import { createEmployeeCredentialRuntime } from './employee-credential-runtime.mjs';
import { createEmployeeCredentialAuthorizationPolicies } from './employee-credential-authorization.mjs';
import { createEmployeeProvisionHttpHandler, employeeProvisionRateLimitSubject } from './employee-provision-http.mjs';
import { createEmployeeDeactivationHttpHandler } from './employee-deactivation-http.mjs';
import { createEmployeeDirectoryRepository } from './employee-directory-repository.mjs';
import { createEmployeeDirectoryHttpHandler } from './employee-directory-http.mjs';
import { createFirstSliceCrmRuntime } from './first-slice-crm-runtime.mjs';
import { createCrmAttachmentRepository } from './crm-attachment-repository.mjs';
import { createAttachmentStorageFromEnv } from './attachment-storage-runtime.mjs';
import { createAttachmentScannerFromEnv } from './attachment-scanner-runtime.mjs';
import { readFirstSliceRuntimeConfig, createBffClientKeyResolver } from './first-slice-runtime-config.mjs';
import { assertSafeEventCoreBinding, assertSafeVoiceProxyBinding } from './runtime-safety.mjs';
import { createLoginRateLimitCleanupScheduler } from './login-rate-limit-cleanup-scheduler.mjs';
import { createGracefulShutdown } from './graceful-shutdown.mjs';
import { registerPoolErrorHandler } from './runtime-error-logging.mjs';
import { createMigrationReadinessHandler, loadExpectedMigrationChecksums } from './migration-readiness.mjs';

const required = ['DATABASE_URL', 'FORM_WEBHOOK_SECRET', 'INTERNAL_API_TOKEN'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}
const host = process.env.HOST || '127.0.0.1';
assertSafeEventCoreBinding(host);
assertSafeVoiceProxyBinding(host, process.env.VOICE_TRUST_PROXY_AUTH === 'true');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000, ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true } });
registerPoolErrorHandler(pool);
const expectedMigrations = await loadExpectedMigrationChecksums();
const readinessHandler = createMigrationReadinessHandler({ pool, expectedMigrations });
const repository = createLeadRepository(pool);
const authConfig = readFirstSliceRuntimeConfig(process.env);
const resolveTrustedClientKey = createBffClientKeyResolver({
  secret: process.env.KEY_OS_BFF_CLIENT_IDENTITY_SECRET
});
const authRuntime = await createEmployeeLoginRuntime({
  pool,
  ...authConfig,
  resolveTrustedClientKey,
});
const credentialRuntime = createEmployeeCredentialRuntime({
  pool,
  argon2Parameters: authConfig.argon2Parameters,
  authorizationPolicies: createEmployeeCredentialAuthorizationPolicies({
    authorizeAction: authRuntime.authorizeAction
  })
});
const employeeProvisionHandler = createEmployeeProvisionHttpHandler({
  credentialRepository: credentialRuntime.credentialRepository,
  resolvePrincipal: authRuntime.resolvePrincipal,
  authorizeAction: authRuntime.authorizeAction,
  verifyMutationRequest: authRuntime.verifyMutationRequest,
  consumeRateLimit: async (request, principal, purpose) => {
    const clientKey = await resolveTrustedClientKey(request);
    return authRuntime.rateLimiter.consume({
      username: employeeProvisionRateLimitSubject(purpose, principal.userId),
      clientKey
    });
  }
});
const employeeDirectoryRepository = createEmployeeDirectoryRepository(pool);
const employeeDirectoryHandler = createEmployeeDirectoryHttpHandler({
  employeeDirectoryRepository,
  resolvePrincipal: authRuntime.resolvePrincipal,
  authorizeAction: authRuntime.authorizeAction
});
const employeeDeactivationHandler = createEmployeeDeactivationHttpHandler({
  credentialRepository: credentialRuntime.credentialRepository,
  resolvePrincipal: authRuntime.resolvePrincipal,
  authorizeAction: authRuntime.authorizeAction,
  verifyMutationRequest: authRuntime.verifyMutationRequest,
  consumeRateLimit: async (request, principal, purpose) => {
    const clientKey = await resolveTrustedClientKey(request);
    return authRuntime.rateLimiter.consume({
      username: employeeProvisionRateLimitSubject(purpose, principal.userId),
      clientKey
    });
  }
});
let attachmentStorageRuntime = null;
let attachmentRepository = null;
if (process.env.KEY_ATTACHMENT_S3_ENABLED === 'true') {
  attachmentStorageRuntime = await createAttachmentStorageFromEnv(process.env);
  const attachmentScanner = createAttachmentScannerFromEnv(process.env, { storageEnabled: true });
  attachmentRepository = createCrmAttachmentRepository(pool, { storage: attachmentStorageRuntime.storage, scanner: attachmentScanner });
}
const crmRuntime = createFirstSliceCrmRuntime({ pool, authRuntime, attachmentRepository });
const ingress = createIngressHandler({ repository, providerSecrets: { [process.env.FORM_PROVIDER_ID || 'external-form']: process.env.FORM_WEBHOOK_SECRET } });
const voiceTranscription = createVoiceTranscriptionHandler();
const server = createKeyHttpServer({
  ingress,
  voiceTranscription,
  getVoicePrincipal,
  maxAudioBytes: VOICE_TRANSCRIPTION_MAX_BYTES,
  internalApiToken: process.env.INTERNAL_API_TOKEN,
  readinessHandler,
  employeeLoginHandler: authRuntime.handleLoginRequest,
  employeeFirstLoginHandler: authRuntime.handleFirstLoginPasswordChange,
  employeeProvisionHandler,
  employeeDeactivationHandler,
  employeeDirectoryHandler,
  employeeLogoutHandler: authRuntime.handleLogoutRequest,
  employeeMfaHandler: authRuntime.handleMfaRequest,
  crmHandler: crmRuntime.handleCrmRequest,
  loginMaxBodyBytes: authConfig.maxLoginBodyBytes,
  firstLoginMaxBodyBytes: authConfig.maxLoginBodyBytes,
  employeeProvisionMaxBodyBytes: 4096,
  mfaMaxBodyBytes: authConfig.maxLoginBodyBytes,
});
const port = Number(process.env.PORT || 8787);
let loginRateLimitCleanupScheduler = null;
server.listen(port, host, () => {
  loginRateLimitCleanupScheduler = createLoginRateLimitCleanupScheduler({
    cleanup: authRuntime.cleanupExpiredLoginBuckets,
    onError: () => console.error('KEY Event Core login rate-limit cleanup failed; retrying on next hourly interval')
  });
  console.log(`KEY Event Core candidate listening on ${host}:${port} (employee login, first-login password change, admin employee directory, provisioning and deactivation, deferred MFA route and CRM handlers mounted; hourly login rate-limit bucket cleanup scheduled; internal product, not production-ready, production use not approved)`);
});
const shutdown = createGracefulShutdown({
  server,
  pool,
  stopBackground: async () => {
    loginRateLimitCleanupScheduler?.stop();
    await attachmentStorageRuntime?.close?.();
  }
});
const handleShutdownSignal = () => {
  void shutdown().catch(() => {
    console.error('KEY Event Core graceful shutdown failed');
    process.exitCode = 1;
  });
};
process.on('SIGTERM', handleShutdownSignal);
process.on('SIGINT', handleShutdownSignal);
