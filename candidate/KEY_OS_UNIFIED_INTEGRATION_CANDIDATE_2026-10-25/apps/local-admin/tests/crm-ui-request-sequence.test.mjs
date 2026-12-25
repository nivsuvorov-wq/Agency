import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');
const proxySource = await readFile(resolve(here, '../src/event-core-auth-proxy.mjs'), 'utf8');

function sourceFunction(name, nextName) {
  const start = appSource.indexOf('async function ' + name + '(');
  const end = nextName
    ? appSource.indexOf('\n' + nextName, start)
    : appSource.indexOf('\nfunction renderCrmSalesAnalyticsPanel', start);
  assert.notEqual(start, -1, name + ' loader must exist');
  assert.notEqual(end, -1, name + ' boundary must exist');
  return appSource.slice(start, end);
}

test('custom lead-value loader ignores stale responses and invalidates pending work when inputs disappear', () => {
  const loader = sourceFunction('loadCustomLeadValues', 'async function loadObjectMetadata');
  assert.match(loader, /requestSequence = \+\+crmCustomLeadValuesRequestSequence/);
  assert.match(loader, /if \(requestSequence !== crmCustomLeadValuesRequestSequence\) return/);
  assert.match(loader, /if \(requestSequence === crmCustomLeadValuesRequestSequence\) crmState\.metadata\.valuesError/);
  assert.match(loader, /if \(requestSequence === crmCustomLeadValuesRequestSequence\) crmState\.metadata\.valuesLoading = false/);
  assert.match(loader, /if \(!crmState\.metadata\.loaded \|\| !crmState\.leads\.length\)[\s\S]*?crmState\.metadata\.valuesLoading = false/);
  assert.match(loader, /filter\(item => item\.recordId === crmState\.selectedLeadId\)/);
});

test('sales analytics loader only commits the latest response for the active sales workspace', () => {
  const loader = sourceFunction('loadCrmSalesAnalytics');
  assert.match(loader, /requestSequence=\+\+crmSalesAnalyticsRequestSequence/);
  assert.match(loader, /const from=.*to=/);
  assert.match(loader, /new URLSearchParams\(\{from,to,compare:'previous'\}\)/);
  assert.match(loader, /requestSequence!==crmSalesAnalyticsRequestSequence\|\|crmState\.workspaceTab!=='analytics'\|\|crmState\.analyticsTab!=='sales'/);
  assert.match(loader, /if\(requestSequence===crmSalesAnalyticsRequestSequence&&crmState\.workspaceTab==='analytics'&&crmState\.analyticsTab==='sales'\)state\.error/);
  assert.match(loader, /if\(requestSequence===crmSalesAnalyticsRequestSequence\)[\s\S]*?state\.loading=false/);
});

test('KPI loader commits only the latest period response for the active sales analytics tab', () => {
  const loader = sourceFunction('loadCrmKpi', 'function renderCrmKpi');
  assert.match(loader, /requestSequence=\+\+crmKpiRequestSequence/);
  assert.match(loader, /periodMonth=s\.periodMonth/);
  assert.match(loader, /new URLSearchParams\(\{periodMonth\}\)/);
  assert.match(loader, /requestSequence!==crmKpiRequestSequence\|\|s\.periodMonth!==periodMonth\|\|crmState\.workspaceTab!=='analytics'\|\|crmState\.analyticsTab!=='sales'/);
  assert.match(loader, /if\(requestSequence===crmKpiRequestSequence&&s\.periodMonth===periodMonth&&crmState\.workspaceTab==='analytics'&&crmState\.analyticsTab==='sales'\)s\.error/);
  assert.match(loader, /if\(requestSequence===crmKpiRequestSequence\)[\s\S]*?s\.loading=false/);
});

test('deal document-register loader ignores stale responses and errors after deal selection changes', () => {
  const loader = sourceFunction('loadCrmDealDocumentItems', 'async function loadCrmDealDocumentItemDetail');
  assert.match(loader, /requestSequence=\+\+crmDealDocumentItemsRequestSequence/);
  assert.match(loader, /requestSequence!==crmDealDocumentItemsRequestSequence\|\|state\.selectedId!==dealId/);
  assert.match(loader, /if\(requestSequence===crmDealDocumentItemsRequestSequence&&state\.selectedId===dealId\)state\.documentItemsError/);
  assert.match(loader, /if\(requestSequence===crmDealDocumentItemsRequestSequence\)[\s\S]*?state\.documentItemsLoading=false/);
});

test('attachment review queue loader commits only the latest request while its workspace is active', () => {
  const loader = sourceFunction('loadCrmAttachmentReviewQueue', 'function renderCrmWorkspace');
  assert.match(loader, /requestSequence=\+\+crmAttachmentReviewQueueRequestSequence/);
  assert.match(loader, /requestSequence!==crmAttachmentReviewQueueRequestSequence\|\|crmState\.workspaceTab!=='documents'/);
  assert.match(loader, /if\(requestSequence===crmAttachmentReviewQueueRequestSequence&&crmState\.workspaceTab==='documents'\)review\.error/);
  assert.match(loader, /if\(requestSequence===crmAttachmentReviewQueueRequestSequence\)[\s\S]*?review\.loading = false/);
});

test('attachment list loader ignores out-of-order refreshes and detached record state', () => {
  const loader = sourceFunction('loadCrmRecordAttachments', 'let crmDealDocumentItemsRequestSequence=0;');
  assert.match(loader, /requestSequence=\+\+crmRecordAttachmentsRequestSequence/);
  assert.match(loader, /crmState\.recordAttachments===attachments/);
  assert.match(loader, /crmState\.recordBrowser\.objectKey==='deals'/);
  assert.match(loader, /crmState\.recordBrowser\.selectedId===parentId/);
  assert.match(loader, /crmState\.workspaceTab==='objects'/);
  assert.match(loader, /recordLoadSequence===crmObjectRecordLoadSequence/);
  assert.match(loader, /if\(isCurrentLoad\(\)\)attachments\.error/);
  assert.match(loader, /if\(requestSequence===crmRecordAttachmentsRequestSequence&&crmState\.recordAttachments===attachments\)/);
});

