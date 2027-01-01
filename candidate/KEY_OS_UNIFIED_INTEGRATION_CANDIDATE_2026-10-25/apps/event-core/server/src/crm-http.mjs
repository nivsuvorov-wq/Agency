import { createPrincipalResolver } from './authz.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json = (status, body, headers = {}) => ({ status, body, headers: { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8', ...headers } });
const fail = (status, error) => json(status, { error });
function safeCrmLogToken(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(value) ? value : undefined;
}

function logUnexpectedCrmFailure(logger, request, error) {
  const event = { event: 'crm_request_failed' };
  const requestId = typeof request?.requestId === 'string' &&
    /^[A-Za-z0-9-]{1,64}$/.test(request.requestId) ? request.requestId : undefined;
  const method = typeof request?.method === 'string' ? request.method.toUpperCase() : undefined;
  let path;
  try { path = new URL(request?.url || '/', 'http://key-os.local').pathname; } catch { /* omit malformed path */ }
  const errorName = safeCrmLogToken(error?.name);
  const errorCode = safeCrmLogToken(error?.code);
  if (requestId) event.requestId = requestId;
  if (method && /^[A-Z]{1,10}$/.test(method)) event.method = method;
  if (typeof path === 'string' && path.startsWith('/api/crm/')) event.path = path.slice(0, 256);
  if (errorName) event.errorName = errorName;
  if (errorCode) event.errorCode = errorCode;
  try { logger(event); } catch { /* Diagnostics must not change request behavior. */ }
}

const validCommandRequestId = value => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 200 && !/[\u0000-\u001f\u007f]/.test(value);

const BUYER_REQUIREMENT_RESPONSE_FIELDS = Object.freeze([
  'property_type','city','districts','budget_min','budget_max','rooms_min','rooms_max',
  'area_min_sqm','area_max_sqm','payment_methods','mortgage_preferred','desired_move_in',
  'notes','status','property_type_explicit','criterion_importance'
]);
const BUYER_SHORTLIST_RESPONSE_FIELDS = Object.freeze([
  'id','status','unit_number','price','currency','property_status',
  'availability_source_kind','availability_source_label','availability_checked_at',
  'project_name','city','developer_name'
]);
const BUYER_SUGGESTION_RESPONSE_FIELDS = Object.freeze([
  'id','unit_number','project_name','developer_name','city','price','currency',
  'property_status','availability_source_kind','availability_source_label','availability_checked_at','matchingV2'
]);

function pickBuyerResponseFields(value, fields) {
  if (!value || typeof value !== 'object') return null;
  const projected = {};
  for (const field of fields) if (Object.hasOwn(value, field)) projected[field] = value[field];
  return projected;
}

function projectBuyerRequirement(value) {
  return pickBuyerResponseFields(value, BUYER_REQUIREMENT_RESPONSE_FIELDS);
}

function projectBuyerShortlistItem(value) {
  return pickBuyerResponseFields(value, BUYER_SHORTLIST_RESPONSE_FIELDS);
}

function projectBuyerSuggestion(value) {
  return pickBuyerResponseFields(value, BUYER_SUGGESTION_RESPONSE_FIELDS);
}

