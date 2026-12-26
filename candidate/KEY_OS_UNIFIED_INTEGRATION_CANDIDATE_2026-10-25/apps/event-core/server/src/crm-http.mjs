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

async function canReadLead(principal, authorizeAction) {
  const action = principal?.role === 'manager' ? 'lead.read.agency' : 'lead.read.assigned';
  try {
    return typeof authorizeAction === 'function' && await authorizeAction(principal, action) === true;
  } catch {
    return false;
  }
}

/**
 * Framework-neutral CRM HTTP handler factory. The active Event Core entrypoint composes
 * this handler with the employee-auth runtime and scoped repositories over one canonical
 * PostgreSQL pool. Mounting is explicitly owner-authorized for the internal candidate;
 * production exposure remains blocked by security and deployment acceptance gates.
 * Lead reads are scoped by role: agents see assigned leads; managers see all agency leads.
 * Task and contact reads remain restricted to the agent-scoped repositories.
 */
export function createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository = null, crmRepository = null, assignmentRuntime = null, manualLeadRepository = null, employeeDirectoryRepository = null, realEstateCatalogRepository = null, buyerMatchingRepository = null, authorizeAction = null, verifyMutationRequest = null }) {
  if (typeof resolvePrincipal !== 'function' || !leadRepository || !taskRepository) {
    throw new TypeError('trusted_auth_and_scoped_repositories_required');
  }

  return async function handleCrmRequest(request) {
    const method = String(request?.method || 'GET').toUpperCase();
    let url;
    try { url = new URL(request?.url || '/', 'http://key-os.local'); }
    catch { return fail(400, 'invalid_request'); }
    const path = url.pathname;
    const isCrmPath = path === '/api/crm/me' || path === '/api/crm/agents' || path === '/api/crm/leads' || path.startsWith('/api/crm/leads/') ||
      path === '/api/crm/tasks' || path.startsWith('/api/crm/tasks/') ||
      path === '/api/crm/contacts' || path.startsWith('/api/crm/contacts/') || path.startsWith('/api/crm/catalog/');
    if (!isCrmPath) return fail(404, 'not_found');

    let principal;
    try { principal = await resolvePrincipal(request); }
    catch (error) {
      const status = [401, 403].includes(error?.status) ? error.status : 503;
      const code = status === 403 ? 'forbidden' : status === 401 ? 'unauthorized' : 'crm_temporarily_unavailable';
      return fail(status, code);
    }

    try {
      if (path === '/api/crm/me') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        return json(200, { user: { id: principal.userId, role: principal.role } });
      }
      if (path === '/api/crm/agents') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        const agentQueryKeys = [...url.searchParams.keys()];
        if (agentQueryKeys.some(key => key !== 'limit') || new Set(agentQueryKeys).size !== agentQueryKeys.length) return fail(400, 'invalid_query');
        const limit = parseLimit(url.searchParams.get('limit'));
        if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail(400, 'invalid_query');
        if (!employeeDirectoryRepository || typeof employeeDirectoryRepository.listAssignableAgents !== 'function') return fail(404, 'not_found');
        let directoryAllowed = false;
        try { directoryAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'lead.assign') === true; } catch { directoryAllowed = false; }
        if (!directoryAllowed) return fail(403, 'forbidden');
        const items = await employeeDirectoryRepository.listAssignableAgents(principal, { limit });
        return json(200, { items });
      }

      const catalogItemMatch = path.match(/^\/api\/crm\/catalog\/(developers|projects|properties)\/([0-9a-f-]{36})$/i);
      if (catalogItemMatch) {
        if (!realEstateCatalogRepository) return fail(404, 'not_found');
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof authorizeAction !== 'function' || await authorizeAction(principal, 'catalog.manage') !== true) return fail(403, 'forbidden');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const [, kind, id] = catalogItemMatch;
        const item = await realEstateCatalogRepository.update(principal, kind, id, request?.body);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const catalogMatch = path.match(/^\/api\/crm\/catalog\/(developers|projects|properties)$/);
      if (catalogMatch) {
        if (!realEstateCatalogRepository) return fail(404, 'not_found');
        const kind = catalogMatch[1];
        if (method === 'GET') {
          const keys = [...url.searchParams.keys()];
          const allowed = ['limit','offset','q','projectId','developerId','status','externalAvailability'];
          if (keys.some(key => !allowed.includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
          if (typeof authorizeAction !== 'function' || await authorizeAction(principal, 'catalog.read') !== true) return fail(403, 'forbidden');
          const limit = parseLimit(url.searchParams.get('limit'));
          const offsetRaw = url.searchParams.get('offset');
          const offset = offsetRaw === null ? 0 : (/^\d{1,5}$/.test(offsetRaw) ? Number(offsetRaw) : NaN);
          if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 10000) return fail(400, 'invalid_query');
          const items = await realEstateCatalogRepository.list(principal, kind, {
            limit, offset, query: url.searchParams.get('q') || '',
            projectId: url.searchParams.get('projectId') || null,
            developerId: url.searchParams.get('developerId') || null,
            status: url.searchParams.get('status') || null,
            externalAvailability: url.searchParams.get('externalAvailability') || null
          });
          return json(200, { items, limit, offset });
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof authorizeAction !== 'function' || await authorizeAction(principal, 'catalog.manage') !== true) return fail(403, 'forbidden');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const item = await realEstateCatalogRepository.create(principal, kind, request?.body);
        return json(201, { item });
      }
      if (path === '/api/crm/leads' && method === 'POST') {
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!manualLeadRepository || typeof manualLeadRepository.createLead !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; mutationAllowed = false; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let createAllowed = false;
        try { createAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'lead.create') === true; } catch { createAllowed = false; }
        if (!createAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowed = ['requestId', 'requestType', 'contact', 'source', 'channel', 'interest'];
        const contactKeys = ['name', 'phone', 'email'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.requestId !== 'string' || !body.requestId.trim() || body.requestId.length > 200 ||
            body.requestType !== 'purchase' ||
            !body.contact || typeof body.contact !== 'object' || Array.isArray(body.contact) ||
            Object.keys(body.contact).some(key => !contactKeys.includes(key)) ||
            typeof body.contact.name !== 'string' ||
            (body.contact.phone != null && typeof body.contact.phone !== 'string') ||
            (body.contact.email != null && typeof body.contact.email !== 'string') ||
            ['source', 'channel', 'interest'].some(key => body[key] != null && typeof body[key] !== 'string')) {
          return fail(400, 'invalid_lead_payload');
        }
        const result = await manualLeadRepository.createLead({
          principal, requestId: body.requestId, requestType: body.requestType, contact: body.contact,
          source: body.source, channel: body.channel, interest: body.interest
        });
        return json(result.duplicate ? 200 : 201, { item: result });
      }
      const contactMatch = path.match(/^\/api\/crm\/contacts\/([^/]+)$/);
      if (contactMatch && method === 'GET') {
        if (!UUID.test(contactMatch[1])) return fail(400, 'invalid_resource_id');
        if (!contactRepository || typeof contactRepository.getContactForAssignedLead !== 'function') return fail(404, 'not_found');
        const item = await contactRepository.getContactForAssignedLead(principal, contactMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      if (path === '/api/crm/contacts') return fail(method === 'GET' ? 404 : 405, method === 'GET' ? 'not_found' : 'method_not_allowed');
      if (path === '/api/crm/leads' && method === 'GET') {
        if (!await canReadLead(principal, authorizeAction)) return fail(403, 'forbidden');
        const limit = parseLimit(url.searchParams.get('limit'));
        const beforeToken = url.searchParams.get('before');
        const before = parseCursor(beforeToken, 'lead');
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || before === undefined) return fail(400, 'invalid_query');
        const items = principal.role === 'manager'
          ? await leadRepository.listAllLeadsForManager(principal, { limit, before })
          : await leadRepository.listAssignedLeads(principal, { limit, before });
        const last = items.at(-1);
        const nextCursor = items.length === limit && last?.received_at && last?.lead_id
          ? new Date(last.received_at).toISOString() + '|' + last.lead_id
          : null;
        return json(200, { items, nextCursor });
      }
      const assignmentMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/assignment$/);
      if (assignmentMatch) {
        if (!UUID.test(assignmentMatch[1])) return fail(400, 'invalid_resource_id');
        if (!assignmentRuntime) return fail(404, 'not_found');
        if (method === 'GET') {
          if (typeof assignmentRuntime.previewLeadReassignment !== 'function') return fail(404, 'not_found');
          const item = await assignmentRuntime.previewLeadReassignment(request, assignmentMatch[1]);
          return json(200, { item });
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (typeof assignmentRuntime.assignLead !== 'function') return fail(404, 'not_found');

        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) {
          if (error?.status === 503) throw error;
          mutationAllowed = false;
        }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');

        const body = request?.body;
        const allowedKeys = ['targetAgentId', 'expectedCurrentAssigneeId', 'expectedLeadVersion', 'requestId', 'reason', 'taskHandoffs'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowedKeys.includes(key)) ||
            typeof body.targetAgentId !== 'string' ||
            !Number.isSafeInteger(body.expectedLeadVersion) || body.expectedLeadVersion < 1 ||
            typeof body.requestId !== 'string' || !body.requestId.trim() || body.requestId.length > 200 ||
            (body.expectedCurrentAssigneeId != null && typeof body.expectedCurrentAssigneeId !== 'string') ||
            (body.reason != null && typeof body.reason !== 'string') ||
            (body.taskHandoffs != null && !Array.isArray(body.taskHandoffs))) {
          return fail(400, 'invalid_assignment_payload');
        }
        const taskHandoffs = body.taskHandoffs ?? [];
        const allowedHandoffKeys = ['taskId', 'expectedAssigneeId', 'expectedVersion', 'newAssigneeId'];
        if (taskHandoffs.some(item =>
          !item || typeof item !== 'object' || Array.isArray(item) ||
          Object.keys(item).some(key => !allowedHandoffKeys.includes(key)) ||
          typeof item.taskId !== 'string' || typeof item.expectedAssigneeId !== 'string' ||
          !Number.isSafeInteger(item.expectedVersion) || item.expectedVersion < 1 ||
          typeof item.newAssigneeId !== 'string'
        )) return fail(400, 'invalid_task_handoff_payload');

        const result = await assignmentRuntime.assignLead(request, {
          leadId: assignmentMatch[1],
          targetAgentId: body.targetAgentId,
          expectedCurrentAssigneeId: body.expectedCurrentAssigneeId ?? null,
          expectedLeadVersion: body.expectedLeadVersion,
          requestId: body.requestId,
          reason: body.reason,
          taskHandoffs
        });
        return json(result.duplicate || result.noOp ? 200 : 201, { item: result });
      }
      const interactionMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/interactions$/);
      if (interactionMatch) {
        if (method === 'GET') {
          if (!UUID.test(interactionMatch[1])) return fail(400, 'invalid_resource_id');
          if ([...url.searchParams.keys()].some(key => key !== 'limit')) return fail(400, 'invalid_query');
          const readAction = principal.role === 'manager' ? 'interaction.read.agency' : principal.role === 'agent' ? 'interaction.read.own' : null;
          if (!readAction || !await canReadLead(principal, authorizeAction)) return fail(403, 'forbidden');
          let timelineAllowed = false;
          try { timelineAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, readAction, { resourceType: 'lead', resourceId: interactionMatch[1] }) === true; }
          catch { timelineAllowed = false; }
          if (!timelineAllowed) return fail(403, 'forbidden');
          if (!crmRepository || typeof crmRepository.listLeadInteractions !== 'function') return fail(404, 'not_found');
          const limit = parseLimit(url.searchParams.get('limit'));
          if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail(400, 'invalid_query');
          const lead = principal.role === 'manager'
            ? await leadRepository.getLeadForManager(principal, interactionMatch[1])
            : await leadRepository.getLeadForAgent(principal, interactionMatch[1]);
          if (!lead) return fail(404, 'not_found');
          const items = await crmRepository.listLeadInteractions(principal, interactionMatch[1], { limit });
          return json(200, { items });
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (!UUID.test(interactionMatch[1])) return fail(400, 'invalid_resource_id');
        if (!crmRepository || typeof crmRepository.recordInteractionAndCreateTask !== 'function') {
          return fail(404, 'not_found');
        }

        // Request integrity is checked before permissions or resource reads.
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) {
          if (error?.status === 503) throw error;
          mutationAllowed = false;
        }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');

        if (typeof authorizeAction !== 'function') return fail(403, 'action_permission_not_configured');
        let actionAllowed = false;
        try {
          actionAllowed = (await authorizeAction(principal, 'interaction.record_and_followup', {
            resourceType: 'lead', resourceId: interactionMatch[1]
          })) === true;
        } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');

        const body = request?.body;
        const allowedBodyKeys = ['idempotencyKey', 'channel', 'direction', 'occurredAt', 'outcome', 'notes', 'nextTask'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowedBodyKeys.includes(key)) ||
            typeof body.idempotencyKey !== 'string' || !body.idempotencyKey.trim() ||
            body.idempotencyKey.length > 200 ||
            typeof body.channel !== 'string' || typeof body.direction !== 'string' ||
            typeof body.occurredAt !== 'string' ||
            (body.outcome != null && typeof body.outcome !== 'string') ||
            (body.notes != null && typeof body.notes !== 'string')) {
          return fail(400, 'invalid_interaction_payload');
        }
        const nextTask = body.nextTask;
        const allowedTaskKeys = ['title', 'description', 'dueAt', 'priority'];
        if (!nextTask || typeof nextTask !== 'object' || Array.isArray(nextTask) ||
            Object.keys(nextTask).some(key => !allowedTaskKeys.includes(key)) ||
            typeof nextTask.title !== 'string' || typeof nextTask.dueAt !== 'string' ||
            (nextTask.description != null && typeof nextTask.description !== 'string') ||
            (nextTask.priority != null && typeof nextTask.priority !== 'string')) {
          return fail(400, 'invalid_next_task_payload');
        }

        // This read is the record-level scope check. The repository repeats the
        // ownership check under a row lock before committing any write.
        const lead = await leadRepository.getAssignedLead(principal, interactionMatch[1]);
        if (!lead) return fail(404, 'not_found');
        if (typeof lead.contact_id !== 'string' || !UUID.test(lead.contact_id)) {
          throw new Error('assigned_lead_contact_contract_invalid');
        }

        const result = await crmRepository.recordInteractionAndCreateTask({
          contactId: lead.contact_id,
          leadId: interactionMatch[1],
          actorId: principal.userId,
          idempotencyKey: body.idempotencyKey,
          channel: body.channel,
          direction: body.direction,
          occurredAt: body.occurredAt,
          outcome: body.outcome,
          notes: body.notes,
          nextTask: {
            title: nextTask.title,
            description: nextTask.description,
            dueAt: nextTask.dueAt,
            priority: nextTask.priority,
            assignedTo: principal.userId
          }
        });
        return json(result.duplicate ? 200 : 201, { item: result });
      }

      const relationsMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/relations$/);
      if (relationsMatch && method === 'GET') {
        if (!UUID.test(relationsMatch[1])) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (!await canReadLead(principal, authorizeAction)) return fail(403, 'forbidden');
        if (!crmRepository || typeof crmRepository.listLeadRelations !== 'function') return fail(404, 'not_found');
        const item = await crmRepository.listLeadRelations(principal, relationsMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const buyerMatchingMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/buyer-matching
      if (buyerMatchingMatch) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (!['agent', 'manager'].includes(principal.role)) return fail(403, 'forbidden');
        const leadId = buyerMatchingMatch[1];
        const [current, suggestions] = await Promise.all([
          buyerMatchingRepository.get(principal, leadId),
          buyerMatchingRepository.suggest(principal, leadId, { limit: 20 })
        ]);
        if (!current && !suggestions) return fail(404, 'not_found');
        return json(200, {
          requirement: current?.requirement || suggestions.requirement || null,
          shortlist: current?.items || [],
          suggestions: suggestions.items || []
        });
      }
      const buyerRequirementMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/buyer-requirement$', 'i'));
      if (buyerRequirementMatch) {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_requirement.update', { resourceType: 'lead', resourceId: buyerRequirementMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'invalid_requirement_payload');
        const result = await buyerMatchingRepository.save(principal, buyerRequirementMatch[1], body);
        return result ? json(200, { requirement: result.requirement, shortlist: result.items }) : fail(404, 'not_found');
      }
      const shortlistAddMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/shortlist$', 'i'));
      if (shortlistAddMatch) {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_shortlist.add', { resourceType: 'lead', resourceId: shortlistAddMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['propertyId', 'position', 'note', 'requestId'].includes(key)) ||
            typeof body.propertyId !== 'string') return fail(400, 'invalid_shortlist_payload');
        const result = await buyerMatchingRepository.addProperty(principal, shortlistAddMatch[1], body.propertyId, body);
        return result ? json(result.duplicate ? 200 : 201, result) : fail(404, 'not_found');
      }
      const shortlistUpdateMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/shortlist/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$', 'i'));
      if (shortlistUpdateMatch) {
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_shortlist.update', { resourceType: 'lead', resourceId: shortlistUpdateMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['status', 'position', 'note', 'requestId'].includes(key))) return fail(400, 'invalid_shortlist_payload');
        const item = await buyerMatchingRepository.updateItem(principal, shortlistUpdateMatch[1], shortlistUpdateMatch[2], body);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const statusMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/status$/);
      if (statusMatch) {
        if (!UUID.test(statusMatch[1])) return fail(400, 'invalid_resource_id');
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!['agent', 'manager'].includes(principal.role)) return fail(403, 'forbidden');
        if (!crmRepository || typeof crmRepository.transitionLeadStatus !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['status', 'reason', 'expectedLifecycleVersion'].includes(key)) ||
            typeof body.status !== 'string' ||
            (body.reason != null && typeof body.reason !== 'string') ||
            (body.reason?.length ?? 0) > 500 ||
            !Number.isSafeInteger(body.expectedLifecycleVersion) || body.expectedLifecycleVersion < 1) {
          return fail(400, 'invalid_status_transition_payload');
        }
        if (!['new', 'in_progress', 'closed'].includes(body.status)) {
          return fail(400, 'invalid_operational_lead_status');
        }
        if (body.status === 'closed' && !body.reason?.trim()) {
          return fail(400, 'status_reason_required');
        }
        const scopedLead = principal.role === 'manager'
          ? await leadRepository.getLeadForManager(principal, statusMatch[1])
          : await leadRepository.getAssignedLead(principal, statusMatch[1]);
        if (!scopedLead) return fail(404, 'not_found');
        const action = body.status === 'closed'
          ? 'lead.status.close'
          : scopedLead.status === 'closed' ? 'lead.status.reopen' : 'lead.status.start';
        let actionAllowed = false;
        try {
          actionAllowed = typeof authorizeAction === 'function' &&
            await authorizeAction(principal, action, {
              resourceType: 'lead', resourceId: statusMatch[1]
            }) === true;
        } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const requestId = typeof request?.requestId === 'string' ? request.requestId.trim().slice(0, 200) : '';
        if (!requestId) return fail(503, 'crm_temporarily_unavailable');
        const item = await crmRepository.transitionLeadStatus({
          leadId: statusMatch[1],
          actorId: principal.userId,
          role: principal.role,
          status: body.status,
          reason: body.reason ?? '',
          expectedLifecycleVersion: body.expectedLifecycleVersion,
          requestId
        });
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const leadMatch = path.match(/^\/api\/crm\/leads\/([^/]+)$/);
      if (leadMatch && method === 'GET') {
        if (!UUID.test(leadMatch[1])) return fail(400, 'invalid_resource_id');
        if (!await canReadLead(principal, authorizeAction)) return fail(403, 'forbidden');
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
        const statusBody = request?.body;
        if (!statusBody || typeof statusBody !== 'object' || Array.isArray(statusBody) ||
            Object.keys(statusBody).some(key => key !== 'status')) return fail(400, 'invalid_task_status_payload');
        const status = statusBody.status;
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
      if (error?.status === 422) return fail(400, error.message || 'invalid_catalog_payload');
      if (error?.status === 409 && String(error?.message || '').startsWith('catalog_')) return fail(409, error.message);
      if (error?.status === 401) return fail(401, 'unauthorized');
      if (error?.status === 403) return fail(403, 'forbidden');
      if (error?.code === 'KEY_MANUAL_LEAD_VALIDATION_ERROR') return fail(400, 'invalid_lead_payload');
      if (error?.code === 'KEY_CRM_VALIDATION_ERROR') {
        if (/status_|expected_lifecycle_version|operational_lead_status/.test(String(error?.message || ''))) return fail(400, error.message);
        return fail(400, 'invalid_interaction_payload');
      }
      if (error?.code === 'KEY_CONTACT_IDENTITY_CONFLICT') return fail(409, 'contact_identity_conflict');
      if (error?.code === 'KEY_MANUAL_LEAD_IDEMPOTENCY_CONFLICT') return fail(409, 'idempotency_conflict');
      if (error?.code === 'KEY_ASSIGNMENT_VALIDATION_ERROR') return fail(400, 'invalid_assignment_payload');
      if (error?.status === 409 || error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' ||
          error?.code?.startsWith?.('KEY_ASSIGNMENT_')) return fail(409, error.code || 'assignment_conflict');
      // Do not leak SQL messages, connection details, or resource existence on failures.
      return fail(503, 'crm_temporarily_unavailable');
    }
  };
}

