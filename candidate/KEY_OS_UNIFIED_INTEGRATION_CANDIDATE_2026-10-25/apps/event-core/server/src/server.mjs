import { Pool } from 'pg';
import { createIngressHandler } from './adapter.mjs';
import { createVoiceTranscriptionHandler, getVoicePrincipal, VOICE_TRANSCRIPTION_MAX_BYTES } from './voice-transcription.mjs';
import { createKeyHttpServer } from './http-server.mjs';
import { createLeadRepository } from './repository.mjs';
import { assertSafeVoiceProxyBinding } from './runtime-safety.mjs';
import { createEmployeeLoginRuntime } from './employee-login-runtime.mjs';
import { createFirstSliceCrmRuntime } from './first-slice-crm-runtime.mjs';
import { readFirstSliceRuntimeConfig, resolveSocketClientKey } from './first-slice-runtime-config.mjs';
import { createClamAvScanner } from './clamav-scanner.mjs';
import { createAttachmentStorageFromEnv } from './attachment-storage-runtime.mjs';

const required = ['DATABASE_URL', 'FORM_WEBHOOK_SECRET', 'INTERNAL_API_TOKEN'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}
const host = process.env.HOST || '127.0.0.1';
assertSafeVoiceProxyBinding(host, process.env.VOICE_TRUST_PROXY_AUTH === 'true');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true } });
const runtimeConfig = readFirstSliceRuntimeConfig(process.env);
const authRuntime = await createEmployeeLoginRuntime({
  pool,
  ...runtimeConfig,
  resolveTrustedClientKey: resolveSocketClientKey
});
const attachmentScanner = process.env.CLAMAV_HOST
  ? createClamAvScanner({
      host: process.env.CLAMAV_HOST,
      port: process.env.CLAMAV_PORT ? Number(process.env.CLAMAV_PORT) : 3310,
      timeoutMs: process.env.CLAMAV_TIMEOUT_MS ? Number(process.env.CLAMAV_TIMEOUT_MS) : 120000
    })
  : null;
const attachmentStorageRuntime = await createAttachmentStorageFromEnv(process.env);
const attachmentStorage = attachmentStorageRuntime.storage || attachmentStorageRuntime;
if (attachmentStorage.enabled === true && !attachmentScanner) {
  throw new Error('clamav_required_when_private_attachment_storage_enabled');
}
const crmRuntime = createFirstSliceCrmRuntime({ pool, authRuntime, attachmentScanner, attachmentStorage });
const repository = createLeadRepository(pool);
const ingress = createIngressHandler({ repository, providerSecrets: { [process.env.FORM_PROVIDER_ID || 'external-form']: process.env.FORM_WEBHOOK_SECRET } });
const voiceTranscription = createVoiceTranscriptionHandler();
const server = createKeyHttpServer({
  ingress,
  voiceTranscription,
  getVoicePrincipal,
  maxAudioBytes: VOICE_TRANSCRIPTION_MAX_BYTES,
  internalApiToken: process.env.INTERNAL_API_TOKEN,
  employeeLoginHandler: authRuntime.handleLoginRequest,
  employeeMfaHandler: authRuntime.handleMfaRequest,
  employeeLogoutHandler: authRuntime.handleLogoutRequest,
  loginMaxBodyBytes: runtimeConfig.maxLoginBodyBytes,
  mfaMaxBodyBytes: runtimeConfig.maxLoginBodyBytes,
  crmHandler: crmRuntime.handleCrmRequest
});
const port = Number(process.env.PORT || 8787);
server.listen(port, host, () => console.log(`KEY Event Core candidate listening on ${host}:${port} (employee login + CRM API mounted)`));
const shutdown = async () => {
  server.close();
  await attachmentStorageRuntime.close?.();
  await pool.end();
  process.exit(0);
};
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