function projectBuyerShortlistMutationItem(item) {
  if (!item || typeof item !== 'object') return null;
  return { id: item.id, status: item.status };
}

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
export function createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository = null, crmRepository = null, assignmentRuntime = null, manualLeadRepository = null, employeeDirectoryRepository = null, realEstateCatalogRepository = null, buyerMatchingRepository = null, contactIdentityReviewRepository = null, calendarEventRepository = null, dealRepository = null, dealScopeRepository = null, dealLifecycleRepository = null, financeRepository = null, financeReadModel = null, attachmentRepository = null, authorizeAction = null, verifyMutationRequest = null, logger = event => console.error(JSON.stringify(event)) }) {
  if (typeof resolvePrincipal !== 'function' || !leadRepository || !taskRepository) {
    throw new TypeError('trusted_auth_and_scoped_repositories_required');
  }

  return async function handleCrmRequest(request) {
    const method = String(request?.method || 'GET').toUpperCase();
    let url;
    try { url = new URL(request?.url || '/', 'http://key-os.local'); }
    catch { return fail(400, 'invalid_request'); }
    const path = url.pathname;
    const isCrmPath = path === '/api/crm/me' || path === '/api/crm/agents' || path === '/api/crm/workload' || path === '/api/crm/leads' || path.startsWith('/api/crm/leads/') ||
      path === '/api/crm/tasks' || path.startsWith('/api/crm/tasks/') ||
      path === '/api/crm/contacts' || path.startsWith('/api/crm/contacts/') || path.startsWith('/api/crm/catalog/') || path.startsWith('/api/crm/contact-identity/') || path === '/api/crm/deals' || path.startsWith('/api/crm/deals/') || path.startsWith('/api/crm/attachments/') || path === '/api/crm/calendar' || path === '/api/crm/calendar/events' || path.startsWith('/api/crm/calendar/events/');
    if (!isCrmPath) return fail(404, 'not_found');

    let principal;
    try { principal = await resolvePrincipal(request); }
    catch (error) {
      const status = [401, 403].includes(error?.status) ? error.status : 503;
      if (status === 503) logUnexpectedCrmFailure(logger, request, error);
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
        const directory = await employeeDirectoryRepository.listAssignableAgents(principal, { limit });
        const items = Array.isArray(directory) ? directory.map(agent => ({
          id: agent.id,
          display_name: agent.display_name,
          email: agent.email
        })) : [];
        return json(200, { items });
      }

      const dealCommissionReceiptMatch = path.match(/^\/api\/crm\/deals\/([0-9a-f-]{36})\/finance\/commission-receipts(?:\/([0-9a-f-]{36})\/reconcile)?$/i);
      if (dealCommissionReceiptMatch) {
        const dealId = dealCommissionReceiptMatch[1];
        const movementId = dealCommissionReceiptMatch[2] || null;
        if (!UUID.test(dealId) || (movementId && !UUID.test(movementId))) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal, request?.requestId)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');

        if (movementId) {
          if (!financeRepository || typeof financeRepository.reconcileMovement !== 'function') return fail(404, 'not_found');
          let actionAllowed = false;
          try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.movement.reconcile', { resourceType: 'deal', resourceId: dealId }) === true; } catch { actionAllowed = false; }
          if (!actionAllowed) return fail(403, 'forbidden');
          const body = request?.body;
          if (!body || typeof body !== 'object' || Array.isArray(body) ||
              Object.keys(body).some(key => key !== 'evidenceRef') ||
              typeof body.evidenceRef !== 'string' || !body.evidenceRef.trim() || body.evidenceRef.trim().length > 300 ||
              !validCommandRequestId(request?.requestId)) return fail(400, 'invalid_commission_receipt_reconciliation_payload');
          const result = await financeRepository.reconcileMovement({
            actorId: principal.userId, movementId, dealId,
            evidenceRef: body.evidenceRef, requestId: request.requestId
          });
          return json(200, { item: { movementId: result.movementId, dealId, duplicate: result.duplicate === true } });
        }

        if (!financeRepository || typeof financeRepository.recordMovement !== 'function') return fail(404, 'not_found');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.movement.record', { resourceType: 'deal', resourceId: dealId }) === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowedFields = ['movementDate', 'amount', 'currency', 'counterpartyRef', 'accountRef', 'idempotencyKey'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowedFields.includes(key)) ||
            typeof body.movementDate !== 'string' || typeof body.amount !== 'string' ||
            typeof body.currency !== 'string' || !validCommandRequestId(body.idempotencyKey) ||
            (body.counterpartyRef != null && typeof body.counterpartyRef !== 'string') ||
            (body.accountRef != null && typeof body.accountRef !== 'string')) return fail(400, 'invalid_commission_receipt_payload');
        const result = await financeRepository.recordMovement({
          actorId: principal.userId, dealId, idempotencyKey: body.idempotencyKey,
          movementDate: body.movementDate, movementType: 'commission_receipt', direction: 'inflow',
          amount: body.amount, currency: body.currency,
          counterpartyRef: body.counterpartyRef ?? null, accountRef: body.accountRef ?? null
        });
        return json(result.duplicate ? 200 : 201, { item: { movementId: result.movementId, dealId, duplicate: result.duplicate === true } });
      }

      const commissionBasisConfirmMatch = path.match(/^\/api\/crm\/deals\/([0-9a-f-]{36})\/finance\/commission-basis\/confirm$/i);
      if (commissionBasisConfirmMatch) {
        const dealId = commissionBasisConfirmMatch[1];
        if (!UUID.test(dealId)) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (!financeRepository || typeof financeRepository.confirmCommissionBasis !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal, request?.requestId)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.commission_basis.record', { resourceType: 'deal', resourceId: dealId }) === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['commissionBasisId','attachmentId','idempotencyKey'].includes(key)) ||
            !UUID.test(body.commissionBasisId || '') || !UUID.test(body.attachmentId || '') ||
            !validCommandRequestId(body.idempotencyKey) || !validCommandRequestId(request?.requestId)) {
          return fail(400, 'invalid_commission_basis_confirmation_payload');
        }
        const result = await financeRepository.confirmCommissionBasis({
          actorId: principal.userId, dealId, commissionBasisId: body.commissionBasisId,
          attachmentId: body.attachmentId, idempotencyKey: body.idempotencyKey
        });
        return json(result.duplicate ? 200 : 201, { item: { commissionBasisId: result.commissionBasisId, dealId: result.dealId, duplicate: result.duplicate === true } });
      }

      const dealAttachmentListMatch = path.match(/^\/api\/crm\/deals\/([0-9a-f-]{36})\/attachments$/i);
      if (dealAttachmentListMatch) {
        const dealId = dealAttachmentListMatch[1];
        if (!UUID.test(dealId)) return fail(400, 'invalid_resource_id');
        const queryKeys = [...url.searchParams.keys()];
        if (queryKeys.some(key => key !== 'limit') || new Set(queryKeys).size !== queryKeys.length) return fail(400, 'invalid_query');
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!attachmentRepository || typeof attachmentRepository.list !== 'function') return fail(404, 'not_found');
        const limit = parseLimit(url.searchParams.get('limit'));
        if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail(400, 'invalid_query');
        const action = principal.role === 'manager' ? 'finance.deal.read' : 'lead.read.assigned';
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, action, { resourceType: 'deal', resourceId: dealId }) === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const items = await attachmentRepository.list(principal, { parentType: 'deal', parentId: dealId, limit });
        return json(200, { items: Array.isArray(items) ? items : [] });
      }

      const attachmentReviewQueueMatch = path === '/api/crm/attachments/review-queue';
      if (attachmentReviewQueueMatch) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        const queryKeys = [...url.searchParams.keys()];
        if (queryKeys.some(key => key !== 'limit') || new Set(queryKeys).size !== queryKeys.length) return fail(400, 'invalid_query');
        if (!attachmentRepository || typeof attachmentRepository.listReviewQueue !== 'function') return fail(404, 'not_found');
        const limit = parseLimit(url.searchParams.get('limit'));
        if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail(400, 'invalid_query');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.commission_basis.record') === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const items = await attachmentRepository.listReviewQueue(principal, { limit });
        return json(200, { items: Array.isArray(items) ? items : [] });
      }

      const attachmentDownloadMatch = path.match(/^\/api\/crm\/attachments\/([0-9a-f-]{36})\/download$/i);
      if (attachmentDownloadMatch) {
        const attachmentId = attachmentDownloadMatch[1];
        if (!UUID.test(attachmentId)) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!attachmentRepository || typeof attachmentRepository.createDownload !== 'function') return fail(404, 'not_found');
        const action = principal.role === 'manager' ? 'finance.deal.read' : 'lead.read.assigned';
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, action) === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const result = await attachmentRepository.createDownload(principal, attachmentId);
        return json(200, { download: { url: result.url, expiresIn: result.expiresIn } });
      }

      const attachmentUploadIntentMatch = path.match(/^\/api\/crm\/deals\/([0-9a-f-]{36})\/attachments\/upload-intents$/i);
      if (attachmentUploadIntentMatch) {
        const dealId = attachmentUploadIntentMatch[1];
        if (!UUID.test(dealId)) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (!attachmentRepository || typeof attachmentRepository.createUploadIntent !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal, request?.requestId)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.commission_basis.record', { resourceType: 'deal', resourceId: dealId }) === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['filename','mediaType','byteSize','idempotencyKey'].includes(key)) ||
            typeof body.filename !== 'string' || typeof body.mediaType !== 'string' ||
            !Number.isSafeInteger(body.byteSize) || !validCommandRequestId(body.idempotencyKey) ||
            !validCommandRequestId(request?.requestId)) return fail(400, 'invalid_attachment_upload_intent_payload');
        const result = await attachmentRepository.createUploadIntent(principal, {
          parentType: 'deal', parentId: dealId, filename: body.filename,
          mediaType: body.mediaType, byteSize: body.byteSize, idempotencyKey: body.idempotencyKey
        });
        return json(result.duplicate ? 200 : 201, { item: result.attachment, upload: { url: result.upload.url, expiresIn: result.upload.expiresIn, headers: result.upload.headers ?? {} } });
      }

      const attachmentOperationMatch = path.match(/^\/api\/crm\/attachments\/([0-9a-f-]{36})\/(scan|review)$/i);
      if (attachmentOperationMatch) {
        const attachmentId = attachmentOperationMatch[1], operation = attachmentOperationMatch[2];
        if (!UUID.test(attachmentId)) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (!attachmentRepository) return fail(404, 'not_found');
        const repositoryMethod = operation === 'scan' ? 'completeUpload' : 'review';
        if (typeof attachmentRepository[repositoryMethod] !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal, request?.requestId)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.commission_basis.record') === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        if (operation === 'scan') {
          if (!request?.body || typeof request.body !== 'object' || Array.isArray(request.body) || Object.keys(request.body).length) return fail(400, 'invalid_attachment_scan_payload');
          const result = await attachmentRepository.completeUpload(principal, attachmentId);
          return json(200, { item: { id: result.id, state: result.state, rejected: result.rejected === true } });
        }
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['decision','note'].includes(key)) ||
            !['approved','rejected','changes_requested'].includes(body.decision) ||
            (body.note != null && typeof body.note !== 'string')) return fail(400, 'invalid_attachment_review_payload');
        const result = await attachmentRepository.review(principal, attachmentId, {
          decision: body.decision, note: body.note ?? null
        });
        return json(200, { item: { id: result.id, state: result.state, reviewStatus: result.review_status } });
      }

      const commissionEvidenceRevokeMatch = path.match(/^\/api\/crm\/deals\/([0-9a-f-]{36})\/attachments\/([0-9a-f-]{36})\/commission-evidence\/revoke$/i);
      if (commissionEvidenceRevokeMatch) {
        const dealId = commissionEvidenceRevokeMatch[1], attachmentId = commissionEvidenceRevokeMatch[2];
        if (!UUID.test(dealId) || !UUID.test(attachmentId)) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (!attachmentRepository || typeof attachmentRepository.revokeCommissionBasisEvidence !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal, request?.requestId)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.commission_basis.record', { resourceType: 'deal', resourceId: dealId }) === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['basisId','reasonCode','idempotencyKey'].includes(key)) ||
            !UUID.test(body.basisId || '') || !['incorrect_document','replaced','expired','duplicate','other'].includes(body.reasonCode) ||
            !validCommandRequestId(body.idempotencyKey) || !validCommandRequestId(request?.requestId)) {
          return fail(400, 'invalid_commission_evidence_revocation_payload');
        }
        const result = await attachmentRepository.revokeCommissionBasisEvidence(principal, {
          dealId, basisId: body.basisId, attachmentId, requestId: request.requestId,
          idempotencyKey: body.idempotencyKey, reasonCode: body.reasonCode
        });
        return json(result.duplicate ? 200 : 201, { item: { commissionBasisId: result.commissionBasisId, attachmentId: result.attachmentId, duplicate: result.duplicate === true } });
      }

      const commissionEvidenceLinkMatch = path.match(/^\/api\/crm\/deals\/([0-9a-f-]{36})\/attachments\/([0-9a-f-]{36})\/commission-evidence$/i);
      if (commissionEvidenceLinkMatch) {
        const dealId = commissionEvidenceLinkMatch[1], attachmentId = commissionEvidenceLinkMatch[2];
        if (!UUID.test(dealId) || !UUID.test(attachmentId)) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (!attachmentRepository || typeof attachmentRepository.linkCommissionBasisEvidence !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal, request?.requestId)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.commission_basis.record', { resourceType: 'deal', resourceId: dealId }) === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['basisId','idempotencyKey'].includes(key)) ||
            !UUID.test(body.basisId || '') || !validCommandRequestId(body.idempotencyKey) ||
            !validCommandRequestId(request?.requestId)) return fail(400, 'invalid_commission_evidence_link_payload');
        const result = await attachmentRepository.linkCommissionBasisEvidence(principal, {
          dealId, basisId: body.basisId, attachmentId,
          requestId: request.requestId, idempotencyKey: body.idempotencyKey
        });
        return json(result.duplicate ? 200 : 201, { item: { commissionBasisId: result.commissionBasisId, attachmentId: result.attachmentId, duplicate: result.duplicate === true } });
      }

      const dealFinanceMatch = path.match(/^\/api\/crm\/deals\/([0-9a-f-]{36})\/finance(?:\/commission-basis)?$/i);
      if (dealFinanceMatch) {
        const dealId = dealFinanceMatch[1];
        if (!UUID.test(dealId)) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        const commissionBasisPath = path.endsWith('/commission-basis');
        if (method === 'GET' && !commissionBasisPath) {
          if (!financeReadModel || typeof financeReadModel.getDealFinance !== 'function') return fail(404, 'not_found');
          let allowed = false;
          try { allowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.deal.read', { resourceType: 'deal', resourceId: dealId }) === true; } catch { allowed = false; }
          if (!allowed) return fail(403, 'forbidden');
          const item = await financeReadModel.getDealFinance({ actorId: principal.userId, dealId });
          return item ? json(200, { item }) : fail(404, 'not_found');
        }
        if (!commissionBasisPath || method !== 'POST') return fail(405, 'method_not_allowed');
        if (!financeRepository || typeof financeRepository.recordCommissionBasis !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal, request?.requestId)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.commission_basis.record', { resourceType: 'deal', resourceId: dealId }) === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowedFields = ['dealType', 'currency', 'expectedCommission', 'expectedCommissionConfirmed', 'evidenceRefs', 'partnerRef', 'partnerTermsVersionRef', 'idempotencyKey'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowedFields.includes(key)) ||
            body.dealType !== 'standard' ||
            typeof body.currency !== 'string' ||
            typeof body.expectedCommission !== 'string' ||
            (body.expectedCommissionConfirmed != null && body.expectedCommissionConfirmed !== false) ||
            (body.evidenceRefs != null && (!Array.isArray(body.evidenceRefs) || body.evidenceRefs.length !== 0)) ||
            !validCommandRequestId(body.idempotencyKey)) return fail(400, 'invalid_commission_basis_payload');
        const result = await financeRepository.recordCommissionBasis({
          actorId: principal.userId, dealId, idempotencyKey: body.idempotencyKey,
          dealType: body.dealType, currency: body.currency,
          expectedCommission: body.expectedCommission ?? null,
          expectedCommissionConfirmed: body.expectedCommissionConfirmed === true,
          evidenceRefs: body.evidenceRefs ?? [],
          partnerRef: body.partnerRef, partnerTermsVersionRef: body.partnerTermsVersionRef,
          dduDate: body.dduDate, actDate: body.actDate
        });
        return json(result.duplicate ? 200 : 201, { item: { commissionBasisId: result.commissionBasisId, dealId: result.dealId, duplicate: result.duplicate === true } });
      }

      const dealLifecycleMatch = path.match(/^\/api\/crm\/deals\/([0-9a-f-]{36})\/lifecycle$/i);
      if (dealLifecycleMatch) {
        const dealId = dealLifecycleMatch[1];
        if (!UUID.test(dealId)) return fail(400, 'invalid_resource_id');
        if (!dealLifecycleRepository) return fail(404, 'not_found');
        if (url.search) return fail(400, 'invalid_query');
        if (method === 'GET') {
          let allowed = false;
          try { allowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'deal.read', { resourceType: 'deal', resourceId: dealId }) === true; } catch { allowed = false; }
          if (!allowed) return fail(403, 'forbidden');
          return json(200, { items: await dealLifecycleRepository.list(principal, dealId, { limit: 200 }) });
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        const allowedFields = ['toStatus', 'note', 'idempotencyKey', 'evidenceAttachmentId', 'signedAt'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowedFields.includes(key)) ||
            typeof body.toStatus !== 'string' ||
            (body.note != null && (typeof body.note !== 'string' || body.note.length > 2000)) ||
            !validCommandRequestId(body.idempotencyKey) ||
            body.evidenceAttachmentId != null ||
            (body.signedAt != null && typeof body.signedAt !== 'string')) {
          return fail(400, 'invalid_deal_lifecycle_payload');
        }
        const action = body.toStatus === 'contract_signed' ? 'deal.contract.confirm_signed' : 'deal.lifecycle.update';
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, action, { resourceType: 'deal', resourceId: dealId }) === true; } catch { actionAllowed = false; }
        if (!actionAllowed || (body.toStatus === 'contract_signed' && principal.role !== 'manager')) return fail(403, 'forbidden');
        const result = await dealLifecycleRepository.transition(principal, dealId, {
          toStatus: body.toStatus,
          note: body.note,
          idempotencyKey: body.idempotencyKey,
          ...(body.evidenceAttachmentId != null ? { evidenceAttachmentId: body.evidenceAttachmentId } : {}),
          ...(body.signedAt != null ? { signedAt: body.signedAt } : {})
        });
        return json(result.duplicate ? 200 : 201, { duplicate: result.duplicate === true, item: result.event });
      }

      const dealCollectionPath = path === '/api/crm/deals';
      const dealItemMatch = path.match(/^\/api\/crm\/deals\/([0-9a-f-]{36})$/i);
      const leadDealMatch = path.match(/^\/api\/crm\/leads\/([0-9a-f-]{36})\/deals$/i);
      if (dealCollectionPath || dealItemMatch || leadDealMatch) {
        if (!dealScopeRepository) return fail(404, 'not_found');
        if (url.search && (!dealCollectionPath || [...url.searchParams.keys()].some(key => key !== 'limit') || new Set(url.searchParams.keys()).size !== [...url.searchParams.keys()].length)) return fail(400, 'invalid_query');
        if (dealCollectionPath || dealItemMatch || (leadDealMatch && method === 'GET')) {
          if (method !== 'GET') return fail(405, 'method_not_allowed');
          let allowed = false;
          try { allowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'deal.read') === true; } catch { allowed = false; }
          if (!allowed) return fail(403, 'forbidden');
          if (dealCollectionPath) {
            const rawLimit = url.searchParams.get('limit');
            const limit = rawLimit == null ? 50 : (/^\d{1,3}$/.test(rawLimit) ? Number(rawLimit) : NaN);
            if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail(400, 'invalid_query');
            return json(200, { items: await dealScopeRepository.listDeals(principal, { limit }) });
          }
          if (dealItemMatch) {
            if (!UUID.test(dealItemMatch[1])) return fail(400, 'invalid_resource_id');
            const item = await dealScopeRepository.getDealById(principal, dealItemMatch[1]);
            return item ? json(200, { item }) : fail(404, 'not_found');
          }
          if (!UUID.test(leadDealMatch[1])) return fail(400, 'invalid_resource_id');
          return json(200, { items: await dealScopeRepository.listDealsForLead(principal, leadDealMatch[1]) });
        }
        if (!leadDealMatch || method !== 'POST') return fail(405, 'method_not_allowed');
        if (!dealRepository) return fail(404, 'not_found');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'deal.booking.confirm', { resourceType: 'lead', resourceId: leadDealMatch[1] }) === true; } catch { actionAllowed = false; }
        if (principal.role !== 'manager' || !actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowedFields = ['bookingAgentId', 'propertyId', 'bookedAt', 'idempotencyKey', 'developerConfirmed'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowedFields.includes(key)) ||
            body.developerConfirmed !== true || !UUID.test(body.bookingAgentId || '') ||
            !UUID.test(body.propertyId || '') || typeof body.bookedAt !== 'string' ||
            !Number.isFinite(Date.parse(body.bookedAt)) || !validCommandRequestId(body.idempotencyKey)) {
          return fail(400, 'invalid_confirmed_booking_payload');
        }
        const result = await dealRepository.createDeal({
          actorId: principal.userId, leadId: leadDealMatch[1],
          bookingAgentId: body.bookingAgentId, propertyId: body.propertyId,
          bookedAt: body.bookedAt, idempotencyKey: body.idempotencyKey
        });
        return json(result.duplicate ? 200 : 201, { duplicate: result.duplicate === true, item: result });
      }

      const calendarCollectionPath = path === '/api/crm/calendar/events';
      const calendarItemMatch = path.match(/^\/api\/crm\/calendar\/events\/([0-9a-f-]{36})(?:\/(attendance|response))?$/i);
      if (calendarCollectionPath || calendarItemMatch) {
        if (!calendarEventRepository) return fail(404, 'not_found');
        if (calendarCollectionPath && method === 'GET') {
          const keys = [...url.searchParams.keys()];
          if (keys.some(key => !['from', 'to', 'assigneeId'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
          const from = url.searchParams.get('from'), to = url.searchParams.get('to');
          const fromMs = Date.parse(from || ''), toMs = Date.parse(to || '');
          if (!from || !to || !Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs || toMs - fromMs > 42 * 86400000) return fail(400, 'invalid_query');
          const assigneeId = url.searchParams.get('assigneeId');
          if (assigneeId && !UUID.test(assigneeId)) return fail(400, 'invalid_query');
          if (principal.role === 'agent' && assigneeId) return fail(403, 'forbidden');
          let readAllowed = false;
          try { readAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'calendar.read') === true; } catch { readAllowed = false; }
          if (!readAllowed) return fail(403, 'forbidden');
          const items = await calendarEventRepository.list(principal, { from, to, assigneeId: assigneeId || null });
          return json(200, { items });
        }
        if (!calendarCollectionPath && !UUID.test(calendarItemMatch?.[1] || '')) return fail(400, 'invalid_resource_id');
        const expectedMethod = calendarCollectionPath ? (method === 'GET' ? 'GET' : 'POST')
          : calendarItemMatch[2] ? 'POST' : 'PATCH';
        if (method !== expectedMethod) return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const action = calendarCollectionPath ? 'calendar.event.create'
          : calendarItemMatch[2] === 'attendance' ? 'calendar.event.attendance.record'
          : calendarItemMatch[2] === 'response' ? 'calendar.event.respond'
          : 'calendar.event.update';
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, action, {
          resourceType: 'calendar_event', ...(calendarItemMatch ? { resourceId: calendarItemMatch[1] } : {})
        }) === true; } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.requestId !== 'string' || !validCommandRequestId(body.requestId)) {
          return fail(400, 'invalid_calendar_event_payload');
        }
        const projectCalendarItem = item => principal.role !== 'manager' || !item ? item : ({ ...item, contact_id: null, contact_name: '', title: item.event_purpose === 'showing' ? 'Показ недвижимости' : 'Встреча', description: '', location: '' });
        if (calendarCollectionPath && method === 'POST') {
          const item = await calendarEventRepository.create(principal, body);
          return json(201, { item: projectCalendarItem(item) });
        }
        if (calendarItemMatch[2] === 'attendance') {
          const item = await calendarEventRepository.recordAttendance(principal, calendarItemMatch[1], body);
          return json(200, { item: projectCalendarItem(item) });
        }
        if (calendarItemMatch[2] === 'response') {
          const item = await calendarEventRepository.respond(principal, calendarItemMatch[1], body);
          return json(200, { item });
        }
        for (const [field, action] of [['responsibleAgentId', 'calendar.event.assign'], ['status:completed', 'calendar.event.complete'], ['status:cancelled', 'calendar.event.cancel']]) {
          const required = field === 'status:completed' ? body.status === 'completed' : field === 'status:cancelled' ? body.status === 'cancelled' : Object.hasOwn(body, field);
          if (!required) continue;
          let allowed = false;
          try { allowed = typeof authorizeAction === 'function' && await authorizeAction(principal, action) === true; } catch { allowed = false; }
          if (!allowed) return fail(403, 'forbidden');
        }
        const item = await calendarEventRepository.update(principal, calendarItemMatch[1], body);
        return item ? json(200, { item: projectCalendarItem(item) }) : fail(404, 'not_found');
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
          const page = await realEstateCatalogRepository.listPage(principal, kind, {
            limit, offset, query: url.searchParams.get('q') || '',
            projectId: url.searchParams.get('projectId') || null,
            developerId: url.searchParams.get('developerId') || null,
            status: url.searchParams.get('status') || null,
            externalAvailability: url.searchParams.get('externalAvailability') || null
          });
          return json(200, { items: page.items, total: page.total, limit, offset });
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
        const allowed = ['requestId', 'requestType', 'contact', 'source', 'channel', 'interest', 'assignedAgentId'];
        const contactKeys = ['name', 'phone', 'email'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.requestId !== 'string' || !body.requestId.trim() || body.requestId.length > 200 ||
            body.requestType !== 'purchase' ||
            !body.contact || typeof body.contact !== 'object' || Array.isArray(body.contact) ||
            Object.keys(body.contact).some(key => !contactKeys.includes(key)) ||
            typeof body.contact.name !== 'string' ||
            (body.assignedAgentId != null && (typeof body.assignedAgentId !== 'string' || !UUID.test(body.assignedAgentId))) ||
            (body.contact.phone != null && typeof body.contact.phone !== 'string') ||
            (body.contact.email != null && typeof body.contact.email !== 'string') ||
            ['source', 'channel', 'interest'].some(key => body[key] != null && typeof body[key] !== 'string')) {
          return fail(400, 'invalid_lead_payload');
        }
        if (body.assignedAgentId != null) {
          let assignmentAllowed = false;
          try { assignmentAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'lead.assign') === true; }
          catch { assignmentAllowed = false; }
          if (!assignmentAllowed) return fail(403, 'forbidden');
        }
        const result = await manualLeadRepository.createLead({
          principal, requestId: body.requestId, requestType: body.requestType, contact: body.contact,
          source: body.source, channel: body.channel, interest: body.interest,
          ...(body.assignedAgentId != null ? { assignedAgentId: body.assignedAgentId } : {})
        });
        return json(result.duplicate ? 200 : 201, { item: result });
      }
      const identityReviewList = path === '/api/crm/contact-identity/reviews';
      const identityMergeList = path === '/api/crm/contact-identity/merge-events';
      const identityMergeMatch = path.match(/^\/api\/crm\/contact-identity\/reviews\/([^/]+)\/merge$/);
      const identityUnmergeMatch = path.match(/^\/api\/crm\/contact-identity\/merge-events\/([^/]+)\/unmerge$/);
      if (identityReviewList || identityMergeList || identityMergeMatch || identityUnmergeMatch) {
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        let reviewAllowed = false;
        try {
          reviewAllowed = typeof authorizeAction === 'function' &&
            await authorizeAction(principal, 'contact.identity.review.agency') === true;
        } catch { reviewAllowed = false; }
        if (!reviewAllowed) return fail(403, 'forbidden');
        if (!contactIdentityReviewRepository) return fail(404, 'not_found');

        if (identityReviewList || identityMergeList) {
          if (method !== 'GET') return fail(405, 'method_not_allowed');
          const keys = [...url.searchParams.keys()];
          if (keys.some(key => key !== 'limit') || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
          const limit = parseLimit(url.searchParams.get('limit'));
          if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail(400, 'invalid_query');
          const items = identityReviewList
            ? await contactIdentityReviewRepository.listOpenCases(principal, { limit })
            : await contactIdentityReviewRepository.listActiveMerges(principal, { limit });
          return json(200, { items, limit });
        }

        if (url.search) return fail(400, 'invalid_query');
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            typeof body.requestId !== 'string' || !UUID.test(body.requestId)) return fail(400, 'invalid_contact_identity_command');

        if (identityMergeMatch) {
          if (!UUID.test(identityMergeMatch[1] || '') || Object.keys(body).some(key => !['requestId','survivorContactId'].includes(key)) ||
              !UUID.test(body.survivorContactId || '')) return fail(400, 'invalid_contact_identity_command');
          const result = await contactIdentityReviewRepository.mergeReviewCase(principal, {
            reviewCaseId: identityMergeMatch[1], survivorContactId: body.survivorContactId, requestId: body.requestId
          });
          return json(result.duplicate ? 200 : 201, { item: result });
        }
        if (!UUID.test(identityUnmergeMatch[1] || '') || Object.keys(body).some(key => key !== 'requestId')) {
          return fail(400, 'invalid_contact_identity_command');
        }
        const result = await contactIdentityReviewRepository.unmergeContact(principal, {
          mergeEventId: identityUnmergeMatch[1], requestId: body.requestId
        });
        return json(result.duplicate ? 200 : 201, { item: result });
      }

      const contactMatch = path.match(/^\/api\/crm\/contacts\/([^/]+)$/);
      if (contactMatch && method === 'GET') {
        if (url.search) return fail(400, 'invalid_query');
        if (!UUID.test(contactMatch[1])) return fail(400, 'invalid_resource_id');
        if (!contactRepository || typeof contactRepository.getContactForAssignedLead !== 'function') return fail(404, 'not_found');
        const item = await contactRepository.getContactForAssignedLead(principal, contactMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      if (path === '/api/crm/contacts') return fail(method === 'GET' ? 404 : 405, method === 'GET' ? 'not_found' : 'method_not_allowed');
      if (path === '/api/crm/workload') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        let workloadAllowed = false;
        try {
          workloadAllowed = typeof authorizeAction === 'function' &&
            await authorizeAction(principal, 'lead.read.agency') === true &&
            await authorizeAction(principal, 'lead.assign') === true;
        } catch { workloadAllowed = false; }
        if (!workloadAllowed) return fail(403, 'forbidden');
        if (typeof leadRepository.getManagerWorkloadSummary !== 'function') return fail(404, 'not_found');
        const summary = await leadRepository.getManagerWorkloadSummary(principal);
        const item = {
          totalLeads: summary.totalLeads,
          unassignedLeads: summary.unassignedLeads,
          inactiveOwnerLeads: summary.inactiveOwnerLeads,
          openTasksForInactiveOwners: summary.openTasksForInactiveOwners,
          agents: Array.isArray(summary.agents) ? summary.agents.map(agent => ({
            id: agent.id,
            displayName: agent.displayName,
            total: agent.total,
            active: agent.active,
            qualified: agent.qualified,
            closed: agent.closed,
            openTasks: agent.openTasks,
            overdueTasks: agent.overdueTasks,
            dueTodayTasks: agent.dueTodayTasks
          })) : []
        };
        return json(200, { item });
      }
      if (path === '/api/crm/leads' && method === 'GET') {
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['limit', 'before'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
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
        if (url.search) return fail(400, 'invalid_query');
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
          const keys = [...url.searchParams.keys()];
          if (keys.some(key => key !== 'limit') || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
          if (principal.role !== 'manager' || !await canReadLead(principal, authorizeAction)) return fail(403, 'forbidden');
          let timelineAllowed = false;
          try { timelineAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'lead.activity.read.agency', { resourceType: 'lead', resourceId: interactionMatch[1] }) === true; }
          catch { timelineAllowed = false; }
          if (!timelineAllowed) return fail(403, 'forbidden');
          if (!crmRepository || typeof crmRepository.listLeadInteractionsForManager !== 'function') return fail(404, 'not_found');
          const limit = parseLimit(url.searchParams.get('limit'));
          if (!Number.isInteger(limit) || limit < 1 || limit > 100) return fail(400, 'invalid_query');
          const lead = await leadRepository.getLeadForManager(principal, interactionMatch[1]);
          if (!lead) return fail(404, 'not_found');
          const items = await crmRepository.listLeadInteractionsForManager(principal, interactionMatch[1], { limit });
          return json(200, { items });
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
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
        const allowedBodyKeys = ['idempotencyKey', 'calendarEventId', 'channel', 'direction', 'occurredAt', 'outcome', 'notes', 'nextTask'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowedBodyKeys.includes(key)) ||
            typeof body.idempotencyKey !== 'string' || !body.idempotencyKey.trim() ||
            body.idempotencyKey.length > 200 ||
            typeof body.channel !== 'string' || typeof body.direction !== 'string' ||
            (body.calendarEventId != null && (typeof body.calendarEventId !== 'string' || !UUID.test(body.calendarEventId))) ||
            (body.calendarEventId != null && body.channel !== 'meeting') ||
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
          ...(body.calendarEventId ? { calendarEventId: body.calendarEventId } : {}),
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
      const buyerMatchingMatch = path.match(/^\/api\/crm\/leads\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/buyer-matching$/i);
      if (buyerMatchingMatch) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        const readAction = principal.role === 'manager' ? 'lead.read.agency' : 'lead.read.assigned';
        let readAllowed = false;
        try {
          readAllowed = ['agent', 'manager'].includes(principal.role) &&
            typeof authorizeAction === 'function' &&
            await authorizeAction(principal, readAction) === true;
        } catch { readAllowed = false; }
        if (!readAllowed) return fail(403, 'forbidden');
        const leadId = buyerMatchingMatch[1];
        const [current, suggestions] = await Promise.all([
          buyerMatchingRepository.get(principal, leadId),
          buyerMatchingRepository.suggest(principal, leadId, { limit: 20 })
        ]);
        if (!current && !suggestions) return fail(404, 'not_found');
        return json(200, {
          requirement: projectBuyerRequirement(current?.requirement || suggestions.requirement),
          shortlist: (current?.items || []).map(projectBuyerShortlistItem),
          suggestions: (suggestions.items || []).map(projectBuyerSuggestion)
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
        if (!body || typeof body !== 'object' || Array.isArray(body) || !validCommandRequestId(body.requestId)) return fail(400, 'invalid_requirement_payload');
        const result = await buyerMatchingRepository.save(principal, buyerRequirementMatch[1], body);
        return result ? json(200, {
          requirement: projectBuyerRequirement(result.requirement),
          shortlist: (Array.isArray(result.items) ? result.items : []).map(projectBuyerShortlistItem)
        }) : fail(404, 'not_found');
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
            typeof body.propertyId !== 'string' || !validCommandRequestId(body.requestId)) return fail(400, 'invalid_shortlist_payload');
        const result = await buyerMatchingRepository.addProperty(principal, shortlistAddMatch[1], body.propertyId, body);
        return result ? json(result.duplicate ? 200 : 201, {
          duplicate: result.duplicate === true,
          item: projectBuyerShortlistMutationItem(result.item)
        }) : fail(404, 'not_found');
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
            Object.keys(body).some(key => !['status', 'position', 'note', 'requestId'].includes(key)) || !validCommandRequestId(body.requestId)) return fail(400, 'invalid_shortlist_payload');
        const item = await buyerMatchingRepository.updateItem(principal, shortlistUpdateMatch[1], shortlistUpdateMatch[2], body);
        return item ? json(200, { item: projectBuyerShortlistMutationItem(item) }) : fail(404, 'not_found');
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
        if (url.search) return fail(400, 'invalid_query');
        if (!UUID.test(leadMatch[1])) return fail(400, 'invalid_resource_id');
        if (!await canReadLead(principal, authorizeAction)) return fail(403, 'forbidden');
        const item = principal.role === 'manager'
          ? await leadRepository.getLeadForManager(principal, leadMatch[1])
          : await leadRepository.getAssignedLead(principal, leadMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      if (path === '/api/crm/tasks' && method === 'GET') {
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['limit', 'before'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        const limit = parseLimit(url.searchParams.get('limit'));
        const beforeToken = url.searchParams.get('before');
        const before = parseCursor(beforeToken, 'task');
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || before === undefined) return fail(400, 'invalid_query');
        const items = await taskRepository.listAssignedTasks(principal, { limit, before });
        return json(200, { items });
      }
      const taskMatch = path.match(/^\/api\/crm\/tasks\/([^/]+)(?:\/status)?$/);
      if (taskMatch && method === 'GET' && !path.endsWith('/status')) {
        if (url.search) return fail(400, 'invalid_query');
        if (!UUID.test(taskMatch[1])) return fail(400, 'invalid_resource_id');
        const item = await taskRepository.getAssignedTask(principal, taskMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      if (taskMatch && path.endsWith('/status') && method === 'PATCH') {
        if (url.search) return fail(400, 'invalid_query');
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
      if (error?.status === 400 || error?.status === 422) return fail(400, error.message || 'invalid_catalog_payload');
      if (error?.status === 409 && /lifecycle|idempotency_key|signed_contract|booked_property/.test(String(error?.message || ''))) return fail(409, error.message);
      if (error?.status === 409 && String(error?.message || '').startsWith('catalog_')) return fail(409, error.message);
      if (error?.status === 401) return fail(401, 'unauthorized');
      if (error?.status === 403) return fail(403, 'forbidden');
      if (error?.status === 404) return fail(404, 'not_found');
      if (error?.status === 400 && error?.code?.startsWith?.('contact_identity_')) return fail(400, error.code);
      if (error?.code === 'KEY_MANUAL_LEAD_VALIDATION_ERROR') return fail(400, 'invalid_lead_payload');
      if (error?.code === 'KEY_CRM_VALIDATION_ERROR') {
        if (/status_|expected_lifecycle_version|operational_lead_status/.test(String(error?.message || ''))) return fail(400, error.message);
        return fail(400, 'invalid_interaction_payload');
      }
      if (error?.code === 'KEY_CONTACT_IDENTITY_CONFLICT') return fail(409, 'contact_identity_conflict');
      if (error?.code === 'KEY_FINANCE_VALIDATION_ERROR') return fail(400, 'invalid_finance_payload');
      if (error?.code === 'KEY_FINANCE_PERMISSION_DENIED') return fail(403, 'forbidden');
      if (error?.code === 'KEY_FINANCE_DEAL_NOT_SIGNED') return fail(409, 'signed_contract_required');
      if (error?.code === 'KEY_FINANCE_COMMISSION_BASIS_NOT_CONFIRMED') return fail(409, 'commission_basis_not_confirmed');
      if (error?.code === 'KEY_FINANCE_COMMISSION_BASIS_EVIDENCE_ATTACHMENT_REQUIRED') return fail(409, 'commission_basis_evidence_attachment_required');
      if (error?.code === 'KEY_FINANCE_IDEMPOTENCY_CONFLICT') return fail(409, 'idempotency_conflict');
      if (error?.code === 'KEY_BUYER_MATCHING_IDEMPOTENCY_CONFLICT') return fail(409, error.message || 'idempotency_conflict');
      if (error?.code === 'KEY_MANUAL_LEAD_IDEMPOTENCY_CONFLICT') return fail(409, 'idempotency_conflict');
      if (error?.code === 'KEY_ASSIGNMENT_VALIDATION_ERROR') return fail(400, 'invalid_assignment_payload');
      if (error?.status === 409 || error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' ||
          error?.code?.startsWith?.('KEY_ASSIGNMENT_')) return fail(409, error.code || 'assignment_conflict');
      // Do not leak SQL messages, connection details, or resource existence on failures.
      logUnexpectedCrmFailure(logger, request, error);
      return fail(503, 'crm_temporarily_unavailable');
    }
  };
}

/** Convenience constructor that wires the existing trusted-session contract. */
export function createAuthenticatedCrmHttpHandler({ resolveSession, loadUser, leadRepository, taskRepository, contactRepository = null, crmRepository = null, assignmentRuntime = null, manualLeadRepository = null, employeeDirectoryRepository = null, realEstateCatalogRepository = null, buyerMatchingRepository = null, contactIdentityReviewRepository = null, dealLifecycleRepository = null, financeRepository = null, financeReadModel = null, attachmentRepository = null, authorizeAction = null, verifyMutationRequest = null, logger = event => console.error(JSON.stringify(event)) }) {
  const resolvePrincipal = createPrincipalResolver({ resolveSession, loadUser });
  return createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository, crmRepository, assignmentRuntime, manualLeadRepository, employeeDirectoryRepository, realEstateCatalogRepository, buyerMatchingRepository, contactIdentityReviewRepository, dealLifecycleRepository, financeRepository, financeReadModel, attachmentRepository, authorizeAction, verifyMutationRequest, logger });
}