/** Convenience constructor that wires the existing trusted-session contract. */
export function createAuthenticatedCrmHttpHandler({ resolveSession, loadUser, leadRepository, taskRepository, contactRepository = null, crmRepository = null, assignmentRuntime = null, manualLeadRepository = null, employeeDirectoryRepository = null, realEstateCatalogRepository = null, authorizeAction = null, verifyMutationRequest = null }) {
  const resolvePrincipal = createPrincipalResolver({ resolveSession, loadUser });
  return createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository, crmRepository, assignmentRuntime, manualLeadRepository, employeeDirectoryRepository, realEstateCatalogRepository, authorizeAction, verifyMutationRequest });
}
, 'i'));
      if (buyerMatchingMatch) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (!['agent', 'manager'].includes(principal.role)) return fail(403, 'forbidden');
        const leadId = buyerMatchingMatch[1];
        const [current, suggestions] = await Promise.all([
          buyerMatchingRepository.get(principal, leadId),
          buyerMatchingRepository.suggest(principal, leadId, { limit: 20 })
        ]);
        if (!current && !suggestions) return fail(404, 'not_found');
        return json(200, {
          requirement: current?.requirement || suggestions.requirement || null,
          shortlist: current?.items || [],
          suggestions: suggestions.items || []
        });
      }
      const buyerRequirementMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/buyer-requirement$', 'i'));
      if (buyerRequirementMatch) {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_requirement.update', { resourceType: 'lead', resourceId: buyerRequirementMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'invalid_requirement_payload');
        const result = await buyerMatchingRepository.save(principal, buyerRequirementMatch[1], body);
        return result ? json(200, { requirement: result.requirement, shortlist: result.items }) : fail(404, 'not_found');
      }
      const shortlistAddMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/shortlist$', 'i'));
      if (shortlistAddMatch) {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_shortlist.add', { resourceType: 'lead', resourceId: shortlistAddMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['propertyId', 'position', 'note', 'requestId'].includes(key)) ||
            typeof body.propertyId !== 'string') return fail(400, 'invalid_shortlist_payload');
        const result = await buyerMatchingRepository.addProperty(principal, shortlistAddMatch[1], body.propertyId, body);
        return result ? json(result.duplicate ? 200 : 201, result) : fail(404, 'not_found');
      }
      const shortlistUpdateMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/shortlist/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$', 'i'));
      if (shortlistUpdateMatch) {
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_shortlist.update', { resourceType: 'lead', resourceId: shortlistUpdateMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['status', 'position', 'note', 'requestId'].includes(key))) return fail(400, 'invalid_shortlist_payload');
        const item = await buyerMatchingRepository.updateItem(principal, shortlistUpdateMatch[1], shortlistUpdateMatch[2], body);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const statusMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/status$/);
      if (statusMatch) {
        if (!UUID.test(statusMatch[1])) return fail(400, 'invalid_resource_id');
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!['agent', 'manager'].includes(principal.role)) return fail(403, 'forbidden');
        if (!crmRepository || typeof crmRepository.transitionLeadStatus !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['status', 'reason', 'expectedLifecycleVersion'].includes(key)) ||
            typeof body.status !== 'string' ||
            (body.reason != null && typeof body.reason !== 'string') ||
            (body.reason?.length ?? 0) > 500 ||
            !Number.isSafeInteger(body.expectedLifecycleVersion) || body.expectedLifecycleVersion < 1) {
          return fail(400, 'invalid_status_transition_payload');
        }
        if (!['new', 'in_progress', 'closed'].includes(body.status)) {
          return fail(400, 'invalid_operational_lead_status');
        }
        if (body.status === 'closed' && !body.reason?.trim()) {
          return fail(400, 'status_reason_required');
        }
        const scopedLead = principal.role === 'manager'
          ? await leadRepository.getLeadForManager(principal, statusMatch[1])
          : await leadRepository.getAssignedLead(principal, statusMatch[1]);
        if (!scopedLead) return fail(404, 'not_found');
        const action = body.status === 'closed'
          ? 'lead.status.close'
          : scopedLead.status === 'closed' ? 'lead.status.reopen' : 'lead.status.start';
        let actionAllowed = false;
        try {
          actionAllowed = typeof authorizeAction === 'function' &&
            await authorizeAction(principal, action, {
              resourceType: 'lead', resourceId: statusMatch[1]
            }) === true;
        } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const requestId = typeof request?.requestId === 'string' ? request.requestId.trim().slice(0, 200) : '';
        if (!requestId) return fail(503, 'crm_temporarily_unavailable');
        const item = await crmRepository.transitionLeadStatus({
          leadId: statusMatch[1],
          actorId: principal.userId,
          role: principal.role,
          status: body.status,
          reason: body.reason ?? '',
          expectedLifecycleVersion: body.expectedLifecycleVersion,
          requestId
        });
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const leadMatch = path.match(/^\/api\/crm\/leads\/([^/]+)$/);
      if (leadMatch && method === 'GET') {
        if (!UUID.test(leadMatch[1])) return fail(400, 'invalid_resource_id');
        if (!await canReadLead(principal, authorizeAction)) return fail(403, 'forbidden');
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
        const statusBody = request?.body;
        if (!statusBody || typeof statusBody !== 'object' || Array.isArray(statusBody) ||
            Object.keys(statusBody).some(key => key !== 'status')) return fail(400, 'invalid_task_status_payload');
        const status = statusBody.status;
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
      if (error?.status === 422) return fail(400, error.message || 'invalid_catalog_payload');
      if (error?.status === 409 && String(error?.message || '').startsWith('catalog_')) return fail(409, error.message);
      if (error?.status === 401) return fail(401, 'unauthorized');
      if (error?.status === 403) return fail(403, 'forbidden');
      if (error?.code === 'KEY_MANUAL_LEAD_VALIDATION_ERROR') return fail(400, 'invalid_lead_payload');
      if (error?.code === 'KEY_CRM_VALIDATION_ERROR') {
        if (/status_|expected_lifecycle_version|operational_lead_status/.test(String(error?.message || ''))) return fail(400, error.message);
        return fail(400, 'invalid_interaction_payload');
      }
      if (error?.code === 'KEY_CONTACT_IDENTITY_CONFLICT') return fail(409, 'contact_identity_conflict');
      if (error?.code === 'KEY_MANUAL_LEAD_IDEMPOTENCY_CONFLICT') return fail(409, 'idempotency_conflict');
      if (error?.code === 'KEY_ASSIGNMENT_VALIDATION_ERROR') return fail(400, 'invalid_assignment_payload');
      if (error?.status === 409 || error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' ||
          error?.code?.startsWith?.('KEY_ASSIGNMENT_')) return fail(409, error.code || 'assignment_conflict');
      // Do not leak SQL messages, connection details, or resource existence on failures.
      return fail(503, 'crm_temporarily_unavailable');
    }
  };
}

