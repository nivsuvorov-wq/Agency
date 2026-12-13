import { createPrincipalResolver } from './authz.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json = (status, body, headers = {}) => ({ status, body, headers: { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8', ...headers } });
const fail = (status, error) => json(status, { error });

function parseLimit(value) {
  if (value === null) return 50;
  if (!/^[0-9]{1,3}$/.test(value)) return NaN;
  return Number(value);
}



function encodeCalendarCursor(tuple, scope) {
  return Buffer.from(JSON.stringify({ v: 1, ...scope, ...tuple }), 'utf8').toString('base64url');
}
function decodeCalendarCursor(value, scope) {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > 1024 || !/^[A-Za-z0-9_-]+$/.test(value)) return undefined;
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (!parsed || parsed.v !== 1 || parsed.from !== scope.from || parsed.to !== scope.to ||
        (parsed.assigneeId || null) !== (scope.assigneeId || null) ||
        !Number.isFinite(Date.parse(parsed.startsAt)) ||
        !['calendar_event','deal','interaction','task'].includes(parsed.eventType) ||
        !UUID.test(parsed.id || '')) return undefined;
    return { startsAt: new Date(parsed.startsAt).toISOString(), eventType: parsed.eventType, id: parsed.id };
  } catch { return undefined; }
}

function parseTimelineCursor(value) {
  if (value === null) return null;
  const separator = value.indexOf('|');
  if (separator < 1) return undefined;
  const occurredAt = value.slice(0, separator);
  const eventId = value.slice(separator + 1);
  if (!Number.isFinite(Date.parse(occurredAt)) || !/^(?:interaction|audit):[0-9a-f-]{1,36}$/.test(eventId)) return undefined;
  return { occurredAt: new Date(occurredAt).toISOString(), eventId };
}

function parseCursor(value, kind) {
  if (value === null) return null;
  const parts = value.split('|');
  if (parts.length !== 2 || !Number.isFinite(Date.parse(parts[0])) || !UUID.test(parts[1])) return undefined;
  const timestamp = new Date(parts[0]).toISOString();
  return kind === 'lead' ? { receivedAt: timestamp, leadId: parts[1] } : { createdAt: timestamp, id: parts[1] };
}

/**
 * Framework-neutral CRM HTTP handler. The active server composes this handler
 * through the authenticated first-slice runtime; the host supplies the trusted
 * principal resolver and authoritative user lookup. Resource visibility is
 * enforced by scoped repositories, not by client-side filtering.
 */