test('document item detail loader ignores stale item refreshes and results from a previous record view', () => {
  const loader = sourceFunction('loadCrmDealDocumentItemDetail', 'async function loadCrmObjectRecord');
  assert.match(loader, /crmDealDocumentDetailRequestSequences=new Map\(\)/);
  assert.match(loader, /crmDealDocumentDetailRequestSequences\.get\(itemId\)/);
  assert.match(loader, /state\.objectKey==='deals'&&state\.selectedId===dealId&&crmState\.workspaceTab==='objects'/);
  assert.match(loader, /recordLoadSequence===crmObjectRecordLoadSequence/);
  assert.match(loader, /catch\(error\)\{if\(isCurrentLoad\(\)\)toast/);
});

test('document list loader also invalidates work when the active record changes object or workspace', () => {
  const loader = sourceFunction('loadCrmDealDocumentItems', 'async function loadCrmDealDocumentItemDetail');
  assert.match(loader, /state\.objectKey==='deals'&&state\.selectedId===dealId&&crmState\.workspaceTab==='objects'/);
  assert.match(loader, /recordLoadSequence===crmObjectRecordLoadSequence/);
});

test('object metadata refresh ignores stale responses and errors from an earlier request', () => {
  const loader = sourceFunction('loadObjectMetadata', 'let crmSalesAnalyticsRequestSequence=0;');
  assert.match(loader, /requestSequence=\+\+crmObjectMetadataRequestSequence/);
  assert.match(loader, /if\(requestSequence!==crmObjectMetadataRequestSequence\)return/);
  assert.match(loader, /if\(requestSequence===crmObjectMetadataRequestSequence\)crmState\.metadata\.error/);
  assert.match(loader, /if\(requestSequence===crmObjectMetadataRequestSequence\)[\s\S]*?crmState\.metadata\.loading = false/);
});

test('leaving CRM record and object workspaces invalidates their in-flight list and detail reads', () => {
  const start = appSource.indexOf('function invalidateCrmWorkspaceReadRequests(nextSection)');
  const end = appSource.indexOf('\nfunction restoreCrmSectionUrlState', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const invalidation = appSource.slice(start, end);
  assert.match(invalidation, /workspaceTab==='records'&&nextSection!=='records'[\s\S]*?crmLeadListLoadSequence\+=1;[\s\S]*?crmTimelineRequestSequence\+=1/);
  assert.match(invalidation, /workspaceTab==='objects'&&nextSection!=='objects'[\s\S]*?crmObjectRecordsLoadSequence\+=1;[\s\S]*?crmObjectRecordLoadSequence\+=1/);
});

test('record widget refresh converts rejected data-source loads into an error state', () => {
  const loader = sourceFunction('refreshKeyOsRecordWidget', 'let crmRelatedLeadOpenSequence');
  assert.match(loader, /try\s*\{\s*const result=await keyOsWidgetDataSources\.load/);
  assert.match(loader, /catch\(error\)/);
  assert.match(loader, /if\(!isCurrent\(\)\)return/);
  assert.match(loader, /state\.widgetStates\[widgetKey\]=\{status:'error',message:error\?\.message/);
  assert.match(loader, /if\(source==='lifecycle'\)state\.lifecycleLoading=false/);
  assert.match(loader, /renderCrmWorkspace\(\)/);
});

test('switching record clears previous deal documents and attachments before the next record request resolves', () => {
  const loader = sourceFunction('loadCrmObjectRecord', 'async function refreshKeyOsRecordWidget');
  assert.match(loader, /state\.objectKey=objectKey;state\.selectedId=recordId;state\.detail=null/);
  assert.match(loader, /state\.documentItems=\[\];state\.documentItemsLoading=false;state\.documentItemsError='';state\.documentDetails=\{\}/);
  assert.match(loader, /crmState\.recordAttachments=\{parentId:'',items:\[\],loading:false,uploading:false,error:''\}/);
  assert.ok(loader.indexOf('state.documentItems=[]') < loader.indexOf("crmRequest('/api/crm/records/'"));
  assert.ok(loader.indexOf("crmState.recordAttachments={") < loader.indexOf("crmRequest('/api/crm/records/'"));
});

test('lead list pagination commits only for the same workspace, grouping and saved view', () => {
  const loader = sourceFunction('loadCrmLeads', 'let crmWorkspaceAuthRequested');
  assert.match(loader, /workspaceAtStart=crmState\.workspaceTab/);
  assert.match(loader, /crmState\.workspaceTab===workspaceAtStart/);
  assert.match(loader, /crmState\.leadGroupBy===groupBy/);
  assert.match(loader, /crmState\.serverViewActive\?String\(crmState\.selectedSavedViewId\|\|''\)===requestedViewId/);
  assert.match(loader, /const offset=append\?crmState\.leadOffset\+50:0/);
  assert.match(loader, /if\(!isCurrentLoad\(\)\)return/);
  assert.match(loader, /catch\(error\)\{if\(isCurrentLoad\(\)\)throw error;\}/);
});

test('object metadata fallback does not overwrite the next object after a stale metadata failure', () => {
  const loader = sourceFunction('loadCrmObjectRecords', 'let crmRecordAttachmentsRequestSequence=0;');
  assert.match(loader, /const metadata=await crmRequest\('\/api\/crm\/metadata\/objects'\);if\(!isCurrentLoad\(\)\)return/);
  assert.match(loader, /catch\{if\(isCurrentLoad\(\)\)state\.customFields=\[\];\}/);
});

test('workspace bootstrap does not restore stale object history after the user navigates away or changes records', () => {
  const loader = sourceFunction('loadCrmWorkspace', "window.addEventListener('keyos:authenticated'");
  const objectLoad = loader.indexOf('await loadCrmObjectRecords(requestedObjectState.objectKey');
  const routeGuard = loader.indexOf('const currentObjectRoute=readCrmObjectUrlState()', objectLoad);
  const historyRestore = loader.indexOf('restoreCrmObjectWorkspaceState(crmState.recordBrowser,historyObjectState)', routeGuard);
  const recordLoad = loader.indexOf('await loadCrmObjectRecord(requestedObjectState.objectKey', historyRestore);
  assert.ok(objectLoad >= 0 && routeGuard > objectLoad && historyRestore > routeGuard && recordLoad > historyRestore);
  const guard = loader.slice(routeGuard, historyRestore);
  assert.match(guard, /crmState\.workspaceTab!=='objects'/);
  assert.match(guard, /crmState\.recordBrowser\.objectKey!==requestedObjectState\.objectKey/);
  assert.match(guard, /currentObjectRoute\.objectKey!==requestedObjectState\.objectKey/);
  assert.match(guard, /currentObjectRoute\.recordId!==requestedObjectState\.recordId/);
  assert.match(guard, /return;/);
});

test('related-object navigation stops after a newer object load or record selection', () => {
  const loader = sourceFunction('loadCrmObjectRecords', 'let crmRecordAttachmentsRequestSequence=0;');
  assert.match(loader, /return \{loadSequence,selectedId:state\.selectedId\}/);
  const opener = sourceFunction('openCrmRelatedObject', 'function renderCrmDealAttachmentsPanel');
  assert.match(opener, /const openSequence=\+\+crmRelatedObjectOpenSequence/);
  assert.match(opener, /const collection=await loadCrmObjectRecords\(objectKey\)/);
  assert.match(opener, /openSequence!==crmRelatedObjectOpenSequence/);
  assert.match(opener, /collection\.loadSequence!==crmObjectRecordsLoadSequence/);
  assert.match(opener, /crmState\.workspaceTab!=='objects'/);
  assert.match(opener, /crmState\.recordBrowser\.objectKey!==objectKey/);
  assert.match(opener, /crmState\.recordBrowser\.selectedId!==collection\.selectedId/);
  assert.ok(opener.indexOf('loadCrmObjectRecord(objectKey,recordId)') > opener.indexOf('crmState.recordBrowser.selectedId!==collection.selectedId'));
});

test('popstate object restoration stops when a newer route supersedes its collection request', () => {
  const handler = sourceFunction('window.addEventListener(\'popstate\'', 'document.addEventListener(\'click\'');
  assert.match(handler, /const currentRoute=readCrmUrlState\(\)/);
  assert.match(handler, /collection\.loadSequence!==crmObjectRecordsLoadSequence/);
  assert.match(handler, /currentRoute\.workspace!=='objects'/);
  assert.match(handler, /currentRoute\.objectKey!==route\.objectKey/);
  assert.match(handler, /currentRoute\.recordId!==route\.recordId/);
  assert.match(handler, /crmState\.recordBrowser\.selectedId!==collection\.selectedId/);
  assert.match(handler, /const restoredRoute=readCrmUrlState\(\)/);
  assert.match(handler, /if\(collection\.loadSequence!==crmObjectRecordsLoadSequence/);
  assert.match(handler, /if\(crmState\.workspaceTab==='objects'&&crmState\.recordBrowser\.objectKey===route\.objectKey/);
});

test('object collection loader does not publish an error after its object or workspace becomes stale', () => {
  const loader = sourceFunction('loadCrmObjectRecords', 'let crmRecordAttachmentsRequestSequence=0;');
  assert.match(loader, /const isCurrentLoad=\(\)=>loadSequence===crmObjectRecordsLoadSequence&&state\.objectKey===objectKey&&crmState\.workspaceTab==='objects'/);
  assert.match(loader, /catch\(error\)\{if\(isCurrentLoad\(\)\)state\.error=error\.message;\}/);
  assert.match(loader, /finally\{if\(isCurrentLoad\(\)\)\{state\.loading=false/);
});

test('saved lead-view refresh ignores stale user-context responses and loading cleanup', () => {
  const loader = sourceFunction('loadSavedLeadViews', 'function snapshotCrmLeadWorkspaceState');
  assert.match(loader, /requestSequence=\+\+crmSavedLeadViewsRequestSequence/);
  assert.match(loader, /String\(crmState\.user\?\.id\|\|''\)===userId/);
  assert.match(loader, /if\(!isCurrentLoad\(\)\)return/);
  assert.match(loader, /if\(isCurrentLoad\(\)\)\{crmState\.savedViewsLoading = false/);
  assert.match(loader, /const defaults=await crmRequest/);
});

test('leaving lead workspace invalidates all record-scoped list, timeline, relation, matching and calendar reads', () => {
  const start = appSource.indexOf('function invalidateCrmWorkspaceReadRequests(nextSection)');
  const end = appSource.indexOf('\nfunction restoreCrmSectionUrlState', start);
  const invalidation = appSource.slice(start, end);
  assert.match(invalidation, /crmTimelineRequestSequence\+=1;crmState\.timeline\.loading=false/);
  assert.match(invalidation, /crmRelationsRequestSequence\+=1;crmState\.relations\.loading=false/);
  assert.match(invalidation, /buyerMatchingRequestSequence\+=1;crmState\.buyerMatching\.loading=false/);
  assert.match(invalidation, /crmState\.calendar\.requestSequence\+=1;crmState\.calendar\.loading=false/);
});

test('finance pagination suppresses stale errors after leaving the finance workspace', () => {
  const loader = sourceFunction('loadMoreCrmFinance', 'let crmMarketingAnalyticsRequestSequence');
  assert.match(loader, /state\.requestSequence===overviewSequence&&state\.pagination\?\.\[collection\]===page&&crmState\.workspaceTab==='finance'\)toast/);
  assert.match(loader, /if\(state\.pagination\?\.\[collection\]===page\)\{[\s\S]*?page\.loading=false/);
  assert.match(loader, /if\(crmState\.workspaceTab==='finance'\)renderCrmWorkspace\(\)/);
});

test('closing the showing edit modal invalidates its pending property-picker response', () => {
  const closeStart = appSource.indexOf('function closeShowingEditModal()');
  const closeEnd = appSource.indexOf('\\n}', closeStart) + 2;
  assert.ok(closeStart >= 0 && closeEnd > closeStart);
  const close = appSource.slice(closeStart, closeEnd);
  assert.match(close, /picker\\.sequence\\+=1/);
  assert.match(close, /picker\\.loading=false/);
  const loader = sourceFunction('loadPropertyPicker', 'function localDateTimeValue');
  assert.match(loader, /const sequence=\\+\\+picker\\.sequence/);
  assert.match(loader, /if\\(sequence!==picker\\.sequence\\)return/);
  assert.match(loader, /finally\\{if\\(sequence===picker\\.sequence\\)\\{picker\\.loading=false/);
});

test('leaving calendar view invalidates its pending collection read', () => {
  const handler = appSource.slice(appSource.indexOf("const viewButton = event.target.closest('[data-crm-view]')"), appSource.indexOf("if (event.target.closest('[data-crm-save-view]')", appSource.indexOf("const viewButton = event.target.closest('[data-crm-view]')")));
  assert.match(handler, /crmState\.leadView !== 'calendar'[\s\S]*?crmState\.calendar\.requestSequence \+= 1; crmState\.calendar\.loading = false/);
  assert.match(handler, /crmState\.leadView === 'calendar'\) loadCrmCalendar\(\)/);
});


test('finance evidence detail commits only the latest request and all refresh paths reuse its guard', () => {
  const helperStart = appSource.indexOf('async function loadCrmDealFinanceEvidence(dealId');
  const helperEnd = appSource.indexOf("\ndocument.addEventListener('click',async event=>", helperStart);
  assert.notEqual(helperStart, -1);
  assert.ok(helperEnd > helperStart);
  const helper = appSource.slice(helperStart, helperEnd);
  assert.match(helper, /requestSequence=\+\+crmDealFinanceEvidenceRequestSequence/);
  assert.match(helper, /requestSequence===crmDealFinanceEvidenceRequestSequence&&state\.selectedDealFinanceId===dealId&&crmState\.workspaceTab==='finance'/);
  assert.match(helper, /catch\(error\)\{if\(isCurrentLoad\(\)\)state\.dealFinanceError/);
  assert.match(helper, /finally\{if\(isCurrentLoad\(\)\)\{state\.dealFinanceLoading=false;renderCrmWorkspace\(\);\}\}/);
  const handlerStart = appSource.indexOf("const loadEvidence=event.target.closest('[data-finance-evidence-load]')");
  const handlerEnd = appSource.indexOf("\n});", handlerStart) + 4;
  const handler = appSource.slice(handlerStart, handlerEnd);
  assert.match(handler, /await loadCrmDealFinanceEvidence\(dealId,\{select:true\}\)/);
  assert.equal((appSource.match(/await loadCrmDealFinanceEvidence\(dealId\);/g)||[]).length, 2);
  assert.doesNotMatch(appSource, /const response=await crmRequest\('\/api\/crm\/finance\/deals\/'\+encodeURIComponent\(dealId\)\);\s*crmState\.finance\.dealFinance=response\.item\|\|null/);
});


test('related-lead navigation ignores responses after the originating record or workspace context changes', () => {
  const loader = sourceFunction('openCrmRelatedLead', 'async function openCrmRelatedObject');
  assert.match(loader, /requestSequence=\+\+crmRelatedLeadOpenSequence/);
  assert.match(loader, /workspaceAtStart=crmState\.workspaceTab/);
  assert.match(loader, /recordIdAtStart=crmState\.recordBrowser\.selectedId/);
  assert.match(loader, /selectedLeadAtStart=crmState\.selectedLeadId/);
  assert.match(loader, /recordTabAtStart=crmState\.recordTab,leadViewAtStart=crmState\.leadView/);
  assert.match(loader, /if\(!isCurrentLoad\(\)\)return/);
  assert.match(loader, /catch\(error\)\{if\(isCurrentLoad\(\)\)toast/);
});


test('finance writes are serialized and overview refresh cannot clear an active mutation', () => {
  const beginStart = appSource.indexOf('function beginCrmFinanceWrite(form)');
  const beginEnd = appSource.indexOf('function endCrmFinanceWrite(form)', beginStart);
  const endStart = beginEnd;
  const endEnd = appSource.indexOf("document.addEventListener('submit'", endStart);
  const begin = appSource.slice(beginStart, beginEnd);
  const end = appSource.slice(endStart, endEnd);
  const overview = sourceFunction('loadCrmFinanceOverview', 'async function loadMoreCrmFinance');
  assert.notEqual(beginStart, -1);
  assert.ok(beginEnd > beginStart);
  assert.ok(endEnd > endStart);
  assert.match(begin, /state\.activeWrites>0\|\|form\.dataset\.financeSubmitting==='true'/);
  assert.match(begin, /state\.activeWrites=1;state\.saving=true/);
  assert.match(begin, /document\.querySelectorAll\(/);
  assert.match(begin, /\[data-finance-range\],\[data-finance-refresh\]/);
  assert.match(begin, /\[data-finance-evidence-deal\],\[data-finance-evidence-load\]/);
  assert.match(begin, /control\.disabled=true/);
  assert.match(end, /control\.disabled=control\.matches\('\[data-finance-evidence-load\]'\)&&state\.dealFinanceLoading/);
  assert.match(end, /state\.activeWrites=Math\.max\(0,\(state\.activeWrites\|\|0\)-1\);state\.saving=state\.activeWrites>0/);
  assert.match(end, /submit\.disabled=false/);
  assert.match(end, /button\.disabled=state\.loading/);
  assert.doesNotMatch(end, /renderCrmWorkspace/);
  assert.doesNotMatch(overview, /state\.saving=false/);
  assert.ok(appSource.includes('data-finance-range="30"')&&appSource.includes("(state.saving||state.loading?'disabled':'')"));
  assert.ok(appSource.includes('data-finance-refresh')&&appSource.includes("(state.loading||state.saving?'disabled':'')"));
  for (const [form, marker] of [
    ['commissionForm', "const receiptForm=event.target.closest"],
    ['receiptForm', "const reconcileForm=event.target.closest"],
    ['reconcileForm', "const allocationForm=event.target.closest"],
    ['allocationForm', "const payoutForm=event.target.closest"],
    ['payoutForm', "const payoutReversalForm=event.target.closest"],
    ['payoutReversalForm', "const evidenceAddForm=event.target.closest"],
    ['evidenceAddForm', "const evidenceRevokeForm=event.target.closest"],
    ['evidenceRevokeForm', "const expenseForm=event.target.closest"],
    ['expenseForm', "const expensePaymentForm=event.target.closest"],
    ['expensePaymentForm', "const spendForm=event.target.closest"]
  ]) {
    const start = appSource.indexOf(`const ${form}=event.target.closest`);
    const finish = appSource.indexOf(marker, start);
    const branch = appSource.slice(start, finish);
    assert.ok(branch.includes(`beginCrmFinanceWrite(${form}))return;`));
    assert.ok(branch.includes(`finally{endCrmFinanceWrite(${form});}return;`));
  }
  assert.match(overview, /state\.loading=false;renderCrmWorkspace\(\)/);
  assert.doesNotMatch(overview, /state\.loading=false;state\.saving=false/);
});


test('finance overview never mixes stale projections into a partially successful refresh', () => {
  const loader = sourceFunction('loadCrmFinanceOverview', 'async function loadMoreCrmFinance');
  const renderStart = appSource.indexOf('function renderCrmFinancePanel()');
  const renderEnd = appSource.indexOf('\nasync function createBuyerNoShowRecontactTask', renderStart);
  const render = appSource.slice(renderStart, renderEnd);
  assert.notEqual(renderStart, -1);
  assert.ok(renderEnd > renderStart);
  assert.match(loader, /state\.loadedSections=\{\};state\.truncation=\{\};state\.report=null;state\.deals=\[\];state\.unreconciled=\[\];state\.expenses=\[\];state\.compensation=\[\];state\.compensationPayouts=\[\];state\.compensationSummary=\[\];state\.compensationTotals=\[\]/);
  assert.match(loader, /if\(result\.status==='rejected'\)\{state\.partialErrors\[key\]=[\s\S]*?return;\}const value=result\.value;const valid=/);
  assert.match(loader, /if\(!valid\)\{state\.partialErrors\[key\]=label\+': некорректный формат ответа';return;\}state\.loadedSections\[key\]=true/);
  assert.doesNotMatch(loader, /Отображаются последние успешно загруженные данные/);
  assert.match(loader, /const pages=state\.pagination;for\(const \[key,limit\] of Object\.entries\([\s\S]*?pages\[key\]=\{offset:0,limit,hasMore:false,loading:false\};renderCrmWorkspace\(\)/);
  assert.match(render, /hasFinanceData=Object\.values\(state\.loadedSections\|\|\{\}\)\.some\(Boolean\)/);
  assert.match(render, /Неуспешные наборы не отображаются, чтобы не смешивать данные разных загрузок/);
  assert.match(render, /Очередь сверки не загружена/);
  assert.match(render, /Реестр расходов не загружен/);
  assert.match(render, /Реестр вознаграждений не загружен/);
  assert.match(render, /История выплат не загружена/);
  assert.match(render, /Сводка движений не загружена/);
  assert.match(render, /Помесячная ведомость не загружена/);
  assert.match(render, /Список сделок не загружен/);
  assert.match(render, /compensationUnavailable=!!state\.partialErrors\?\.compensation/);
  assert.match(render, /!dealsUnavailable&&!compensationUnavailable&&allocationDeals\.length/);
  assert.match(render, /Новое распределение временно недоступно/);
  assert.match(render, /dealsUnavailable\?'disabled':''/);
});


test('finance mutation success remains distinct from follow-up projection refresh failure', () => {
  const helper = sourceFunction('refreshCrmFinanceAfterMutation', 'async function loadMoreCrmFinance');
  const start = appSource.indexOf("const commissionForm=event.target.closest('[data-finance-commission-form]')");
  const end = appSource.indexOf("const spendForm=event.target.closest('[data-marketing-spend-form]')", start);
  const handlers = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(helper, /if\(crmState\.workspaceTab!=='finance'\)return true/);
  assert.match(helper, /await loadCrmDealFinanceEvidence\(dealId\)/);
  assert.match(helper, /await loadCrmFinanceOverview\(state\.rangeDays\)/);
  assert.match(helper, /if\(state\.error\)failures\.push\('финансовый обзор:'/);
  assert.match(helper, /Object\.values\(state\.partialErrors\|\|\{\}\)/);
  assert.match(helper, /Операция сохранена, но обновление данных не завершилось/);
  assert.match(helper, /не отправляйте операцию повторно/);
  assert.equal((handlers.match(/refreshCrmFinanceAfterMutation\(/g) || []).length, 10);
  assert.doesNotMatch(handlers, /await loadCrmFinanceOverview\(/);
  assert.doesNotMatch(handlers, /await loadCrmDealFinanceEvidence\(/);
  for (const form of ['commissionForm','receiptForm','reconcileForm','allocationForm','payoutForm','payoutReversalForm','evidenceAddForm','evidenceRevokeForm','expenseForm','expensePaymentForm']) {
    const branchStart = handlers.indexOf('const '+form+'=');
    assert.ok(branchStart >= 0, form+' handler exists');
    const next = handlers.indexOf('\n  const ', branchStart + 10);
    const branch = handlers.slice(branchStart, next < 0 ? handlers.length : next);
    assert.ok(branch.includes('refreshCrmFinanceAfterMutation('), form+' refresh is isolated');
    assert.match(branch, new RegExp('finally\\{endCrmFinanceWrite\\('+form+'\\);\\}return;'));
  }
});


test('finance write lock preserves period and evidence-deal context during in-flight mutations', () => {
  const start = appSource.indexOf("const commissionForm=event.target.closest('[data-finance-commission-form]')");
  const end = appSource.indexOf("const spendForm=event.target.closest('[data-marketing-spend-form]')", start);
  const handlers = appSource.slice(start, end);
  const evidenceStart = appSource.indexOf("const evidenceDealOptions=state.deals.map");
  const evidenceEnd = appSource.indexOf("const commissionForm=", evidenceStart);
  const evidencePanel = appSource.slice(evidenceStart, evidenceEnd);
  const clickStart = appSource.indexOf("const financeMore=event.target.closest('[data-finance-load-more]')");
  const clickEnd = appSource.indexOf("const analyticsKind=", clickStart);
  const financeClicks = appSource.slice(clickStart, clickEnd);
  const loadEvidenceStart = appSource.lastIndexOf("document.addEventListener('click',async event=>", appSource.indexOf("const loadEvidence=event.target.closest"));
  const loadEvidenceEnd = appSource.indexOf("\n});", loadEvidenceStart);
  const evidenceClick = appSource.slice(loadEvidenceStart, loadEvidenceEnd);
  assert.ok(start >= 0 && end > start);
  assert.match(evidencePanel, /data-finance-evidence-deal '\+\(state\.saving\?'disabled':''\)/);
  assert.match(evidencePanel, /state\.dealFinanceLoading\|\|state\.saving/);
  assert.match(financeClicks, /if\(crmState\.finance\.saving\)return;loadCrmFinanceOverview\(Number\(financeRange\.dataset\.financeRange\)\)/);
  assert.match(financeClicks, /if\(crmState\.finance\.saving\)return;loadCrmFinanceOverview\(\)/);
  assert.match(financeClicks, /if\(crmState\.finance\.saving\)return;loadMoreCrmFinance/);
  assert.match(evidenceClick, /if\(crmState\.finance\.saving\)return/);
  for (const [form, message] of [['evidenceAddForm','Новое доказательство добавлено'],['evidenceRevokeForm','Отзыв доказательства зафиксирован']]) {
    const branchStart = handlers.indexOf('const '+form+'=');
    const branchEnd = handlers.indexOf('\n  const ', branchStart + 10);
    const branch = handlers.slice(branchStart, branchEnd < 0 ? handlers.length : branchEnd);
    assert.match(branch, /const dealId=crmState\.finance\.selectedDealFinanceId/);
    assert.ok(branch.indexOf('const dealId=crmState.finance.selectedDealFinanceId') < branch.indexOf("await crmRequest("));
    assert.ok(branch.indexOf(message) < branch.indexOf('refreshCrmFinanceAfterMutation({dealId})'));
    assert.doesNotMatch(branch, /const dealId=crmState\.finance\.selectedDealFinanceId;[\s\S]*?const dealId=crmState\.finance\.selectedDealFinanceId/);
  }
});

test('manager assignment controls remain available through the approved Event Core assignment route', () => {
  const rendererStart = appSource.indexOf('function renderCrmWorkspace() {');
  const rendererEnd = appSource.indexOf('function ', rendererStart + 10);
  const renderer = appSource.slice(rendererStart, rendererEnd);
  assert.ok(rendererStart >= 0 && rendererEnd > rendererStart);
  assert.match(renderer, /const assignment = manager/);
  assert.match(renderer, /data-crm-assign=/);
  assert.match(renderer, /data-crm-reassign=/);
  const handlerStart = appSource.indexOf("const select = event.target.closest('[data-crm-assign]')");
  const handlerEnd = appSource.indexOf("document.addEventListener('submit', async event => {\n  const form = event.target;", handlerStart);
  const handler = appSource.slice(handlerStart, handlerEnd);
  assert.match(handler, /\/api\/crm\/leads\/.*\/assignment/);
  assert.match(handler, /expectedCurrentAssigneeId: null/);
  assert.ok(proxySource.includes("CRM_UUID + ')/assignment"));
  assert.ok(proxySource.includes("methods: new Set(['GET', 'POST'])"));
});

test('manual lead creation retains the same idempotency key across retries and rotates after success', () => {
  const start = appSource.indexOf("if (createForm.id !== 'crmCreateLeadForm') return;");
  const end = appSource.indexOf("document.addEventListener('submit', async event => {", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /createForm\.dataset\.requestId \|\| \(createForm\.dataset\.requestId = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{[\s\S]*?requestId,/);
  assert.ok(handler.indexOf('delete createForm.dataset.requestId') > handler.indexOf("await crmRequest('/api/crm/leads'"));
});

test('lead detail update retains its idempotency key across ambiguous retries', () => {
  const start = appSource.indexOf("if (detailsForm.id !== 'crmLeadDetailsForm') return;");
  const end = appSource.indexOf("document.addEventListener('submit', async event => {", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /detailsForm\.dataset\.requestId \|\| \(detailsForm\.dataset\.requestId = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{[\s\S]*?requestId,/);
  assert.ok(handler.indexOf('delete detailsForm.dataset.requestId') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
});

test('lead interaction form retains its idempotency key across ambiguous retries', () => {
  const start = appSource.indexOf("if (form.id !== 'crmInteractionForm') return;");
  const handler = appSource.slice(start);
  assert.ok(start >= 0);
  assert.match(handler, /form\.dataset\.idempotencyKey \|\| \(form\.dataset\.idempotencyKey = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{ idempotencyKey,/);
  assert.ok(handler.indexOf('delete form.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
});

test('lead interaction retries preserve the original occurredAt with the idempotency key', () => {
  const start = appSource.indexOf("if (form.id !== 'crmInteractionForm') return;");
  const handler = appSource.slice(start);
  assert.ok(start >= 0);
  assert.match(handler, /form\.dataset\.occurredAt \|\| \(form\.dataset\.occurredAt = new Date\(\)\.toISOString\(\)\)/);
  assert.match(handler, /body: \{ idempotencyKey,[\s\S]*?occurredAt,/);
  assert.ok(handler.indexOf('delete form.dataset.occurredAt') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
  const editHandlers = appSource.slice(0, start);
  assert.match(editHandlers, /delete form\.dataset\.occurredAt/);
});

test('deal document attachment linking retains its idempotency key across retries', () => {
  const start = appSource.indexOf("const linkForm=event.target.closest('form[data-deal-document-link]')");
  const end = appSource.indexOf("\ndocument.addEventListener('click',async event=>{", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /linkForm\.dataset\.idempotencyKey\|\|\(linkForm\.dataset\.idempotencyKey=crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body:\{attachmentId,idempotencyKey\}/);
  assert.ok(handler.indexOf('delete linkForm.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/deals/'"));
});

test('deal document status transition retains its idempotency key across retries', () => {
  const start = appSource.indexOf("const action=event.target.closest('[data-deal-document-transition]')");
  const end = appSource.indexOf("\n});", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /action\.dataset\.idempotencyKey\|\|\(action\.dataset\.idempotencyKey=crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body:\{toStatus,expectedVersion:Number\(action\.dataset\.version\),idempotencyKey\}/);
  assert.ok(handler.indexOf('delete action.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/deals/'"));
});

test('calendar create and update commands retain keys across identical retries', () => {
  assert.match(appSource, /const crmCommandRetryKeys = new WeakMap\(\)/);
  assert.match(appSource, /async function crmCommandRequestId\(element, payload, scope\)/);
  assert.match(appSource, /previous\?\.fingerprint === fingerprint/);
  assert.match(appSource, /window\.crypto\?\.subtle/);
  assert.match(appSource, /window\.sessionStorage\.getItem\(storageKey\)/);
  assert.match(appSource, /window\.sessionStorage\.setItem\(storageKey, requestId\)/);
  assert.match(appSource, /await crmCommandRequestId\(calendarForm,command,'calendar-create'\)/);
  assert.match(appSource, /await crmCommandRequestId\(form,command,'calendar-update:'\+item\.id\)/);
  assert.match(appSource, /await crmCommandRequestId\(completeShowingButton,command,'calendar-update:'\+eventId\)/);
  assert.match(appSource, /await crmCommandRequestId\(responseButton,command,'calendar-response:'\+eventId\)/);
  assert.match(appSource, /await crmCommandRequestId\(attendanceButton,command,'calendar-attendance:'\+eventId\)/);
  assert.match(appSource, /crmClearCommandRequestId\(responseButton\)/);
  assert.match(appSource, /crmClearCommandRequestId\(attendanceButton\)/);
  assert.match(appSource, /await crmCommandRequestId\(editCalendarEvent,command,'calendar-update:'\+item\.id\)/);
  assert.match(appSource, /crmClearCommandRequestId\(calendarForm\)/);
  assert.match(appSource, /crmClearCommandRequestId\(form\)/);
  const createStart = appSource.indexOf("const calendarForm=event.target.closest('form[data-crm-calendar-create]')");
  const createEnd = appSource.indexOf("const engineForm=event.target.closest('form[data-workflow-engine-create]')", createStart);
  const createHandler = appSource.slice(createStart, createEnd);
  assert.ok(createStart >= 0 && createEnd > createStart);
  assert.ok(createHandler.indexOf('crmClearCommandRequestId(calendarForm)') > createHandler.indexOf("await crmRequest('/api/crm/calendar/events'"));
});


test('saved object-view completion cannot overwrite a newer object route or view selection', () => {
  const saver = sourceFunction('saveCrmObjectView', 'function snapshotCrmObjectWorkspaceState');
  assert.match(appSource, /let crmObjectViewSaveSequence=0/);
  assert.match(saver, /selectedViewIdAtStart=state\.selectedViewId/);
  assert.match(saver, /const saveSequence=\+\+crmObjectViewSaveSequence/);
  assert.match(saver, /const isCurrentSave=\(\)=>saveSequence===crmObjectViewSaveSequence&&crmState\.workspaceTab==='objects'&&state\.objectKey===key/);
  assert.ok(saver.indexOf('if(!isCurrentSave())return;') > saver.indexOf('await crmRequest('));
  assert.match(saver, /if\(state\.selectedViewId===selectedViewIdAtStart\)\{/);
  assert.match(saver, /if\(isCurrentSave\(\)\)toast\(error\.message,'error'\)/);
});


test('widget config save ignores stale responses and errors after record navigation', () => {
  const start = appSource.indexOf(`const saveWidgetConfig=event.target.closest('[data-widget-action="save-config"]');`);
  const end = appSource.indexOf(`const reloadWidgetConfig=`, start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.widgetConfigSaveSequences\[instanceId\]=saveSequence/);
  assert.match(handler, /crmState\.workspaceTab==='objects'&&state\.objectKey===objectKey&&state\.selectedId===recordId/);
  assert.ok(handler.indexOf('if(!isCurrentSave())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /if\(!isCurrentSave\(\)\)return;[\s\S]*?widget_config_version_conflict/);
  assert.match(handler, /if\(!isCurrentSave\(\)\)return;[\s\S]*?state\.error='Не удалось сохранить настройки виджета:/);
});


test('widget config reload ignores stale responses after record navigation or a newer reload', () => {
  const start = appSource.indexOf(`const reloadWidgetConfig=event.target.closest('[data-widget-action="reload-config"]');`);
  const end = appSource.indexOf(`const widgetRefresh=event.target.closest`, start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.widgetConfigLoadSequences\[instanceId\]=loadSequence/);
  assert.match(handler, /crmState\.workspaceTab==='objects'&&state\.objectKey===objectKey&&state\.selectedId===recordId&&state\.widgetConfigLoadSequences\?\.\[instanceId\]===loadSequence/);
  assert.ok(handler.indexOf('if(!isCurrentLoad())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /catch\(error\)\{if\(isCurrentLoad\(\)\)toast\(error\.message,'error'\);\}/);
  assert.match(handler, /finally\{if\(isCurrentLoad\(\)\)reloadWidgetConfig\.disabled=false;\}/);
});


test('page-layout reload ignores stale route, draft edits, and newer requests', () => {
  const start = appSource.indexOf("else if(action==='reload-latest')");
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey/);
  assert.match(handler, /draftAtStart=JSON\.stringify\(state\.pageLayoutDraft\)/);
  assert.match(handler, /state\.pageLayoutRequestSequence===sequence&&JSON\.stringify\(state\.pageLayoutDraft\)===draftAtStart/);
  assert.ok(handler.indexOf('if(!isCurrent())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /catch\(error\)\{if\(isCurrent\(\)\)toast\(error\.message,'error'\);\}/);
});

test('page-layout save cannot apply stale results or discard edits made while saving', () => {
  const start = appSource.indexOf("else if(action==='save')", appSource.indexOf("const pageLayoutControl="));
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /state\.pageLayoutRequestSequence===sequence/);
  assert.match(handler, /const draftSnapshot=JSON\.stringify\(state\.pageLayoutDraft\)/);
  assert.ok(handler.indexOf('if(!isCurrent())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /if\(JSON\.stringify\(state\.pageLayoutDraft\)===draftSnapshot\)\{/);
  assert.match(handler, /catch\(error\)\{if\(!isCurrent\(\)\)return;/);
  assert.match(handler, /page_layout_version_conflict/);
});


test('failed deal record loading clears the lifecycle loading indicator', () => {
  const start = appSource.indexOf('async function loadCrmObjectRecord(');
  const end = appSource.indexOf('\\nasync function ', start + 20);
  const loader = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(loader, /state\.lifecycleLoading=objectKey==='deals'/);
  assert.match(loader, /catch\(error\)\{if\(!isCurrentLoad\(\)\)return;state\.error=error\.message;state\.detail=null;state\.lifecycleLoading=false;\}/);
  assert.ok(loader.indexOf('state.lifecycleLoading=false;') > loader.indexOf('catch(error)'));
});


test('record loader rejects a successful response without a record item', () => {
  const loader = sourceFunction('loadCrmObjectRecord', 'async function loadCrmRecordAttachments');
  assert.match(loader, /const response=await crmRequest\([^;]+;if\(!isCurrentLoad\(\)\)return;/);
  assert.match(loader, /if\(!response\?\.item\|\|typeof response\.item!=='object'\)throw new Error\('Запись не найдена или недоступна\.'\);/);
  assert.match(loader, /state\.detail=response\.item;/);
  assert.match(loader, /catch\(error\)\{if\(!isCurrentLoad\(\)\)return;state\.error=error\.message;state\.detail=null;state\.lifecycleLoading=false;\}/);
});


test('workspace bootstrap stops when a newer browser route supersedes an awaited load', () => {
  const bootstrap = sourceFunction('loadCrmWorkspace', "window.addEventListener('keyos:authenticated'");
  assert.ok(bootstrap.includes('let bootstrapRoute = window.location.href'));
  assert.ok(bootstrap.includes('const isCurrentBootstrap = () => window.location.href === bootstrapRoute'));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf("await crmRequest('/api/crm/me')"));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf('await loadSavedLeadViews()'));
  assert.ok(bootstrap.includes('bootstrapRoute = window.location.href'));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf("await loadCrmLeads(crmState.serverViewActive ? crmState.selectedSavedViewId : '')"));
  assert.ok(bootstrap.includes('catch (error) {\n    if (!isCurrentBootstrap()) return;'));
  assert.ok(bootstrap.includes('catch {\n          if (!isCurrentBootstrap()) return;'));
  assert.ok((bootstrap.match(/if \(!isCurrentBootstrap\(\)\) return;/g) || []).length >= 10);
});


test('page-layout persistence is enabled only through its versioned and record-scoped save handler', () => {
  const gateStart = appSource.indexOf('const CRM_UNAPPROVED_WRITE_GATES = Object.freeze([');
  const gateEnd = appSource.indexOf('function crmUnavailableWriteTarget', gateStart);
  const gates = appSource.slice(gateStart, gateEnd);
  const start = appSource.indexOf("else if(action==='save')", appSource.indexOf("const pageLayoutControl="));
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(gateStart >= 0 && gateEnd > gateStart);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(gates, /data-page-layout-action="save"/);
  assert.match(handler, /if\(state\.pageLayoutSaving\)/);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.selectedId===recordId&&state\.pageLayoutRequestSequence===sequence/);
  assert.match(handler, /expectedVersion:state\.pageLayoutVersion/);
  assert.match(handler, /finally\{if\(state\.pageLayoutRequestSequence===sequence\)\{state\.pageLayoutSaving=false/);
});


test('finance movement history preserves date and active filters across initial load and pagination', () => {
  assert.match(appSource, /movements:\s*\[\],\s*movementFilters:\s*\{\s*type:'',\s*direction:'',\s*currency:'',\s*status:''\s*\}/);
  assert.match(appSource, /function crmFinanceMovementHistoryUrl\(state, limit, offset\)/);
  assert.match(appSource, /if\s*\(typeof value === 'string' && value\.trim\(\)\) params\.set\(key, value\.trim\(\)\)/);
  assert.match(appSource, /crmRequest\(crmFinanceMovementHistoryUrl\(state,100,0\)\)/);
  assert.match(appSource, /collection==='movements'\?crmFinanceMovementHistoryUrl\(state,page\.limit,offset\)/);
  assert.match(appSource, /key==='currency'&&value&&!\/\^\[A-Z\]\{3\}\$\//);
  assert.match(appSource, /state\.movementFilters\[key\]=value;loadCrmFinanceOverview\(state\.rangeDays\)/);
  assert.match(appSource, /if\(collection==='movements'\)state\.movements=\[\.\.\.state\.movements,\.\.\.\(value\.items\|\|\[\]\)\]/);
});


test('finance workspace displays evidence-backed account balances separately from pending and unallocated movements', () => {
  assert.match(appSource, /accountBalances:\s*null/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/accounts\/balances'\)/);
  assert.match(appSource, /key==='balances'\?Array\.isArray\(value\?\.accounts\)&&Array\.isArray\(value\?\.unallocated\)/);
  assert.match(appSource, /confirmedBalance/);
  assert.match(appSource, /Остатки по счетам/);
  assert.match(appSource, /unallocatedBalanceRows/);
  assert.match(appSource, /Несверенные поступления и расходы показаны отдельно и не меняют остаток/);
  assert.match(appSource, /esc\(x\.confirmedBalance\)/);
});


test('finance manager workspace can open accounts and submit paired internal transfers idempotently', () => {
  assert.match(appSource, /data-finance-account-form/);
  assert.match(appSource, /data-finance-transfer-form/);
  assert.match(appSource, /openingBalanceEvidenceRef/);
  assert.match(appSource, /name="sourceAccountRef"/);
  assert.match(appSource, /name="destinationAccountRef"/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/accounts'/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/transfers'/);
  assert.match(appSource, /delete accountForm\.dataset\.idempotencyKey/);
  assert.match(appSource, /data\.sourceAccountRef===data\.destinationAccountRef/);
});


test('showing editor does not focus a detached modal after a newer modal replaces it', () => {
  const opener = sourceFunction('openShowingEditModal', 'function selectPropertyPickerItem');
  assert.match(opener, /await loadPropertyPicker\('calendar-edit'\);[\s\S]*?if\(!backdrop\.isConnected\|\|document\.querySelector\('\[data-showing-edit-backdrop\]'\)!==backdrop\)return;[\s\S]*?backdrop\.querySelector\('\[data-property-picker-search="calendar-edit"\]'\)\?\.focus\(\)/);
});
)"));
  assert.ok(proxySource.includes("methods: new Set(['GET', 'POST'])"));
});

test('manual lead creation retains the same idempotency key across retries and rotates after success', () => {
  const start = appSource.indexOf("if (createForm.id !== 'crmCreateLeadForm') return;");
  const end = appSource.indexOf("document.addEventListener('submit', async event => {", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /createForm\.dataset\.requestId \|\| \(createForm\.dataset\.requestId = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{[\s\S]*?requestId,/);
  assert.ok(handler.indexOf('delete createForm.dataset.requestId') > handler.indexOf("await crmRequest('/api/crm/leads'"));
});

test('lead detail update retains its idempotency key across ambiguous retries', () => {
  const start = appSource.indexOf("if (detailsForm.id !== 'crmLeadDetailsForm') return;");
  const end = appSource.indexOf("document.addEventListener('submit', async event => {", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /detailsForm\.dataset\.requestId \|\| \(detailsForm\.dataset\.requestId = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{[\s\S]*?requestId,/);
  assert.ok(handler.indexOf('delete detailsForm.dataset.requestId') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
});

test('lead interaction form retains its idempotency key across ambiguous retries', () => {
  const start = appSource.indexOf("if (form.id !== 'crmInteractionForm') return;");
  const handler = appSource.slice(start);
  assert.ok(start >= 0);
  assert.match(handler, /form\.dataset\.idempotencyKey \|\| \(form\.dataset\.idempotencyKey = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{ idempotencyKey,/);
  assert.ok(handler.indexOf('delete form.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
});

test('lead interaction retries preserve the original occurredAt with the idempotency key', () => {
  const start = appSource.indexOf("if (form.id !== 'crmInteractionForm') return;");
  const handler = appSource.slice(start);
  assert.ok(start >= 0);
  assert.match(handler, /form\.dataset\.occurredAt \|\| \(form\.dataset\.occurredAt = new Date\(\)\.toISOString\(\)\)/);
  assert.match(handler, /body: \{ idempotencyKey,[\s\S]*?occurredAt,/);
  assert.ok(handler.indexOf('delete form.dataset.occurredAt') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
  const editHandlers = appSource.slice(0, start);
  assert.match(editHandlers, /delete form\.dataset\.occurredAt/);
});

test('deal document attachment linking retains its idempotency key across retries', () => {
  const start = appSource.indexOf("const linkForm=event.target.closest('form[data-deal-document-link]')");
  const end = appSource.indexOf("\ndocument.addEventListener('click',async event=>{", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /linkForm\.dataset\.idempotencyKey\|\|\(linkForm\.dataset\.idempotencyKey=crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body:\{attachmentId,idempotencyKey\}/);
  assert.ok(handler.indexOf('delete linkForm.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/deals/'"));
});

test('deal document status transition retains its idempotency key across retries', () => {
  const start = appSource.indexOf("const action=event.target.closest('[data-deal-document-transition]')");
  const end = appSource.indexOf("\n});", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /action\.dataset\.idempotencyKey\|\|\(action\.dataset\.idempotencyKey=crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body:\{toStatus,expectedVersion:Number\(action\.dataset\.version\),idempotencyKey\}/);
  assert.ok(handler.indexOf('delete action.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/deals/'"));
});

test('calendar create and update commands retain keys across identical retries', () => {
  assert.match(appSource, /const crmCommandRetryKeys = new WeakMap\(\)/);
  assert.match(appSource, /async function crmCommandRequestId\(element, payload, scope\)/);
  assert.match(appSource, /previous\?\.fingerprint === fingerprint/);
  assert.match(appSource, /window\.crypto\?\.subtle/);
  assert.match(appSource, /window\.sessionStorage\.getItem\(storageKey\)/);
  assert.match(appSource, /window\.sessionStorage\.setItem\(storageKey, requestId\)/);
  assert.match(appSource, /await crmCommandRequestId\(calendarForm,command,'calendar-create'\)/);
  assert.match(appSource, /await crmCommandRequestId\(form,command,'calendar-update:'\+item\.id\)/);
  assert.match(appSource, /await crmCommandRequestId\(completeShowingButton,command,'calendar-update:'\+eventId\)/);
  assert.match(appSource, /await crmCommandRequestId\(responseButton,command,'calendar-response:'\+eventId\)/);
  assert.match(appSource, /await crmCommandRequestId\(attendanceButton,command,'calendar-attendance:'\+eventId\)/);
  assert.match(appSource, /crmClearCommandRequestId\(responseButton\)/);
  assert.match(appSource, /crmClearCommandRequestId\(attendanceButton\)/);
  assert.match(appSource, /await crmCommandRequestId\(editCalendarEvent,command,'calendar-update:'\+item\.id\)/);
  assert.match(appSource, /crmClearCommandRequestId\(calendarForm\)/);
  assert.match(appSource, /crmClearCommandRequestId\(form\)/);
  const createStart = appSource.indexOf("const calendarForm=event.target.closest('form[data-crm-calendar-create]')");
  const createEnd = appSource.indexOf("const engineForm=event.target.closest('form[data-workflow-engine-create]')", createStart);
  const createHandler = appSource.slice(createStart, createEnd);
  assert.ok(createStart >= 0 && createEnd > createStart);
  assert.ok(createHandler.indexOf('crmClearCommandRequestId(calendarForm)') > createHandler.indexOf("await crmRequest('/api/crm/calendar/events'"));
});


test('saved object-view completion cannot overwrite a newer object route or view selection', () => {
  const saver = sourceFunction('saveCrmObjectView', 'function snapshotCrmObjectWorkspaceState');
  assert.match(appSource, /let crmObjectViewSaveSequence=0/);
  assert.match(saver, /selectedViewIdAtStart=state\.selectedViewId/);
  assert.match(saver, /const saveSequence=\+\+crmObjectViewSaveSequence/);
  assert.match(saver, /const isCurrentSave=\(\)=>saveSequence===crmObjectViewSaveSequence&&crmState\.workspaceTab==='objects'&&state\.objectKey===key/);
  assert.ok(saver.indexOf('if(!isCurrentSave())return;') > saver.indexOf('await crmRequest('));
  assert.match(saver, /if\(state\.selectedViewId===selectedViewIdAtStart\)\{/);
  assert.match(saver, /if\(isCurrentSave\(\)\)toast\(error\.message,'error'\)/);
});


test('widget config save ignores stale responses and errors after record navigation', () => {
  const start = appSource.indexOf(`const saveWidgetConfig=event.target.closest('[data-widget-action="save-config"]');`);
  const end = appSource.indexOf(`const reloadWidgetConfig=`, start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.widgetConfigSaveSequences\[instanceId\]=saveSequence/);
  assert.match(handler, /crmState\.workspaceTab==='objects'&&state\.objectKey===objectKey&&state\.selectedId===recordId/);
  assert.ok(handler.indexOf('if(!isCurrentSave())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /if\(!isCurrentSave\(\)\)return;[\s\S]*?widget_config_version_conflict/);
  assert.match(handler, /if\(!isCurrentSave\(\)\)return;[\s\S]*?state\.error='Не удалось сохранить настройки виджета:/);
});


test('widget config reload ignores stale responses after record navigation or a newer reload', () => {
  const start = appSource.indexOf(`const reloadWidgetConfig=event.target.closest('[data-widget-action="reload-config"]');`);
  const end = appSource.indexOf(`const widgetRefresh=event.target.closest`, start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.widgetConfigLoadSequences\[instanceId\]=loadSequence/);
  assert.match(handler, /crmState\.workspaceTab==='objects'&&state\.objectKey===objectKey&&state\.selectedId===recordId&&state\.widgetConfigLoadSequences\?\.\[instanceId\]===loadSequence/);
  assert.ok(handler.indexOf('if(!isCurrentLoad())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /catch\(error\)\{if\(isCurrentLoad\(\)\)toast\(error\.message,'error'\);\}/);
  assert.match(handler, /finally\{if\(isCurrentLoad\(\)\)reloadWidgetConfig\.disabled=false;\}/);
});


test('page-layout reload ignores stale route, draft edits, and newer requests', () => {
  const start = appSource.indexOf("else if(action==='reload-latest')");
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey/);
  assert.match(handler, /draftAtStart=JSON\.stringify\(state\.pageLayoutDraft\)/);
  assert.match(handler, /state\.pageLayoutRequestSequence===sequence&&JSON\.stringify\(state\.pageLayoutDraft\)===draftAtStart/);
  assert.ok(handler.indexOf('if(!isCurrent())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /catch\(error\)\{if\(isCurrent\(\)\)toast\(error\.message,'error'\);\}/);
});

test('page-layout save cannot apply stale results or discard edits made while saving', () => {
  const start = appSource.indexOf("else if(action==='save')", appSource.indexOf("const pageLayoutControl="));
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /state\.pageLayoutRequestSequence===sequence/);
  assert.match(handler, /const draftSnapshot=JSON\.stringify\(state\.pageLayoutDraft\)/);
  assert.ok(handler.indexOf('if(!isCurrent())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /if\(JSON\.stringify\(state\.pageLayoutDraft\)===draftSnapshot\)\{/);
  assert.match(handler, /catch\(error\)\{if\(!isCurrent\(\)\)return;/);
  assert.match(handler, /page_layout_version_conflict/);
});


test('failed deal record loading clears the lifecycle loading indicator', () => {
  const start = appSource.indexOf('async function loadCrmObjectRecord(');
  const end = appSource.indexOf('\\nasync function ', start + 20);
  const loader = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(loader, /state\.lifecycleLoading=objectKey==='deals'/);
  assert.match(loader, /catch\(error\)\{if\(!isCurrentLoad\(\)\)return;state\.error=error\.message;state\.detail=null;state\.lifecycleLoading=false;\}/);
  assert.ok(loader.indexOf('state.lifecycleLoading=false;') > loader.indexOf('catch(error)'));
});


test('record loader rejects a successful response without a record item', () => {
  const loader = sourceFunction('loadCrmObjectRecord', 'async function loadCrmRecordAttachments');
  assert.match(loader, /const response=await crmRequest\([^;]+;if\(!isCurrentLoad\(\)\)return;/);
  assert.match(loader, /if\(!response\?\.item\|\|typeof response\.item!=='object'\)throw new Error\('Запись не найдена или недоступна\.'\);/);
  assert.match(loader, /state\.detail=response\.item;/);
  assert.match(loader, /catch\(error\)\{if\(!isCurrentLoad\(\)\)return;state\.error=error\.message;state\.detail=null;state\.lifecycleLoading=false;\}/);
});


test('workspace bootstrap stops when a newer browser route supersedes an awaited load', () => {
  const bootstrap = sourceFunction('loadCrmWorkspace', "window.addEventListener('keyos:authenticated'");
  assert.ok(bootstrap.includes('let bootstrapRoute = window.location.href'));
  assert.ok(bootstrap.includes('const isCurrentBootstrap = () => window.location.href === bootstrapRoute'));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf("await crmRequest('/api/crm/me')"));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf('await loadSavedLeadViews()'));
  assert.ok(bootstrap.includes('bootstrapRoute = window.location.href'));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf("await loadCrmLeads(crmState.serverViewActive ? crmState.selectedSavedViewId : '')"));
  assert.ok(bootstrap.includes('catch (error) {\n    if (!isCurrentBootstrap()) return;'));
  assert.ok(bootstrap.includes('catch {\n          if (!isCurrentBootstrap()) return;'));
  assert.ok((bootstrap.match(/if \(!isCurrentBootstrap\(\)\) return;/g) || []).length >= 10);
});


test('page-layout persistence is enabled only through its versioned and record-scoped save handler', () => {
  const gateStart = appSource.indexOf('const CRM_UNAPPROVED_WRITE_GATES = Object.freeze([');
  const gateEnd = appSource.indexOf('function crmUnavailableWriteTarget', gateStart);
  const gates = appSource.slice(gateStart, gateEnd);
  const start = appSource.indexOf("else if(action==='save')", appSource.indexOf("const pageLayoutControl="));
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(gateStart >= 0 && gateEnd > gateStart);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(gates, /data-page-layout-action="save"/);
  assert.match(handler, /if\(state\.pageLayoutSaving\)/);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.selectedId===recordId&&state\.pageLayoutRequestSequence===sequence/);
  assert.match(handler, /expectedVersion:state\.pageLayoutVersion/);
  assert.match(handler, /finally\{if\(state\.pageLayoutRequestSequence===sequence\)\{state\.pageLayoutSaving=false/);
});


test('finance movement history preserves date and active filters across initial load and pagination', () => {
  assert.match(appSource, /movements:\s*\[\],\s*movementFilters:\s*\{\s*type:'',\s*direction:'',\s*currency:'',\s*status:''\s*\}/);
  assert.match(appSource, /function crmFinanceMovementHistoryUrl\(state, limit, offset\)/);
  assert.match(appSource, /if\s*\(typeof value === 'string' && value\.trim\(\)\) params\.set\(key, value\.trim\(\)\)/);
  assert.match(appSource, /crmRequest\(crmFinanceMovementHistoryUrl\(state,100,0\)\)/);
  assert.match(appSource, /collection==='movements'\?crmFinanceMovementHistoryUrl\(state,page\.limit,offset\)/);
  assert.match(appSource, /key==='currency'&&value&&!\/\^\[A-Z\]\{3\}\$\//);
  assert.match(appSource, /state\.movementFilters\[key\]=value;loadCrmFinanceOverview\(state\.rangeDays\)/);
  assert.match(appSource, /if\(collection==='movements'\)state\.movements=\[\.\.\.state\.movements,\.\.\.\(value\.items\|\|\[\]\)\]/);
});


test('finance workspace displays evidence-backed account balances separately from pending and unallocated movements', () => {
  assert.match(appSource, /accountBalances:\s*null/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/accounts\/balances'\)/);
  assert.match(appSource, /key==='balances'\?Array\.isArray\(value\?\.accounts\)&&Array\.isArray\(value\?\.unallocated\)/);
  assert.match(appSource, /confirmedBalance/);
  assert.match(appSource, /Остатки по счетам/);
  assert.match(appSource, /unallocatedBalanceRows/);
  assert.match(appSource, /Несверенные поступления и расходы показаны отдельно и не меняют остаток/);
  assert.match(appSource, /esc\(x\.confirmedBalance\)/);
});


test('finance manager workspace can open accounts and submit paired internal transfers idempotently', () => {
  assert.match(appSource, /data-finance-account-form/);
  assert.match(appSource, /data-finance-transfer-form/);
  assert.match(appSource, /openingBalanceEvidenceRef/);
  assert.match(appSource, /name="sourceAccountRef"/);
  assert.match(appSource, /name="destinationAccountRef"/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/accounts'/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/transfers'/);
  assert.match(appSource, /delete accountForm\.dataset\.idempotencyKey/);
  assert.match(appSource, /data\.sourceAccountRef===data\.destinationAccountRef/);
});


test('showing editor does not focus a detached modal after a newer modal replaces it', () => {
  const opener = sourceFunction('openShowingEditModal', 'function selectPropertyPickerItem');
  assert.match(opener, /await loadPropertyPicker\('calendar-edit'\);[\s\S]*?if\(!backdrop\.isConnected\|\|document\.querySelector\('\[data-showing-edit-backdrop\]'\)!==backdrop\)return;[\s\S]*?backdrop\.querySelector\('\[data-property-picker-search="calendar-edit"\]'\)\?\.focus\(\)/);
});
));
  assert.ok(assignmentRoute);
  assert.match(assignmentRoute, /CRM_UUID/);
  assert.match(assignmentRoute, /GET/);
  assert.match(assignmentRoute, /POST/);
});

test('manual lead creation retains the same idempotency key across retries and rotates after success', () => {
  const start = appSource.indexOf("if (createForm.id !== 'crmCreateLeadForm') return;");
  const end = appSource.indexOf("document.addEventListener('submit', async event => {", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /createForm\.dataset\.requestId \|\| \(createForm\.dataset\.requestId = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{[\s\S]*?requestId,/);
  assert.ok(handler.indexOf('delete createForm.dataset.requestId') > handler.indexOf("await crmRequest('/api/crm/leads'"));
});

test('lead detail update retains its idempotency key across ambiguous retries', () => {
  const start = appSource.indexOf("if (detailsForm.id !== 'crmLeadDetailsForm') return;");
  const end = appSource.indexOf("document.addEventListener('submit', async event => {", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /detailsForm\.dataset\.requestId \|\| \(detailsForm\.dataset\.requestId = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{[\s\S]*?requestId,/);
  assert.ok(handler.indexOf('delete detailsForm.dataset.requestId') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
});

test('lead interaction form retains its idempotency key across ambiguous retries', () => {
  const start = appSource.indexOf("if (form.id !== 'crmInteractionForm') return;");
  const handler = appSource.slice(start);
  assert.ok(start >= 0);
  assert.match(handler, /form\.dataset\.idempotencyKey \|\| \(form\.dataset\.idempotencyKey = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{ idempotencyKey,/);
  assert.ok(handler.indexOf('delete form.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
});

test('lead interaction retries preserve the original occurredAt with the idempotency key', () => {
  const start = appSource.indexOf("if (form.id !== 'crmInteractionForm') return;");
  const handler = appSource.slice(start);
  assert.ok(start >= 0);
  assert.match(handler, /form\.dataset\.occurredAt \|\| \(form\.dataset\.occurredAt = new Date\(\)\.toISOString\(\)\)/);
  assert.match(handler, /body: \{ idempotencyKey,[\s\S]*?occurredAt,/);
  assert.ok(handler.indexOf('delete form.dataset.occurredAt') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
  const editHandlers = appSource.slice(0, start);
  assert.match(editHandlers, /delete form\.dataset\.occurredAt/);
});

test('deal document attachment linking retains its idempotency key across retries', () => {
  const start = appSource.indexOf("const linkForm=event.target.closest('form[data-deal-document-link]')");
  const end = appSource.indexOf("\ndocument.addEventListener('click',async event=>{", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /linkForm\.dataset\.idempotencyKey\|\|\(linkForm\.dataset\.idempotencyKey=crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body:\{attachmentId,idempotencyKey\}/);
  assert.ok(handler.indexOf('delete linkForm.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/deals/'"));
});

test('deal document status transition retains its idempotency key across retries', () => {
  const start = appSource.indexOf("const action=event.target.closest('[data-deal-document-transition]')");
  const end = appSource.indexOf("\n});", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /action\.dataset\.idempotencyKey\|\|\(action\.dataset\.idempotencyKey=crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body:\{toStatus,expectedVersion:Number\(action\.dataset\.version\),idempotencyKey\}/);
  assert.ok(handler.indexOf('delete action.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/deals/'"));
});

test('calendar create and update commands retain keys across identical retries', () => {
  assert.match(appSource, /const crmCommandRetryKeys = new WeakMap\(\)/);
  assert.match(appSource, /async function crmCommandRequestId\(element, payload, scope\)/);
  assert.match(appSource, /previous\?\.fingerprint === fingerprint/);
  assert.match(appSource, /window\.crypto\?\.subtle/);
  assert.match(appSource, /window\.sessionStorage\.getItem\(storageKey\)/);
  assert.match(appSource, /window\.sessionStorage\.setItem\(storageKey, requestId\)/);
  assert.match(appSource, /await crmCommandRequestId\(calendarForm,command,'calendar-create'\)/);
  assert.match(appSource, /await crmCommandRequestId\(form,command,'calendar-update:'\+item\.id\)/);
  assert.match(appSource, /await crmCommandRequestId\(completeShowingButton,command,'calendar-update:'\+eventId\)/);
  assert.match(appSource, /await crmCommandRequestId\(responseButton,command,'calendar-response:'\+eventId\)/);
  assert.match(appSource, /await crmCommandRequestId\(attendanceButton,command,'calendar-attendance:'\+eventId\)/);
  assert.match(appSource, /crmClearCommandRequestId\(responseButton\)/);
  assert.match(appSource, /crmClearCommandRequestId\(attendanceButton\)/);
  assert.match(appSource, /await crmCommandRequestId\(editCalendarEvent,command,'calendar-update:'\+item\.id\)/);
  assert.match(appSource, /crmClearCommandRequestId\(calendarForm\)/);
  assert.match(appSource, /crmClearCommandRequestId\(form\)/);
  const createStart = appSource.indexOf("const calendarForm=event.target.closest('form[data-crm-calendar-create]')");
  const createEnd = appSource.indexOf("const engineForm=event.target.closest('form[data-workflow-engine-create]')", createStart);
  const createHandler = appSource.slice(createStart, createEnd);
  assert.ok(createStart >= 0 && createEnd > createStart);
  assert.ok(createHandler.indexOf('crmClearCommandRequestId(calendarForm)') > createHandler.indexOf("await crmRequest('/api/crm/calendar/events'"));
});


test('saved object-view completion cannot overwrite a newer object route or view selection', () => {
  const saver = sourceFunction('saveCrmObjectView', 'function snapshotCrmObjectWorkspaceState');
  assert.match(appSource, /let crmObjectViewSaveSequence=0/);
  assert.match(saver, /selectedViewIdAtStart=state\.selectedViewId/);
  assert.match(saver, /const saveSequence=\+\+crmObjectViewSaveSequence/);
  assert.match(saver, /const isCurrentSave=\(\)=>saveSequence===crmObjectViewSaveSequence&&crmState\.workspaceTab==='objects'&&state\.objectKey===key/);
  assert.ok(saver.indexOf('if(!isCurrentSave())return;') > saver.indexOf('await crmRequest('));
  assert.match(saver, /if\(state\.selectedViewId===selectedViewIdAtStart\)\{/);
  assert.match(saver, /if\(isCurrentSave\(\)\)toast\(error\.message,'error'\)/);
});


test('widget config save ignores stale responses and errors after record navigation', () => {
  const start = appSource.indexOf(`const saveWidgetConfig=event.target.closest('[data-widget-action="save-config"]');`);
  const end = appSource.indexOf(`const reloadWidgetConfig=`, start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.widgetConfigSaveSequences\[instanceId\]=saveSequence/);
  assert.match(handler, /crmState\.workspaceTab==='objects'&&state\.objectKey===objectKey&&state\.selectedId===recordId/);
  assert.ok(handler.indexOf('if(!isCurrentSave())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /if\(!isCurrentSave\(\)\)return;[\s\S]*?widget_config_version_conflict/);
  assert.match(handler, /if\(!isCurrentSave\(\)\)return;[\s\S]*?state\.error='Не удалось сохранить настройки виджета:/);
});


test('widget config reload ignores stale responses after record navigation or a newer reload', () => {
  const start = appSource.indexOf(`const reloadWidgetConfig=event.target.closest('[data-widget-action="reload-config"]');`);
  const end = appSource.indexOf(`const widgetRefresh=event.target.closest`, start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.widgetConfigLoadSequences\[instanceId\]=loadSequence/);
  assert.match(handler, /crmState\.workspaceTab==='objects'&&state\.objectKey===objectKey&&state\.selectedId===recordId&&state\.widgetConfigLoadSequences\?\.\[instanceId\]===loadSequence/);
  assert.ok(handler.indexOf('if(!isCurrentLoad())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /catch\(error\)\{if\(isCurrentLoad\(\)\)toast\(error\.message,'error'\);\}/);
  assert.match(handler, /finally\{if\(isCurrentLoad\(\)\)reloadWidgetConfig\.disabled=false;\}/);
});


test('page-layout reload ignores stale route, draft edits, and newer requests', () => {
  const start = appSource.indexOf("else if(action==='reload-latest')");
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey/);
  assert.match(handler, /draftAtStart=JSON\.stringify\(state\.pageLayoutDraft\)/);
  assert.match(handler, /state\.pageLayoutRequestSequence===sequence&&JSON\.stringify\(state\.pageLayoutDraft\)===draftAtStart/);
  assert.ok(handler.indexOf('if(!isCurrent())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /catch\(error\)\{if\(isCurrent\(\)\)toast\(error\.message,'error'\);\}/);
});

test('page-layout save cannot apply stale results or discard edits made while saving', () => {
  const start = appSource.indexOf("else if(action==='save')", appSource.indexOf("const pageLayoutControl="));
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /state\.pageLayoutRequestSequence===sequence/);
  assert.match(handler, /const draftSnapshot=JSON\.stringify\(state\.pageLayoutDraft\)/);
  assert.ok(handler.indexOf('if(!isCurrent())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /if\(JSON\.stringify\(state\.pageLayoutDraft\)===draftSnapshot\)\{/);
  assert.match(handler, /catch\(error\)\{if\(!isCurrent\(\)\)return;/);
  assert.match(handler, /page_layout_version_conflict/);
});


test('failed deal record loading clears the lifecycle loading indicator', () => {
  const start = appSource.indexOf('async function loadCrmObjectRecord(');
  const end = appSource.indexOf('\\nasync function ', start + 20);
  const loader = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(loader, /state\.lifecycleLoading=objectKey==='deals'/);
  assert.match(loader, /catch\(error\)\{if\(!isCurrentLoad\(\)\)return;state\.error=error\.message;state\.detail=null;state\.lifecycleLoading=false;\}/);
  assert.ok(loader.indexOf('state.lifecycleLoading=false;') > loader.indexOf('catch(error)'));
});


test('record loader rejects a successful response without a record item', () => {
  const loader = sourceFunction('loadCrmObjectRecord', 'async function loadCrmRecordAttachments');
  assert.match(loader, /const response=await crmRequest\([^;]+;if\(!isCurrentLoad\(\)\)return;/);
  assert.match(loader, /if\(!response\?\.item\|\|typeof response\.item!=='object'\)throw new Error\('Запись не найдена или недоступна\.'\);/);
  assert.match(loader, /state\.detail=response\.item;/);
  assert.match(loader, /catch\(error\)\{if\(!isCurrentLoad\(\)\)return;state\.error=error\.message;state\.detail=null;state\.lifecycleLoading=false;\}/);
});


test('workspace bootstrap stops when a newer browser route supersedes an awaited load', () => {
  const bootstrap = sourceFunction('loadCrmWorkspace', "window.addEventListener('keyos:authenticated'");
  assert.ok(bootstrap.includes('let bootstrapRoute = window.location.href'));
  assert.ok(bootstrap.includes('const isCurrentBootstrap = () => window.location.href === bootstrapRoute'));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf("await crmRequest('/api/crm/me')"));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf('await loadSavedLeadViews()'));
  assert.ok(bootstrap.includes('bootstrapRoute = window.location.href'));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf("await loadCrmLeads(crmState.serverViewActive ? crmState.selectedSavedViewId : '')"));
  assert.ok(bootstrap.includes('catch (error) {\n    if (!isCurrentBootstrap()) return;'));
  assert.ok(bootstrap.includes('catch {\n          if (!isCurrentBootstrap()) return;'));
  assert.ok((bootstrap.match(/if \(!isCurrentBootstrap\(\)\) return;/g) || []).length >= 10);
});


test('page-layout persistence is enabled only through its versioned and record-scoped save handler', () => {
  const gateStart = appSource.indexOf('const CRM_UNAPPROVED_WRITE_GATES = Object.freeze([');
  const gateEnd = appSource.indexOf('function crmUnavailableWriteTarget', gateStart);
  const gates = appSource.slice(gateStart, gateEnd);
  const start = appSource.indexOf("else if(action==='save')", appSource.indexOf("const pageLayoutControl="));
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(gateStart >= 0 && gateEnd > gateStart);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(gates, /data-page-layout-action="save"/);
  assert.match(handler, /if\(state\.pageLayoutSaving\)/);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.selectedId===recordId&&state\.pageLayoutRequestSequence===sequence/);
  assert.match(handler, /expectedVersion:state\.pageLayoutVersion/);
  assert.match(handler, /finally\{if\(state\.pageLayoutRequestSequence===sequence\)\{state\.pageLayoutSaving=false/);
});


test('finance movement history preserves date and active filters across initial load and pagination', () => {
  assert.match(appSource, /movements:\s*\[\],\s*movementFilters:\s*\{\s*type:'',\s*direction:'',\s*currency:'',\s*status:''\s*\}/);
  assert.match(appSource, /function crmFinanceMovementHistoryUrl\(state, limit, offset\)/);
  assert.match(appSource, /if\s*\(typeof value === 'string' && value\.trim\(\)\) params\.set\(key, value\.trim\(\)\)/);
  assert.match(appSource, /crmRequest\(crmFinanceMovementHistoryUrl\(state,100,0\)\)/);
  assert.match(appSource, /collection==='movements'\?crmFinanceMovementHistoryUrl\(state,page\.limit,offset\)/);
  assert.match(appSource, /key==='currency'&&value&&!\/\^\[A-Z\]\{3\}\$\//);
  assert.match(appSource, /state\.movementFilters\[key\]=value;loadCrmFinanceOverview\(state\.rangeDays\)/);
  assert.match(appSource, /if\(collection==='movements'\)state\.movements=\[\.\.\.state\.movements,\.\.\.\(value\.items\|\|\[\]\)\]/);
});


test('finance workspace displays evidence-backed account balances separately from pending and unallocated movements', () => {
  assert.match(appSource, /accountBalances:\s*null/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/accounts\/balances'\)/);
  assert.match(appSource, /key==='balances'\?Array\.isArray\(value\?\.accounts\)&&Array\.isArray\(value\?\.unallocated\)/);
  assert.match(appSource, /confirmedBalance/);
  assert.match(appSource, /Остатки по счетам/);
  assert.match(appSource, /unallocatedBalanceRows/);
  assert.match(appSource, /Несверенные поступления и расходы показаны отдельно и не меняют остаток/);
  assert.match(appSource, /esc\(x\.confirmedBalance\)/);
});


test('finance manager workspace can open accounts and submit paired internal transfers idempotently', () => {
  assert.match(appSource, /data-finance-account-form/);
  assert.match(appSource, /data-finance-transfer-form/);
  assert.match(appSource, /openingBalanceEvidenceRef/);
  assert.match(appSource, /name="sourceAccountRef"/);
  assert.match(appSource, /name="destinationAccountRef"/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/accounts'/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/transfers'/);
  assert.match(appSource, /delete accountForm\.dataset\.idempotencyKey/);
  assert.match(appSource, /data\.sourceAccountRef===data\.destinationAccountRef/);
});


test('showing editor does not focus a detached modal after a newer modal replaces it', () => {
  const opener = sourceFunction('openShowingEditModal', 'function selectPropertyPickerItem');
  assert.match(opener, /await loadPropertyPicker\('calendar-edit'\);[\s\S]*?if\(!backdrop\.isConnected\|\|document\.querySelector\('\[data-showing-edit-backdrop\]'\)!==backdrop\)return;[\s\S]*?backdrop\.querySelector\('\[data-property-picker-search="calendar-edit"\]'\)\?\.focus\(\)/);
});
)"));
  assert.ok(proxySource.includes("methods: new Set(['GET', 'POST'])"));
});

test('manual lead creation retains the same idempotency key across retries and rotates after success', () => {
  const start = appSource.indexOf("if (createForm.id !== 'crmCreateLeadForm') return;");
  const end = appSource.indexOf("document.addEventListener('submit', async event => {", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /createForm\.dataset\.requestId \|\| \(createForm\.dataset\.requestId = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{[\s\S]*?requestId,/);
  assert.ok(handler.indexOf('delete createForm.dataset.requestId') > handler.indexOf("await crmRequest('/api/crm/leads'"));
});

test('lead detail update retains its idempotency key across ambiguous retries', () => {
  const start = appSource.indexOf("if (detailsForm.id !== 'crmLeadDetailsForm') return;");
  const end = appSource.indexOf("document.addEventListener('submit', async event => {", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /detailsForm\.dataset\.requestId \|\| \(detailsForm\.dataset\.requestId = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{[\s\S]*?requestId,/);
  assert.ok(handler.indexOf('delete detailsForm.dataset.requestId') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
});

test('lead interaction form retains its idempotency key across ambiguous retries', () => {
  const start = appSource.indexOf("if (form.id !== 'crmInteractionForm') return;");
  const handler = appSource.slice(start);
  assert.ok(start >= 0);
  assert.match(handler, /form\.dataset\.idempotencyKey \|\| \(form\.dataset\.idempotencyKey = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body: \{ idempotencyKey,/);
  assert.ok(handler.indexOf('delete form.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
});

test('lead interaction retries preserve the original occurredAt with the idempotency key', () => {
  const start = appSource.indexOf("if (form.id !== 'crmInteractionForm') return;");
  const handler = appSource.slice(start);
  assert.ok(start >= 0);
  assert.match(handler, /form\.dataset\.occurredAt \|\| \(form\.dataset\.occurredAt = new Date\(\)\.toISOString\(\)\)/);
  assert.match(handler, /body: \{ idempotencyKey,[\s\S]*?occurredAt,/);
  assert.ok(handler.indexOf('delete form.dataset.occurredAt') > handler.indexOf("await crmRequest('/api/crm/leads/'"));
  const editHandlers = appSource.slice(0, start);
  assert.match(editHandlers, /delete form\.dataset\.occurredAt/);
});

test('deal document attachment linking retains its idempotency key across retries', () => {
  const start = appSource.indexOf("const linkForm=event.target.closest('form[data-deal-document-link]')");
  const end = appSource.indexOf("\ndocument.addEventListener('click',async event=>{", start + 10);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /linkForm\.dataset\.idempotencyKey\|\|\(linkForm\.dataset\.idempotencyKey=crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body:\{attachmentId,idempotencyKey\}/);
  assert.ok(handler.indexOf('delete linkForm.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/deals/'"));
});

test('deal document status transition retains its idempotency key across retries', () => {
  const start = appSource.indexOf("const action=event.target.closest('[data-deal-document-transition]')");
  const end = appSource.indexOf("\n});", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /action\.dataset\.idempotencyKey\|\|\(action\.dataset\.idempotencyKey=crypto\.randomUUID\(\)\)/);
  assert.match(handler, /body:\{toStatus,expectedVersion:Number\(action\.dataset\.version\),idempotencyKey\}/);
  assert.ok(handler.indexOf('delete action.dataset.idempotencyKey') > handler.indexOf("await crmRequest('/api/crm/deals/'"));
});

test('calendar create and update commands retain keys across identical retries', () => {
  assert.match(appSource, /const crmCommandRetryKeys = new WeakMap\(\)/);
  assert.match(appSource, /async function crmCommandRequestId\(element, payload, scope\)/);
  assert.match(appSource, /previous\?\.fingerprint === fingerprint/);
  assert.match(appSource, /window\.crypto\?\.subtle/);
  assert.match(appSource, /window\.sessionStorage\.getItem\(storageKey\)/);
  assert.match(appSource, /window\.sessionStorage\.setItem\(storageKey, requestId\)/);
  assert.match(appSource, /await crmCommandRequestId\(calendarForm,command,'calendar-create'\)/);
  assert.match(appSource, /await crmCommandRequestId\(form,command,'calendar-update:'\+item\.id\)/);
  assert.match(appSource, /await crmCommandRequestId\(completeShowingButton,command,'calendar-update:'\+eventId\)/);
  assert.match(appSource, /await crmCommandRequestId\(responseButton,command,'calendar-response:'\+eventId\)/);
  assert.match(appSource, /await crmCommandRequestId\(attendanceButton,command,'calendar-attendance:'\+eventId\)/);
  assert.match(appSource, /crmClearCommandRequestId\(responseButton\)/);
  assert.match(appSource, /crmClearCommandRequestId\(attendanceButton\)/);
  assert.match(appSource, /await crmCommandRequestId\(editCalendarEvent,command,'calendar-update:'\+item\.id\)/);
  assert.match(appSource, /crmClearCommandRequestId\(calendarForm\)/);
  assert.match(appSource, /crmClearCommandRequestId\(form\)/);
  const createStart = appSource.indexOf("const calendarForm=event.target.closest('form[data-crm-calendar-create]')");
  const createEnd = appSource.indexOf("const engineForm=event.target.closest('form[data-workflow-engine-create]')", createStart);
  const createHandler = appSource.slice(createStart, createEnd);
  assert.ok(createStart >= 0 && createEnd > createStart);
  assert.ok(createHandler.indexOf('crmClearCommandRequestId(calendarForm)') > createHandler.indexOf("await crmRequest('/api/crm/calendar/events'"));
});


test('saved object-view completion cannot overwrite a newer object route or view selection', () => {
  const saver = sourceFunction('saveCrmObjectView', 'function snapshotCrmObjectWorkspaceState');
  assert.match(appSource, /let crmObjectViewSaveSequence=0/);
  assert.match(saver, /selectedViewIdAtStart=state\.selectedViewId/);
  assert.match(saver, /const saveSequence=\+\+crmObjectViewSaveSequence/);
  assert.match(saver, /const isCurrentSave=\(\)=>saveSequence===crmObjectViewSaveSequence&&crmState\.workspaceTab==='objects'&&state\.objectKey===key/);
  assert.ok(saver.indexOf('if(!isCurrentSave())return;') > saver.indexOf('await crmRequest('));
  assert.match(saver, /if\(state\.selectedViewId===selectedViewIdAtStart\)\{/);
  assert.match(saver, /if\(isCurrentSave\(\)\)toast\(error\.message,'error'\)/);
});


test('widget config save ignores stale responses and errors after record navigation', () => {
  const start = appSource.indexOf(`const saveWidgetConfig=event.target.closest('[data-widget-action="save-config"]');`);
  const end = appSource.indexOf(`const reloadWidgetConfig=`, start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.widgetConfigSaveSequences\[instanceId\]=saveSequence/);
  assert.match(handler, /crmState\.workspaceTab==='objects'&&state\.objectKey===objectKey&&state\.selectedId===recordId/);
  assert.ok(handler.indexOf('if(!isCurrentSave())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /if\(!isCurrentSave\(\)\)return;[\s\S]*?widget_config_version_conflict/);
  assert.match(handler, /if\(!isCurrentSave\(\)\)return;[\s\S]*?state\.error='Не удалось сохранить настройки виджета:/);
});


test('widget config reload ignores stale responses after record navigation or a newer reload', () => {
  const start = appSource.indexOf(`const reloadWidgetConfig=event.target.closest('[data-widget-action="reload-config"]');`);
  const end = appSource.indexOf(`const widgetRefresh=event.target.closest`, start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.widgetConfigLoadSequences\[instanceId\]=loadSequence/);
  assert.match(handler, /crmState\.workspaceTab==='objects'&&state\.objectKey===objectKey&&state\.selectedId===recordId&&state\.widgetConfigLoadSequences\?\.\[instanceId\]===loadSequence/);
  assert.ok(handler.indexOf('if(!isCurrentLoad())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /catch\(error\)\{if\(isCurrentLoad\(\)\)toast\(error\.message,'error'\);\}/);
  assert.match(handler, /finally\{if\(isCurrentLoad\(\)\)reloadWidgetConfig\.disabled=false;\}/);
});


test('page-layout reload ignores stale route, draft edits, and newer requests', () => {
  const start = appSource.indexOf("else if(action==='reload-latest')");
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /const objectKey=state\.objectKey/);
  assert.match(handler, /draftAtStart=JSON\.stringify\(state\.pageLayoutDraft\)/);
  assert.match(handler, /state\.pageLayoutRequestSequence===sequence&&JSON\.stringify\(state\.pageLayoutDraft\)===draftAtStart/);
  assert.ok(handler.indexOf('if(!isCurrent())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /catch\(error\)\{if\(isCurrent\(\)\)toast\(error\.message,'error'\);\}/);
});

test('page-layout save cannot apply stale results or discard edits made while saving', () => {
  const start = appSource.indexOf("else if(action==='save')", appSource.indexOf("const pageLayoutControl="));
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /state\.pageLayoutRequestSequence===sequence/);
  assert.match(handler, /const draftSnapshot=JSON\.stringify\(state\.pageLayoutDraft\)/);
  assert.ok(handler.indexOf('if(!isCurrent())return;') > handler.indexOf('await crmRequest('));
  assert.match(handler, /if\(JSON\.stringify\(state\.pageLayoutDraft\)===draftSnapshot\)\{/);
  assert.match(handler, /catch\(error\)\{if\(!isCurrent\(\)\)return;/);
  assert.match(handler, /page_layout_version_conflict/);
});


test('failed deal record loading clears the lifecycle loading indicator', () => {
  const start = appSource.indexOf('async function loadCrmObjectRecord(');
  const end = appSource.indexOf('\\nasync function ', start + 20);
  const loader = appSource.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(loader, /state\.lifecycleLoading=objectKey==='deals'/);
  assert.match(loader, /catch\(error\)\{if\(!isCurrentLoad\(\)\)return;state\.error=error\.message;state\.detail=null;state\.lifecycleLoading=false;\}/);
  assert.ok(loader.indexOf('state.lifecycleLoading=false;') > loader.indexOf('catch(error)'));
});


test('record loader rejects a successful response without a record item', () => {
  const loader = sourceFunction('loadCrmObjectRecord', 'async function loadCrmRecordAttachments');
  assert.match(loader, /const response=await crmRequest\([^;]+;if\(!isCurrentLoad\(\)\)return;/);
  assert.match(loader, /if\(!response\?\.item\|\|typeof response\.item!=='object'\)throw new Error\('Запись не найдена или недоступна\.'\);/);
  assert.match(loader, /state\.detail=response\.item;/);
  assert.match(loader, /catch\(error\)\{if\(!isCurrentLoad\(\)\)return;state\.error=error\.message;state\.detail=null;state\.lifecycleLoading=false;\}/);
});


test('workspace bootstrap stops when a newer browser route supersedes an awaited load', () => {
  const bootstrap = sourceFunction('loadCrmWorkspace', "window.addEventListener('keyos:authenticated'");
  assert.ok(bootstrap.includes('let bootstrapRoute = window.location.href'));
  assert.ok(bootstrap.includes('const isCurrentBootstrap = () => window.location.href === bootstrapRoute'));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf("await crmRequest('/api/crm/me')"));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf('await loadSavedLeadViews()'));
  assert.ok(bootstrap.includes('bootstrapRoute = window.location.href'));
  assert.ok(bootstrap.indexOf('if (!isCurrentBootstrap()) return;') > bootstrap.indexOf("await loadCrmLeads(crmState.serverViewActive ? crmState.selectedSavedViewId : '')"));
  assert.ok(bootstrap.includes('catch (error) {\n    if (!isCurrentBootstrap()) return;'));
  assert.ok(bootstrap.includes('catch {\n          if (!isCurrentBootstrap()) return;'));
  assert.ok((bootstrap.match(/if \(!isCurrentBootstrap\(\)\) return;/g) || []).length >= 10);
});


test('page-layout persistence is enabled only through its versioned and record-scoped save handler', () => {
  const gateStart = appSource.indexOf('const CRM_UNAPPROVED_WRITE_GATES = Object.freeze([');
  const gateEnd = appSource.indexOf('function crmUnavailableWriteTarget', gateStart);
  const gates = appSource.slice(gateStart, gateEnd);
  const start = appSource.indexOf("else if(action==='save')", appSource.indexOf("const pageLayoutControl="));
  const end = appSource.indexOf("renderCrmWorkspace();return;", start);
  const handler = appSource.slice(start, end);
  assert.ok(gateStart >= 0 && gateEnd > gateStart);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(gates, /data-page-layout-action="save"/);
  assert.match(handler, /if\(state\.pageLayoutSaving\)/);
  assert.match(handler, /const objectKey=state\.objectKey,recordId=state\.selectedId/);
  assert.match(handler, /state\.selectedId===recordId&&state\.pageLayoutRequestSequence===sequence/);
  assert.match(handler, /expectedVersion:state\.pageLayoutVersion/);
  assert.match(handler, /finally\{if\(state\.pageLayoutRequestSequence===sequence\)\{state\.pageLayoutSaving=false/);
});


test('finance movement history preserves date and active filters across initial load and pagination', () => {
  assert.match(appSource, /movements:\s*\[\],\s*movementFilters:\s*\{\s*type:'',\s*direction:'',\s*currency:'',\s*status:''\s*\}/);
  assert.match(appSource, /function crmFinanceMovementHistoryUrl\(state, limit, offset\)/);
  assert.match(appSource, /if\s*\(typeof value === 'string' && value\.trim\(\)\) params\.set\(key, value\.trim\(\)\)/);
  assert.match(appSource, /crmRequest\(crmFinanceMovementHistoryUrl\(state,100,0\)\)/);
  assert.match(appSource, /collection==='movements'\?crmFinanceMovementHistoryUrl\(state,page\.limit,offset\)/);
  assert.match(appSource, /key==='currency'&&value&&!\/\^\[A-Z\]\{3\}\$\//);
  assert.match(appSource, /state\.movementFilters\[key\]=value;loadCrmFinanceOverview\(state\.rangeDays\)/);
  assert.match(appSource, /if\(collection==='movements'\)state\.movements=\[\.\.\.state\.movements,\.\.\.\(value\.items\|\|\[\]\)\]/);
});


test('finance workspace displays evidence-backed account balances separately from pending and unallocated movements', () => {
  assert.match(appSource, /accountBalances:\s*null/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/accounts\/balances'\)/);
  assert.match(appSource, /key==='balances'\?Array\.isArray\(value\?\.accounts\)&&Array\.isArray\(value\?\.unallocated\)/);
  assert.match(appSource, /confirmedBalance/);
  assert.match(appSource, /Остатки по счетам/);
  assert.match(appSource, /unallocatedBalanceRows/);
  assert.match(appSource, /Несверенные поступления и расходы показаны отдельно и не меняют остаток/);
  assert.match(appSource, /esc\(x\.confirmedBalance\)/);
});


test('finance manager workspace can open accounts and submit paired internal transfers idempotently', () => {
  assert.match(appSource, /data-finance-account-form/);
  assert.match(appSource, /data-finance-transfer-form/);
  assert.match(appSource, /openingBalanceEvidenceRef/);
  assert.match(appSource, /name="sourceAccountRef"/);
  assert.match(appSource, /name="destinationAccountRef"/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/accounts'/);
  assert.match(appSource, /crmRequest\('\/api\/crm\/finance\/transfers'/);
  assert.match(appSource, /delete accountForm\.dataset\.idempotencyKey/);
  assert.match(appSource, /data\.sourceAccountRef===data\.destinationAccountRef/);
});


test('showing editor does not focus a detached modal after a newer modal replaces it', () => {
  const opener = sourceFunction('openShowingEditModal', 'function selectPropertyPickerItem');
  assert.match(opener, /await loadPropertyPicker\('calendar-edit'\);[\s\S]*?if\(!backdrop\.isConnected\|\|document\.querySelector\('\[data-showing-edit-backdrop\]'\)!==backdrop\)return;[\s\S]*?backdrop\.querySelector\('\[data-property-picker-search="calendar-edit"\]'\)\?\.focus\(\)/);
});
