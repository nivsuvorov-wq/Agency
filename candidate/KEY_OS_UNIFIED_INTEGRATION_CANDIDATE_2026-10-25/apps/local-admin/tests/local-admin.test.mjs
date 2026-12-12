import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let server; let base; let temp;
async function waitForServer(url) {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(`${url}/api/health`); if (r.ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('Local server did not start');
}
async function api(route, options = {}) {
  const r = await fetch(`${base}${route}`, { ...options, headers: { ...(options.body ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) } });
  const body = await r.json(); return { status: r.status, body };
}

test.before(async () => {
  temp = await mkdtemp(path.join(os.tmpdir(), 'key-os-local-admin-'));
  const seedPath = path.join(root, 'data', 'seed.json');
  const port = 44000 + Math.floor(Math.random() * 15000);
  server = spawn(process.execPath, [path.join(root, 'src', 'server.mjs')], { cwd: root, env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), KEY_LOCAL_DATA_FILE: path.join(temp, 'store.json'), KEY_LOCAL_SEED_FILE: seedPath }, stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = ''; server.stderr.on('data', d => stderr += d.toString());
  base = `http://127.0.0.1:${port}`;
  try { await waitForServer(base); } catch (error) { server.kill(); throw new Error(`${error.message}: ${stderr}`); }
});
test.after(async () => { if (server && server.exitCode === null) { server.kill('SIGTERM'); await Promise.race([once(server, 'exit'), new Promise(resolve => setTimeout(resolve, 1000))]); } if (temp) await rm(temp, { recursive: true, force: true }); });

test('serves admin UI and explicitly identifies local-only mode', async () => {
  const page = await fetch(base); const html = await page.text();
  assert.equal(page.status, 200); assert.match(html, /LOCAL SANDBOX/); assert.match(html, /Не вводите реальные телефоны/);
  assert.match(html, /data-go="leads">Все лиды/);
  assert.match(html, /data-go="leads" data-modal="lead"/);
  assert.match(html, /Отправить тестовое событие/);
  const health = await api('/api/health'); assert.equal(health.body.mode, 'LOCAL_DEMO_ONLY'); assert.equal(health.body.productionConnected, false);
});

test('creates a synthetic lead and rejects invalid contact payloads', async () => {
  const bad = await api('/api/leads', { method: 'POST', body: JSON.stringify({ name: 'Bad test' }) }); assert.equal(bad.status, 422);
  const created = await api('/api/leads', { method: 'POST', body: JSON.stringify({ name: 'API Test Lead', email: 'api@example.test', source: 'test-suite' }) });
  assert.equal(created.status, 201); assert.equal(created.body.item.name, 'API Test Lead');
  const list = await api('/api/leads'); assert.ok(list.body.items.some(x => x.id === created.body.item.id));
});

test('deduplicates the same external event and counts repeat deliveries', async () => {
  const payload = { provider: 'test-provider', externalEventId: 'same-event-1', type: 'test.ping' };
  const first = await api('/api/events/ingest', { method: 'POST', body: JSON.stringify(payload) });
  const second = await api('/api/events/ingest', { method: 'POST', body: JSON.stringify(payload) });
  assert.equal(first.status, 202); assert.equal(first.body.duplicate, false);
  assert.equal(second.status, 200); assert.equal(second.body.duplicate, true); assert.equal(second.body.item.deliveryCount, 2);
  const otherProvider = await api('/api/events/ingest', { method: 'POST', body: JSON.stringify({ ...payload, provider: 'another-provider' }) });
  assert.equal(otherProvider.status, 202); assert.equal(otherProvider.body.duplicate, false);
  const list = await api('/api/events'); assert.equal(list.body.items.filter(e => e.provider === payload.provider && e.externalEventId === payload.externalEventId).length, 1); assert.equal(list.body.items.filter(e => e.externalEventId === payload.externalEventId).length, 2);
});

test('creates task without inventing a due date and updates task status', async () => {
  const leads = await api('/api/leads'); const lead = leads.body.items[0];
  const created = await api('/api/tasks', { method: 'POST', body: JSON.stringify({ leadId: lead.id, title: 'Test unscheduled task' }) });
  assert.equal(created.status, 201); assert.equal(created.body.item.dueAt, null); assert.equal(created.body.item.unscheduled, true);
  const updated = await api(`/api/tasks/${created.body.item.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'done', expectedVersion: created.body.item.version }) });
  assert.equal(updated.status, 200); assert.equal(updated.body.item.status, 'done');
});

test('rejects unsupported methods, foreign Host and oversized payloads', async () => {
  assert.equal((await fetch(`${base}/api/leads`, { method: 'DELETE' })).status, 404);
  const port = new URL(base).port;
  const foreignHost = await new Promise((resolve, reject) => { const req = http.request({ hostname: '127.0.0.1', port, path: '/api/health', method: 'GET', headers: { host: 'evil.example' } }, res => { res.resume(); res.on('end', () => resolve(res.statusCode)); }); req.on('error', reject); req.end(); });
  assert.equal(foreignHost, 403);
  const foreignOrigin = await fetch(`${base}/api/health`, { headers: { origin: 'https://evil.example' } }); assert.equal(foreignOrigin.status, 403);
  const noJson = await fetch(`${base}/api/leads`, { method: 'POST', body: '{}' }); assert.equal(noJson.status, 415);
  const tooLarge = await fetch(`${base}/api/leads`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'x'.repeat(70000), phone: 'demo' }) }); assert.equal(tooLarge.status, 413);
});


test('rejects non-object JSON and invalid lead statuses without writing data', async () => {
  const primitive = await fetch(`${base}/api/leads`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'null' });
  assert.equal(primitive.status, 400);
  const array = await fetch(`${base}/api/leads`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '[]' });
  assert.equal(array.status, 400);
  const invalidStatus = await api('/api/leads', { method: 'POST', body: JSON.stringify({ name: 'Invalid status test', phone: 'demo', status: 'won' }) });
  assert.equal(invalidStatus.status, 422);
  assert.equal(invalidStatus.body.error, 'invalid_status');
});

test('requires timezone-qualified task due dates and safely rejects malformed origins', async () => {
  const leads = await api('/api/leads'); const lead = leads.body.items[0];
  const ambiguous = await api('/api/tasks', { method: 'POST', body: JSON.stringify({ leadId: lead.id, title: 'Ambiguous date', dueAt: '2026-10-25T10:30' }) });
  assert.equal(ambiguous.status, 422);
  const explicitZone = await api('/api/tasks', { method: 'POST', body: JSON.stringify({ leadId: lead.id, title: 'Explicit timezone', dueAt: '2026-10-25T10:30:00+03:00' }) });
  assert.equal(explicitZone.status, 201);
  assert.equal(explicitZone.body.item.dueAt, '2026-10-25T07:30:00.000Z');
  const malformedOrigin = await fetch(`${base}/api/health`, { headers: { origin: 'not a valid origin' } });
  assert.equal(malformedOrigin.status, 403);
});

test('API rejects no-op patches and unknown request fields with structured errors', async () => {
  const leads = await api('/api/leads');
  const lead = leads.body.items[0];
  const noOp = await api(`/api/leads/${encodeURIComponent(lead.id)}`, { method: 'PATCH', body: JSON.stringify({ expectedVersion: lead.version }) });
  assert.equal(noOp.status, 422);
  assert.equal(noOp.body.error, 'no_changes');
  const unknown = await api('/api/leads', { method: 'POST', body: JSON.stringify({ name: 'Unknown field test', phone: 'demo', isAdmin: true }) });
  assert.equal(unknown.status, 422);
  assert.equal(unknown.body.error, 'unsupported_fields');
});

test('writes local data atomically and records audit entries', async () => {
  const created = await api('/api/leads', { method: 'POST', body: JSON.stringify({ name: 'Persist Test', phone: '+7 900 000-00-00' }) });
  assert.equal(created.status, 201);
  const audit = await api('/api/audit'); assert.ok(audit.body.items.some(x => x.action === 'lead.created' && x.entityId === created.body.item.id));
  const store = JSON.parse(await readFile(path.join(temp, 'store.json'), 'utf8')); assert.ok(store.leads.some(x => x.id === created.body.item.id));
});

test('list API supports keyset pagination and rejects invalid query parameters', async () => {
  const first = await api('/api/leads?limit=1');
  assert.equal(first.status, 200);
  assert.equal(first.body.items.length, 1);
  assert.equal(first.body.page.limit, 1);
  assert.equal(typeof first.body.page.hasMore, 'boolean');
  if (first.body.page.hasMore) {
    assert.equal(typeof first.body.page.nextCursor, 'string');
    const second = await api('/api/leads?limit=1&cursor=' + encodeURIComponent(first.body.page.nextCursor));
    assert.equal(second.status, 200);
    assert.equal(second.body.items.length, 1);
    assert.notEqual(second.body.items[0].id, first.body.items[0].id);
  }
  const invalidLimit = await api('/api/leads?limit=101');
  assert.equal(invalidLimit.status, 400);
  assert.equal(invalidLimit.body.error, 'invalid_limit');
  const unsupported = await api('/api/leads?status=new');
  assert.equal(unsupported.status, 400);
  assert.equal(unsupported.body.error, 'unsupported_filter');
  const badCursor = await api('/api/leads?cursor=not-a-valid-cursor');
  assert.equal(badCursor.status, 400);
  assert.equal(badCursor.body.error, 'invalid_cursor');
});


test('Local Admin workspace preserves the complete recursive filter tree and relation predicates', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /data-crm-object-filter-group-add/);
  assert.match(app, /has_related/);
  assert.match(app, /not_related/);
  assert.match(app, /relationExistenceChoices/);
  assert.match(app, /filterGroups/);
  assert.match(app, /nestedFilterGroups:\s*\[\]/);
  assert.match(app, /state\.nestedFilterGroups=Array\.isArray\(definition\.filterGroups\?\.groups\)\?JSON\.parse\(JSON\.stringify\(definition\.filterGroups\.groups\)\):\[\]/);
  assert.match(app, /groups:JSON\.parse\(JSON\.stringify\(state\.nestedFilterGroups\)\)/);
  assert.match(app, /groups:state\.nestedFilterGroups/);
  assert.match(app, /state\.nestedFilterGroups\.map\(\(group,index\)=>renderNestedFilterGroup/);
  assert.match(app, /state\.nestedFilterGroups\.splice\(index,1\)/);
  assert.match(app, /countFilterTrees\(state\.nestedFilterGroups\)\.groups<15/);
  assert.doesNotMatch(app, /hasNestedGroup\?\[state\.nestedFilterGroup\]:\[\]/);
});


test('Local Admin record pages use role-aware per-object layout sections', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /KEY_OS_RECORD_PAGE_LAYOUTS/);
  assert.match(app, /pageLayout: null/);
  assert.match(app, /\/page-layout/);
  assert.match(app, /state\.pageLayout\) \+ createInteractionForm/);
  assert.match(app, /renderKeyOsRecordPageLayout\(key,crmState\.user\?\.role/);
  assert.match(app, /data-record-page-section=/);
  assert.match(app, /roles:\['manager'\]/);
  assert.match(app, /roles:\['manager','agent'\]/);
  assert.match(app, /key:'process',label:'Процесс сделки'/);
  assert.match(app, /renderKeyOsPageLayoutEditor/);
  assert.match(app, /data-page-layout-action="add-section"/);
  assert.match(app, /data-page-layout-action="add-widget"/);
  assert.match(app, /data-page-layout-action="toggle-role"/);
  assert.match(app, /data-page-layout-action="up-section"/);
  assert.match(app, /data-page-layout-action="save"/);
  assert.match(app, /method:'PUT',body:\{layout:state\.pageLayoutDraft\}/);
  assert.match(app, /widgetCatalog/);
  assert.match(app, /metadata\/page-widgets\?objectKey=/);
  assert.match(app, /state\.widgetCatalog\|\|\[\]/);
  assert.match(app, /flatMap\(item=>item\.widgets\.map/);
});

test('Local Admin record pages load and render scoped related-record sections', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /\/api\/crm\/records\/'.*\/relations/);
  assert.match(app, /relationSections/);
  assert.match(app, /crm-record-relation-section/);
  assert.match(app, /data-crm-related-object=/);
  assert.match(app, /section\.relatedObject/);
  assert.match(app, /crm-custom-record-fields/);
  assert.match(app, /groupCustomFields\(state\.customFields\)/);
  assert.match(app, /crm-custom-record-section/);
});


test('Local Admin record page uses widget runtime lifecycle and retry contracts', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /function createKeyOsWidgetRuntime/);
  assert.match(app, /data-keyos-widget=/);
  assert.match(app, /data-widget-status=/);
  assert.match(app, /status==='loading'/);
  assert.match(app, /status==='error'/);
  assert.match(app, /status==='empty'/);
  assert.match(app, /data-widget-action="refresh"/);
  assert.match(app, /data-widget-action="save-config"/);
  assert.match(app, /data-widget-instance=/);
  assert.match(app, /instanceId=globalThis\.crypto\?\.randomUUID/);
  assert.match(app, /instance\.instanceId\|\|instance\.key/);
  assert.match(app, /section\.widgets\.push\(\{key:next\.key,instanceId/);
  assert.match(app, /\/instances\/.*\/config/);
  assert.match(app, /metadata\/objects\/.*\/widgets\/.*\/config/);
  assert.match(app, /widgetConfigs=Object\.fromEntries\(configEntries\)/);
  assert.match(app, /method:'PUT',body:\{config\}/);
  assert.match(app, /definition\.config\?\.fields/);
  assert.match(app, /crm-widget-config-field/);
  assert.match(app, /typeof view==='function'\?view\(config,instance\):view/);
  assert.match(app, /crm-widget-density-/);
  assert.match(app, /config\.showEmpty/);
  assert.match(app, /config\.layout==='list'\?'list':'grouped'/);
  assert.match(app, /state\.contactLeads\.slice\(0,Number\(config\.limit\)\|\|10\)/);
  assert.match(app, /state\.relationSections\.filter\(section=>config\.showEmpty===true\|\|section\.items\?\.length\)/);
  assert.match(app, /state\.lifecycleEvents\.filter\(item=>!item\.created_at\|\|new Date\(item\.created_at\)\.getTime\(\)>=cutoff\)/);
  assert.match(app, /metrics\.includes\('time_in_stage'\)/);
  assert.match(app, /metrics\.includes\('conversion'\)/);
  assert.match(app, /\['contract_signed','registration','completed'\]\.includes\(lifecycleCurrent\)\?'Выиграна'/);
  assert.match(app, /lifecycleCurrent==='cancelled'\?'Не конвертирована':'В процессе'/);

  assert.match(app, /KEY_OS_WIDGET_DATA_SOURCES = Object\.freeze/);
  assert.match(app, /function createKeyOsWidgetDataSourceRuntime/);
  assert.match(app, /function createKeyOsWidgetQueryEngine/);
  assert.match(app, /keyOsWidgetQueryEngine\.plan\(\{sections:activeLayout\},state\.widgetConfigs\)/);
  assert.match(app, /analytics\/widgets/);
  assert.match(app, /Эффективность источников/);
  assert.match(app, /sourceRows/);
  assert.match(app, /sinceDays:String\(query\.sinceDays\|\|365\)/);
  assert.match(app, /limit:String\(query\.limit\|\|100\)/);
  assert.match(app, /cacheKey\(source,context,query\)/);
  assert.match(app, /Object\.keys\(query\)\.sort\(\)/);
  assert.match(app, /query:queryPlan\[source\]/);
  assert.match(app, /state\.widgetQueryPlan=queryPlan/);
  assert.match(app, /forceWidgetSources:\['lifecycle'\]/);

  assert.match(app, /Promise\.all\(sources\.map\(async source/);
  assert.match(app, /cacheTtlMs=10000/);
  assert.match(app, /inflight\.has\(key\)/);
  assert.match(app, /inflight\.get\(key\)===task/);
  assert.match(app, /forceWidgetSources\.includes\(source\)/);
  assert.match(app, /state\.widgetStates\[source\]=\{status:result\.status/);
  assert.match(app, /data-widget-action=\"refresh\"/);
  assert.match(app, /state\.widgetStates\[source\]=\{status:result\.status/);
  assert.match(app, /contact_leads:\{stateKey:'contactLeads',enabled:\(\{objectKey\}\)=>objectKey==='contacts'/);
  assert.match(app, /status:\['summary','standard_edit','custom_edit'\]\.includes\(widget\.key\)\?'ready':'loading'/);
  assert.match(app, /state\.widgetStates\.linked_contact=\{status:state\.detail\?\.contact_id\?'ready':'empty'\}/);
  assert.match(app, /lifecycle:\{stateKey:'lifecycleEvents',enabled:\(\{objectKey\}\)=>objectKey==='deals'/);
});


test('Local Admin renders aggregated metric cards and a cohort funnel from the widget analytics response', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  const styles = await readFile(path.join(root, 'public', 'styles.css'), 'utf8');
  assert.match(app, /report\?\.metrics\)\?report\.metrics:\[\]/);
  assert.match(app, /const metricCards=/);
  assert.match(app, /const funnel=Array\.isArray\(report\?\.funnel\)/);
  assert.match(app, /funnelMax/);
  assert.match(app, /Math\.min\(100,value\/funnelMax\*100\)/);
  assert.match(app, /crm-funnel-track/);
  assert.match(app, /Когорта лидов, полученных за выбранный период/);
  assert.match(styles, /\.crm-funnel-track span/);
});


test('Local Admin renders the end-of-period pipeline stage distribution', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /stageCounts=report\?\.stageCounts\|\|\[\]/);
  assert.match(app, /Текущий портфель по этапам/);
  assert.match(app, /stageTotal\?\(/);
  assert.match(app, /stageRows\|\|/);
});

test('sales analytics requests and renders previous-period comparisons',async()=>{
  const source=await readFile(path.join(root,'public','app.js'),'utf8');
  assert.match(source,/compare:'previous'/);
  assert.match(source,/report\?\.comparison\?\.metrics/);
  assert.match(source,/Динамика к предыдущему периоду/);
  assert.match(source,/Предыдущий период/);
  assert.match(source,/deltaPercent/);
});

test('Local Admin marketing analytics calculates cost per lead, booking and completed deal without zero-denominator distortion', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /const unitCosts=denominator=>costs\.length&&Number\(denominator\)>0/);
  assert.match(app, /cpl=unitCosts\(item\.leads\),cpb=unitCosts\(item\.bookings\),costPerCompleted=unitCosts\(item\.completed_deals\)/);
  assert.match(app, /Стоимость брони/);
  assert.match(app, /Стоимость завершённой сделки/);
  assert.match(app, /валюты не конвертируются/);
  assert.match(app, /При нулевом знаменателе стоимость не рассчитывается/);
});

test('Local Admin classifies marketing directory candidates without semantic auto-matching', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /Классификация кандидатов справочника/);
  assert.match(app, /Нет точного соответствия/);
  assert.match(app, /Частичное соответствие/);
  assert.match(app, /Технический вариант написания/);
  assert.match(app, /Смысловое совпадение не определялось/);
  assert.match(app, /семантические совпадения не угадываются/);
  assert.match(app, /историческая аналитика не переписываются/);
});

test('Local Admin flags only case and whitespace variants for manual marketing directory review', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /Классификация кандидатов справочника/);
  assert.match(app, /toLocaleLowerCase\('ru-RU'\)/);
  assert.ok(app.includes("replace(/\\s+/g,' ')"));
  assert.match(app, /Проверить вручную/);
  assert.match(app, /строк отчёта/);
  assert.match(app, /не подтверждённые aliases/);
  assert.match(app, /значения не объединяются, не переименовываются/);
  assert.match(app, /Технических вариантов написания не обнаружено/);
});

test('Local Admin shows spend attribution reconciliation without automatic source normalization', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /report\?\.spendReconciliation/);
  assert.match(app, /Контроль атрибуции расходов/);
  assert.match(app, /Точное совпадение источника и кампании/);
  assert.match(app, /Совпадение источника и канала/);
  assert.match(app, /Не сопоставлено/);
  assert.match(app, /без автоматического переименования/);
  assert.match(app, /Частичное совпадение не считается полной атрибуцией/);
});

test('Local Admin lets managers reassign leads and explicitly hands off all open tasks', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /function renderCrmLeadAssignmentControl\(lead, manager\)/);
  assert.match(app, /data-crm-reassign/);
  assert.match(app, /data-current-agent=/);
  assert.match(app, /preview\.item\.currentAssigneeId !== currentAgentId/);
  assert.match(app, /Укажи причину переназначения лида/);
  assert.match(app, /Открытые задачи/);
  assert.match(app, /expectedCurrentAssigneeId: currentAgentId/);
  assert.match(app, /expectedLeadVersion: preview\.item\.leadVersion/);
  assert.match(app, /taskHandoffs: tasks\.map\(task =>/);
  assert.match(app, /expectedAssigneeId: task\.assignedTo/);
  assert.match(app, /expectedVersion: task\.taskVersion/);
  assert.match(app, /newAssigneeId: targetAgentId/);
  assert.match(app, /reason: reason\.trim\(\)/);
});


test('SLA preview candidates link directly to their lead or task records', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /data-crm-related-lead="'\+esc\(x\.entity_id\)\+'"/);
  assert.match(app, /data-crm-related-object="tasks" data-crm-related-id="'\+esc\(x\.entity_id\)\+'"/);
  assert.match(app, /const relatedLead = event\.target\.closest\('\[data-crm-related-lead\]'\)/);
  assert.match(app, /const relatedObject = event\.target\.closest\('\[data-crm-related-object\]'\)/);
});

test('Local Admin keeps deal document checklist mutations gated pending named-action and attachment acceptance', async () => {
  const app = await readFile(path.join(root, 'public', 'app.js'), 'utf8');
  assert.match(app, /selector: '\[data-deal-document-create\], \[data-deal-document-link\], \[data-deal-document-transition\]'/);
  assert.match(app, /deal\.document_item\.\*/);
  assert.match(app, /function crmUnavailableWriteTarget\(target\)/);
  assert.match(app, /document\.addEventListener\('submit', event =>/);
  assert.match(app, /document\.addEventListener\('click', event =>/);
});