/** Convenience constructor that wires the existing trusted-session contract. */
export function createAuthenticatedCrmHttpHandler({ resolveSession, loadUser, leadRepository, taskRepository, contactRepository = null, crmRepository = null, assignmentRuntime = null, manualLeadRepository = null, employeeDirectoryRepository = null, realEstateCatalogRepository = null, authorizeAction = null, verifyMutationRequest = null }) {
  const resolvePrincipal = createPrincipalResolver({ resolveSession, loadUser });
  return createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository, crmRepository, assignmentRuntime, manualLeadRepository, employeeDirectoryRepository, realEstateCatalogRepository, authorizeAction, verifyMutationRequest });
}
, 'i'));
      if (buyerMatchingMatch) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (!['agent', 'manager'].includes(principal.role)) return fail(403, 'forbidden');
        const leadId = buyerMatchingMatch[1];
        const [current, suggestions] = await Promise.all([
          buyerMatchingRepository.get(principal, leadId),
          buyerMatchingRepository.suggest(principal, leadId, { limit: 20 })
        ]);
        if (!current && !suggestions) return fail(404, 'not_found');
        return json(200, {
          requirement: current?.requirement || suggestions.requirement || null,
          shortlist: current?.items || [],
          suggestions: suggestions.items || []
        });
      }
      const buyerRequirementMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/buyer-requirement$', 'i'));
      if (buyerRequirementMatch) {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_requirement.update', { resourceType: 'lead', resourceId: buyerRequirementMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'invalid_requirement_payload');
        const result = await buyerMatchingRepository.save(principal, buyerRequirementMatch[1], body);
        return result ? json(200, { requirement: result.requirement, shortlist: result.items }) : fail(404, 'not_found');
      }
      const shortlistAddMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/shortlist$', 'i'));
      if (shortlistAddMatch) {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_shortlist.add', { resourceType: 'lead', resourceId: shortlistAddMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['propertyId', 'position', 'note', 'requestId'].includes(key)) ||
            typeof body.propertyId !== 'string') return fail(400, 'invalid_shortlist_payload');
        const result = await buyerMatchingRepository.addProperty(principal, shortlistAddMatch[1], body.propertyId, body);
        return result ? json(result.duplicate ? 200 : 201, result) : fail(404, 'not_found');
      }
      const shortlistUpdateMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/shortlist/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$', 'i'));
      if (shortlistUpdateMatch) {
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_shortlist.update', { resourceType: 'lead', resourceId: shortlistUpdateMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['status', 'position', 'note', 'requestId'].includes(key))) return fail(400, 'invalid_shortlist_payload');
        const item = await buyerMatchingRepository.updateItem(principal, shortlistUpdateMatch[1], shortlistUpdateMatch[2], body);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const statusMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/status$/);
      if (statusMatch) {
        if (!UUID.test(statusMatch[1])) return fail(400, 'invalid_resource_id');
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!['agent', 'manager'].includes(principal.role)) return fail(403, 'forbidden');
        if (!crmRepository || typeof crmRepository.transitionLeadStatus !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['status', 'reason', 'expectedLifecycleVersion'].includes(key)) ||
            typeof body.status !== 'string' ||
            (body.reason != null && typeof body.reason !== 'string') ||
            (body.reason?.length ?? 0) > 500 ||
            !Number.isSafeInteger(body.expectedLifecycleVersion) || body.expectedLifecycleVersion < 1) {
          return fail(400, 'invalid_status_transition_payload');
        }
        if (!['new', 'in_progress', 'closed'].includes(body.status)) {
          return fail(400, 'invalid_operational_lead_status');
        }
        if (body.status === 'closed' && !body.reason?.trim()) {
          return fail(400, 'status_reason_required');
        }
        const scopedLead = principal.role === 'manager'
          ? await leadRepository.getLeadForManager(principal, statusMatch[1])
          : await leadRepository.getAssignedLead(principal, statusMatch[1]);
        if (!scopedLead) return fail(404, 'not_found');
        const action = body.status === 'closed'
          ? 'lead.status.close'
          : scopedLead.status === 'closed' ? 'lead.status.reopen' : 'lead.status.start';
        let actionAllowed = false;
        try {
          actionAllowed = typeof authorizeAction === 'function' &&
            await authorizeAction(principal, action, {
              resourceType: 'lead', resourceId: statusMatch[1]
            }) === true;
        } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const requestId = typeof request?.requestId === 'string' ? request.requestId.trim().slice(0, 200) : '';
        if (!requestId) return fail(503, 'crm_temporarily_unavailable');
        const item = await crmRepository.transitionLeadStatus({
          leadId: statusMatch[1],
          actorId: principal.userId,
          role: principal.role,
          status: body.status,
          reason: body.reason ?? '',
          expectedLifecycleVersion: body.expectedLifecycleVersion,
          requestId
        });
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const leadMatch = path.match(/^\/api\/crm\/leads\/([^/]+)$/);
      if (leadMatch && method === 'GET') {
        if (!UUID.test(leadMatch[1])) return fail(400, 'invalid_resource_id');
        if (!await canReadLead(principal, authorizeAction)) return fail(403, 'forbidden');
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
        const statusBody = request?.body;
        if (!statusBody || typeof statusBody !== 'object' || Array.isArray(statusBody) ||
            Object.keys(statusBody).some(key => key !== 'status')) return fail(400, 'invalid_task_status_payload');
        const status = statusBody.status;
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
      if (error?.status === 422) return fail(400, error.message || 'invalid_catalog_payload');
      if (error?.status === 409 && String(error?.message || '').startsWith('catalog_')) return fail(409, error.message);
      if (error?.status === 401) return fail(401, 'unauthorized');
      if (error?.status === 403) return fail(403, 'forbidden');
      if (error?.code === 'KEY_MANUAL_LEAD_VALIDATION_ERROR') return fail(400, 'invalid_lead_payload');
      if (error?.code === 'KEY_CRM_VALIDATION_ERROR') {
        if (/status_|expected_lifecycle_version|operational_lead_status/.test(String(error?.message || ''))) return fail(400, error.message);
        return fail(400, 'invalid_interaction_payload');
      }
      if (error?.code === 'KEY_CONTACT_IDENTITY_CONFLICT') return fail(409, 'contact_identity_conflict');
      if (error?.code === 'KEY_MANUAL_LEAD_IDEMPOTENCY_CONFLICT') return fail(409, 'idempotency_conflict');
      if (error?.code === 'KEY_ASSIGNMENT_VALIDATION_ERROR') return fail(400, 'invalid_assignment_payload');
      if (error?.status === 409 || error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' ||
          error?.code?.startsWith?.('KEY_ASSIGNMENT_')) return fail(409, error.code || 'assignment_conflict');
      // Do not leak SQL messages, connection details, or resource existence on failures.
      return fail(503, 'crm_temporarily_unavailable');
    }
  };
}