export function createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository = null, crmRepository = null, timelineRepository = null, dealScopeRepository = null, leadRelationsRepository = null, assignmentRuntime = null, manualLeadRepository = null, leadDetailsCommandRepository = null, employeeDirectoryRepository = null, objectFieldMetadataRepository = null, recordPageLayoutRepository = null, recordPageWidgetConfigRepository = null, objectRelationMetadataRepository = null, recordRelationRepository = null, crmSavedViewRepository = null, calendarRepository = null, calendarEventRepository = null, globalSearchRepository = null, crmRecordScopeRepository = null, crmRecordCommandRepository = null, dealCommandRepository = null, dealLifecycleRepository = null, dealDocumentRegisterRepository = null, salesAnalyticsRepository = null, agentKpiRepository = null, operationsRepository = null, notificationRepository = null, workflowAutomationRepository = null, workflowEngineRepository = null, marketingAnalyticsRepository = null, widgetAggregationRepository = null, marketingSpendRepository = null, marketingCampaignRepository = null, financeReadModel = null, financeRepository = null, realEstateCatalogRepository = null, buyerMatchingRepository = null, showingFeedbackRepository = null, attachmentRepository = null, authorizeAction = null, verifyMutationRequest = null }) {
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
      path === '/api/crm/tasks' || path.startsWith('/api/crm/tasks/') || path === '/api/crm/records' || path.startsWith('/api/crm/records/') ||
      path === '/api/crm/contacts' || path.startsWith('/api/crm/contacts/') || path.startsWith('/api/crm/deals/') || (path === '/api/crm/analytics/sales' || path === '/api/crm/analytics/marketing' || path === '/api/crm/analytics/widgets' || path.startsWith('/api/crm/kpi/')) || path.startsWith('/api/crm/operations/') || path === '/api/crm/notifications' || path.startsWith('/api/crm/notifications/') || path.startsWith('/api/crm/automation/') || path.startsWith('/api/crm/marketing/') || path.startsWith('/api/crm/finance/') || path.startsWith('/api/crm/catalog/') || path === '/api/crm/saved-views' || (path === '/api/crm/calendar' || path.startsWith('/api/crm/calendar/')) || path === '/api/crm/search' || path === '/api/crm/attachments' || path.startsWith('/api/crm/attachments/') || path === '/api/crm/metadata/page-widgets' || path === '/api/crm/metadata/objects' || path.startsWith('/api/crm/metadata/objects/') || path === '/api/crm/metadata/relations' || path.startsWith('/api/crm/metadata/relations/') || path.endsWith('/timeline');
    if (!isCrmPath) return fail(404, 'not_found');

    let principal;
    try { principal = await resolvePrincipal(request); }
    catch (error) {
      const status = [401, 403].includes(error?.status) ? error.status : 503;
      const code = status === 403 ? 'forbidden' : status === 401 ? 'unauthorized' : 'crm_temporarily_unavailable';
      return fail(status, code);
    }

    const requireFinanceRead = async () => {
      if (principal.role !== 'manager' || typeof authorizeAction !== 'function') return false;
      try { return await authorizeAction(principal, 'finance.read') === true; }
      catch { return false; }
    };
    const authorizeNamedAction = async (action, resource) => {
      if (typeof authorizeAction !== 'function') return false;
      try { return await authorizeAction(principal, action, resource) === true; }
      catch { return false; }
    };

    try {
      if (path === '/api/crm/attachments/review-queue' && method === 'GET') {
        if (!attachmentRepository) return fail(404,'not_found');
        const keys=[...url.searchParams.keys()];
        if(keys.some(key=>key!=='limit')||new Set(keys).size!==keys.length)return fail(400,'invalid_query');
        const limit=parseLimit(url.searchParams.get('limit'));
        if(!Number.isInteger(limit)||limit<1||limit>100)return fail(400,'invalid_query');
        const items=await attachmentRepository.listReviewQueue(principal,{limit});
        return json(200,{items});
      }
      if (path === '/api/crm/attachments' && method === 'GET') {
        if (!attachmentRepository) return fail(404, 'not_found');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['parentType','parentId','limit'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        const parentType=url.searchParams.get('parentType'), parentId=url.searchParams.get('parentId');
        const limit=parseLimit(url.searchParams.get('limit'));
        if (!['lead','contact','deal','property'].includes(parentType) || !UUID.test(parentId||'') || !Number.isInteger(limit) || limit<1 || limit>100) return fail(400,'invalid_query');
        const items=await attachmentRepository.list(principal,{parentType,parentId,limit});
        return json(200,{items});
      }
      if (path === '/api/crm/attachments/upload-intents' && method === 'POST') {
        if (!attachmentRepository) return fail(404,'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403,'mutation_protection_not_configured');
        let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!allowed)return fail(403,'mutation_request_rejected');
        const body=request?.body;
        const keys=['parentType','parentId','filename','mediaType','byteSize','idempotencyKey'];
        if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!keys.includes(k))||keys.some(k=>!(k in body)))return fail(400,'invalid_attachment_payload');
        if(!await authorizeNamedAction('attachment.upload',{resourceType:body.parentType,resourceId:body.parentId}))return fail(403,'forbidden');
        const result=await attachmentRepository.createUploadIntent(principal,body);
        return json(201,result);
      }
      const attachmentMatch=path.match(/^\/api\/crm\/attachments\/([0-9a-f-]{36})(?:\/(complete|download|review))?$/i);
      if(attachmentMatch){
        if(!attachmentRepository)return fail(404,'not_found');
        const [,attachmentId,action]=attachmentMatch;
        if(action==='download'&&method==='GET'){
          if(url.search)return fail(400,'invalid_query');
          const result=await attachmentRepository.createDownload(principal,attachmentId);
          return json(200,{download:result});
        }
        if(action==='review'&&method==='POST'){
          if(url.search)return fail(400,'invalid_query');
          if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
          let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
          if(!allowed)return fail(403,'mutation_request_rejected');
          const body=request?.body;
          if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['decision','note'].includes(k))||typeof body.decision!=='string')return fail(400,'invalid_attachment_review_payload');
          if(!await authorizeNamedAction('attachment.review',{resourceType:'attachment',resourceId:attachmentId}))return fail(403,'forbidden');
          const item=await attachmentRepository.review(principal,attachmentId,body);
          return json(200,{item});
        }
        if(action==='complete'&&method==='POST'){
          if(url.search)return fail(400,'invalid_query');
          if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
          let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
          if(!allowed)return fail(403,'mutation_request_rejected');
          if(!await authorizeNamedAction('attachment.upload.complete',{resourceType:'attachment',resourceId:attachmentId}))return fail(403,'forbidden');
          const item=await attachmentRepository.completeUpload(principal,attachmentId);
          return json(200,{item});
        }
        if(!action&&method==='DELETE'){
          if(url.search)return fail(400,'invalid_query');
          if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
          let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
          if(!allowed)return fail(403,'mutation_request_rejected');
          if(!await authorizeNamedAction('attachment.delete',{resourceType:'attachment',resourceId:attachmentId}))return fail(403,'forbidden');
          const item=await attachmentRepository.delete(principal,attachmentId);
          return json(200,{item});
        }
        return fail(405,'method_not_allowed');
      }
      const catalogItemMatch = path.match(/^\/api\/crm\/catalog\/(developers|projects|properties)\/([0-9a-f-]{36})$/i);
      if (catalogItemMatch) {
        if (!realEstateCatalogRepository) return fail(404, 'not_found');
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = await verifyMutationRequest(request, principal) === true; }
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
          if (keys.some(key => !['limit','offset','q','projectId','status'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
          const limit = parseLimit(url.searchParams.get('limit'));
          const offsetRaw = url.searchParams.get('offset');
          const offset = offsetRaw === null ? 0 : (/^\d{1,5}$/.test(offsetRaw) ? Number(offsetRaw) : NaN);
          if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 10000) return fail(400, 'invalid_query');
          const options = {
            limit, offset, query: url.searchParams.get('q') || '',
            projectId: url.searchParams.get('projectId') || null,
            status: url.searchParams.get('status') || null
          };
          const page = await realEstateCatalogRepository.listPage(principal, kind, options);
          return json(200, { items: page.items, total: page.total, limit, offset });
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = await verifyMutationRequest(request, principal) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const item = await realEstateCatalogRepository.create(principal, kind, request?.body);
        return json(201, { item });
      }
      const recordCommandMatch = path.match(new RegExp('^/api/crm/records/(tasks|contacts)/([0-9a-f-]{36})/details$', 'i'));
      if (recordCommandMatch) {
        if (!crmRecordCommandRepository) return fail(404, 'not_found');
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const [, kind, recordId] = recordCommandMatch;
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['requestId','title','description','dueAt','priority','name','phone','email'].includes(key))) return fail(400, 'invalid_record_payload');
        if (kind === 'tasks') {
          const item = await crmRecordCommandRepository.updateTaskDetails(principal, recordId, body);
          return item ? json(200, { item }) : fail(404, 'not_found');
        }
        const item = await crmRecordCommandRepository.updateContactDetails(principal, recordId, body);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const contactLeadsMatch = path.match(/^\/api\/crm\/contacts\/([0-9a-f-]{36})\/leads$/i);
      if (contactLeadsMatch) {
        if (method !== 'GET') return fail(405,'method_not_allowed');
        if (url.search) return fail(400,'invalid_query');
        if (!crmRecordScopeRepository || typeof crmRecordScopeRepository.listContactLeads !== 'function') return fail(404,'not_found');
        const items = await crmRecordScopeRepository.listContactLeads(principal,contactLeadsMatch[1]);
        return json(200,{items});
      }
      const recordRelationsMatch=path.match(/^\/api\/crm\/records\/([a-z][a-z0-9_]{1,62})\/([0-9a-f-]{36})\/relations$/i);
      if(recordRelationsMatch){
        if(method!=='GET')return fail(405,'method_not_allowed');
        const keys=[...url.searchParams.keys()];
        if(keys.some(key=>key!=='limit')||new Set(keys).size!==keys.length)return fail(400,'invalid_query');
        const limit=url.searchParams.has('limit')?parseLimit(url.searchParams.get('limit')):100;
        if(!Number.isInteger(limit)||limit<1||limit>100)return fail(400,'invalid_query');
        if(!recordRelationRepository||typeof recordRelationRepository.listForRecord!=='function')return fail(404,'not_found');
        const [,objectKey,recordId]=recordRelationsMatch;
        const items=await recordRelationRepository.listForRecord(principal,objectKey,recordId,{limit});
        return json(200,{items});
      }
      const recordColumnsMatch=path.match(/^\/api\/crm\/records\/([a-z][a-z0-9_]{1,62})\/columns$/);
      if(recordColumnsMatch){
        if(method!=='GET')return fail(405,'method_not_allowed');
        if(url.search)return fail(400,'invalid_query');
        if(!crmRecordScopeRepository||typeof crmRecordScopeRepository.listAvailableColumns!=='function')return fail(404,'not_found');
        const result=await crmRecordScopeRepository.listAvailableColumns(principal,recordColumnsMatch[1]);
        return json(200,result);
      }
      const recordListMatch = path.match(/^\/api\/crm\/records\/([a-z][a-z0-9_]{1,62})$/);
      const recordDetailMatch = path.match(/^\/api\/crm\/records\/([a-z][a-z0-9_]{1,62})\/([0-9a-f-]{36})$/i);
      if (recordListMatch || recordDetailMatch) {
        if (method !== 'GET') return fail(405,'method_not_allowed');
        if (!crmRecordScopeRepository) return fail(404,'not_found');
        const match = recordDetailMatch || recordListMatch;
        const objectKey = match[1];
        if (recordDetailMatch) {
          if (url.search) return fail(400,'invalid_query');
          const item = await crmRecordScopeRepository.get(principal,objectKey,recordDetailMatch[2]);
          return item ? json(200,{item}) : fail(404,'not_found');
        }
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['limit','offset','filters','filterLogic','filterGroups','sorts','viewId','customColumns','relatedColumns','groupBy'].includes(key)) || new Set(keys).size !== keys.length) return fail(400,'invalid_query');
        const limit = parseLimit(url.searchParams.get('limit'));
        const offsetRaw = url.searchParams.get('offset');
        const offset = offsetRaw === null ? 0 : (/^\d{1,5}$/.test(offsetRaw) ? Number(offsetRaw) : NaN);
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 10000) return fail(400,'invalid_query');
        let filters=[],filterGroups=null,sorts=null,customColumns=[],relatedColumns=[],filterLogic=url.searchParams.get('filterLogic') || 'and',groupBy=url.searchParams.get('groupBy') || 'none';
        try {
          if(url.searchParams.has('filters')) filters=JSON.parse(url.searchParams.get('filters'));
          if(url.searchParams.has('filterGroups')) filterGroups=JSON.parse(url.searchParams.get('filterGroups'));
          if(url.searchParams.has('sorts')) sorts=JSON.parse(url.searchParams.get('sorts'));
          if(url.searchParams.has('customColumns')) customColumns=JSON.parse(url.searchParams.get('customColumns'));
          if(url.searchParams.has('relatedColumns')) relatedColumns=JSON.parse(url.searchParams.get('relatedColumns'));
        } catch { return fail(400,'invalid_query'); }
        const viewId=url.searchParams.get('viewId');
        if(viewId){
          if(!crmSavedViewRepository || !UUID.test(viewId)) return fail(400,'invalid_saved_view_id');
          const view=await crmSavedViewRepository.get(principal,viewId);
          if(!view || view.objectKey!==objectKey) return fail(404,'saved_view_not_found');
          filters=view.definition.filters || [];
          filterGroups=view.definition.filterGroups || null;
          sorts=view.definition.sorts || null;
          filterLogic=view.definition.filterLogic || 'and';
          customColumns=(view.definition.columns || []).filter(key=>/^custom:[a-z][a-z0-9_]{1,62}$/.test(key));
          relatedColumns=(view.definition.columns || []).filter(key=>/^relation:[a-z][a-z0-9_]{1,62}\.[a-z][a-z0-9_]{1,62}$/.test(key));
          groupBy=view.definition.groupBy || 'none';
          if(/^custom:[a-z][a-z0-9_]{1,62}$/.test(groupBy) && !customColumns.includes(groupBy)) customColumns.push(groupBy);
          if(/^relation:[a-z][a-z0-9_]{1,62}\.[a-z][a-z0-9_]{1,62}$/.test(groupBy) && !relatedColumns.includes(groupBy)) relatedColumns.push(groupBy);
          if(!filterGroups && filters.some(filter=>typeof filter?.field==='string' && /^relation:[a-z][a-z0-9_]{1,62}\.[a-z][a-z0-9_]{1,62}$/.test(filter.field))){
            filterGroups={operator:filterLogic,filters,groups:[]};
            filters=[];
          }
        }
        const result=await crmRecordScopeRepository.list(principal,objectKey,{limit,offset,filters,filterLogic,filterGroups,sorts,customColumns,relatedColumns,groupBy});
        return json(200,{items:result.items,total:result.total,groups:result.groups||[],groupBy,limit,offset});
      }
      if (path === '/api/crm/me') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        return json(200, { user: { id: principal.userId, role: principal.role } });
      }
      if (path === '/api/crm/saved-views') {
        if (!crmSavedViewRepository) return fail(404, 'not_found');
        if (url.search && !['GET','DELETE','PATCH','PUT'].includes(method)) return fail(400, 'invalid_query');
        if (method === 'GET') {
          const keys = [...url.searchParams.keys()];
          if (keys.some(key => !['id','objectKey','defaults'].includes(key)) || new Set(keys).size !== keys.length) return fail(400,'invalid_query');
          const id = url.searchParams.get('id');
          const objectKey = url.searchParams.get('objectKey');
          const defaults = url.searchParams.get('defaults');
          if (defaults !== null) {
            if (defaults !== '1' || !objectKey || id || keys.length !== 2 || !['leads','contacts','tasks','deals'].includes(objectKey)) return fail(400,'invalid_query');
            return json(200, await crmSavedViewRepository.getDefaults(principal,objectKey));
          }
          if (id) {
            if (keys.length !== 1) return fail(400,'invalid_saved_view_id');
            const item = await crmSavedViewRepository.get(principal,id);
            return item ? json(200,{item}) : fail(404,'not_found');
          }
          if (objectKey && !['leads','contacts','tasks','deals'].includes(objectKey)) return fail(400,'invalid_query');
          return json(200,{items:await crmSavedViewRepository.list(principal,objectKey || null)});
        }
        if (method === 'POST') {
          if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
          let mutationAllowed = false;
          try { mutationAllowed = await verifyMutationRequest(request, principal) === true; }
          catch (error) { if (error?.status === 503) throw error; }
          if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
          const item = await crmSavedViewRepository.create(principal, request?.body);
          return json(201, { item });
        }
        if (method === 'PATCH') {
          if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
          let mutationAllowed = false;
          try { mutationAllowed = await verifyMutationRequest(request, principal) === true; }
          catch (error) { if (error?.status === 503) throw error; }
          if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
          const id = url.searchParams.get('id');
          if (!id || url.searchParams.size !== 1) return fail(400, 'invalid_saved_view_id');
          const item = await crmSavedViewRepository.update(principal, id, request?.body);
          return item ? json(200, { item }) : fail(404, 'not_found');
        }
        if (method === 'PUT') {
          if (url.searchParams.get('defaults') !== '1' || !url.searchParams.get('objectKey') ||
              url.searchParams.size !== 2 || !['leads','contacts','tasks','deals'].includes(url.searchParams.get('objectKey'))) return fail(400,'invalid_query');
          if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
          let mutationAllowed = false;
          try { mutationAllowed = await verifyMutationRequest(request, principal) === true; }
          catch (error) { if (error?.status === 503) throw error; }
          if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
          const body = request?.body;
          if (!body || typeof body !== 'object' || Array.isArray(body) ||
              Object.keys(body).some(key => !['scope','viewId'].includes(key)) ||
              !['personal','team'].includes(body.scope) ||
              !(body.viewId === null || typeof body.viewId === 'string')) return fail(400,'invalid_saved_view_default');
          const defaults = await crmSavedViewRepository.setDefault(principal,url.searchParams.get('objectKey'),body.scope,body.viewId);
          return json(200,defaults);
        }
        if (method === 'DELETE') {
          if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
          let mutationAllowed = false;
          try { mutationAllowed = await verifyMutationRequest(request, principal) === true; }
          catch (error) { if (error?.status === 503) throw error; }
          if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
          const id = url.searchParams.get('id');
          if (!id || url.searchParams.size !== 1) return fail(400, 'invalid_saved_view_id');
          const removed = await crmSavedViewRepository.remove(principal, id);
          return removed ? json(200, { removed: true }) : fail(404, 'not_found');
        }
        return fail(405, 'method_not_allowed');
      }
      const relationRecordsMatch = path.match(/^\/api\/crm\/metadata\/relations\/([0-9a-f-]{36})\/records$/i);
      if (relationRecordsMatch) {
        if (!recordRelationRepository) return fail(404,'not_found');
        const relationId=relationRecordsMatch[1];
        if (method==='GET') {
          const keys=[...url.searchParams.keys()];
          const sourceRecordId=url.searchParams.get('sourceRecordId');
          const targetRecordId=url.searchParams.get('targetRecordId');
          if(keys.length!==1||(!sourceRecordId&&!targetRecordId)||!UUID.test(sourceRecordId||targetRecordId||''))return fail(400,'invalid_query');
          const direction=sourceRecordId?'forward':'reverse';
          const items=await recordRelationRepository.list(principal,relationId,sourceRecordId||targetRecordId,direction);
          return json(200,{items,direction});
        }
        if (method==='POST') {
          if(url.search)return fail(400,'invalid_query');
          if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
          let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
          if(!allowed)return fail(403,'mutation_request_rejected');
          const body=request?.body;
          if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['sourceRecordId','targetRecordId'].includes(key))||!UUID.test(body.sourceRecordId||'')||!UUID.test(body.targetRecordId||''))return fail(400,'invalid_relation_payload');
          const item=await recordRelationRepository.add(principal,relationId,body.sourceRecordId,body.targetRecordId);
          return item?json(201,{item}):fail(404,'relation_not_found');
        }
        return fail(405,'method_not_allowed');
      }
      const relationRecordDeleteMatch=path.match(/^\/api\/crm\/metadata\/relations\/([0-9a-f-]{36})\/records\/([0-9a-f-]{36})\/([0-9a-f-]{36})$/i);
      if(relationRecordDeleteMatch){
        if(!recordRelationRepository)return fail(404,'not_found');
        if(method!=='DELETE')return fail(405,'method_not_allowed');
        if(url.search)return fail(400,'invalid_query');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!allowed)return fail(403,'mutation_request_rejected');
        const [,relationId,sourceRecordId,targetRecordId]=relationRecordDeleteMatch;
        const removed=await recordRelationRepository.remove(principal,relationId,sourceRecordId,targetRecordId);
        return removed?json(200,{removed:true}):fail(404,'relation_record_not_found');
      }
      if (path === '/api/crm/metadata/relations') {
        if (!objectRelationMetadataRepository) return fail(404,'not_found');
        if (method !== 'GET') return fail(405,'method_not_allowed');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => key !== 'objectKey') || new Set(keys).size !== keys.length) return fail(400,'invalid_query');
        if (principal.role !== 'manager') return fail(403,'forbidden');
        const objectKey = url.searchParams.get('objectKey');
        const items = await objectRelationMetadataRepository.list(principal,objectKey || null);
        return json(200,{items});
      }
      const relationCreateMatch = path.match(/^\/api\/crm\/metadata\/objects\/([a-z][a-z0-9_]{1,62})\/relations$/);
      if (relationCreateMatch) {
        if (!objectRelationMetadataRepository) return fail(404,'not_found');
        if (method !== 'POST') return fail(405,'method_not_allowed');
        if (url.search) return fail(400,'invalid_query');
        if (principal.role !== 'manager') return fail(403,'forbidden');
        if (typeof verifyMutationRequest !== 'function') return fail(403,'mutation_protection_not_configured');
        let allowed = false;
        try { allowed = await verifyMutationRequest(request,principal) === true; }
        catch(error) { if (error?.status === 503) throw error; }
        if (!allowed) return fail(403,'mutation_request_rejected');
        const item = await objectRelationMetadataRepository.create(principal,relationCreateMatch[1],request?.body);
        return item ? json(201,{item}) : fail(404,'not_found');
      }
      const relationDeleteMatch = path.match(/^\/api\/crm\/metadata\/relations\/([0-9a-f-]{36})$/i);
      if (relationDeleteMatch) {
        if (!objectRelationMetadataRepository) return fail(404,'not_found');
        if (method !== 'DELETE') return fail(405,'method_not_allowed');
        if (url.search) return fail(400,'invalid_query');
        if (principal.role !== 'manager') return fail(403,'forbidden');
        if (typeof verifyMutationRequest !== 'function') return fail(403,'mutation_protection_not_configured');
        let allowed = false;
        try { allowed = await verifyMutationRequest(request,principal) === true; }
        catch(error) { if (error?.status === 503) throw error; }
        if (!allowed) return fail(403,'mutation_request_rejected');
        const removed = await objectRelationMetadataRepository.deactivate(principal,relationDeleteMatch[1]);
        return removed ? json(200,{removed:true}) : fail(404,'not_found');
      }
      const metadataBulkValuesMatch = path.match(/^\/api\/crm\/metadata\/objects\/([a-z][a-z0-9_]{1,62})\/records\/values$/);
      if (metadataBulkValuesMatch) {
        const [,objectKey] = metadataBulkValuesMatch;
        if (method !== 'GET') return fail(405,'method_not_allowed');
        if (url.searchParams.size !== 1 || !url.searchParams.has('ids')) return fail(400,'invalid_query');
        if (principal.role === 'agent' && objectKey !== 'leads') return fail(403,'forbidden');
        if (!objectFieldMetadataRepository) return fail(404,'not_found');
        const ids = (url.searchParams.get('ids') || '').split(',').filter(Boolean);
        if (!ids.length || ids.length > 100 || ids.some(id => !UUID.test(id))) return fail(400,'invalid_record_references');
        const items = await objectFieldMetadataRepository.getRecordsValues(principal,objectKey,ids);
        return items === null ? fail(404,'not_found') : json(200,{items});
      }
      if (path === '/api/crm/metadata/page-widgets') {
        if (method !== 'GET') return fail(405,'method_not_allowed');
        if (url.searchParams.size !== 1 || !url.searchParams.has('objectKey')) return fail(400,'invalid_query');
        if (!recordPageLayoutRepository || typeof recordPageLayoutRepository.listWidgets !== 'function') return fail(404,'not_found');
        const items=recordPageLayoutRepository.listWidgets(principal,url.searchParams.get('objectKey'));
        return json(200,{items});
      }
      const metadataValuesMatch = path.match(/^\/api\/crm\/metadata\/objects\/([a-z][a-z0-9_]{1,62})\/records\/([0-9a-f-]{36})\/values$/i);
      const metadataWidgetConfigMatch = path.match(/^\/api\/crm\/metadata\/objects\/([a-z][a-z0-9_]{1,62})\/widgets\/([a-z][a-z0-9_]{1,62})(?:\/instances\/([a-zA-Z0-9_-]{2,64}))?\/config$/);
      if (metadataWidgetConfigMatch) {
        if (!recordPageWidgetConfigRepository) return fail(404,'not_found');
        const [,objectKey,widgetKey,pathInstanceId]=metadataWidgetConfigMatch;
        const instanceId=pathInstanceId||widgetKey;
        if (url.search) return fail(400,'invalid_query');
        if (method==='GET') {
          const item=await recordPageWidgetConfigRepository.get(principal,objectKey,widgetKey,instanceId);
          return json(200,{item});
        }
        if (method!=='PUT') return fail(405,'method_not_allowed');
        if (principal.role!=='manager') return fail(403,'forbidden');
        if (typeof verifyMutationRequest!=='function') return fail(403,'mutation_protection_not_configured');
        let mutationAllowed=false;
        try { mutationAllowed=await verifyMutationRequest(request,principal)===true; }
        catch(error) { if(error?.status===503)throw error; }
        if(!mutationAllowed)return fail(403,'mutation_request_rejected');
        const body=request?.body;
        if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['config','expectedVersion'].includes(k))||!body.config||typeof body.config!=='object'||Array.isArray(body.config)||!Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0)return fail(400,'invalid_widget_config');
        const item=await recordPageWidgetConfigRepository.upsert(principal,objectKey,widgetKey,body.config,instanceId,body.expectedVersion);
        return item?json(200,{item}):fail(409,'widget_config_version_conflict');
      }
      const metadataPageLayoutMatch = path.match(/^\/api\/crm\/metadata\/objects\/([a-z][a-z0-9_]{1,62})\/page-layout$/);
      const metadataFieldsMatch = path.match(/^\/api\/crm\/metadata\/objects\/([a-z][a-z0-9_]{1,62})\/fields$/);
      const metadataFieldPresentationMatch = path.match(/^\/api\/crm\/metadata\/objects\/([a-z][a-z0-9_]{1,62})\/fields\/([a-z][a-z0-9_]{1,62})$/);
      if (metadataPageLayoutMatch) {
        if (!recordPageLayoutRepository) return fail(404,'not_found');
        const [,objectKey]=metadataPageLayoutMatch;
        if (url.search) return fail(400,'invalid_query');
        if (method==='GET') {
          const item=await recordPageLayoutRepository.get(principal,objectKey);
          return json(200,{item});
        }
        if (method!=='PUT') return fail(405,'method_not_allowed');
        if (principal.role!=='manager') return fail(403,'forbidden');
        if (typeof verifyMutationRequest!=='function') return fail(403,'mutation_protection_not_configured');
        let mutationAllowed=false;
        try { mutationAllowed=await verifyMutationRequest(request,principal)===true; }
        catch(error) { if(error?.status===503)throw error; }
        if(!mutationAllowed)return fail(403,'mutation_request_rejected');
        const body=request?.body;
        if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['layout','expectedVersion'].includes(k))||!body.layout||typeof body.layout!=='object'||Array.isArray(body.layout)||!Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0)return fail(400,'invalid_record_page_layout');
        const item=await recordPageLayoutRepository.upsert(principal,objectKey,body.layout,body.expectedVersion);
        return item?json(200,{item}):fail(409,'page_layout_version_conflict');
      }
      if (path === '/api/crm/metadata/objects' || path.startsWith('/api/crm/metadata/objects/')) {
        if (method !== 'GET' && !(method === 'PATCH' && metadataValuesMatch && principal.role === 'agent') && principal.role !== 'manager') return fail(403, 'forbidden');
        if (!objectFieldMetadataRepository) return fail(404, 'not_found');
        if (path === '/api/crm/metadata/objects') {
          if (method !== 'GET' || url.search) return fail(method === 'GET' ? 400 : 405, method === 'GET' ? 'invalid_query' : 'method_not_allowed');
          return json(200, { items: await objectFieldMetadataRepository.listObjects(principal) });
        }
        if (metadataFieldPresentationMatch) {
          const [,objectKey,fieldKey] = metadataFieldPresentationMatch;
          if (method !== 'PATCH' || url.search) return fail(method === 'PATCH' ? 400 : 405, method === 'PATCH' ? 'invalid_query' : 'method_not_allowed');
          if (typeof verifyMutationRequest !== 'function') return fail(403,'mutation_protection_not_configured');
          let mutationAllowed = false;
          try { mutationAllowed = await verifyMutationRequest(request,principal) === true; }
          catch(error) { if (error?.status === 503) throw error; }
          if (!mutationAllowed) return fail(403,'mutation_request_rejected');
          const body = request?.body;
          if (!body || typeof body !== 'object' || Array.isArray(body) ||
              Object.keys(body).some(key => !['position','settings'].includes(key)) ||
              !Number.isInteger(body.position) || !body.settings || typeof body.settings !== 'object' || Array.isArray(body.settings)) return fail(400,'invalid_field_presentation');
          const item = await objectFieldMetadataRepository.updateFieldPresentation(principal,objectKey,fieldKey,body);
          return item ? json(200,{item}) : fail(404,'not_found');
        }
        if (metadataValuesMatch) {
          const [, objectKey, recordId] = metadataValuesMatch;
          if (url.search) return fail(400, 'invalid_query');
          if (method === 'GET') {
            const items = await objectFieldMetadataRepository.getRecordValues(principal, objectKey, recordId);
            return items === null ? fail(404, 'not_found') : json(200, { items });
          }
          if (method !== 'PATCH') return fail(405, 'method_not_allowed');
          if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
          let mutationAllowed = false;
          try { mutationAllowed = await verifyMutationRequest(request, principal) === true; }
          catch (error) { if (error?.status === 503) throw error; }
          if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
          const body = request?.body;
          if (!body || typeof body !== 'object' || Array.isArray(body) ||
              Object.keys(body).some(key => key !== 'values') ||
              !body.values || typeof body.values !== 'object' || Array.isArray(body.values)) return fail(400, 'invalid_custom_field_values');
          const items = await objectFieldMetadataRepository.updateRecordValues(principal, objectKey, recordId, body.values);
          return items === null ? fail(404, 'not_found') : json(200, { items });
        }
        if (metadataFieldsMatch) {
          const [, objectKey] = metadataFieldsMatch;
          if (method !== 'POST') return fail(405, 'method_not_allowed');
          if (url.search) return fail(400, 'invalid_query');
          if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
          let mutationAllowed = false;
          try { mutationAllowed = await verifyMutationRequest(request, principal) === true; }
          catch (error) { if (error?.status === 503) throw error; }
          if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
          const body = request?.body;
          const allowed = ['key','label','description','type','nullable','options'];
          if (!body || typeof body !== 'object' || Array.isArray(body) ||
              Object.keys(body).some(key => !allowed.includes(key)) ||
              typeof body.key !== 'string' || typeof body.label !== 'string' || typeof body.type !== 'string' ||
              (body.description != null && typeof body.description !== 'string') ||
              (body.nullable != null && typeof body.nullable !== 'boolean') ||
              (body.options != null && !Array.isArray(body.options))) return fail(400, 'invalid_custom_field_payload');
          const item = await objectFieldMetadataRepository.createCustomField(principal, objectKey, body);
          return item ? json(201, { item }) : fail(404, 'not_found');
        }
        const objectKey = path.slice('/api/crm/metadata/objects/'.length);
        if (!objectKey || objectKey.includes('/')) return fail(400, 'invalid_object_key');
        if (method !== 'GET' || url.search) return fail(method === 'GET' ? 400 : 405, method === 'GET' ? 'invalid_query' : 'method_not_allowed');
        const item = await objectFieldMetadataRepository.getObject(principal, objectKey);
        return item ? json(200, { item }) : fail(404, 'not_found');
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
      if (path === '/api/crm/contacts' && method === 'GET') {
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['q', 'limit'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        const query = url.searchParams.get('q');
        const limit = parseLimit(url.searchParams.get('limit'));
        if (typeof query !== 'string' || query.trim().length < 2 || query.trim().length > 120 || !Number.isInteger(limit) || limit < 1 || limit > 50) return fail(400, 'invalid_query');
        if (!contactRepository || typeof contactRepository.searchContactsForLeadCreation !== 'function') return fail(404, 'not_found');
        let searchAllowed = false;
        try { searchAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'lead.create_from_existing_contact') === true; } catch { searchAllowed = false; }
        if (!searchAllowed) return fail(403, 'forbidden');
        const items = await contactRepository.searchContactsForLeadCreation(principal, { query, limit });
        return json(200, { items });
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
        const body = request?.body;
        const allowed = ['requestId', 'contact', 'contactId', 'source', 'channel', 'property', 'interestType', 'interest', 'status', 'attribution'];
        const attributionKeys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','landing_page','referrer'];
        const attributionValid = body?.attribution == null || (typeof body.attribution === 'object' && !Array.isArray(body.attribution) &&
          Object.keys(body.attribution).every(key => attributionKeys.includes(key)) &&
          Object.values(body.attribution).every(value => typeof value === 'string'));
        const contactKeys = ['name', 'phone', 'email'];
        const hasSelectedContact = typeof body?.contactId === 'string';
        const hasNewContact = body?.contact && typeof body.contact === 'object' && !Array.isArray(body.contact);
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) || !attributionValid ||
            typeof body.requestId !== 'string' || !body.requestId.trim() || body.requestId.length > 200 ||
            hasSelectedContact === Boolean(hasNewContact) ||
            (hasSelectedContact && !UUID.test(body.contactId)) ||
            (hasNewContact && (Object.keys(body.contact).some(key => !contactKeys.includes(key)) ||
              typeof body.contact.name !== 'string' ||
              (body.contact.phone != null && typeof body.contact.phone !== 'string') ||
              (body.contact.email != null && typeof body.contact.email !== 'string'))) ||
            ['source', 'channel', 'property', 'interestType', 'interest', 'status'].some(key => body[key] != null && typeof body[key] !== 'string')) {
          return fail(400, 'invalid_lead_payload');
        }
        const action = hasSelectedContact ? 'lead.create_from_existing_contact' : 'lead.create';
        let createAllowed = false;
        try { createAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, action) === true; } catch { createAllowed = false; }
        if (!createAllowed) return fail(403, 'forbidden');
        const result = await manualLeadRepository.createLead({
          principal, requestId: body.requestId, contactId: body.contactId ?? null, contact: body.contact,
          source: body.source, channel: body.channel, property: body.property,
          interestType: body.interestType, interest: body.interest, status: body.status, attribution: body.attribution
        });
        return json(result.duplicate ? 200 : 201, { item: result });
      }
      const contactMatch = path.match(/^\/api\/crm\/contacts\/([^/]+)$/);
      if (contactMatch && method === 'GET') {
        if (!UUID.test(contactMatch[1])) return fail(400, 'invalid_resource_id');
        let readAllowed = false;
        try { readAllowed = principal.role === 'agent' && typeof authorizeAction === 'function' && await authorizeAction(principal, 'contact.read.via_assigned_lead', { resourceType: 'lead', resourceId: contactMatch[1] }) === true; }
        catch { readAllowed = false; }
        if (!readAllowed) return fail(403, 'forbidden');
        if (!contactRepository || typeof contactRepository.getContactForAssignedLead !== 'function') return fail(404, 'not_found');
        const item = await contactRepository.getContactForAssignedLead(principal, contactMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      if (path === '/api/crm/contacts') return fail(method === 'GET' ? 404 : 405, method === 'GET' ? 'not_found' : 'method_not_allowed');
      if (path === '/api/crm/leads' && method === 'GET') {
        const readAction = principal.role === 'manager' ? 'lead.read.agency' : principal.role === 'agent' ? 'lead.read.assigned' : null;
        let readAllowed = false;
        try { readAllowed = Boolean(readAction) && typeof authorizeAction === 'function' && await authorizeAction(principal, readAction) === true; }
        catch { readAllowed = false; }
        if (!readAllowed) return fail(403, 'forbidden');
        const allowedKeys = new Set(['limit','before','offset','viewId','groupBy']);
        if ([...url.searchParams.keys()].some(key => !allowedKeys.has(key)) || new Set([...url.searchParams.keys()]).size !== url.searchParams.size) return fail(400, 'invalid_query');
        const limit = parseLimit(url.searchParams.get('limit'));
        const viewId = url.searchParams.get('viewId');
        const before = parseCursor(url.searchParams.get('before'), 'lead');
        const offsetRaw = url.searchParams.get('offset');
        const offset = offsetRaw === null ? 0 : (/^\d{1,5}$/.test(offsetRaw) ? Number(offsetRaw) : NaN);
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || before === undefined ||
            !Number.isInteger(offset) || offset < 0 || offset > 10000 || (before && (viewId || offset))) return fail(400, 'invalid_query');
        let definition = null;
        if (viewId) {
          if (!crmSavedViewRepository) return fail(404, 'not_found');
          const view = await crmSavedViewRepository.get(principal, viewId);
          if (!view || view.objectKey !== 'leads') return fail(404, 'not_found');
          definition = view.definition || {};
        }
        const filters = [...(definition?.filters || [])];
        const requestedGroupBy = url.searchParams.get('groupBy') || 'none';
        const groupBy = definition?.groupBy || requestedGroupBy;
        if (!(['none','status','source','owner'].includes(groupBy) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(groupBy))) return fail(400, 'invalid_query');
        const options = { limit, offset, before, filters, status: definition?.status || 'all',
          filterLogic: definition?.filterLogic || 'and', sorts: definition?.sorts || [{field:'received',direction:'desc'}],
          groupBy, customColumns: (definition?.columns || []).filter(column => typeof column === 'string' && column.startsWith('custom:') ) };
        const result = principal.role === 'manager'
          ? await leadRepository.listAllLeadsForManager(principal, options)
          : await leadRepository.listAssignedLeads(principal, options);
        const items = result.items || result;
        const total = Number.isInteger(result.total) ? result.total : items.length;
        const last = items[items.length - 1];
        const nextBefore = !viewId && items.length === limit && last
          ? `${new Date(last.received_at).toISOString()}|${last.lead_id}`
          : null;
        return json(200, { items, total, limit, offset, nextBefore });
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
      const timelineMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/timeline$/);
      if (timelineMatch) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!UUID.test(timelineMatch[1])) return fail(400, 'invalid_resource_id');
        const queryKeys = [...url.searchParams.keys()];
        if (queryKeys.some(key => !['limit', 'before'].includes(key)) || new Set(queryKeys).size !== queryKeys.length) return fail(400, 'invalid_query');
        const limit = parseLimit(url.searchParams.get('limit'));
        const before = parseTimelineCursor(url.searchParams.get('before'));
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || before === undefined) return fail(400, 'invalid_query');
        if (!timelineRepository || typeof timelineRepository.listLeadTimeline !== 'function') return fail(404, 'not_found');
        const result = await timelineRepository.listLeadTimeline(principal, timelineMatch[1], { limit, before });
        const nextCursor = result.nextCursor ? result.nextCursor.occurredAt + '|' + result.nextCursor.eventId : null;
        return json(200, { items: result.items, hasMore: result.hasMore, nextCursor });
      }
      const buyerSuggestionsMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/buyer-matching\/suggestions$/);
      if (buyerSuggestionsMatch) {
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!UUID.test(buyerSuggestionsMatch[1])) return fail(400, 'invalid_resource_id');
        const params = [...url.searchParams.keys()];
        if (params.some(key => key !== 'limit') || params.length > 1) return fail(400, 'invalid_query');
        const rawLimit = url.searchParams.get('limit');
        const limit = rawLimit === null ? 20 : Number(rawLimit);
        if (!Number.isInteger(limit) || limit < 1 || limit > 50) return fail(400, 'invalid_limit');
        const result = await buyerMatchingRepository.suggest(principal, buyerSuggestionsMatch[1], { limit });
        return result ? json(200, result) : fail(404, 'not_found');
      }
      const buyerMatchingMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/buyer-matching$/);
      if (buyerMatchingMatch) {
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (!UUID.test(buyerMatchingMatch[1])) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (method === 'GET') {
          const item = await buyerMatchingRepository.get(principal, buyerMatchingMatch[1]);
          return json(200, { item });
        }
        if (method !== 'PUT') return fail(405, 'method_not_allowed');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const item = await buyerMatchingRepository.save(principal, buyerMatchingMatch[1], request?.body);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const shortlistMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/shortlist(?:\/([0-9a-f-]{36}))?$/i);
      if (shortlistMatch) {
        if (!buyerMatchingRepository) return fail(404, 'not_found');
        if (!UUID.test(shortlistMatch[1])) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        if (shortlistMatch[2]) {
          if (method !== 'PATCH') return fail(405, 'method_not_allowed');
          const allowed = ['status','position','note','requestId'];
          if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => !allowed.includes(k))) return fail(400, 'invalid_shortlist_payload');
          const item = await buyerMatchingRepository.updateItem(principal, shortlistMatch[1], shortlistMatch[2], body);
          return item ? json(200, { item }) : fail(404, 'not_found');
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => !['propertyId','position','note','requestId'].includes(k)) || !UUID.test(body.propertyId || '')) return fail(400, 'invalid_shortlist_payload');
        const result = await buyerMatchingRepository.addProperty(principal, shortlistMatch[1], body.propertyId, body);
        return result ? json(result.duplicate ? 200 : 201, result) : fail(404, 'not_found');
      }
      const relationsMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/relations$/);
      if (relationsMatch) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!UUID.test(relationsMatch[1])) return fail(400, 'invalid_resource_id');
        if (!leadRelationsRepository || typeof leadRelationsRepository.getLeadRelations !== 'function') return fail(404, 'not_found');
        const item = await leadRelationsRepository.getLeadRelations(principal, relationsMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const dealsMatch = path.match(new RegExp('^/api/crm/leads/([^/]+)/deals$'));
      if (dealsMatch && method === 'POST') {
        if (!UUID.test(dealsMatch[1])) return fail(400, 'invalid_resource_id');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (!dealCommandRepository || typeof dealCommandRepository.createDeal !== 'function') return fail(404, 'not_found');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        const allowed = ['idempotencyKey','bookingAgentId','bookedAt','projectRef','propertyRef','projectId','propertyId'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.idempotencyKey !== 'string' || typeof body.bookingAgentId !== 'string' ||
            typeof body.bookedAt !== 'string' ||
            (body.projectRef != null && typeof body.projectRef !== 'string') ||
            (body.propertyRef != null && typeof body.propertyRef !== 'string') ||
            (body.projectId != null && typeof body.projectId !== 'string') ||
            (body.propertyId != null && typeof body.propertyId !== 'string')) return fail(400, 'invalid_deal_payload');
        const result = await dealCommandRepository.createDeal({
          actorId: principal.userId, leadId: dealsMatch[1],
          bookingAgentId: body.bookingAgentId, bookedAt: body.bookedAt,
          projectRef: body.projectRef, propertyRef: body.propertyRef,
          projectId: body.projectId, propertyId: body.propertyId,
          idempotencyKey: body.idempotencyKey
        });
        return json(result.duplicate ? 200 : 201, { item: result });
      }
      const dealsMatchGet = path.match(new RegExp('^/api/crm/leads/([^/]+)/deals$'));
      if (dealsMatchGet) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!UUID.test(dealsMatchGet[1])) return fail(400, 'invalid_resource_id');
        if (!dealScopeRepository || typeof dealScopeRepository.listDealsForLead !== 'function') return fail(404, 'not_found');
        const items = await dealScopeRepository.listDealsForLead(principal, dealsMatchGet[1]);
        return json(200, { items });
      }
      if (path === '/api/crm/finance/accounts/balances') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => key !== 'asOf') || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        if (!financeReadModel || typeof financeReadModel.getAccountBalances !== 'function') return fail(404, 'not_found');
        const asOfDate = url.searchParams.get('asOf');
        if (asOfDate != null && !/^\d{4}-\d{2}-\d{2}$/.test(asOfDate)) return fail(400, 'invalid_as_of_date');
        const result = await financeReadModel.getAccountBalances({ actorId: principal.userId, asOfDate });
        return json(200, result);
      }
      if (path === '/api/crm/finance/unreconciled-movements') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['limit','offset'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        if (!financeReadModel || typeof financeReadModel.listUnreconciledMovements !== 'function') return fail(404, 'not_found');
        const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : 50;
        const offset = url.searchParams.has('offset') ? Number(url.searchParams.get('offset')) : 0;
        if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
            !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return fail(400, 'invalid_pagination');
        const result = await financeReadModel.listUnreconciledMovements({ actorId: principal.userId, limit, offset });
        return json(200, result);
      }
      if (path === '/api/crm/finance/journal') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        const allowed = new Set(['from','to','currency','layer','entityType','entityId','limit','offset']);
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !allowed.has(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        if (!financeReadModel || typeof financeReadModel.listJournal !== 'function') return fail(404, 'not_found');
        const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : 100;
        const offset = url.searchParams.has('offset') ? Number(url.searchParams.get('offset')) : 0;
        if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200 ||
            !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return fail(400, 'invalid_pagination');
        const result = await financeReadModel.listJournal({
          actorId: principal.userId,
          fromDate: url.searchParams.get('from'),
          toDate: url.searchParams.get('to'),
          currency: url.searchParams.get('currency'),
          layer: url.searchParams.get('layer'),
          entityType: url.searchParams.get('entityType'),
          entityId: url.searchParams.get('entityId'),
          limit, offset
        });
        return json(200, result);
      }
      if (path === '/api/crm/finance/movements/history') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        const allowed = new Set(['from','to','type','direction','currency','status','dealId','limit','offset']);
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !allowed.has(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        if (!financeReadModel || typeof financeReadModel.listMovements !== 'function') return fail(404, 'not_found');
        const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : 100;
        const offset = url.searchParams.has('offset') ? Number(url.searchParams.get('offset')) : 0;
        if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200 ||
            !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return fail(400, 'invalid_pagination');
        const result = await financeReadModel.listMovements({
          actorId: principal.userId,
          fromDate: url.searchParams.get('from'),
          toDate: url.searchParams.get('to'),
          movementType: url.searchParams.get('type'),
          direction: url.searchParams.get('direction'),
          currency: url.searchParams.get('currency'),
          reconciliationStatus: url.searchParams.get('status'),
          dealId: url.searchParams.get('dealId'),
          limit, offset
        });
        return json(200, result);
      }
      if (path === '/api/crm/finance/movements/reconcile') {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!financeRepository || typeof financeRepository.reconcileMovement !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.movement.reconcile') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['movementId','evidenceRef','requestId'].includes(key)) ||
            typeof body.movementId !== 'string' || typeof body.evidenceRef !== 'string' ||
            typeof body.requestId !== 'string' || !body.evidenceRef.trim() || body.evidenceRef.length > 300 ||
            !body.requestId.trim() || body.requestId.length > 200) return fail(400, 'invalid_reconciliation_payload');
        const item = await financeRepository.reconcileMovement({ actorId: principal.userId, ...body });
        return json(item.duplicate ? 200 : 200, { item });
      }
      if (path === '/api/crm/finance/expenses') {
        if (!financeRepository || !financeReadModel) return fail(404, 'not_found');
        if (method === 'GET') {
          if (!await requireFinanceRead()) return fail(403, 'forbidden');
          const keys = [...url.searchParams.keys()];
          if (keys.some(key => !['status','limit','offset'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
          const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : 100;
          const offset = url.searchParams.has('offset') ? Number(url.searchParams.get('offset')) : 0;
          if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200 ||
              !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return fail(400, 'invalid_pagination');
          const result = await financeReadModel.listExpenses({ actorId: principal.userId, status: url.searchParams.get('status'), limit, offset });
          return json(200, result);
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.expense.record') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowed = ['status','amount','currency','category','costType','costClass','dealId','plannedDate','incurredDate','dueDate','counterpartyRef','description','evidenceRef','idempotencyKey'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            (body.status != null && !['planned','accrued'].includes(body.status)) ||
            (typeof body.amount !== 'string' && typeof body.amount !== 'number') ||
            typeof body.currency !== 'string' || typeof body.category !== 'string' ||
            !['fixed','variable'].includes(body.costType) ||
            !['direct_deal_cost','company_overhead'].includes(body.costClass) ||
            typeof body.idempotencyKey !== 'string' ||
            ['dealId','plannedDate','incurredDate','dueDate','counterpartyRef','description','evidenceRef'].some(key => body[key] != null && typeof body[key] !== 'string')) return fail(400, 'invalid_expense_payload');
        const item = await financeRepository.recordExpense({ actorId: principal.userId, ...body });
        return json(item.duplicate ? 200 : 201, { item });
      }
      const expensePaymentMatch = path.match(/^\/api\/crm\/finance\/expenses\/([^/]+)\/payments$/);
      if (expensePaymentMatch) {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (!UUID.test(expensePaymentMatch[1])) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (!financeRepository || typeof financeRepository.recordMovement !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.movement.record') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowed = ['movementDate','amount','currency','counterpartyRef','purpose','accountRef','idempotencyKey'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.movementDate !== 'string' ||
            (typeof body.amount !== 'string' && typeof body.amount !== 'number') ||
            typeof body.currency !== 'string' || typeof body.idempotencyKey !== 'string' ||
            ['counterpartyRef','purpose','accountRef'].some(key => body[key] != null && typeof body[key] !== 'string')) return fail(400, 'invalid_expense_payment_payload');
        const item = await financeRepository.recordMovement({
          actorId: principal.userId, ...body,
          expenseId: expensePaymentMatch[1],
          movementType: 'expense_payment', direction: 'outflow'
        });
        return json(item.duplicate ? 200 : 201, { item });
      }
      if (path === '/api/crm/finance/agent-compensation') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['limit','offset'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : 100;
        const offset = url.searchParams.has('offset') ? Number(url.searchParams.get('offset')) : 0;
        if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200 ||
            !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return fail(400, 'invalid_pagination');
        if (!financeReadModel || typeof financeReadModel.listAgentCompensation !== 'function') return fail(404, 'not_found');
        const result = await financeReadModel.listAgentCompensation({ actorId: principal.userId, limit, offset });
        return json(200, result);
      }
      if (path === '/api/crm/finance/agent-compensation/summary') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['from','to'].includes(key)) || new Set(keys).size !== keys.length ||
            !url.searchParams.has('from') || !url.searchParams.has('to')) return fail(400, 'invalid_query');
        if (!financeReadModel || typeof financeReadModel.listAgentCompensationSummary !== 'function') return fail(404, 'not_found');
        const result = await financeReadModel.listAgentCompensationSummary({
          actorId: principal.userId,
          fromDate: url.searchParams.get('from'),
          toDate: url.searchParams.get('to')
        });
        return json(200, result);
      }
      if (path === '/api/crm/finance/agent-compensation/allocations') {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!financeRepository || typeof financeRepository.recordAgentCommissionAllocation !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.agent_compensation.configure') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['dealId','ratePercent','idempotencyKey'].includes(key)) ||
            typeof body.dealId !== 'string' ||
            (typeof body.ratePercent !== 'string' && typeof body.ratePercent !== 'number') ||
            typeof body.idempotencyKey !== 'string') return fail(400, 'invalid_agent_allocation_payload');
        const item = await financeRepository.recordAgentCommissionAllocation({ actorId: principal.userId, ...body });
        return json(item.duplicate ? 200 : 201, { item });
      }
      if (path === '/api/crm/finance/agent-compensation/payouts') {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!financeRepository || typeof financeRepository.recordMovement !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.agent_compensation.pay') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowed = ['dealId','agentId','compensationMonth','movementDate','amount','currency','counterpartyRef','purpose','accountRef','idempotencyKey'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            ['dealId','agentId','compensationMonth','movementDate','currency','idempotencyKey'].some(key => typeof body[key] !== 'string') ||
            (typeof body.amount !== 'string' && typeof body.amount !== 'number') ||
            ['counterpartyRef','purpose','accountRef'].some(key => body[key] != null && typeof body[key] !== 'string')) return fail(400, 'invalid_agent_payout_payload');
        const item = await financeRepository.recordMovement({
          actorId: principal.userId, ...body,
          movementType: 'agent_payout', direction: 'outflow'
        });
        return json(item.duplicate ? 200 : 201, { item });
      }
      if (path === '/api/crm/finance/deals') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['limit','offset'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        if (!financeReadModel || typeof financeReadModel.listDeals !== 'function') return fail(404, 'not_found');
        const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : 200;
        const offset = url.searchParams.has('offset') ? Number(url.searchParams.get('offset')) : 0;
        if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200 ||
            !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return fail(400, 'invalid_pagination');
        const result = await financeReadModel.listDeals({ actorId: principal.userId, limit, offset });
        return json(200, result);
      }
      const financeDealDetailMatch = path.match(/^\/api\/crm\/finance\/deals\/([0-9a-f-]{36})$/i);
      if (financeDealDetailMatch) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!UUID.test(financeDealDetailMatch[1])) return fail(400, 'invalid_resource_id');
        if (!financeReadModel || typeof financeReadModel.getDealFinance !== 'function') return fail(404, 'not_found');
        const item = await financeReadModel.getDealFinance({
          actorId: principal.userId, dealId: financeDealDetailMatch[1]
        });
        return json(200, { item });
      }
      if (path === '/api/crm/finance/commission-bases') {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!financeRepository || typeof financeRepository.recordCommissionBasis !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.commission_basis.record') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowed = ['dealId','dealType','currency','expectedCommission','expectedCommissionConfirmed','evidenceRefs','partnerRef','partnerTermsVersionRef','dduDate','actDate','idempotencyKey'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.dealId !== 'string' || typeof body.dealType !== 'string' ||
            typeof body.currency !== 'string' || typeof body.idempotencyKey !== 'string' ||
            (body.expectedCommission != null && typeof body.expectedCommission !== 'string' && typeof body.expectedCommission !== 'number') ||
            (body.expectedCommissionConfirmed != null && typeof body.expectedCommissionConfirmed !== 'boolean') ||
            (body.evidenceRefs != null && (!Array.isArray(body.evidenceRefs) || body.evidenceRefs.some(x => typeof x !== 'string'))) ||
            ['partnerRef','partnerTermsVersionRef','dduDate','actDate'].some(key => body[key] != null && typeof body[key] !== 'string')) return fail(400, 'invalid_commission_basis_payload');
        const item = await financeRepository.recordCommissionBasis({
          actorId: principal.userId, ...body
        });
        return json(item.duplicate ? 200 : 201, { item });
      }
      if (path === '/api/crm/finance/commission-basis-evidence/add') {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!financeRepository || typeof financeRepository.addCommissionBasisEvidence !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.commission_basis.evidence.add') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['commissionBasisId','attachmentId','idempotencyKey','requestId'].includes(key)) ||
            typeof body.commissionBasisId !== 'string' || !UUID.test(body.commissionBasisId) ||
            typeof body.attachmentId !== 'string' || !UUID.test(body.attachmentId) ||
            typeof body.idempotencyKey !== 'string' || !body.idempotencyKey.trim() || body.idempotencyKey.length > 200 ||
            typeof body.requestId !== 'string' || !body.requestId.trim() || body.requestId.length > 200) {
          return fail(400, 'invalid_commission_evidence_add_payload');
        }
        const item = await financeRepository.addCommissionBasisEvidence({
          actorId: principal.userId, ...body
        });
        return json(item.duplicate ? 200 : 201, { item });
      }
      if (path === '/api/crm/finance/commission-basis-evidence/revoke') {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!financeRepository || typeof financeRepository.revokeCommissionBasisEvidence !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.commission_basis.evidence.revoke') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !['commissionBasisId','attachmentId','reason','idempotencyKey','requestId'].includes(key)) ||
            typeof body.commissionBasisId !== 'string' || !UUID.test(body.commissionBasisId) ||
            typeof body.attachmentId !== 'string' || !UUID.test(body.attachmentId) ||
            typeof body.reason !== 'string' || body.reason.trim().length < 10 || body.reason.length > 2000 ||
            typeof body.idempotencyKey !== 'string' || !body.idempotencyKey.trim() || body.idempotencyKey.length > 200 ||
            typeof body.requestId !== 'string' || !body.requestId.trim() || body.requestId.length > 200) {
          return fail(400, 'invalid_commission_evidence_revocation_payload');
        }
        const item = await financeRepository.revokeCommissionBasisEvidence({
          actorId: principal.userId, ...body
        });
        return json(item.duplicate ? 200 : 201, { item });
      }
      if (path === '/api/crm/finance/accounts') {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!financeRepository || typeof financeRepository.createAccount !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.movement.record') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowed = ['accountRef','displayName','currency','openingBalance','openingBalanceDate','openingBalanceEvidenceRef','idempotencyKey'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            ['accountRef','displayName','currency','openingBalanceDate','openingBalanceEvidenceRef','idempotencyKey'].some(key => typeof body[key] !== 'string') ||
            (typeof body.openingBalance !== 'string' && typeof body.openingBalance !== 'number')) {
          return fail(400, 'invalid_finance_account_payload');
        }
        const item = await financeRepository.createAccount({ actorId: principal.userId, ...body });
        return json(item.duplicate ? 200 : 201, { item });
      }
      if (path === '/api/crm/finance/transfers') {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!financeRepository || typeof financeRepository.recordInternalTransfer !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.movement.record') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowed = ['movementDate','amount','currency','sourceAccountRef','destinationAccountRef','purpose','transferGroupId','idempotencyKey'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.movementDate !== 'string' ||
            (typeof body.amount !== 'string' && typeof body.amount !== 'number') ||
            typeof body.currency !== 'string' ||
            typeof body.sourceAccountRef !== 'string' || typeof body.destinationAccountRef !== 'string' ||
            typeof body.idempotencyKey !== 'string' ||
            (body.purpose != null && typeof body.purpose !== 'string') ||
            (body.transferGroupId != null && (typeof body.transferGroupId !== 'string' || !UUID.test(body.transferGroupId)))) {
          return fail(400, 'invalid_internal_transfer_payload');
        }
        const item = await financeRepository.recordInternalTransfer({ actorId: principal.userId, ...body });
        return json(item.duplicate ? 200 : 201, { item });
      }
      if (path === '/api/crm/finance/movements') {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (url.search) return fail(400, 'invalid_query');
        if (!financeRepository || typeof financeRepository.recordMovement !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try { actionAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'finance.movement.record') === true; } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowed = ['dealId','movementDate','amount','currency','counterpartyRef','purpose','accountRef','idempotencyKey'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.dealId !== 'string' || typeof body.movementDate !== 'string' ||
            (typeof body.amount !== 'string' && typeof body.amount !== 'number') ||
            typeof body.currency !== 'string' || typeof body.idempotencyKey !== 'string' ||
            ['counterpartyRef','purpose','accountRef'].some(key => body[key] != null && typeof body[key] !== 'string')) return fail(400, 'invalid_commission_receipt_payload');
        const item = await financeRepository.recordMovement({
          actorId: principal.userId, ...body,
          movementType: 'commission_receipt', direction: 'inflow'
        });
        return json(item.duplicate ? 200 : 201, { item });
      }
      if (path === '/api/crm/finance/cfo-snapshot') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['from','to','asOf','currency'].includes(key)) || new Set(keys).size !== keys.length ||
            !['from','to','asOf','currency'].every(key => url.searchParams.has(key))) return fail(400, 'invalid_query');
        if (!financeReadModel || typeof financeReadModel.getCfoSnapshot !== 'function') return fail(404, 'not_found');
        const result = await financeReadModel.getCfoSnapshot({ actorId: principal.userId, fromDate: url.searchParams.get('from'),
          toDate: url.searchParams.get('to'), asOfDate: url.searchParams.get('asOf'), currency: url.searchParams.get('currency') });
        if (result.tooLarge) return fail(413, 'finance_snapshot_too_large');
        return json(200, result.snapshot);
      }
      if (path === '/api/crm/finance/agents') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['limit','offset'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        if (!financeReadModel || typeof financeReadModel.listAgents !== 'function') return fail(404, 'not_found');
        const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : 100;
        const offset = url.searchParams.has('offset') ? Number(url.searchParams.get('offset')) : 0;
        if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200 ||
            !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return fail(400, 'invalid_pagination');
        const result = await financeReadModel.listAgents({ actorId: principal.userId, limit, offset });
        return json(200, result);
      }
      if (path === '/api/crm/finance/overview') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!await requireFinanceRead()) return fail(403, 'forbidden');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['from','to'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        if (!financeReadModel || typeof financeReadModel.getOverview !== 'function') return fail(404, 'not_found');
        const report = await financeReadModel.getOverview({
          actorId: principal.userId,
          fromDate: url.searchParams.get('from'),
          toDate: url.searchParams.get('to')
        });
        return json(200, { report });
      }
      if (path === '/api/crm/notifications') {
        if(!notificationRepository)return fail(404,'not_found');
        if(method==='GET'){
          const keys=[...url.searchParams.keys()];
          if(keys.some(k=>k!=='limit')||new Set(keys).size!==keys.length)return fail(400,'invalid_query');
          const raw=url.searchParams.get('limit');
          const limit=raw===null?50:/^[0-9]{1,3}$/.test(raw)?Number(raw):NaN;
          if(!Number.isInteger(limit)||limit<1||limit>100)return fail(400,'invalid_limit');
          return json(200,{items:await notificationRepository.list(principal,{limit})});
        }
        if(method==='POST'){
          if(url.search)return fail(400,'invalid_query');
          if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
          let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
          if(!allowed)return fail(403,'mutation_request_rejected');
          const body=request?.body;
          if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='notificationKey')||typeof body.notificationKey!=='string')return fail(400,'invalid_body');
          return json(200,{item:await notificationRepository.markRead(principal,body.notificationKey)});
        }
        return fail(405,'method_not_allowed');
      }
      if (path === '/api/crm/automation/workflows') {
        if (!workflowEngineRepository) return fail(404,'not_found');
        if (method === 'GET') {
          if (url.search) return fail(400,'invalid_query');
          return json(200,{items:await workflowEngineRepository.list(principal)});
        }
        if (method !== 'POST') return fail(405,'method_not_allowed');
        if (url.search) return fail(400,'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403,'mutation_protection_not_configured');
        let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!allowed)return fail(403,'mutation_request_rejected');
        const item=await workflowEngineRepository.create(principal,request?.body);
        return json(item?.duplicate===true?200:201,{item});
      }
      const workflowMatch=path.match(/^\/api\/crm\/automation\/workflows\/([0-9a-f-]{36})$/i);
      if(workflowMatch){
        if(!workflowEngineRepository)return fail(404,'not_found');
        if(method!=='PUT')return fail(405,'method_not_allowed');
        if(url.search)return fail(400,'invalid_query');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!allowed)return fail(403,'mutation_request_rejected');
        const item=await workflowEngineRepository.update(principal,workflowMatch[1],request?.body);
        return item?json(200,{item}):fail(404,'not_found');
      }
      if(path==='/api/crm/automation/run'){
        if(!workflowEngineRepository)return fail(404,'not_found');
        if(method!=='POST')return fail(405,'method_not_allowed');
        if(url.search)return fail(400,'invalid_query');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!allowed)return fail(403,'mutation_request_rejected');
        const body=request?.body||{};
        if(typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='limit'))return fail(400,'invalid_body');
        const limit=body.limit===undefined?100:body.limit;
        if(!Number.isInteger(limit)||limit<1||limit>200)return fail(400,'invalid_limit');
        return json(200,{result:await workflowEngineRepository.process(principal,{limit})});
      }
      if(path==='/api/crm/automation/notifications'){
        if(method!=='GET'||url.search)return fail(405,'method_not_allowed');
        if(!workflowEngineRepository)return fail(404,'not_found');
        return json(200,{items:await workflowEngineRepository.listNotifications(principal,{limit:100})});
      }
      if (path === '/api/crm/automation/policies') {
        if (!workflowAutomationRepository) return fail(404,'not_found');
        if (method === 'GET') {
          if (url.search) return fail(400,'invalid_query');
          return json(200,{items:await workflowAutomationRepository.listPolicies(principal)});
        }
        if (method !== 'PUT') return fail(405,'method_not_allowed');
        if (url.search) return fail(400,'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403,'mutation_protection_not_configured');
        let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!allowed)return fail(403,'mutation_request_rejected');
        return json(200,{item:await workflowAutomationRepository.updatePolicy(principal,request?.body)});
      }
      if (path === '/api/crm/automation/preview') {
        if(method!=='GET')return fail(405,'method_not_allowed');
        if(!workflowAutomationRepository)return fail(404,'not_found');
        const keys=[...url.searchParams.keys()];
        if(keys.some(k=>k!=='limit')||new Set(keys).size!==keys.length)return fail(400,'invalid_query');
        const raw=url.searchParams.get('limit');
        const limit=raw===null?100:/^[0-9]{1,3}$/.test(raw)?Number(raw):NaN;
        if(!Number.isInteger(limit)||limit<1||limit>200)return fail(400,'invalid_limit');
        return json(200,{preview:await workflowAutomationRepository.preview(principal,{limit})});
      }
      if (path === '/api/crm/operations/overview') {
        if(method!=='GET')return fail(405,'method_not_allowed');
        if(url.search)return fail(400,'invalid_query');
        if(!operationsRepository)return fail(404,'not_found');
        return json(200,{overview:await operationsRepository.getManagerOverview(principal)});
      }
      if (path === '/api/crm/kpi/agents') {
        if (method !== 'GET' || url.search) return fail(405, 'method_not_allowed');
        if (!agentKpiRepository) return fail(404, 'not_found');
        return json(200,{items:await agentKpiRepository.listAgents(principal)});
      }
      if (path === '/api/crm/kpi/plans') {
        if (!agentKpiRepository) return fail(404, 'not_found');
        if (method === 'GET') {
          const keys=[...url.searchParams.keys()];
          if(keys.some(key=>key!=='periodMonth')||new Set(keys).size!==keys.length||!url.searchParams.has('periodMonth'))return fail(400,'invalid_query');
          return json(200,{items:await agentKpiRepository.listPlans(principal,{periodMonth:url.searchParams.get('periodMonth')})});
        }
        if(method!=='POST')return fail(405,'method_not_allowed');
        if(url.search)return fail(400,'invalid_query');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!allowed)return fail(403,'mutation_request_rejected');
        const body=request?.body;
        if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['agentId','periodMonth','targets','idempotencyKey'].includes(k)))return fail(400,'invalid_body');
        const result=await agentKpiRepository.createPlan(principal,body);
        return json(result.duplicate?200:201,result);
      }
      if (path === '/api/crm/kpi/performance') {
        if(method!=='GET')return fail(405,'method_not_allowed');
        const keys=[...url.searchParams.keys()];
        if(keys.some(key=>key!=='periodMonth')||new Set(keys).size!==keys.length||!url.searchParams.has('periodMonth'))return fail(400,'invalid_query');
        if(!agentKpiRepository)return fail(404,'not_found');
        return json(200,{items:await agentKpiRepository.getPerformance(principal,{periodMonth:url.searchParams.get('periodMonth')})});
      }
      if (path === '/api/crm/analytics/widgets') {
        if(method!=='GET')return fail(405,'method_not_allowed');
        const keys=[...url.searchParams.keys()];
        if(keys.some(key=>!['from','to','compare'].includes(key))||new Set(keys).size!==keys.length||!url.searchParams.has('from')||!url.searchParams.has('to'))return fail(400,'invalid_query');
        const compare=url.searchParams.get('compare')||'none';
        if(!['none','previous'].includes(compare))return fail(400,'invalid_query');
        if(!widgetAggregationRepository||typeof widgetAggregationRepository.getDashboard!=='function')return fail(404,'not_found');
        const dashboard=await widgetAggregationRepository.getDashboard(principal,{from:url.searchParams.get('from'),to:url.searchParams.get('to'),compare});
        return json(200,{dashboard});
      }
      if (path === '/api/crm/analytics/sales') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['from','to'].includes(key)) || new Set(keys).size !== keys.length ||
            !url.searchParams.has('from') || !url.searchParams.has('to')) return fail(400, 'invalid_query');
        if (!salesAnalyticsRepository || typeof salesAnalyticsRepository.getSalesAnalytics !== 'function') return fail(404, 'not_found');
        const report = await salesAnalyticsRepository.getSalesAnalytics(principal, {
          from: url.searchParams.get('from'), to: url.searchParams.get('to')
        });
        return json(200, { report });
      }
      const marketingSpendAllocationMatch=path.match(/^\\/api\\/crm\\/marketing\\/spend\\/([0-9a-f-]{36})\\/expense-allocations$/i);
      if(marketingSpendAllocationMatch){
        if(!marketingSpendRepository||typeof marketingSpendRepository.allocateToExpense!=='function')return fail(404,'not_found');
        if(method!=='POST')return fail(405,'method_not_allowed');
        if(url.search)return fail(400,'invalid_query');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let mutationAllowed=false;
        try{mutationAllowed=(await verifyMutationRequest(request,principal))===true;}
        catch(error){if(error?.status===503)throw error;}
        if(!mutationAllowed)return fail(403,'mutation_request_rejected');
        const body=request?.body;
        const allowed=['expenseId','allocatedAmount','currency','idempotencyKey'];
        if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!allowed.includes(k))||
          typeof body.expenseId!=='string'||(typeof body.allocatedAmount!=='string'&&typeof body.allocatedAmount!=='number')||
          typeof body.currency!=='string'||typeof body.idempotencyKey!=='string')return fail(400,'invalid_marketing_expense_allocation_payload');
        const result=await marketingSpendRepository.allocateToExpense(principal,marketingSpendAllocationMatch[1],body);
        return json(result.duplicate?200:201,result);
      }
      if(path==='/api/crm/marketing/campaigns'){
        if(!marketingCampaignRepository)return fail(404,'not_found');
        if(method==='GET'){
          if(url.search)return fail(400,'invalid_query');
          const items=await marketingCampaignRepository.list(principal);
          return json(200,{items});
        }
        if(method!=='POST')return fail(405,'method_not_allowed');
        if(url.search)return fail(400,'invalid_query');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let mutationAllowed=false;
        try{mutationAllowed=(await verifyMutationRequest(request,principal))===true;}
        catch(error){if(error?.status===503)throw error;}
        if(!mutationAllowed)return fail(403,'mutation_request_rejected');
        const body=request?.body;
        const allowed=['displayName','description','idempotencyKey','provider','providerAccountKey','externalCampaignId'];
        if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!allowed.includes(k))||
          typeof body.displayName!=='string'||typeof body.idempotencyKey!=='string'||
          (body.description!=null&&typeof body.description!=='string')||
          (body.provider!=null&&typeof body.provider!=='string')||
          (body.providerAccountKey!=null&&typeof body.providerAccountKey!=='string')||
          (body.externalCampaignId!=null&&typeof body.externalCampaignId!=='string'))return fail(400,'invalid_marketing_campaign_payload');
        const result=await marketingCampaignRepository.create(principal,body);
        return json(result.duplicate?200:201,result);
      }
      if(path==='/api/crm/marketing/campaigns/utm-observations'){
        if(!marketingCampaignRepository)return fail(404,'not_found');
        if(method!=='GET')return fail(405,'method_not_allowed');
        const keys=[...url.searchParams.keys()];
        if(keys.some(k=>!['from','to'].includes(k))||new Set(keys).size!==keys.length||
          !url.searchParams.has('from')||!url.searchParams.has('to'))return fail(400,'invalid_query');
        const result=await marketingCampaignRepository.listObservedUtm(principal,{from:url.searchParams.get('from'),to:url.searchParams.get('to')});
        return json(200,result);
      }
      if(path==='/api/crm/marketing/campaigns/utm-mappings'){
        if(!marketingCampaignRepository)return fail(404,'not_found');
        if(method==='GET'){
          if(url.search)return fail(400,'invalid_query');
          const items=await marketingCampaignRepository.listUtmMappings(principal);
          return json(200,{items});
        }
        if(method!=='POST')return fail(405,'method_not_allowed');
        if(url.search)return fail(400,'invalid_query');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let mutationAllowed=false;
        try{mutationAllowed=(await verifyMutationRequest(request,principal))===true;}
        catch(error){if(error?.status===503)throw error;}
        if(!mutationAllowed)return fail(403,'mutation_request_rejected');
        const body=request?.body;
        const allowed=['campaignId','utmSource','utmMedium','utmCampaign','effectiveFrom','idempotencyKey'];
        if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!allowed.includes(k))||
          allowed.some(k=>typeof body[k]!=='string'))return fail(400,'invalid_marketing_utm_mapping_payload');
        const result=await marketingCampaignRepository.createUtmMapping(principal,body);
        return json(result.duplicate?200:201,result);
      }
      if (path === '/api/crm/marketing/spend') {
        if (!marketingSpendRepository) return fail(404, 'not_found');
        if (method === 'GET') {
          const keys = [...url.searchParams.keys()];
          if (keys.some(key => !['from','to'].includes(key)) || new Set(keys).size !== keys.length ||
              !url.searchParams.has('from') || !url.searchParams.has('to')) return fail(400, 'invalid_query');
          const report = await marketingSpendRepository.list(principal, { from: url.searchParams.get('from'), to: url.searchParams.get('to') });
          return json(200, { report });
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        const allowed = ['spendDate','source','channel','campaign','campaignId','amount','currency','note'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.spendDate !== 'string' || typeof body.source !== 'string' ||
            (body.channel != null && typeof body.channel !== 'string') ||
            (body.campaign != null && typeof body.campaign !== 'string') ||
            (body.campaignId != null && typeof body.campaignId !== 'string') ||
            (typeof body.amount !== 'number' && typeof body.amount !== 'string') ||
            (body.currency != null && typeof body.currency !== 'string') ||
            (body.note != null && typeof body.note !== 'string')) return fail(400, 'invalid_spend_payload');
        const item = await marketingSpendRepository.create(principal, body);
        return json(201, { item });
      }
      if (path === '/api/crm/analytics/marketing') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['from','to'].includes(key)) || new Set(keys).size !== keys.length ||
            !url.searchParams.has('from') || !url.searchParams.has('to')) return fail(400, 'invalid_query');
        if (!marketingAnalyticsRepository || typeof marketingAnalyticsRepository.getMarketingAnalytics !== 'function') return fail(404, 'not_found');
        const report = await marketingAnalyticsRepository.getMarketingAnalytics(principal, {
          from: url.searchParams.get('from'), to: url.searchParams.get('to')
        });
        return json(200, { report });
      }
      const dealDocumentCollectionMatch = path.match(/^\/api\/crm\/deals\/([^/]+)\/document-items$/);
      const dealDocumentDetailMatch = path.match(/^\/api\/crm\/deals\/([^/]+)\/document-items\/([^/]+)$/);
      const dealDocumentTransitionMatch = path.match(/^\/api\/crm\/deals\/([^/]+)\/document-items\/([^/]+)\/transitions$/);
      const dealDocumentAttachmentMatch = path.match(/^\/api\/crm\/deals\/([^/]+)\/document-items\/([^/]+)\/attachments$/);
      const documentMatch = dealDocumentTransitionMatch || dealDocumentAttachmentMatch || dealDocumentDetailMatch || dealDocumentCollectionMatch;
      if (documentMatch) {
        const dealId=documentMatch[1], itemId=documentMatch[2]||null;
        if(!UUID.test(dealId)|| (itemId&&!UUID.test(itemId)))return fail(400,'invalid_resource_id');
        if(!dealDocumentRegisterRepository)return fail(404,'not_found');
        if(url.search)return fail(400,'invalid_query');
        const action=method==='GET'?'deal.document_item.read':
          dealDocumentCollectionMatch?'deal.document_item.create':
          dealDocumentAttachmentMatch?'deal.document_item.attachment.link':'deal.document_item.transition';
        let actionAllowed=false;
        try{actionAllowed=typeof authorizeAction==='function'&&await authorizeAction(principal,action,{resourceType:'deal',resourceId:dealId})===true;}catch{}
        if(!actionAllowed)return fail(403,'forbidden');
        if(method==='GET'){
          if(dealDocumentCollectionMatch){const items=await dealDocumentRegisterRepository.list(principal,dealId);return json(200,{items});}
          if(dealDocumentDetailMatch){const result=await dealDocumentRegisterRepository.detail(principal,dealId,itemId);return json(200,result);}
          return fail(405,'method_not_allowed');
        }
        if(method!=='POST')return fail(405,'method_not_allowed');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let mutationAllowed=false;
        try{mutationAllowed=(await verifyMutationRequest(request,principal))===true;}catch(error){if(error?.status===503)throw error;}
        if(!mutationAllowed)return fail(403,'mutation_request_rejected');
        const body=request?.body;
        if(!body||typeof body!=='object'||Array.isArray(body))return fail(400,'invalid_document_item_payload');
        if(dealDocumentCollectionMatch){
          const allowed=['title','typeKey','isRequired','responsibleEmployeeId','dueAt','idempotencyKey'];
          if(Object.keys(body).some(k=>!allowed.includes(k))||typeof body.title!=='string'||typeof body.isRequired!=='boolean'||typeof body.idempotencyKey!=='string'||
            (body.typeKey!=null&&typeof body.typeKey!=='string')||(body.responsibleEmployeeId!=null&&typeof body.responsibleEmployeeId!=='string')||(body.dueAt!=null&&typeof body.dueAt!=='string'))return fail(400,'invalid_document_item_payload');
          const result=await dealDocumentRegisterRepository.create(principal,dealId,body);
          return json(result.duplicate?200:201,result);
        }
        if(dealDocumentTransitionMatch){
          const allowed=['toStatus','expectedVersion','note','idempotencyKey'];
          if(Object.keys(body).some(k=>!allowed.includes(k))||typeof body.toStatus!=='string'||!Number.isInteger(body.expectedVersion)||typeof body.idempotencyKey!=='string'||(body.note!=null&&typeof body.note!=='string'))return fail(400,'invalid_document_transition_payload');
          const result=await dealDocumentRegisterRepository.transition(principal,dealId,itemId,body);
          return json(result.duplicate?200:201,result);
        }
        if(dealDocumentAttachmentMatch){
          const allowed=['attachmentId','idempotencyKey'];
          if(Object.keys(body).some(k=>!allowed.includes(k))||typeof body.attachmentId!=='string'||typeof body.idempotencyKey!=='string')return fail(400,'invalid_document_attachment_payload');
          const result=await dealDocumentRegisterRepository.linkAttachment(principal,dealId,itemId,body.attachmentId,body.idempotencyKey);
          return json(result.duplicate?200:201,result);
        }
        return fail(404,'not_found');
      }
      const dealDetailMatch = path.match(/^\/api\/crm\/deals\/([^/]+)$/);
      if (dealDetailMatch) {
        if (!UUID.test(dealDetailMatch[1])) return fail(400, 'invalid_resource_id');
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!dealScopeRepository || typeof dealScopeRepository.getDealById !== 'function') return fail(404, 'not_found');
        const item = await dealScopeRepository.getDealById(principal, dealDetailMatch[1]);
        if (!item) return fail(404, 'not_found');
        return json(200, { item });
      }
      const dealLifecycleMatch = path.match(/^\/api\/crm\/deals\/([^/]+)\/lifecycle$/);
      if (dealLifecycleMatch) {
        if (!UUID.test(dealLifecycleMatch[1])) return fail(400, 'invalid_resource_id');
        if (!dealLifecycleRepository) return fail(404, 'not_found');
        if (method === 'GET') {
          const keys=[...url.searchParams.keys()];
          if(keys.some(key=>!['sinceDays','limit'].includes(key))||new Set(keys).size!==keys.length)return fail(400,'invalid_query');
          const rawSince=url.searchParams.get('sinceDays'),rawLimit=url.searchParams.get('limit');
          const sinceDays=rawSince===null?null:Number(rawSince),limit=rawLimit===null?500:Number(rawLimit);
          if((sinceDays!==null&&(!Number.isInteger(sinceDays)||sinceDays<1||sinceDays>3650))||!Number.isInteger(limit)||limit<1||limit>500)return fail(400,'invalid_query');
          const items = await dealLifecycleRepository.list(principal, dealLifecycleMatch[1], {sinceDays,limit});
          return json(200, { items });
        }
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        const allowed = ['idempotencyKey','toStatus','note','evidenceAttachmentId','signedAt'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.idempotencyKey !== 'string' || typeof body.toStatus !== 'string' ||
            (body.note != null && typeof body.note !== 'string')) return fail(400, 'invalid_lifecycle_payload');
        if (body.toStatus === 'contract_signed') {
          if ((body.evidenceAttachmentId != null && (typeof body.evidenceAttachmentId !== 'string' || !UUID.test(body.evidenceAttachmentId))) ||
              typeof body.signedAt !== 'string' ||
              !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(body.signedAt) ||
              Number.isNaN(Date.parse(body.signedAt))) return fail(400, 'invalid_contract_signed_confirmation');
        } else if (Object.hasOwn(body, 'evidenceAttachmentId') || Object.hasOwn(body, 'signedAt')) {
          return fail(400, 'unexpected_contract_signed_evidence');
        }
        const result = await dealLifecycleRepository.transition(principal, dealLifecycleMatch[1], {
          idempotencyKey: body.idempotencyKey, toStatus: body.toStatus, note: body.note,
          evidenceAttachmentId: body.evidenceAttachmentId, signedAt: body.signedAt
        });
        return json(result.duplicate ? 200 : 201, { item: result.event, duplicate: result.duplicate });
      }
      const recontactTaskMatch = path.match(/^\/api\/crm\/calendar\/events\/([0-9a-f-]{36})\/recontact-task$/i);
      if (recontactTaskMatch) {
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (!crmRepository || typeof crmRepository.createBuyerNoShowRecontactTask !== 'function') return fail(404, 'not_found');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'agent') return fail(403, 'forbidden');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = await verifyMutationRequest(request, principal) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        let actionAllowed = false;
        try {
          actionAllowed = typeof authorizeAction === 'function' &&
            await authorizeAction(principal, 'calendar.event.recontact_task.create', {
              resourceType: 'calendar_event', resourceId: recontactTaskMatch[1]
            }) === true;
        } catch {}
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowed = ['idempotencyKey','dueAt','description','priority'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.idempotencyKey !== 'string' || !body.idempotencyKey.trim() ||
            body.idempotencyKey.length > 200 ||
            typeof body.dueAt !== 'string' ||
            (body.description != null && typeof body.description !== 'string') ||
            (body.priority != null && typeof body.priority !== 'string')) {
          return fail(400, 'invalid_recontact_task_payload');
        }
        const result = await crmRepository.createBuyerNoShowRecontactTask({
          calendarEventId: recontactTaskMatch[1],
          actorId: principal.userId,
          idempotencyKey: body.idempotencyKey,
          dueAt: body.dueAt,
          description: body.description,
          priority: body.priority
        });
        return json(result.duplicate ? 200 : 201, { item: result });
      }

      const propertyFeedbackMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/calendar-events\/([^/]+)\/properties\/([^/]+)\/feedback$/);
      if (propertyFeedbackMatch) {
        const [, leadId, eventId, propertyId] = propertyFeedbackMatch;
        if (![leadId,eventId,propertyId].every(value => UUID.test(value))) return fail(400, 'invalid_resource_id');
        if (!showingFeedbackRepository) return fail(404, 'not_found');
        if (method !== 'POST') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        if (typeof authorizeAction !== 'function') return fail(403, 'action_permission_not_configured');
        let actionAllowed = false;
        try {
          actionAllowed = (await authorizeAction(principal, 'interaction.record_and_followup', {
            resourceType: 'lead', resourceId: leadId
          })) === true;
        } catch { actionAllowed = false; }
        if (!actionAllowed) return fail(403, 'forbidden');
        const body = request?.body;
        const allowed = ['reaction','notes','idempotencyKey','correctionReason'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.reaction !== 'string' || typeof body.idempotencyKey !== 'string' ||
            (body.notes != null && typeof body.notes !== 'string') ||
            (body.correctionReason != null && typeof body.correctionReason !== 'string')) {
          return fail(400, 'invalid_property_feedback_payload');
        }
        const item = await showingFeedbackRepository.record(principal, leadId, eventId, propertyId, body);
        return json(item.duplicate ? 200 : 201, { item });
      }
      const propertyFeedbackListMatch = path.match(/^\/api\/crm\/calendar\/events\/([^/]+)\/property-feedback$/);
      if (propertyFeedbackListMatch) {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (url.search) return fail(400, 'invalid_query');
        if (!showingFeedbackRepository) return fail(404, 'not_found');
        if (!UUID.test(propertyFeedbackListMatch[1])) return fail(400, 'invalid_resource_id');
        return json(200, await showingFeedbackRepository.list(principal, propertyFeedbackListMatch[1]));
      }
      const interactionMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/interactions$/);
      if (interactionMatch) {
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
        const allowedBodyKeys = ['idempotencyKey', 'channel', 'direction', 'occurredAt', 'outcome', 'notes', 'nextTask', 'calendarEventId'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowedBodyKeys.includes(key)) ||
            typeof body.idempotencyKey !== 'string' || !body.idempotencyKey.trim() ||
            body.idempotencyKey.length > 200 ||
            typeof body.channel !== 'string' || typeof body.direction !== 'string' ||
            typeof body.occurredAt !== 'string' ||
            (body.calendarEventId != null && (typeof body.calendarEventId !== 'string' || !UUID.test(body.calendarEventId))) ||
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
        let contactId = null;
        if (!body.calendarEventId) {
          const lead = await leadRepository.getAssignedLead(principal, interactionMatch[1]);
          if (!lead) return fail(404, 'not_found');
          if (typeof lead.contact_id !== 'string' || !UUID.test(lead.contact_id)) {
            throw new Error('assigned_lead_contact_contract_invalid');
          }
          contactId = lead.contact_id;
        } else if (!['interested','considering','not_interested','wants_another_showing'].includes(body.outcome)) {
          return fail(400, 'invalid_showing_reaction');
        }

        const result = await crmRepository.recordInteractionAndCreateTask({
          contactId,
          calendarEventId: body.calendarEventId,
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
      const leadMatch = path.match(/^\/api\/crm\/leads\/([^/]+)$/);
      if (leadMatch && method === 'GET') {
        if (!UUID.test(leadMatch[1])) return fail(400, 'invalid_resource_id');
        const readAction = principal.role === 'manager' ? 'lead.read.agency' : principal.role === 'agent' ? 'lead.read.assigned' : null;
        let readAllowed = false;
        try { readAllowed = Boolean(readAction) && typeof authorizeAction === 'function' && await authorizeAction(principal, readAction) === true; }
        catch { readAllowed = false; }
        if (!readAllowed) return fail(403, 'forbidden');
        const item = principal.role === 'manager'
          ? await leadRepository.getLeadForManager(principal, leadMatch[1])
          : await leadRepository.getAssignedLead(principal, leadMatch[1]);
        return item ? json(200, { item }) : fail(404, 'not_found');
      }
      const leadDetailsMatch = path.match(/^\/api\/crm\/leads\/([^/]+)\/details$/);
      if (leadDetailsMatch) {
        if (method !== 'PATCH') return fail(405, 'method_not_allowed');
        if (!UUID.test(leadDetailsMatch[1])) return fail(400, 'invalid_resource_id');
        if (url.search) return fail(400, 'invalid_query');
        if (principal.role !== 'manager') return fail(403, 'forbidden');
        if (!leadDetailsCommandRepository || typeof leadDetailsCommandRepository.updateLeadDetails !== 'function') return fail(404, 'not_found');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let mutationAllowed = false;
        try { mutationAllowed = (await verifyMutationRequest(request, principal)) === true; }
        catch (error) { if (error?.status === 503) throw error; mutationAllowed = false; }
        if (!mutationAllowed) return fail(403, 'mutation_request_rejected');
        const body = request?.body;
        const allowed = ['requestId', 'expectedVersion', 'changes'];
        const fields = ['source', 'channel', 'property', 'interestType', 'interest', 'nextAction'];
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            Object.keys(body).some(key => !allowed.includes(key)) ||
            typeof body.requestId !== 'string' || !body.requestId.trim() || body.requestId.length > 200 ||
            !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 1 ||
            !body.changes || typeof body.changes !== 'object' || Array.isArray(body.changes) ||
            Object.keys(body.changes).some(key => !fields.includes(key)) ||
            Object.keys(body.changes).length === 0 ||
            Object.values(body.changes).some(value => typeof value !== 'string')) return fail(400, 'invalid_lead_details_payload');
        let updateAllowed = false;
        try { updateAllowed = typeof authorizeAction === 'function' && await authorizeAction(principal, 'lead.update.details') === true; }
        catch { updateAllowed = false; }
        if (!updateAllowed) return fail(403, 'forbidden');
        const result = await leadDetailsCommandRepository.updateLeadDetails(principal, leadDetailsMatch[1], body);
        return json(200, { item: result.item, duplicate: result.duplicate });
      }
      if (path === '/api/crm/search') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!globalSearchRepository) return fail(404, 'not_found');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['q','limit'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        const query = url.searchParams.get('q');
        const limitRaw = url.searchParams.get('limit');
        const limit = limitRaw === null ? 50 : (/^\d{1,2}$/.test(limitRaw) ? Number(limitRaw) : NaN);
        if (!query || !Number.isInteger(limit) || limit < 1 || limit > 60) return fail(400, 'invalid_query');
        const items = await globalSearchRepository.search(principal, query, { limit });
        return json(200, { items, query: query.trim(), limit });
      }
      if (path === '/api/crm/calendar/events' && method === 'POST') {
        if (!calendarEventRepository) return fail(404, 'not_found');
        if (url.search) return fail(400, 'invalid_query');
        if (typeof verifyMutationRequest !== 'function') return fail(403, 'mutation_protection_not_configured');
        let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!allowed)return fail(403,'mutation_request_rejected');
        let actionAllowed=false;try{actionAllowed=typeof authorizeAction==='function'&&await authorizeAction(principal,'calendar.event.create')===true;}catch{}
        if(!actionAllowed)return fail(403,'forbidden');
        const body=request?.body;
        const allowed=['leadId','startsAt','endsAt','title','description','location','attendeeIds','requestId','eventPurpose','responsibleAgentId','propertyIds'];
        if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!allowed.includes(k))||
           typeof body.leadId!=='string'||typeof body.title!=='string'||typeof body.startsAt!=='string'||typeof body.endsAt!=='string'||
           (body.eventPurpose!=null&&!['meeting','showing'].includes(body.eventPurpose))||
           (body.responsibleAgentId!=null&&typeof body.responsibleAgentId!=='string'))return fail(400,'invalid_calendar_event_payload');
        const item=await calendarEventRepository.create(principal,body);return json(item?.duplicate?200:201,{item});
      }
      const calendarEventMatch=path.match(/^\/api\/crm\/calendar\/events\/([0-9a-f-]{36})$/i);
      if(calendarEventMatch&&method==='PATCH'){
        if(!calendarEventRepository)return fail(404,'not_found');
        if(url.search)return fail(400,'invalid_query');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!allowed)return fail(403,'mutation_request_rejected');
        let actionAllowed=false;try{actionAllowed=typeof authorizeAction==='function'&&await authorizeAction(principal,'calendar.event.update',{resourceType:'calendar_event',resourceId:calendarEventMatch[1]})===true;}catch{}
        if(!actionAllowed)return fail(403,'forbidden');
        const patchBody=request?.body;
        if(patchBody?.responsibleAgentId!=null){
          let assignAllowed=false;try{assignAllowed=typeof authorizeAction==='function'&&await authorizeAction(principal,'calendar.event.assign',{resourceType:'calendar_event',resourceId:calendarEventMatch[1]})===true;}catch{}
          if(!assignAllowed)return fail(403,'forbidden');
        }
        if(patchBody?.status==='completed'||patchBody?.status==='cancelled'){
          const action=patchBody.status==='completed'?'calendar.event.complete':'calendar.event.cancel';
          let transitionAllowed=false;try{transitionAllowed=typeof authorizeAction==='function'&&await authorizeAction(principal,action,{resourceType:'calendar_event',resourceId:calendarEventMatch[1]})===true;}catch{}
          if(!transitionAllowed)return fail(403,'forbidden');
        }
        const item=await calendarEventRepository.update(principal,calendarEventMatch[1],patchBody);return json(200,{item});
      }
      const attendanceMatch=path.match(new RegExp('^/api/crm/calendar/events/([0-9a-f-]{36})/attendance$','i'));
      if(attendanceMatch&&method==='POST'){
        if(!calendarEventRepository||typeof calendarEventRepository.recordAttendance!=='function')return fail(404,'not_found');
        if(url.search)return fail(400,'invalid_query');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let mutationAllowed=false;try{mutationAllowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!mutationAllowed)return fail(403,'mutation_request_rejected');
        let actionAllowed=false;try{actionAllowed=typeof authorizeAction==='function'&&await authorizeAction(principal,'calendar.event.attendance.record',{resourceType:'calendar_event',resourceId:attendanceMatch[1]})===true;}catch{}
        if(!actionAllowed)return fail(403,'forbidden');
        if(principal.role==='manager'){
          let correctionAllowed=false;try{correctionAllowed=typeof authorizeAction==='function'&&await authorizeAction(principal,'calendar.event.attendance.correct',{resourceType:'calendar_event',resourceId:attendanceMatch[1]})===true;}catch{}
          if(!correctionAllowed)return fail(403,'forbidden');
        }
        const item=await calendarEventRepository.recordAttendance(principal,attendanceMatch[1],request?.body);
        return json(200,{item});
      }
      const calendarResponseMatch=path.match(new RegExp('^/api/crm/calendar/events/([0-9a-f-]{36})/response$','i'));
      if(calendarResponseMatch&&method==='POST'){
        if(!calendarEventRepository||typeof calendarEventRepository.respond!=='function')return fail(404,'not_found');
        if(url.search)return fail(400,'invalid_query');
        if(typeof verifyMutationRequest!=='function')return fail(403,'mutation_protection_not_configured');
        let allowed=false;try{allowed=await verifyMutationRequest(request,principal)===true;}catch(error){if(error?.status===503)throw error;}
        if(!allowed)return fail(403,'mutation_request_rejected');
        let actionAllowed=false;try{actionAllowed=typeof authorizeAction==='function'&&await authorizeAction(principal,'calendar.event.respond',{resourceType:'calendar_event',resourceId:calendarResponseMatch[1]})===true;}catch{}
        if(!actionAllowed)return fail(403,'forbidden');
        const item=await calendarEventRepository.respond(principal,calendarResponseMatch[1],request?.body);
        return json(200,{item});
      }
      if (path === '/api/crm/calendar') {
        if (method !== 'GET') return fail(405, 'method_not_allowed');
        if (!calendarRepository) return fail(404, 'not_found');
        const keys = [...url.searchParams.keys()];
        if (keys.some(key => !['from','to','assigneeId','limit','cursor'].includes(key)) || new Set(keys).size !== keys.length) return fail(400, 'invalid_query');
        const from=url.searchParams.get('from'),to=url.searchParams.get('to'),assigneeId=url.searchParams.get('assigneeId')||null;
        const limitRaw=url.searchParams.get('limit');
        const limit=limitRaw===null?100:parseLimit(limitRaw);
        if(!from||!to||(assigneeId&&!UUID.test(assigneeId))||!Number.isInteger(limit)||limit<1||limit>200)return fail(400,'invalid_query');
        if(principal.role==='agent'&&assigneeId)return fail(403,'forbidden');
        const scope={from,to,assigneeId};
        const after=decodeCalendarCursor(url.searchParams.get('cursor'),scope);
        if(after===undefined)return fail(400,'invalid_cursor');
        const tasks=await calendarRepository.listCalendarTasks(principal,{from,to,assigneeId,limit:limit+1,after});
        const start=from+'T00:00:00.000Z',end=new Date(Date.parse(to+'T00:00:00.000Z')+86400000).toISOString();
        const events=calendarEventRepository?await calendarEventRepository.list(principal,{from:start,to:end,assigneeId,limit:limit+1,after}):[];
        const compare=(a,b)=>{
          const at=new Date(a.starts_at||a.due_at).getTime(),bt=new Date(b.starts_at||b.due_at).getTime();
          return at-bt||String(a.event_type).localeCompare(String(b.event_type))||String(a.id).localeCompare(String(b.id));
        };
        const merged=[...tasks,...events].sort(compare);
        const hasMore=merged.length>limit;
        const items=merged.slice(0,limit);
        const last=items[items.length-1];
        const nextCursor=hasMore&&last?encodeCalendarCursor({startsAt:new Date(last.starts_at||last.due_at).toISOString(),eventType:last.event_type,id:last.id},scope):null;
        return json(200,{items,from,to,limit,nextCursor,hasMore,truncated:hasMore});
      }
      if (path === '/api/crm/tasks' && method === 'GET') {
        let readAllowed = false;
        try { readAllowed = principal.role === 'agent' && typeof authorizeAction === 'function' && await authorizeAction(principal, 'task.read.visible') === true; }
        catch { readAllowed = false; }
        if (!readAllowed) return fail(403, 'forbidden');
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
        let readAllowed = false;
        try { readAllowed = principal.role === 'agent' && typeof authorizeAction === 'function' && await authorizeAction(principal, 'task.read.visible', { resourceType: 'task', resourceId: taskMatch[1] }) === true; }
        catch { readAllowed = false; }
        if (!readAllowed) return fail(403, 'forbidden');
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
      if (error?.status === 404) return fail(404, 'not_found');
      if (error?.status === 400) return fail(400, error.message || 'invalid_request');
      if (error?.status === 400) return fail(400, error.message || 'invalid_request');
      if (error?.code === 'KEY_FINANCE_VALIDATION_ERROR') return fail(400, 'invalid_finance_request');
      if (error?.status === 422) return fail(422, error.message || 'invalid_custom_field');
      if (error?.status === 409) return fail(409, error.message || 'conflict');
      if (error?.code === '23505' && error?.constraint === 'key_interactions_one_event_reaction_uq') return fail(409, 'showing_reaction_already_recorded');
      if (error?.code === '23505') return fail(409, 'custom_field_key_conflict');
      if (error?.code === 'KEY_MANUAL_LEAD_VALIDATION_ERROR') return fail(400, 'invalid_lead_payload');
      if (error?.code === 'KEY_LEAD_DETAILS_VALIDATION_ERROR') return fail(422, error.message || 'invalid_lead_details');
      if (error?.code === 'KEY_CRM_VALIDATION_ERROR') return fail(400, 'invalid_crm_command');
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
export function createAuthenticatedCrmHttpHandler({ resolveSession, loadUser, leadRepository, taskRepository, contactRepository = null, crmRepository = null, timelineRepository = null, dealScopeRepository = null, leadRelationsRepository = null, assignmentRuntime = null, manualLeadRepository = null, leadDetailsCommandRepository = null, employeeDirectoryRepository = null, objectFieldMetadataRepository = null, objectRelationMetadataRepository = null, recordRelationRepository = null, crmSavedViewRepository = null, calendarRepository = null, calendarEventRepository = null, globalSearchRepository = null, salesAnalyticsRepository = null, authorizeAction = null, verifyMutationRequest = null }) {
  const resolvePrincipal = createPrincipalResolver({ resolveSession, loadUser });
  return createCrmHttpHandler({ resolvePrincipal, leadRepository, taskRepository, contactRepository, crmRepository, timelineRepository, dealScopeRepository, leadRelationsRepository, assignmentRuntime, manualLeadRepository, leadDetailsCommandRepository, employeeDirectoryRepository, objectFieldMetadataRepository, objectRelationMetadataRepository, recordRelationRepository, crmSavedViewRepository, calendarRepository, calendarEventRepository, globalSearchRepository, salesAnalyticsRepository, authorizeAction, verifyMutationRequest });
}
