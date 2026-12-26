import { Pool } from 'pg';
import { createIngressHandler } from './adapter.mjs';
import { createVoiceTranscriptionHandler, getVoicePrincipal, VOICE_TRANSCRIPTION_MAX_BYTES } from './voice-transcription.mjs';
import { createKeyHttpServer } from './http-server.mjs';
import { createLeadRepository } from './repository.mjs';
import { createEmployeeLoginRuntime } from './employee-login-runtime.mjs';
import { createFirstSliceCrmRuntime } from './first-slice-crm-runtime.mjs';
import { createPwnedPasswordRangeChecker } from './pwned-password-range-checker.mjs';
import { readFirstSliceRuntimeConfig, resolveSocketClientKey } from './first-slice-runtime-config.mjs';
import { assertSafeVoiceProxyBinding } from './runtime-safety.mjs';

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
const authConfig = readFirstSliceRuntimeConfig(process.env);
const authRuntime = await createEmployeeLoginRuntime({
  pool,
  ...authConfig,
  resolveTrustedClientKey: resolveSocketClientKey,
  isCommonOrCompromised: createPwnedPasswordRangeChecker(),
});
const crmRuntime = createFirstSliceCrmRuntime({ pool, authRuntime });
const ingress = createIngressHandler({ repository, providerSecrets: { [process.env.FORM_PROVIDER_ID || 'external-form']: process.env.FORM_WEBHOOK_SECRET } });
const voiceTranscription = createVoiceTranscriptionHandler();
const server = createKeyHttpServer({
  ingress,
  voiceTranscription,
  getVoicePrincipal,
  maxAudioBytes: VOICE_TRANSCRIPTION_MAX_BYTES,
  internalApiToken: process.env.INTERNAL_API_TOKEN,
  employeeLoginHandler: authRuntime.handleLoginRequest,
  employeeCredentialCompletionHandler: authRuntime.handleCredentialCompletion,
  credentialCompletionMaxBodyBytes: Math.min(authConfig.maxLoginBodyBytes, 16384),
  employeeLogoutHandler: authRuntime.handleLogoutRequest,
  employeeMfaHandler: authRuntime.handleMfaRequest,
  crmHandler: crmRuntime.handleCrmRequest,
  loginMaxBodyBytes: authConfig.maxLoginBodyBytes,
  mfaMaxBodyBytes: authConfig.maxLoginBodyBytes,
});
const port = Number(process.env.PORT || 8787);
server.listen(port, host, () => console.log(`KEY Event Core candidate listening on ${host}:${port} (employee login, credential completion, deferred MFA route and CRM handlers mounted; internal product, not production-ready, production use not approved)`));
const shutdown = async () => {
  server.close();
  await pool.end();
  process.exit(0);
};
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