/** Convenience constructor that wires the existing trusted-session contract. */
export function createAuthenticatedCrmHttpHandler({ resolveSession, loadUser, leadRepository, taskRepository, contactRepository = null, crmRepository = null, assignmentRuntime = null, manualLeadRepository = null, employeeDirectoryRepository = null, realEstateCatalogRepository = null, authorizeAction = null, verifyMutationRequest = null }) {
  const resolvePrincipal = createPrincipalResolver({ resolveSession, loadUser });
  return createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository, crmRepository, assignmentRuntime, manualLeadRepository, employeeDirectoryRepository, realEstateCatalogRepository, authorizeAction, verifyMutationRequest });
}
, 'i'));
      if (buyerMatchingMatch) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (!['agent', 'manager'].includes(principal.role)) return fail(403, 'forbidden');
        const leadId = buyerMatchingMatch[1];
        const [current, suggestions] = await Promise.all([
          buyerMatchingRepository.get(principal, leadId),
          buyerMatchingRepository.suggest(principal, leadId, { limit: 20 })
        ]);
        if (!current && !suggestions) return fail(404, 'not_found');
        return json(200, {
          requirement: current?.requirement || suggestions.requirement || null,
          shortlist: current?.items || [],
          suggestions: suggestions.items || []
        });
      }
      const buyerRequirementMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/buyer-requirement$', 'i'));
      if (buyerRequirementMatch) {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_requirement.update', { resourceType: 'lead', resourceId: buyerRequirementMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'invalid_requirement_payload');
        const result = await buyerMatchingRepository.save(principal, buyerRequirementMatch[1], body);
        return result ? json(200, { requirement: result.requirement, shortlist: result.items }) : fail(404, 'not_found');
      }
      const shortlistAddMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/shortlist$', 'i'));
      if (shortlistAddMatch) {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_shortlist.add', { resourceType: 'lead', resourceId: shortlistAddMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['propertyId', 'position', 'note', 'requestId'].includes(key)) ||
            typeof body.propertyId !== 'string') return fail(400, 'invalid_shortlist_payload');
        const result = await buyerMatchingRepository.addProperty(principal, shortlistAddMatch[1], body.propertyId, body);
        return result ? json(result.duplicate ? 200 : 201, result) : fail(404, 'not_found');
      }
      const shortlistUpdateMatch = path.match(new RegExp('^/api/crm/leads/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/shortlist/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$', 'i'));
      if (shortlistUpdateMatch) {
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function' ||
            await authorizeAction(principal, 'buyer_shortlist.update', { resourceType: 'lead', resourceId: shortlistUpdateMatch[1] }) !== true) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['status', 'position', 'note', 'requestId'].includes(key))) return fail(400, 'invalid_shortlist_payload');
        const item = await buyerMatchingRepository.updateItem(principal, shortlistUpdateMatch[1], shortlistUpdateMatch[2], body);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const statusMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/status$/);
      if (statusMatch) {
        if (!UUID.test(statusMatch[1])) return fail(400, 'invalid_resource_id');
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!['agent', 'manager'].includes(principal.role)) return fail(403, 'forbidden');
        if (!crmRepository || typeof crmRepository.transitionLeadStatus !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['status', 'reason', 'expectedLifecycleVersion'].includes(key)) ||
            typeof body.status !== 'string' ||
            (body.reason != null && typeof body.reason !== 'string') ||
            (body.reason?.length ?? 0) > 500 ||
            !Number.isSafeInteger(body.expectedLifecycleVersion) || body.expectedLifecycleVersion < 1) {
          return fail(400, 'invalid_status_transition_payload');
        }
        if (!['new', 'in_progress', 'closed'].includes(body.status)) {
          return fail(400, 'invalid_operational_lead_status');
        }
        if (body.status === 'closed' && !body.reason?.trim()) {
          return fail(400, 'status_reason_required');
        }
        const scopedLead = principal.role === 'manager'
          ? await leadRepository.getLeadForManager(principal, statusMatch[1])
          : await leadRepository.getAssignedLead(principal, statusMatch[1]);
        if (!scopedLead) return fail(404, 'not_found');
        const action = body.status === 'closed'
          ? 'lead.status.close'
          : scopedLead.status === 'closed' ? 'lead.status.reopen' : 'lead.status.start';
        let actionAllowed = false;
        try {
          actionAllowed = typeof authorizeAction === 'function' &&
            await authorizeAction(principal, action, {
              resourceType: 'lead', resourceId: statusMatch[1]
            }) === true;
        } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const requestId = typeof request?.requestId === 'string' ? request.requestId.trim().slice(0, 200) : '';
        if (!requestId) return fail(503, 'crm_temporarily_unavailable');
        const item = await crmRepository.transitionLeadStatus({
          leadId: statusMatch[1],
          actorId: principal.userId,
          role: principal.role,
          status: body.status,
          reason: body.reason ?? '',
          expectedLifecycleVersion: body.expectedLifecycleVersion,
          requestId
        });
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const leadMatch = path.match(/^\/api\/crm\/leads\/([^/]+)$/);
      if (leadMatch && method === 'GET') {
        if (!UUID.test(leadMatch[1])) return fail(400, 'invalid_resource_id');
        if (!await canReadLead(principal, authorizeAction)) return fail(403, 'forbidden');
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
        const statusBody = request?.body;
        if (!statusBody || typeof statusBody !== 'object' || Array.isArray(statusBody) ||
            Object.keys(statusBody).some(key => key !== 'status')) return fail(400, 'invalid_task_status_payload');
        const status = statusBody.status;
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
      if (error?.status === 422) return fail(400, error.message || 'invalid_catalog_payload');
      if (error?.status === 409 && String(error?.message || '').startsWith('catalog_')) return fail(409, error.message);
      if (error?.status === 401) return fail(401, 'unauthorized');
      if (error?.status === 403) return fail(403, 'forbidden');
      if (error?.code === 'KEY_MANUAL_LEAD_VALIDATION_ERROR') return fail(400, 'invalid_lead_payload');
      if (error?.code === 'KEY_CRM_VALIDATION_ERROR') {
        if (/status_|expected_lifecycle_version|operational_lead_status/.test(String(error?.message || ''))) return fail(400, error.message);
        return fail(400, 'invalid_interaction_payload');
      }
      if (error?.code === 'KEY_CONTACT_IDENTITY_CONFLICT') return fail(409, 'contact_identity_conflict');
      if (error?.code === 'KEY_MANUAL_LEAD_IDEMPOTENCY_CONFLICT') return fail(409, 'idempotency_conflict');
      if (error?.code === 'KEY_ASSIGNMENT_VALIDATION_ERROR') return fail(400, 'invalid_assignment_payload');
      if (error?.status === 409 || error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' ||
          error?.code?.startsWith?.('KEY_ASSIGNMENT_')) return fail(409, error.code || 'assignment_conflict');
      // Do not leak SQL messages, connection details, or resource existence on failures.
      return fail(503, 'crm_temporarily_unavailable');
    }
  };
}

/** Convenience constructor that wires the existing trusted-session contract. */
export function createAuthenticatedCrmHttpHandler({ resolveSession, loadUser, leadRepository, taskRepository, contactRepository = null, crmRepository = null, assignmentRuntime = null, manualLeadRepository = null, employeeDirectoryRepository = null, realEstateCatalogRepository = null, authorizeAction = null, verifyMutationRequest = null }) {
  const resolvePrincipal = createPrincipalResolver({ resolveSession, loadUser });
  return createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository, crmRepository, assignmentRuntime, manualLeadRepository, employeeDirectoryRepository, realEstateCatalogRepository, authorizeAction, verifyMutationRequest });
}
