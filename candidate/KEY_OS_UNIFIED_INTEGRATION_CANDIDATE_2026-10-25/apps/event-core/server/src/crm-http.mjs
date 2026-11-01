import { createPrincipalResolver } from './authz.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json = (status, body, headers = {}) => ({ status, body, headers: { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8', ...headers } });
const fail = (status, error) => json(status, { error });

function parseLimit(value) {
  if (value === null) return 50;
  if (!/^[0-9]{1,3}$/.test(value)) return NaN;
  return Number(value);
}

function parseCursor(value, kind) {
  if (value === null) return null;
  const parts = value.split('|');
  if (parts.length !== 2 || !Number.isFinite(Date.parse(parts[0])) || !UUID.test(parts[1])) return undefined;
  const timestamp = new Date(parts[0]).toISOString();
  return kind === 'lead' ? { receivedAt: timestamp, leadId: parts[1] } : { createdAt: timestamp, id: parts[1] };
}

/**
 * Framework-neutral CRM HTTP handler. It is intentionally not wired into server.mjs:
 * the host must supply a real trusted session resolver and authoritative user lookup.
 * Lead reads are scoped by role: agents see assigned leads; managers see all agency leads.
 * Task and contact reads remain restricted to the agent-scoped repositories.
 */
export function createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository = null, authorizeAction = null, verifyMutationRequest = null }) {
  if (typeof resolvePrincipal !== 'function' || !leadRepository || !taskRepository) {
    throw new TypeError('trusted_auth_and_scoped_repositories_required');
  }

  return async function handleCrmRequest(request) {
    const method = String(request?.method || 'GET').toUpperCase();
    let url;
    try { url = new URL(request?.url || '/', 'http://key-os.local'); }
    catch { return fail(400, 'invalid_request'); }
    const path = url.pathname;
    const isCrmPath = path === '/api/crm/leads' || path.startsWith('/api/crm/leads/') ||
      path === '/api/crm/tasks' || path.startsWith('/api/crm/tasks/') ||
      path === '/api/crm/contacts' || path.startsWith('/api/crm/contacts/');
    if (!isCrmPath) return fail(404, 'not_found');

    let principal;
    try { principal = await resolvePrincipal(request); }
    catch (error) {
      const status = [401, 403].includes(error?.status) ? error.status : 503;
      const code = status === 403 ? 'forbidden' : status === 401 ? 'unauthorized' : 'crm_temporarily_unavailable';
      return fail(status, code);
    }

    try {
      const contactMatch = path.match(/^\/api\/crm\/contacts\/([^/]+)$/);
      if (contactMatch && method === 'GET') {
        if (!UUID.test(contactMatch[1])) return fail(400, 'invalid_resource_id');
        if (!contactRepository || typeof contactRepository.getContactForAssignedLead !== 'function') return fail(404, 'not_found');
        const item = await contactRepository.getContactForAssignedLead(principal, contactMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      if (path === '/api/crm/contacts') return fail(method === 'GET' ? 404 : 405, method === 'GET' ? 'not_found' : 'method_not_allowed');
      if (path === '/api/crm/leads' && method === 'GET') {
        const limit = parseLimit(url.searchParams.get('limit'));
        const beforeToken = url.searchParams.get('before');
        const before = parseCursor(beforeToken, 'lead');
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || before === undefined) return fail(400, 'invalid_query');
        const items = principal.role === 'manager'
          ? await leadRepository.listAllLeadsForManager(principal, { limit, before })
          : await leadRepository.listAssignedLeads(principal, { limit, before });
        return json(200, { items });
      }
      const leadMatch = path.match(/^\/api\/crm\/leads\/([^/]+)$/);
      if (leadMatch && method === 'GET') {
        if (!UUID.test(leadMatch[1])) return fail(400, 'invalid_resource_id');
        const item = principal.role === 'manager'
          ? await leadRepository.getLeadForManager(principal, leadMatch[1])
          : await leadRepository.getAssignedLead(principal, leadMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      if (path === '/api/crm/tasks' && method === 'GET') {
        const limit = parseLimit(url.searchParams.get('limit'));
        const beforeToken = url.searchParams.get('before');
        const before = parseCursor(beforeToken, 'task');
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || before === undefined) return fail(400, 'invalid_query');
        const items = await taskRepository.listAssignedTasks(principal, { limit, before });
        return json(200, { items });
      }
      const taskMatch = path.match(/^\/api\/crm\/tasks\/([^/]+)(?:\/status)?$/);
      if (taskMatch && method === 'GET' && !path.endsWith('/status')) {
        if (!UUID.test(taskMatch[1])) return fail(400, 'invalid_resource_id');
        const item = await taskRepository.getAssignedTask(principal, taskMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      if (taskMatch && path.endsWith('/status') && method === 'PATCH') {
        if (!UUID.test(taskMatch[1])) return fail(400, 'invalid_resource_id');
        const status = request?.body?.status;
        if (!['open', 'completed', 'cancelled'].includes(status)) return fail(400, 'invalid_status');
        // Reopen/restore semantics are not approved; do not expose them through generic PATCH.
        if (status === 'open') return fail(403, 'task_status_transition_not_approved');
        // Validate browser request integrity before consulting action policy or repositories.
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) {
          if (error?.status === 503) throw error;
          mutationAllowed = false;
        }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const action = status === 'completed' ? 'task.status.complete' : 'task.status.cancel';
        if (typeof authorizeAction !== 'function') return fail(403, 'action_permission_not_configured');
        let actionAllowed = false;
        try {
          actionAllowed = (await authorizeAction(principal, action, {
            resourceType: 'task', resourceId: taskMatch[1]
          })) === true;
        } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const item = await taskRepository.updateAssignedTaskStatus(principal, taskMatch[1], status, {
          requestId: typeof request?.requestId === 'string' ? request.requestId.slice(0, 200) : ''
        });
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      if (method !== 'GET' && !(method === 'PATCH' && path.endsWith('/status'))) return fail(405, 'method_not_allowed');
      return fail(404, 'not_found');
    } catch (error) {
      if (error?.status === 401) return fail(401, 'unauthorized');
      if (error?.status === 403) return fail(403, 'forbidden');
      // Do not leak SQL messages, connection details, or resource existence on failures.
      return fail(503, 'crm_temporarily_unavailable');
    }
  };
}

/** Convenience constructor that wires the existing trusted-session contract. */
export function createAuthenticatedCrmHttpHandler({ resolveSession, loadUser, leadRepository, taskRepository, contactRepository = null, authorizeAction = null, verifyMutationRequest = null }) {
  const resolvePrincipal = createPrincipalResolver({ resolveSession, loadUser });
  return createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository, authorizeAction, verifyMutationRequest });
}
