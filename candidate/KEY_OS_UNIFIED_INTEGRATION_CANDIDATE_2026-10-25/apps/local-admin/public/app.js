const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { view: 'overview', leads: [], tasks: [], events: [], audit: [], pages: {}, health: null, modal: null };
const leadStatuses = { new: 'Новый', in_progress: 'В работе', qualified: 'Квалифицирован', closed: 'Закрыт' };
const taskStatuses = { open: 'Открыта', in_progress: 'В работе', done: 'Выполнена', cancelled: 'Отменена' };
const crmTaskTypeLabels = Object.freeze({ follow_up: 'Последующее действие' });
const eventLabels = { 'lead.created': 'Создание лида', 'lead.updated': 'Изменение лида', 'task.created': 'Создание задачи', 'task.updated': 'Изменение задачи' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase();
const fmtDate = (value, withTime = false) => {
  if (!value) return 'Не назначено';
  const date = new Date(value); if (Number.isNaN(date.getTime())) return 'Некорректная дата';
  return new Intl.DateTimeFormat('ru-RU', withTime ? { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
};
const statusPill = (status, task = false) => `<span class="status-pill status-${esc(status)}">${esc((task ? taskStatuses : leadStatuses)[status] || status)}</span>`;
const toast = (message, kind = 'success') => { const node = document.createElement('div'); node.className = `toast ${kind}`; node.textContent = message; $('#toastRegion').append(node); setTimeout(() => node.remove(), 3800); };
async function request(path, options = {}) {
  const response = await fetch(path, { cache: 'no-store', ...options, headers: { ...(options.body ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) } });
  let body; try { body = await response.json(); } catch { body = {}; }
  if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
  return body;
}
async function loadAll() {
  try {
    const [health, dashboard, leads, tasks, events, audit] = await Promise.all([
      request('/api/health'), request('/api/dashboard'), request('/api/leads'), request('/api/tasks'), request('/api/events'), request('/api/audit')
    ]);
    state.health = health; state.leads = leads.items; state.tasks = tasks.items; state.events = events.items; state.audit = audit.items;
    state.pages = { leads: leads.page, tasks: tasks.page, events: events.page, audit: audit.page };
    renderDashboard(dashboard); renderHealth(health); renderLeads(); renderTasks(); renderEvents(); renderAudit(); renderPageControls();
    $('#leadNavCount').textContent = String(state.leads.length);
    $('#lastUpdated').textContent = `Обновлено ${new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date())}`;
    $('#currentDate').textContent = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  } catch (error) {
    renderHealth(null, error.message); toast(`Не удалось загрузить данные: ${error.message}`, 'error');
  }
}
async function loadMore(collection) {
  const page = state.pages[collection];
  if (!page?.hasMore || !page.nextCursor) return;
  const button = document.getElementById(`loadMore${collection[0].toUpperCase()}${collection.slice(1)}`);
  if (button) { button.disabled = true; button.textContent = 'Загружаем…'; }
  try {
    const response = await request(`/api/${collection}?limit=${page.limit}&cursor=${encodeURIComponent(page.nextCursor)}`);
    state[collection] = [...state[collection], ...response.items]; state.pages[collection] = response.page;
    if (collection === 'leads') { renderLeads(); $('#leadNavCount').textContent = String(state.leads.length); }
    if (collection === 'tasks') renderTasks();
    if (collection === 'events') renderEvents();
    if (collection === 'audit') renderAudit();
    renderPageControls();
  } catch (error) { toast(`Не удалось загрузить страницу: ${error.message}`, 'error'); }
  finally { renderPageControls(); }
}
function renderPageControls() {
  for (const collection of ['leads', 'tasks', 'events', 'audit']) {
    const button = document.getElementById(`loadMore${collection[0].toUpperCase()}${collection.slice(1)}`);
    if (!button) continue;
    button.hidden = !state.pages[collection]?.hasMore;
    button.disabled = false;
    button.textContent = ({ leads: 'Загрузить ещё лиды', tasks: 'Загрузить ещё задачи', events: 'Загрузить ещё события', audit: 'Загрузить ещё записи' })[collection];
  }
}

function renderDashboard(dashboard) {
  $('#statLeads').textContent = dashboard.counts.leads;
  $('#statTasks').textContent = dashboard.counts.openTasks;
  $('#statUnscheduled').textContent = dashboard.counts.unscheduledTasks;
  $('#statEvents').textContent = dashboard.counts.events;
  $('#statDuplicates').textContent = `${dashboard.counts.duplicates} повторов`;
  const rows = [...state.leads].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 5);
  $('#recentLeads').innerHTML = rows.length ? rows.map(lead => `<tr><td><div class="lead-name"><span class="lead-avatar">${esc(initials(lead.name))}</span><span><strong>${esc(lead.name)}</strong><small>${esc(lead.id)}</small></span></div></td><td>${esc(lead.source)}</td><td>${statusPill(lead.status)}</td><td>${esc(fmtDate(lead.updatedAt))}</td></tr>`).join('') : '<tr><td colspan="4" class="empty-cell">Лидов пока нет</td></tr>';
}
function renderHealth(health, error = '') {
  const ok = Boolean(health?.ok);
  $('#healthIndicator').style.color = ok ? '#22a47e' : '#c34e5b';
  $('#healthRing').classList.toggle('error', !ok);
  $('#healthStatus').textContent = ok ? 'Backend доступен' : 'Backend недоступен';
  $('#healthDescription').textContent = ok ? `Режим ${health.mode}` : (error || 'Проверьте, запущен ли локальный сервер');
  $('#healthStorage').textContent = health?.storage || 'Нет соединения';
}
function renderLeads() {
  const q = ($('#leadSearch')?.value || '').toLowerCase().trim(); const filter = $('#leadStatusFilter')?.value || 'all';
  const items = state.leads.filter(l => (filter === 'all' || l.status === filter) && [l.name, l.phone, l.email, l.source, l.assignedTo].some(v => String(v || '').toLowerCase().includes(q)));
  $('#leadCount').textContent = `${items.length} ${items.length === 1 ? 'запись' : 'записей'}`;
  $('#leadsTable').innerHTML = items.length ? items.map(l => `<tr><td><div class="lead-name"><span class="lead-avatar">${esc(initials(l.name))}</span><span><strong>${esc(l.name)}</strong><small>${esc(l.id)}</small></span></div></td><td><div class="contact-lines"><span>${esc(l.phone || 'Телефон не указан')}</span><span>${esc(l.email || 'Email не указан')}</span></div></td><td>${esc(l.source)}</td><td><select class="inline-select" data-assign-lead="${esc(l.id)}" aria-label="Ответственный для ${esc(l.name)}">${[l.assignedTo, 'Не назначен', 'Агент 01', 'Агент 02', 'Агент 03'].filter((v, i, a) => a.indexOf(v) === i).map(v => `<option ${v === l.assignedTo ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></td><td><select class="inline-select" data-lead-status="${esc(l.id)}" aria-label="Статус ${esc(l.name)}">${Object.entries(leadStatuses).map(([v, label]) => `<option value="${v}" ${v === l.status ? 'selected' : ''}>${label}</option>`).join('')}</select></td><td>${esc(fmtDate(l.updatedAt))}</td></tr>`).join('') : '<tr><td colspan="6" class="empty-cell">Ничего не найдено</td></tr>';
}
function renderTasks() {
  const q = ($('#taskSearch')?.value || '').toLowerCase().trim(); const filter = $('#taskStatusFilter')?.value || 'all';
  const items = state.tasks.filter(t => { const lead = state.leads.find(l => l.id === t.leadId); return (filter === 'all' || t.status === filter) && `${t.title} ${lead?.name || ''}`.toLowerCase().includes(q); });
  $('#taskCount').textContent = `${items.length} задач`;
  $('#tasksGrid').innerHTML = items.length ? items.map(t => { const lead = state.leads.find(l => l.id === t.leadId); return `<article class="task-card"><div class="task-card-top"><button class="task-check ${t.status === 'done' ? 'done' : ''}" data-task-toggle="${esc(t.id)}" aria-label="${t.status === 'done' ? 'Вернуть задачу в работу' : 'Отметить задачу выполненной'}">${t.status === 'done' ? '✓' : '○'}</button><div><div class="task-title">${esc(t.title)}</div><div class="task-client">Клиент: ${esc(lead?.name || 'Не найден')} · ${esc(t.id)}</div></div></div><div class="task-card-bottom"><span class="task-due ${t.unscheduled ? 'unscheduled' : ''}">${t.unscheduled ? '◷ Требует планирования' : `Срок: ${esc(fmtDate(t.dueAt, true))}`}</span><div class="task-controls"><select data-task-status="${esc(t.id)}" aria-label="Статус задачи">${Object.entries(taskStatuses).map(([v, label]) => `<option value="${v}" ${v === t.status ? 'selected' : ''}>${label}</option>`).join('')}</select>${t.unscheduled ? `<button class="text-button" data-task-schedule="${esc(t.id)}">Назначить срок</button>` : ''}</div></div></article>`; }).join('') : '<div class="panel empty-state">Задачи не найдены</div>';
}
function renderEvents() {
  $('#eventsTable').innerHTML = state.events.length ? state.events.map(e => `<tr><td><strong>${esc(eventLabels[e.type] || e.type)}</strong><div class="task-client">${esc(e.id)}</div></td><td>${esc(e.provider)}</td><td><code>${esc(e.externalEventId)}</code></td><td>${esc(state.leads.find(l => l.id === e.leadId)?.name || (e.leadId ? 'Лид не найден' : '—'))}</td><td>${e.deliveryCount > 1 ? `<span class="status-pill status-in_progress">${e.deliveryCount} доставки</span>` : '<span class="status-pill status-qualified">1 доставка</span>'}<div><button class="text-button" data-replay-event="${esc(e.id)}">Повторить →</button></div></td><td>${esc(fmtDate(e.lastSeenAt || e.createdAt, true))}</td></tr>`).join('') : '<tr><td colspan="6" class="empty-cell">Событий пока нет</td></tr>';
}
function renderAudit() {
  $('#auditList').innerHTML = state.audit.length ? state.audit.map(a => `<article class="audit-item"><div class="audit-marker">≡</div><div class="audit-content"><strong>${esc(a.action)}</strong><p>Сущность: ${esc(a.entityType)} · ID: ${esc(a.entityId)}<br>${esc(JSON.stringify(a.details || {}))}</p></div><time class="audit-time">${esc(fmtDate(a.createdAt, true))}</time></article>`).join('') : '<div class="empty-state">Изменений пока нет. Создайте тестовый лид или задачу.</div>';
}
function go(view) {
  state.view = view;
  $$('.view').forEach(el => el.classList.toggle('active', el.id === `view-${view}`));
  $$('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === view));
  const titles = { overview: 'Обзор', leads: 'Лиды', tasks: 'Задачи', events: 'Журнал событий', audit: 'Аудит действий' };
  $('#breadcrumbCurrent').textContent = titles[view] || 'Обзор';
  if (location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
}
function openModal(kind, defaults = {}) {
  state.modal = kind; $('#formError').textContent = '';
  const fields = {
    lead: `<div class="field"><label for="fName">Имя в тестовых данных *</label><input id="fName" name="name" required maxlength="120" placeholder="Тестовый клиент" value="${esc(defaults.name || '')}"><small>Не вводите настоящее имя клиента.</small></div><div class="field"><label for="fPhone">Телефон (тестовый)</label><input id="fPhone" name="phone" maxlength="40" placeholder="+7 900 000-00-00" value="${esc(defaults.phone || '')}"></div><div class="field"><label for="fEmail">Email (тестовый)</label><input id="fEmail" name="email" type="email" maxlength="160" placeholder="demo@example.test" value="${esc(defaults.email || '')}"></div><div class="field"><label for="fSource">Источник</label><input id="fSource" name="source" maxlength="80" value="Локальная админка"></div><div class="field"><label for="fAssignee">Ответственный</label><select id="fAssignee" name="assignedTo"><option>Не назначен</option><option>Агент 01</option><option>Агент 02</option><option>Агент 03</option></select></div>`,
    task: `<div class="field"><label for="fTaskTitle">Название задачи *</label><input id="fTaskTitle" name="title" required maxlength="180" placeholder="Например, проверить сценарий сохранения"></div><div class="field"><label for="fLead">Связанный тестовый лид *</label><select id="fLead" name="leadId" required>${state.leads.map(l => `<option value="${esc(l.id)}" ${l.id === defaults.leadId ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div><div class="field"><label for="fDueAt">Срок (необязательно)</label><input id="fDueAt" name="dueAt" type="datetime-local"><small>Если срок не задан, задача будет отмечена «Требует планирования».</small></div>`,
    event: `<div class="field"><label for="fProvider">Источник *</label><input id="fProvider" name="provider" required maxlength="80" value="local-test-provider"></div><div class="field"><label for="fEventId">Внешний ID события *</label><input id="fEventId" name="externalEventId" required maxlength="180" value="test-${Date.now()}"><small>Чтобы проверить дедупликацию, повторите событие с тем же ID.</small></div><div class="field"><label for="fEventType">Тип события *</label><select id="fEventType" name="type"><option value="lead.created">lead.created</option><option value="lead.updated">lead.updated</option><option value="task.created">task.created</option><option value="test.ping">test.ping</option></select></div><div class="field"><label for="fEventLead">Связать с лидом (необязательно)</label><select id="fEventLead" name="leadId"><option value="">Без связи</option>${state.leads.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}</select></div>`
  };
  if (kind === 'task' && state.leads.length === 0) { toast('Сначала создайте тестовый лид.', 'error'); return; }
  $('#modalTitle').textContent = ({ lead: 'Создать тестовый лид', task: 'Создать тестовую задачу', event: 'Отправить тестовое событие' })[kind];
  $('#modalSubmit').textContent = ({ lead: 'Создать лид', task: 'Создать задачу', event: 'Отправить событие' })[kind];
  $('#modalFields').innerHTML = fields[kind]; $('#modalBackdrop').hidden = false;
  const first = $('#modalFields input, #modalFields select'); first?.focus();
}
function closeModal() { $('#modalBackdrop').hidden = true; $('#modalFields').innerHTML = ''; state.modal = null; }
async function submitModal(event) {
  event.preventDefault(); const kind = state.modal; if (!kind) return;
  const form = new FormData($('#modalForm')); const body = Object.fromEntries(form.entries());
  if (kind === 'event' && !body.leadId) delete body.leadId;
  const button = $('#modalSubmit'); button.disabled = true; button.textContent = 'Сохраняем…';
  try {
    if (kind === 'task' && body.dueAt) { const due = new Date(body.dueAt); if (Number.isNaN(due.getTime())) throw new Error('Некорректный срок задачи'); body.dueAt = due.toISOString(); } else if (kind === 'task') body.dueAt = null;
    if (kind === 'lead') { const result = await request('/api/leads', { method: 'POST', body: JSON.stringify(body) }); toast(`Создан тестовый лид: ${result.item.name}`); }
    if (kind === 'task') { await request('/api/tasks', { method: 'POST', body: JSON.stringify(body) }); toast('Тестовая задача создана'); }
    if (kind === 'event') { const result = await request('/api/events/ingest', { method: 'POST', body: JSON.stringify(body) }); toast(result.duplicate ? 'Дубликат распознан: повторная запись не создана' : 'Тестовое событие принято'); }
    closeModal(); await loadAll(); go(kind === 'lead' ? 'leads' : kind === 'task' ? 'tasks' : 'events');
  } catch (error) { $('#formError').textContent = `Не удалось сохранить: ${error.message}`; }
  finally { button.disabled = false; button.textContent = ({ lead: 'Создать лид', task: 'Создать задачу', event: 'Отправить событие' })[kind]; }
}

$$('[data-view]').forEach(button => button.addEventListener('click', () => go(button.dataset.view)));
$$('[data-go]').forEach(button => button.addEventListener('click', () => { go(button.dataset.go); if (button.dataset.modal) openModal(button.dataset.modal); }));
$('#refreshBtn').addEventListener('click', loadAll);
$('#loadMoreLeads').addEventListener('click', () => loadMore('leads')); $('#loadMoreTasks').addEventListener('click', () => loadMore('tasks')); $('#loadMoreEvents').addEventListener('click', () => loadMore('events')); $('#loadMoreAudit').addEventListener('click', () => loadMore('audit')); $('#healthCheckBtn').addEventListener('click', async () => { try { const h = await request('/api/health'); state.health = h; renderHealth(h); toast('Локальный backend отвечает'); } catch (e) { renderHealth(null, e.message); toast(`Проверка не пройдена: ${e.message}`, 'error'); } });
$('#newLeadBtn').addEventListener('click', () => openModal('lead')); $('#newTaskBtn').addEventListener('click', () => openModal('task')); $('#sendEventBtn').addEventListener('click', () => openModal('event')); $('#refreshAuditBtn').addEventListener('click', loadAll);
$('#modalClose').addEventListener('click', closeModal); $('#modalCancel').addEventListener('click', closeModal); $('#modalBackdrop').addEventListener('click', e => { if (e.target === $('#modalBackdrop')) closeModal(); }); $('#modalForm').addEventListener('submit', submitModal);
$('#leadSearch').addEventListener('input', renderLeads); $('#leadStatusFilter').addEventListener('change', renderLeads); $('#taskSearch').addEventListener('input', renderTasks); $('#taskStatusFilter').addEventListener('change', renderTasks);

document.addEventListener('change', async e => {
  const statusId = e.target.dataset.leadStatus; const assignId = e.target.dataset.assignLead; const taskId = e.target.dataset.taskStatus;
  try {
    if (statusId) { const lead = state.leads.find(l => l.id === statusId); await request(`/api/leads/${encodeURIComponent(statusId)}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value, expectedVersion: lead.version }) }); toast('Статус лида обновлён'); await loadAll(); }
    if (assignId) { const lead = state.leads.find(l => l.id === assignId); await request(`/api/leads/${encodeURIComponent(assignId)}`, { method: 'PATCH', body: JSON.stringify({ assignedTo: e.target.value, expectedVersion: lead.version }) }); toast('Ответственный обновлён'); await loadAll(); }
    if (taskId) { const task = state.tasks.find(t => t.id === taskId); await request(`/api/tasks/${encodeURIComponent(taskId)}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value, expectedVersion: task.version }) }); toast('Статус задачи обновлён'); await loadAll(); }
  } catch (error) { toast(`Ошибка: ${error.message}`, 'error'); await loadAll(); }
});
document.addEventListener('click', async e => {
  const toggle = e.target.closest('[data-task-toggle]'); const schedule = e.target.closest('[data-task-schedule]'); const replay = e.target.closest('[data-replay-event]');
  try {
    if (toggle) { const task = state.tasks.find(t => t.id === toggle.dataset.taskToggle); await request(`/api/tasks/${encodeURIComponent(task.id)}`, { method: 'PATCH', body: JSON.stringify({ status: task.status === 'done' ? 'open' : 'done', expectedVersion: task.version }) }); toast(task.status === 'done' ? 'Задача возвращена в работу' : 'Задача отмечена выполненной'); await loadAll(); }
    if (schedule) { const dueAt = prompt('Введите местное время в формате YYYY-MM-DDTHH:mm (например, 2026-10-25T10:30):'); if (dueAt === null) return; if (!dueAt.trim()) throw new Error('Срок не задан'); const parsed = new Date(dueAt); if (Number.isNaN(parsed.getTime())) throw new Error('Некорректный формат даты и времени'); await request(`/api/tasks/${encodeURIComponent(schedule.dataset.taskSchedule)}`, { method: 'PATCH', body: JSON.stringify({ dueAt: parsed.toISOString(), expectedVersion: state.tasks.find(t => t.id === schedule.dataset.taskSchedule).version }) }); toast('Срок задачи назначен'); await loadAll(); }
    if (replay) { const event = state.events.find(x => x.id === replay.dataset.replayEvent); const result = await request('/api/events/ingest', { method: 'POST', body: JSON.stringify({ provider: event.provider, externalEventId: event.externalEventId, type: event.type, ...(event.leadId ? { leadId: event.leadId } : {}) }) }); toast(result.duplicate ? `Дубликат корректно распознан · доставок: ${result.item.deliveryCount}` : 'Событие принято'); await loadAll(); }
  } catch (error) { toast(`Ошибка: ${error.message}`, 'error'); }
});
window.addEventListener('hashchange', () => { const view = location.hash.slice(1); if (['overview', 'leads', 'tasks', 'events', 'audit'].includes(view)) go(view); });
const initial = location.hash.slice(1); go(['overview', 'leads', 'tasks', 'events', 'audit'].includes(initial) ? initial : 'overview');
fetch('/api/runtime', { cache: 'no-store' }).then(response => { if (!response.ok) throw new Error('runtime_unavailable'); return response.json(); }).then(runtime => { if (!runtime.authProxyEnabled) loadAll(); }).catch(() => {});


// Authenticated Event Core workspace. This path never reads or writes demo JSON data.
function crmCalendarDateOnly(date) { const value = new Date(date); return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, '0'), String(value.getDate()).padStart(2, '0')].join('-'); }
function crmCalendarWeekStart(value = new Date()) { const date = new Date(value); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() - ((date.getDay() + 6) % 7)); return crmCalendarDateOnly(date); }
function crmCalendarAddDays(value, days) { const date = new Date(value + 'T12:00:00'); date.setDate(date.getDate() + days); return crmCalendarDateOnly(date); }
function crmCalendarDateTimeInput(value) { const date = new Date(value); if (Number.isNaN(date.getTime())) return ''; return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }

const crmCommandRetryKeys = new WeakMap();
function crmStableCommandPayload(value) {
  if (Array.isArray(value)) return value.map(crmStableCommandPayload);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, crmStableCommandPayload(value[key])]));
  return value;
}
async function crmCommandRequestId(element, payload, scope) {
  if (!element || typeof element !== 'object') throw new TypeError('crm_command_element_required');
  const serialized = JSON.stringify(crmStableCommandPayload(payload));
  let fingerprint = serialized;
  if (window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
    fingerprint = Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, '0')).join('');
  }
  const previous = crmCommandRetryKeys.get(element);
  if (previous?.fingerprint === fingerprint) return previous.requestId;
  if (previous?.storageKey) { try { window.sessionStorage.removeItem(previous.storageKey); } catch {} }
  const storageKey = 'keyos:crm-command:' + scope + ':' + fingerprint;
  let requestId = null;
  try { requestId = window.sessionStorage.getItem(storageKey); } catch {}
  if (!requestId) {
    requestId = window.crypto?.randomUUID?.() || ('crm-' + Date.now() + '-' + Math.random().toString(36).slice(2));
    try { window.sessionStorage.setItem(storageKey, requestId); } catch {}
  }
  crmCommandRetryKeys.set(element, { fingerprint, requestId, storageKey });
  return requestId;
}
function crmClearCommandRequestId(element) {
  const previous = crmCommandRetryKeys.get(element);
  if (previous?.storageKey) { try { window.sessionStorage.removeItem(previous.storageKey); } catch {} }
  crmCommandRetryKeys.delete(element);
}

const crmState = { user: null, leads: [], tasks: [], agents: [], workload: { summary: null, loading: false, error: '', requestSequence: 0 }, selectedLeadId: null, leadCursor: null, hasMoreLeads: false, loadingMoreLeads: false, recordTab: 'details', timeline: { leadId: null, loading: false, error: '', items: [], requestSequence: 0 }, relations: { leadId: null, loading: false, error: '', item: null, requestSequence: 0 }, deals: { items: [], loading: false, error: '', properties: [], propertiesLoading: false, requestSequence: 0, inboxItems: [], inboxLoading: false, inboxError: '', inboxRequestSequence: 0, lifecycle: {}, lifecycleLoading: {}, lifecycleError: {}, lifecycleRequestSequence: {}, lifecyclePending: {}, finance: {}, financeLoading: {}, financeError: {}, financeRequestSequence: {}, attachments: {}, attachmentsLoading: {}, attachmentsError: {}, attachmentsRequestSequence: {} }, reassignment: { leadId: null, loading: false, error: '', preview: null, requestId: null, needsRefresh: false }, buyerMatching: { leadId: null, loading: false, error: '', requirement: null, shortlist: [], suggestions: [], requestSequence: 0, pendingRequests: {} }, view: 'leads', calendar: { fromDate: crmCalendarWeekStart(), assigneeId: '', events: [], loading: false, error: '', requestSequence: 0, properties: [], propertiesLoading: false, propertiesError: '', propertiesRequestSequence: 0, showCreate: false, editingEventId: null, followUpEventId: null, editingItem: null, editTrigger: null, propertyPicker: { sequence: 0, loading: false, items: [], query: '', selectedIds: [], error: '' }, formError: '', pendingCommands: {} }, contactIdentityReview: { cases: [], merges: [], loading: false, error: '', requestSequence: 0, pendingRequests: {} }, catalog: { kind: 'developers', developers: [], projects: [], properties: [], query: '', status: '', externalAvailability: '', projectId: '', limit: 50, offset: 0, total: 0, requestSequence: 0, loading: false, error: '', selectedId: null }, loading: false, error: '' };
function readCrmCatalogUrlState() {
  const params = new URLSearchParams(window.location.search);
  const kind = params.get('crmCatalogKind');
  if (!Object.hasOwn(CRM_CATALOG_LABELS, kind)) return null;
  const query = (params.get('crmCatalogQuery') || '').slice(0, 200);
  const catalogRecordId = params.get('crmCatalogRecord') || '';
  const projectId = params.get('crmCatalogProject') || '';
  const rawOffset = Number(params.get('crmCatalogOffset') || 0);
  const requestedStatus = params.get('crmCatalogStatus') || '';
  const requestedAvailability = params.get('crmCatalogAvailability') || '';
  const validStatuses = kind === 'developers' ? ['active','inactive'] : ['active','completed','paused','archived'];
  return {
    kind,
    query,
    offset: Number.isSafeInteger(rawOffset) && rawOffset >= 0 && rawOffset <= 100000 ? rawOffset : 0,
    status: kind !== 'properties' && validStatuses.includes(requestedStatus) ? requestedStatus : '',
    externalAvailability: kind === 'properties' && ['unknown','available','unavailable'].includes(requestedAvailability) ? requestedAvailability : '',
    projectId: kind === 'properties' && /^[0-9a-f-]{36}$/i.test(projectId) ? projectId : '',
    catalogRecordId:/^[0-9a-f-]{36}$/i.test(catalogRecordId) ? catalogRecordId : null
  };
}
function writeCrmCatalogUrlState(method = 'push') {
  const url = new URL(window.location.href);
  const params = url.searchParams;
  params.set('crmView', 'catalog');
  ['crmCalendarFrom','crmCalendarAssignee'].forEach(key => params.delete(key));
  if (crmState.view === 'catalog') {
    params.set('crmCatalogKind', crmState.catalog.kind);
    if (crmState.catalog.query) params.set('crmCatalogQuery', crmState.catalog.query); else params.delete('crmCatalogQuery');
    if (crmState.catalog.selectedId) params.set('crmCatalogRecord', crmState.catalog.selectedId); else params.delete('crmCatalogRecord');
    if (crmState.catalog.offset) params.set('crmCatalogOffset', String(crmState.catalog.offset)); else params.delete('crmCatalogOffset');
    if (crmState.catalog.status) params.set('crmCatalogStatus', crmState.catalog.status); else params.delete('crmCatalogStatus');
    if (crmState.catalog.externalAvailability) params.set('crmCatalogAvailability', crmState.catalog.externalAvailability); else params.delete('crmCatalogAvailability');
    if (crmState.catalog.projectId) params.set('crmCatalogProject', crmState.catalog.projectId); else params.delete('crmCatalogProject');
  } else {
    ['crmCatalogKind','crmCatalogQuery','crmCatalogRecord','crmCatalogOffset','crmCatalogStatus','crmCatalogAvailability','crmCatalogProject'].forEach(key => params.delete(key));
  }
  const state = { crmView: crmState.view, crmCatalogKind: crmState.catalog.kind, crmCatalogQuery: crmState.catalog.query, crmCatalogRecord: crmState.catalog.selectedId };
  if (method === 'replace') history.replaceState(state, '', url);
  else history.pushState(state, '', url);
}
function writeCrmUrlState() {
  const url = new URL(window.location.href), params = url.searchParams;
  params.set('crmView', 'leads');
  ['crmCalendarFrom','crmCalendarAssignee'].forEach(key => params.delete(key));
  const recordId = crmState.selectedLeadId;
  let recordTab='details';
  recordTab=crmState.recordTab||recordTab;
  
  if (recordId) params.set('crmRecord', recordId); else params.delete('crmRecord');
  if(recordId&&['details','actions','timeline','matching','relations','deals'].includes(recordTab))params.set('crmRecordTab',recordTab);
  else params.delete('crmRecordTab');
  history.pushState({ crmRecord: recordId, crmRecordTab: recordTab }, '', url);
}
function readCrmUrlState() {
  const params = new URLSearchParams(window.location.search);
  const recordId = params.get('crmRecord');
  const tab = params.get('crmRecordTab');
  const requestedView = params.get('crmView');
  const view = requestedView === 'calendar' || requestedView === 'deals' ? requestedView : 'leads';
  if (!['details','actions','timeline','matching','relations','deals'].includes(tab)) return { view, recordId, recordTab:null };
  return { view, recordId, recordTab: tab };
}
function readCrmCalendarUrlState() {
  const params = new URLSearchParams(window.location.search);
  const rawDate = params.get('crmCalendarFrom') || crmCalendarWeekStart();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? new Date(rawDate + 'T12:00:00') : new Date(NaN);
  const fromDate = Number.isNaN(date.getTime()) || crmCalendarDateOnly(date) !== rawDate ? crmCalendarWeekStart() : rawDate;
  const requestedAssignee = params.get('crmCalendarAssignee') || '';
  const assigneeId = crmState.user?.role === 'manager' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedAssignee) ? requestedAssignee : '';
  return { fromDate, assigneeId };
}
function writeCrmCalendarUrlState() {
  const url = new URL(window.location.href), params = url.searchParams;
  params.set('crmView', 'calendar'); params.set('crmCalendarFrom', crmState.calendar.fromDate);
  if (crmState.user?.role === 'manager' && crmState.calendar.assigneeId) params.set('crmCalendarAssignee', crmState.calendar.assigneeId); else params.delete('crmCalendarAssignee');
  ['crmRecord','crmRecordTab','crmCatalogKind','crmCatalogQuery','crmCatalogRecord','crmCatalogOffset','crmCatalogStatus','crmCatalogAvailability','crmCatalogProject'].forEach(key => params.delete(key));
  history.pushState({ crmView: 'calendar' }, '', url);
}
function restoreCrmWorkspaceUrlState() {
  const parsed = readCrmUrlState();
  if (parsed.view === 'calendar') { crmState.view = 'calendar'; Object.assign(crmState.calendar, readCrmCalendarUrlState()); return; }
  if (parsed.view === 'deals') { crmState.view = 'deals'; return; }
  crmState.view = 'leads';
  const allowedTabs = crmState.user?.role==='agent' ? ['details','actions','matching','relations','deals'] : ['details','actions','timeline','matching','relations','deals'];
  if (crmState.user?.role==='agent' && parsed.recordTab === 'timeline') parsed.recordTab = null;
  
  crmState.selectedLeadId = parsed.recordId && crmState.leads.some(item => item.lead_id === parsed.recordId) ? parsed.recordId : (crmState.leads[0]?.lead_id || null);
  crmState.recordTab = allowedTabs.includes(parsed.recordTab) ? parsed.recordTab : 'details';
}
function writeCrmWorkspaceUrlState() {
  const url = new URL(window.location.href);
  url.searchParams.set('crmView', crmState.view);
  if (crmState.view !== 'leads') ['crmRecord','crmRecordTab'].forEach(key=>url.searchParams.delete(key));
  if (crmState.view !== 'catalog') ['crmCatalogKind','crmCatalogQuery','crmCatalogRecord','crmCatalogOffset','crmCatalogStatus','crmCatalogAvailability','crmCatalogProject'].forEach(key=>url.searchParams.delete(key));
  if (crmState.view !== 'calendar') ['crmCalendarFrom','crmCalendarAssignee'].forEach(key=>url.searchParams.delete(key));
  history.pushState({ crmView: crmState.view }, '', url);
}
async function crmRequest(path, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const headers = { ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) };
  if (method !== 'GET') {
    const token = window.KEYOS_AUTH?.getCsrfToken?.();
    if (!token) throw new Error('Сессия не подтверждена. Войдите повторно.');
    headers['x-csrf-token'] = token;
  }
  const response = await fetch(path, { method, cache: 'no-store', credentials: 'same-origin', headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}) });
  let body; try { body = await response.json(); } catch { body = {}; }
  if (!response.ok) {
    const messages = { unauthorized: 'Сессия истекла. Обновите страницу и войдите снова.',
      forbidden: 'У вашей учётной записи нет доступа к этому действию.',
      mutation_request_rejected: 'Проверка безопасности не пройдена. Войдите повторно.',
      crm_temporarily_unavailable: 'CRM временно недоступна.', attachment_storage_unavailable: 'Приватное файловое хранилище не настроено.', attachment_scanner_unavailable: 'Антивирусная проверка недоступна. Файл не принят.', commission_evidence_schema_unavailable: 'Схема вложений ещё не активирована.', commission_basis_evidence_attachment_required: 'Нужно привязать проверенный и одобренный документ основания комиссии.' };
    const error = new Error(messages[body.error] || ('Ошибка CRM: ' + (body.error || response.status))); error.status = response.status; error.code = body.error || ''; throw error;
  }
  return body;
}
async function buyerCommandRequestId(key, payload) {
  const serialized = JSON.stringify(payload);
  let fingerprint;
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
    fingerprint = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
  } catch {
    // The fallback is only a local retry discriminator; never persist the raw payload.
    let hash = 2166136261;
    for (let index = 0; index < serialized.length; index += 1) {
      hash = Math.imul(hash ^ serialized.charCodeAt(index), 16777619);
    }
    fingerprint = 'fallback-' + (hash >>> 0).toString(16);
  }
  const actor = crmState.user?.id || 'anonymous';
  const storageKey = 'keyos:buyer-command:' + actor + ':' + key;
  const memory = crmState.buyerMatching.pendingRequests[key];
  if (memory?.fingerprint === fingerprint) return memory.requestId;
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (stored?.fingerprint === fingerprint && typeof stored.requestId === 'string') {
      crmState.buyerMatching.pendingRequests[key] = stored;
      return stored.requestId;
    }
  } catch {}
  const pending = { fingerprint, requestId: crypto.randomUUID() };
  crmState.buyerMatching.pendingRequests[key] = pending;
  try { sessionStorage.setItem(storageKey, JSON.stringify(pending)); } catch {}
  return pending.requestId;
}
function finishBuyerCommand(key, requestId) {
  const actor = crmState.user?.id || 'anonymous';
  const storageKey = 'keyos:buyer-command:' + actor + ':' + key;
  const pending = crmState.buyerMatching.pendingRequests[key];
  if (pending?.requestId === requestId) delete crmState.buyerMatching.pendingRequests[key];
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (stored?.requestId === requestId) sessionStorage.removeItem(storageKey);
  } catch {}
}
let crmLeadListLoadSequence = 0;
async function loadCrmLeads({ append = false, render = true } = {}) {
  if (append && crmState.loadingMoreLeads) return;
  const loadSequence = ++crmLeadListLoadSequence;
  const before = append ? crmState.leadCursor : null;
  if (append) {
    crmState.loadingMoreLeads = true;
    renderCrmWorkspace();
  }
  const params = new URLSearchParams({ limit: '50' });
  if (before) params.set('before', before);
  try {
    const result = await crmRequest('/api/crm/leads?' + params.toString());
    if (loadSequence !== crmLeadListLoadSequence) return;
    const items = Array.isArray(result.items) ? result.items : [];
    if (append) {
      const known = new Set(crmState.leads.map(item => item.lead_id));
      crmState.leads = crmState.leads.concat(items.filter(item => !known.has(item.lead_id)));
    } else {
      crmState.leads = items;
    }
    crmState.leadCursor = result.nextCursor || null;
    crmState.hasMoreLeads = Boolean(result.nextCursor);
  } catch (error) {
    if (loadSequence === crmLeadListLoadSequence) crmState.error = error.message;
  } finally {
    if (loadSequence === crmLeadListLoadSequence) {
      crmState.loadingMoreLeads = false;
      if (render) renderCrmWorkspace();
    }
  }
}
async function loadManagerWorkload({ render = true } = {}) {
  const state = crmState.workload;
  const requestSequence = ++state.requestSequence;
  if (crmState.user?.role !== 'manager') {
    state.summary = null; state.loading = false; state.error = '';
    return;
  }
  state.loading = true; state.error = '';
  try {
    const result = await crmRequest('/api/crm/workload');
    if (state.requestSequence !== requestSequence || crmState.user?.role !== 'manager') return;
    state.summary = result.item || null;
  } catch (error) {
    if (state.requestSequence === requestSequence && crmState.user?.role === 'manager') state.error = error.message;
  } finally {
    if (state.requestSequence === requestSequence && crmState.user?.role === 'manager') {
      state.loading = false;
      if (render) renderCrmWorkspace();
    }
  }
}
async function loadBuyerMatching(leadId) {
  if (!leadId || crmState.view !== 'leads') return;
  const state = crmState.buyerMatching, requestSequence = ++state.requestSequence;
  state.leadId = leadId; state.loading = true; state.error = ''; state.requirement = null; state.shortlist = []; state.suggestions = [];
  if (crmState.recordTab === 'matching') renderCrmWorkspace();
  try {
    const result = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/buyer-matching');
    if (state.requestSequence !== requestSequence || crmState.selectedLeadId !== leadId || crmState.view !== 'leads') return;
    state.requirement = result.requirement || null;
    state.shortlist = Array.isArray(result.shortlist) ? result.shortlist : [];
    state.suggestions = Array.isArray(result.suggestions) ? result.suggestions : [];
  } catch (error) {
    if (state.requestSequence === requestSequence && crmState.selectedLeadId === leadId && crmState.view === 'leads') state.error = error.message;
  } finally {
    if (state.requestSequence === requestSequence && crmState.selectedLeadId === leadId && crmState.view === 'leads') {
      state.loading = false;
      if (crmState.recordTab === 'matching') renderCrmWorkspace();
    }
  }
}
function renderBuyerMatchingPanel(lead) {
  const state = crmState.buyerMatching, req = state.leadId === lead.lead_id ? state.requirement : null;
  const busy = state.loading && state.leadId === lead.lead_id;
  const val = key => req?.[key] ?? '';
  const arrayVal = key => Array.isArray(req?.[key]) ? req[key].join(', ') : '';
  const importance = req?.criterion_importance || {};
  const importanceSelect = (key,label,fallback) => '<label class="crm-bm-field"><span>'+label+'</span><select name="importance_'+key+'">'+
    [['required','Обязательно'],['preferred','Желательно'],['informational','Для информации']].map(([value,title])=>'<option value="'+value+'" '+((importance[key]||fallback)===value?'selected':'')+'>'+title+'</option>').join('')+'</select></label>';
  const field = (name,label,value,type='text',attrs='') => '<label class="crm-bm-field"><span>'+label+'</span><input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'></label>';
  const availabilityObservation = item => {
    const status = item.property_status === 'available' ? 'доступен по последней проверке' : item.property_status === 'unavailable' ? 'недоступен по последней проверке' : 'доступность неизвестна';
    const source = item.availability_source_label || item.availability_source_kind || 'источник не указан';
    const checkedAt = item.availability_checked_at ? new Date(item.availability_checked_at).toLocaleString('ru-RU') : 'время проверки не указано';
    return '<small class="crm-hint">Внешняя доступность: '+esc(status)+' · источник: '+esc(source)+' · проверено: '+esc(checkedAt)+'. Это наблюдение, не бронь.</small>';
  };
  const shortlist = state.shortlist.map(item =>
    '<article class="crm-bm-item"><div><strong>'+esc(item.project_name||'ЖК')+' · '+esc(item.unit_number||'Объект')+'</strong><small>'+esc(item.developer_name||'Застройщик')+' · '+esc(item.city||'Город не указан')+' · '+esc(item.price==null?'Цена не указана':Number(item.price).toLocaleString('ru-RU')+' '+(item.currency||'RUB'))+'</small>'+availabilityObservation(item)+'</div>'+
    '<select data-bm-shortlist-status="'+esc(item.id)+'"><option value="proposed" '+(item.status==='proposed'?'selected':'')+'>Предложен</option><option value="presented" '+(item.status==='presented'?'selected':'')+'>Показан</option><option value="interested" '+(item.status==='interested'?'selected':'')+'>Интересен</option><option value="rejected" '+(item.status==='rejected'?'selected':'')+'>Отказ</option><option value="removed" '+(item.status==='removed'?'selected':'')+'>Убрать</option></select></article>'
  ).join('');
  const suggestions = state.suggestions.map(item => {
    const m=item.matchingV2||{}, disposition={qualified:'Подходит',needs_review:'Нужна проверка',near_match:'Есть расхождение'}[m.disposition]||'Нет оценки';
    const criteria=(m.criteria||[]).map(c=>'<li><span>'+esc(c.label)+'</span><strong>'+esc(c.status==='match'?'Совпадает':c.status==='mismatch'?'Не совпадает':c.status==='unsupported'?'Нет данных в каталоге':'Не проверено')+'</strong><small>'+esc(c.explanation)+'</small></li>').join('');
    return '<article class="crm-bm-suggestion"><div class="crm-bm-suggestion-head"><div><strong>'+esc(item.project_name||'ЖК')+' · '+esc(item.unit_number||'Объект')+'</strong><small>'+esc(item.developer_name||'Застройщик')+' · '+esc(item.city||'Город не указан')+' · '+esc(item.price==null?'Цена не указана':Number(item.price).toLocaleString('ru-RU')+' '+(item.currency||'RUB'))+'</small>'+availabilityObservation(item)+'</div><span class="crm-bm-disposition">'+esc(disposition)+'</span></div>'+
    '<p class="crm-hint">Покрытие критериев поиска: '+esc(m.coveragePercent??0)+'% · Соответствие предпочтениям: '+esc(m.preferenceScore==null?'—':m.preferenceScore+'%')+' · Уверенность данных: '+esc(m.dataConfidence||'недостаточно')+'</p>'+
    '<p class="crm-hint">Проценты показывают соответствие критериям подбора, а не финансовую готовность или вероятность покупки.</p>'+
    '<details><summary>Почему объект в подборе</summary><ul>'+criteria+'</ul></details><button type="button" class="outline-button" data-bm-add="'+esc(item.id)+'">Добавить в shortlist</button></article>';
  }).join('');
  if (state.leadId !== lead.lead_id || busy) return '<section class="crm-panel crm-buyer-matching"><h3>Требования и подбор</h3><p class="crm-empty">Загружаем требования, shortlist и предложения каталога…</p></section>';
  return '<section class="crm-panel crm-buyer-matching"><div class="crm-panel-heading"><div><p class="eyebrow">ПОТРЕБНОСТЬ ПОКУПАТЕЛЯ</p><h3>Требования и подбор</h3></div><button type="button" class="outline-button" data-bm-refresh>Обновить</button></div>'+
    (state.error?'<p class="crm-error" role="alert">'+esc(state.error)+'</p>':'')+
    '<form id="buyerRequirementForm" data-lead-id="'+esc(lead.lead_id)+'"><div class="crm-bm-grid">'+
    field('city','Город',val('city'))+field('districts','Районы (через запятую)',arrayVal('districts'))+
    field('budgetMin','Стоимость покупки от, ₽',val('budget_min'),'number','min="0" step="1"')+field('budgetMax','Стоимость покупки до, ₽',val('budget_max'),'number','min="0" step="1"')+'<p class="crm-hint crm-bm-wide">Указывайте диапазон со слов покупателя. Это критерий поиска объектов, а не подтверждение платёжеспособности или порог допуска.</p>'+
    field('roomsMin','Комнат от',val('rooms_min'),'number','min="0" step="1"')+field('roomsMax','Комнат до',val('rooms_max'),'number','min="0" step="1"')+
    field('areaMinSqm','Площадь от, м²',val('area_min_sqm'),'number','min="0" step="0.01"')+field('areaMaxSqm','Площадь до, м²',val('area_max_sqm'),'number','min="0" step="0.01"')+
    '<label class="crm-bm-field"><span>Тип недвижимости</span><select name="propertyType"><option value="">Не указан</option>'+[['apartment','Квартира'],['house','Дом'],['townhouse','Таунхаус'],['land','Участок'],['commercial','Коммерческая'],['other','Другое']].map(([v,l])=>'<option value="'+v+'" '+(val('property_type')===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
    '<label class="crm-bm-field"><span>Ипотека рассматривается?</span><select name="mortgagePreferred"><option value="">Не важно</option><option value="true" '+(val('mortgage_preferred')===true?'selected':'')+'>Предпочтительно</option><option value="false" '+(val('mortgage_preferred')===false?'selected':'')+'>Не нужна</option></select><small class="crm-muted">Это предпочтение покупателя, а не статус заявки или подтверждение одобрения банка.</small></label>'+
    field('paymentMethods','Планируемый способ финансирования (через запятую)',arrayVal('payment_methods'))+field('desiredMoveIn','Желаемый срок переезда',val('desired_move_in'),'date')+
    '<label class="crm-bm-check"><input type="checkbox" name="propertyTypeExplicit" '+(val('property_type_explicit')===true?'checked':'')+'> Тип недвижимости явно подтверждён покупателем</label>'+
    '<details class="crm-bm-importance"><summary>Важность критериев · обязательно / желательно / для информации</summary><div class="crm-bm-grid">'+
    importanceSelect('city','Город','preferred')+importanceSelect('districts','Район','informational')+
    importanceSelect('budget','Стоимость покупки','preferred')+importanceSelect('rooms','Комнаты','preferred')+
    importanceSelect('area','Площадь','preferred')+importanceSelect('propertyType','Тип недвижимости','informational')+
    importanceSelect('paymentMethods','Способ финансирования','informational')+importanceSelect('mortgagePreferred','Ипотека рассматривается?','informational')+
    importanceSelect('desiredMoveIn','Срок переезда','informational')+'</div></details>'+
    '<label class="crm-bm-field crm-bm-wide"><span>Финансовый контекст и комментарий</span><textarea name="notes" rows="2" maxlength="3000">'+esc(val('notes'))+'</textarea><small class="crm-muted">Фиксируйте только сведения, влияющие на подбор и следующий шаг. Разделяйте слова клиента и подтверждённые данные, указывайте источник и дату проверки. Не записывайте паспортные данные, реквизиты, банковские документы и избыточные сведения о долгах.</small></label></div>'+
    '<button class="primary-button" type="submit">Сохранить требования и пересчитать подбор</button></form>'+
    '<div class="crm-bm-section"><h4>Shortlist · '+state.shortlist.length+'</h4>'+(shortlist||'<p class="crm-empty">В shortlist пока нет объектов.</p>')+'</div>'+
    '<div class="crm-bm-section"><h4>Предложения каталога · '+state.suggestions.length+'</h4>'+(suggestions||'<p class="crm-empty">Нет кандидатов. Заполните требования или проверьте каталог застройщика.</p>')+'</div>'+
    '<p class="crm-hint">Подбор объяснимый: неизвестные и неподдерживаемые критерии не считаются совпадением. Это рекомендация, не подтверждение доступности квартиры.</p></section>';
}
async function loadLeadReassignmentPreview(leadId) {
  const state = {
    leadId, loading: true, error: '', preview: null, requestId: null, needsRefresh: false
  };
  crmState.reassignment = state;
  renderCrmWorkspace();
  try {
    const response = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/assignment');
    if (crmState.reassignment !== state) return;
    if (!response.item || !response.item.currentAssigneeId) {
      throw new Error('Лид уже не назначен агенту. Обновите список и повторите действие.');
    }
    state.preview = response.item;
    state.requestId = crypto.randomUUID();
  } catch (error) {
    if (crmState.reassignment === state) state.error = error.message;
  } finally {
    if (crmState.reassignment === state) {
      state.loading = false;
      renderCrmWorkspace();
    }
  }
}
function renderLeadReassignmentPanel(lead) {
  const state = crmState.reassignment;
  if (!state || state.leadId !== lead.lead_id) return '';
  if (state.loading) {
    return '<section class="crm-panel"><h3>Переназначение лида</h3><p class="crm-empty">Загружаем актуального ответственного и список открытых задач…</p></section>';
  }
  if (!state.preview) {
    return '<section class="crm-panel"><div class="crm-panel-heading"><h3>Переназначение лида</h3><button type="button" class="text-button" data-crm-reassign-close>Закрыть</button></div>' +
      '<p class="crm-form-error" role="alert">' + esc(state.error || 'Не удалось получить предпросмотр.') + '</p>' +
      '<button type="button" class="outline-button" data-crm-reassign-refresh>Повторить</button></section>';
  }
  const preview = state.preview;
  const currentAgent = crmState.agents.find(item => item.id === preview.currentAssigneeId);
  const targetAgents = crmState.agents.filter(item => item.id !== preview.currentAssigneeId);
  const targetOptions = targetAgents.map(item =>
    '<option value="' + esc(item.id) + '">' + esc(item.display_name || item.email || 'Агент') + '</option>'
  ).join('');
  const taskRows = (Array.isArray(preview.tasks) ? preview.tasks : []).map(task => {
    const currentRecipient = crmState.agents.find(item => item.id === task.assignedTo);
    const recipientOptions = crmState.agents.map(item =>
      '<option value="' + esc(item.id) + '">' +
      esc(item.display_name || item.email || 'Агент') + '</option>'
    ).join('');
    return '<label class="crm-wide">Открытая задача · ' + esc(task.taskId) +
      '<small class="crm-muted">Текущий исполнитель: ' + esc(currentRecipient?.display_name || currentRecipient?.email || 'Нет активного агента в списке') +
      ' · Срок: ' + esc(fmtDate(task.dueAt, true)) + ' · Приоритет: ' + esc(task.priority || 'обычный') + '</small>' +
      '<select name="taskRecipient_' + esc(task.taskId) + '" required><option value="">Выберите активного агента…</option>' +
      recipientOptions + '</select></label>';
  }).join('');
  const conflictMessage = state.needsRefresh
    ? 'Состояние лида или набор открытых задач изменились после предпросмотра. Обновите предпросмотр перед повторной попыткой.'
    : state.error;
  return '<section class="crm-panel crm-reassignment"><div class="crm-panel-heading"><div><p class="eyebrow">ПЕРЕДАЧА ОТВЕТСТВЕННОСТИ</p><h3>Переназначить лид</h3></div>' +
    '<button type="button" class="text-button" data-crm-reassign-close>Закрыть</button></div>' +
    '<p class="crm-hint">Текущий ответственный: ' + esc(currentAgent?.display_name || currentAgent?.email || 'Агент не найден среди активных') +
    '. Версия лида: ' + esc(preview.leadVersion) + '.</p>' +
    '<form id="crmReassignmentForm" data-lead-id="' + esc(lead.lead_id) + '">' +
    '<div class="crm-form-grid"><label>Новый ответственный<select name="targetAgentId" required>' +
    '<option value="">Выберите активного агента…</option>' + targetOptions + '</select></label>' +
    '<label>Причина переназначения<input name="reason" required maxlength="1000" placeholder="Укажите причину передачи лида"></label>' +
    (taskRows || '<p class="crm-hint crm-wide">Открытых задач нет. Переназначение не затронет завершённые или отменённые задачи.</p>') +
    '</div>' +
    (targetAgents.length === 0 ? '<p class="crm-form-error" role="alert">Нет другого активного агента, которому можно передать этот лид.</p>' : '') +
    (conflictMessage ? '<p class="crm-form-error" role="alert">' + esc(conflictMessage) + '</p>' : '') +
    '<p class="crm-hint">Для каждой открытой задачи необходимо явно выбрать исполнителя. Можно выбрать текущего исполнителя, если он остаётся активным агентом. Изменения лида и задач выполняются одной транзакцией.</p>' +
    '<div class="crm-create-actions"><button class="primary-button" type="submit" ' + (state.needsRefresh || targetAgents.length === 0 ? 'disabled' : '') + '>Подтвердить переназначение</button>' +
    (state.needsRefresh ? '<button type="button" class="outline-button" data-crm-reassign-refresh>Обновить предпросмотр</button>' : '') +
    '</div></form></section>';
}
async function loadCrmLeadTimeline(leadId) {
  if (!leadId || crmState.user?.role !== 'manager') return;
  const state = crmState.timeline, requestSequence = ++state.requestSequence;
  state.leadId = leadId; state.loading = true; state.error = ''; state.items = [];
  renderCrmWorkspace();
  try {
    const result = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/interactions?limit=50');
    if (state.requestSequence !== requestSequence || crmState.selectedLeadId !== leadId) return;
    state.items = Array.isArray(result.items) ? result.items : [];
  } catch (error) {
    if (state.requestSequence === requestSequence && crmState.selectedLeadId === leadId) state.error = error.message;
  } finally {
    if (state.requestSequence === requestSequence && crmState.selectedLeadId === leadId) {
      state.loading = false;
      renderCrmWorkspace();
    }
  }
}
async function loadCrmLeadRelations(leadId) {
  if (!leadId) return;
  const state = crmState.relations, requestSequence = ++state.requestSequence;
  state.leadId = leadId; state.loading = true; state.error = ''; state.item = null;
  renderCrmWorkspace();
  try {
    const result = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/relations');
    if (state.requestSequence !== requestSequence || crmState.selectedLeadId !== leadId) return;
    state.item = result.item || null;
  } catch (error) {
    if (state.requestSequence === requestSequence && crmState.selectedLeadId === leadId) state.error = error.message;
  } finally {
    if (state.requestSequence === requestSequence && crmState.selectedLeadId === leadId) {
      state.loading = false;
      renderCrmWorkspace();
    }
  }
}
function renderLeadTimelinePanel(lead) {
  const state = crmState.timeline;
  if (state.leadId !== lead.lead_id || state.loading) return '<section class="crm-panel"><h3>Активность по лиду</h3><p class="crm-empty">Загружаем историю…</p></section>';
  if (state.error) return '<section class="crm-panel"><h3>Активность по лиду</h3><p class="crm-error" role="alert">' + esc(state.error) + '</p><button type="button" class="outline-button" data-crm-timeline-refresh>Повторить</button></section>';
  const items = state.items.map(item => {
    const showing = item.event_purpose === 'showing';
    const heading = showing ? 'Показ недвижимости' : (item.title || [item.channel, item.direction].filter(Boolean).join(' · ') || 'Событие');
    const details = [item.channel, item.direction].filter(Boolean).join(' · ');
    const properties = Array.isArray(item.properties) ? item.properties : [];
    const propertyLabels = properties.map(property => [property.project_name, property.unit_number ? '№ ' + property.unit_number : '', property.building ? 'корпус ' + property.building : '', property.section ? 'секция ' + property.section : ''].filter(Boolean).join(', '));
    return '<article class="crm-timeline-item"><div><strong>' + esc(heading) + '</strong><small>' + esc(item.actor_name || 'Сотрудник') + ' · ' + esc(fmtDate(item.occurred_at, true)) + '</small></div>' +
      (details ? '<p>' + esc(details) + '</p>' : '') +
      (showing && item.location ? '<p>Место: ' + esc(item.location) + '</p>' : '') +
      (showing && propertyLabels.length ? '<p>Объекты: ' + esc(propertyLabels.join('; ')) + '</p>' : '') +
      (item.outcome ? '<p>' + esc(item.outcome) + '</p>' : '') +
      (item.task_status ? '<p>Статус задачи: ' + esc(item.task_status) + '</p>' : '') + '</article>';
  }).join('');
  return '<section class="crm-panel crm-timeline"><div class="crm-panel-heading"><h3>Активность по лиду</h3><button type="button" class="outline-button" data-crm-timeline-refresh>Обновить</button></div>' +
    (items || '<p class="crm-empty">Событий пока нет.</p>') + '</section>';
}
function renderLeadRelationsPanel(lead) {
  const state = crmState.relations;
  if (state.leadId !== lead.lead_id || state.loading) return '<section class="crm-panel"><h3>Связанные записи</h3><p class="crm-empty">Загружаем связи…</p></section>';
  if (state.error) return '<section class="crm-panel"><h3>Связанные записи</h3><p class="crm-error" role="alert">' + esc(state.error) + '</p><button type="button" class="outline-button" data-crm-relations-refresh>Повторить</button></section>';
  const item = state.item;
  if (!item) return '<section class="crm-panel"><h3>Связанные записи</h3><p class="crm-empty">Связанные записи не найдены.</p></section>';
  const tasks = (Array.isArray(item.tasks) ? item.tasks : []).map(task => '<article class="crm-relation-item"><strong>' + esc(crmTaskTypeLabels[task.task_type] || 'Задача') + '</strong><small>' + esc(task.status) + ' · ' + esc(fmtDate(task.dueAt, true)) + '</small></article>').join('');
  const contact = item.contact_name
    ? '<div class="crm-relation-item"><strong>' + esc(item.contact_name) + '</strong><small>' + esc(item.contact_phone || item.contact_email || 'Контакт без телефона и email') + '</small></div>'
    : '<div class="crm-relation-item"><strong>Контакт связан с лидом</strong><small>Персональные данные доступны ответственному агенту.</small></div>';
  return '<section class="crm-panel crm-relations"><div class="crm-panel-heading"><h3>Связанные записи</h3><button type="button" class="outline-button" data-crm-relations-refresh>Обновить</button></div>' +
    '<h4>Контакт</h4>' + contact + '<h4>Задачи · ' + (Array.isArray(item.tasks) ? item.tasks.length : 0) + '</h4>' + (tasks || '<p class="crm-empty">Связанных задач нет.</p>') + '</section>';
}
function renderLeadStatusPanel(selected) {
  const agent = crmState.user?.role === 'agent';
  const manager = crmState.user?.role === 'manager';
  let detail = '';
  if (selected && (agent || manager) && ['new', 'in_progress', 'closed'].includes(selected.status) && Number.isSafeInteger(Number(selected.lifecycle_version))) {
    const nextStatus = selected.status === 'new' ? 'in_progress' : selected.status === 'in_progress' ? 'closed' : (manager ? 'in_progress' : '');
    if (nextStatus) {
      const actionLabel = nextStatus === 'closed' ? 'Закрыть лид' : selected.status === 'closed' ? 'Повторно открыть лид' : 'Взять в работу';
      const reasonRequired = nextStatus === 'closed' || selected.status === 'closed';
      detail += '<form id="crmLeadStatusForm" class="crm-panel crm-status-form" data-lead-id="' + esc(selected.lead_id) + '" data-current-status="' + esc(selected.status) + '" data-lifecycle-version="' + esc(selected.lifecycle_version) + '">' +
        '<div class="crm-panel-heading"><div><p class="eyebrow">РАБОЧИЙ СТАТУС</p><h3>Операционное состояние лида</h3></div></div>' +
        '<input type="hidden" name="status" value="' + esc(nextStatus) + '">' +
        '<label>Причина ' + (reasonRequired ? '*' : '(необязательно)') + '<input name="reason" maxlength="500" ' + (reasonRequired ? 'required' : '') + ' placeholder="' + (selected.status === 'closed' ? 'Почему лид открывается повторно' : 'Причина закрытия') + '"></label>' +
        '<p class="crm-form-error" id="crmLeadStatusError" role="alert"></p>' +
        '<button class="primary-button" type="submit">' + actionLabel + '</button>' +
        '<p class="crm-hint">Квалификация и коммерческий результат не меняются. Закрытие невозможно, пока у лида есть открытые задачи.</p></form>';
    }
  }
  return detail;
}

async function loadContactIdentityReviews() {
  const state = crmState.contactIdentityReview;
  if (crmState.view !== 'contactReviews' || crmState.user?.role !== 'manager') return;
  const sequence = ++state.requestSequence;
  state.loading = true; state.error = '';
  renderCrmWorkspace();
  const isCurrent = () => sequence === state.requestSequence && crmState.view === 'contactReviews' && crmState.user?.role === 'manager';
  try {
    const [cases, merges] = await Promise.all([
      crmRequest('/api/crm/contact-identity/reviews?limit=50'),
      crmRequest('/api/crm/contact-identity/merge-events?limit=50')
    ]);
    if (!isCurrent()) return;
    state.cases = Array.isArray(cases.items) ? cases.items : [];
    state.merges = Array.isArray(merges.items) ? merges.items : [];
  } catch (error) {
    if (isCurrent()) state.error = error.message;
  } finally {
    if (isCurrent()) { state.loading = false; renderCrmWorkspace(); }
  }
}

function renderContactIdentityReviewWorkspace() {
  const manager = crmState.user?.role === 'manager';
  const state = crmState.contactIdentityReview;
  if (!manager) return '<div class="crm-workspace"><section class="crm-panel"><h2>Нет доступа</h2><p>Разбор конфликтов контактов доступен только менеджеру.</p></section></div>';
  const cases = state.cases.map(item => {
    const options = [];
    for (const participant of item.participants || []) {
      if (!options.some(option => option.id === participant.canonicalContactId)) {
        options.push({ id: participant.canonicalContactId, label: (participant.name || 'Контакт') + ((participant.phones || [participant.phone]).filter(Boolean).join(', ') ? ' · ' + (participant.phones || [participant.phone]).filter(Boolean).join(', ') : '') + ((participant.emails || [participant.email]).filter(Boolean).join(', ') ? ' · ' + (participant.emails || [participant.email]).filter(Boolean).join(', ') : '') + (participant.provisional ? ' · новый запрос' : '') });
      }
    }
    const participants = (item.participants || []).map(participant =>
      '<article class="crm-contact-identity-participant"><strong>' + esc(participant.name || 'Контакт') +
      (participant.provisional ? ' <span class="crm-muted">· новый запрос</span>' : '') + '</strong>' +
      '<small>Телефон: ' + esc((participant.phones || [participant.phone]).filter(Boolean).join(', ') || 'Не указан') + ' · Email: ' + esc((participant.emails || [participant.email]).filter(Boolean).join(', ') || 'Не указан') +
      (participant.matchedKinds?.length ? ' · Совпадение: ' + esc(participant.matchedKinds.join(', ')) : '') + '</small></article>'
    ).join('');
    return '<article class="crm-panel crm-contact-identity-case"><div class="crm-panel-heading"><div><p class="eyebrow">КОНФЛИКТ ИДЕНТИЧНОСТИ</p><h2>Review case</h2><small class="crm-muted">' +
      esc(item.caseId) + ' · лид ' + esc(item.leadId) + ' · ' + esc(fmtDate(item.createdAt, true)) +
      '</small></div><span class="crm-lead-status">Открыт</span></div><div class="crm-contact-identity-participants">' + participants +
      '</div><label class="crm-catalog-field"><span>Сохраняемый контакт</span><select data-identity-survivor="' + esc(item.caseId) + '">' +
      options.map(option => '<option value="' + esc(option.id) + '">' + esc(option.label) + '</option>').join('') +
      '</select></label><div class="crm-create-actions"><button type="button" class="primary-button" data-identity-merge="' + esc(item.caseId) + '">Объединить контакты</button>' +
      '<p class="crm-hint">Объединение создаёт alias-связи. Контакты и исходные связи не удаляются и не переписываются.</p></div></article>';
  }).join('');
  const merges = state.merges.map(item =>
    '<article class="crm-panel crm-contact-identity-merge"><div class="crm-panel-heading"><div><p class="eyebrow">АКТИВНОЕ ОБЪЕДИНЕНИЕ</p><h3>' +
    esc(item.sourceContact.name || 'Исходный контакт') + ' → ' + esc(item.targetContact.name || 'Сохраняемый контакт') +
    '</h3><small class="crm-muted">' + esc(item.mergeEventId) + ' · ' + esc(fmtDate(item.createdAt, true)) + '</small></div>' +
    '<button type="button" class="outline-button" data-identity-unmerge="' + esc(item.mergeEventId) + '">Отменить объединение</button></div>' +
    '<div class="crm-contact-identity-participants"><article><strong>Исходный контакт</strong><small>Телефон: ' + esc((item.sourceContact.phones || [item.sourceContact.phone]).filter(Boolean).join(', ') || 'Не указан') +
    ' · Email: ' + esc((item.sourceContact.emails || [item.sourceContact.email]).filter(Boolean).join(', ') || 'Не указан') + '</small></article><article><strong>Сохраняемый контакт</strong><small>Телефон: ' +
    esc((item.targetContact.phones || [item.targetContact.phone]).filter(Boolean).join(', ') || 'Не указан') + ' · Email: ' + esc((item.targetContact.emails || [item.targetContact.email]).filter(Boolean).join(', ') || 'Не указан') + '</small></article></div>' +
    '<p class="crm-hint">Отмена снимает только эту alias-связь. Исходные записи остаются на своих контактах; история объединения сохраняется.</p></article>'
  ).join('');
  return '<div class="crm-workspace"><header class="crm-header"><div><p class="eyebrow">KEY OS / EVENT CORE</p><h1>Конфликты контактов</h1><p class="crm-muted">Менеджер · защищённый разбор идентичности и история объединений</p></div>' +
    '<button class="outline-button" type="button" data-identity-refresh ' + (state.loading ? 'disabled' : '') + '>Обновить ↻</button><button class="outline-button" type="button" data-auth-logout>Выйти</button></header>' +
    '<nav class="crm-view-switch"><button type="button" data-crm-view="leads">Лиды</button><button type="button" data-crm-view="calendar">Показы</button><button type="button" data-crm-view="catalog">Каталог недвижимости</button><button type="button" data-crm-view="deals">Бронирования</button><button type="button" data-crm-view="contactReviews" class="active">Конфликты контактов</button></nav>' +
    (state.error ? '<div class="crm-error" role="alert">' + esc(state.error) + '</div>' : '') +
    (state.loading && !state.cases.length && !state.merges.length ? '<section class="crm-panel"><p>Загружаем review cases…</p></section>' : '') +
    '<section class="crm-panel"><div class="crm-panel-heading"><div><p class="eyebrow">ТРЕБУЮТ РЕШЕНИЯ</p><h2>Открытые конфликты</h2></div><span class="crm-muted">' + state.cases.length + '</span></div>' +
    (cases || '<p class="crm-empty">Открытых конфликтов нет.</p>') + '</section>' +
    '<section class="crm-panel"><div class="crm-panel-heading"><div><p class="eyebrow">ИСТОРИЯ</p><h2>Активные объединения</h2></div><span class="crm-muted">' + state.merges.length + '</span></div>' +
    (merges || '<p class="crm-empty">Активных объединений нет.</p>') + '</section>' +
    '<footer class="crm-footer">Контактные данные показываются только менеджеру внутри конкретного review case. Аудит и история не содержат PII.</footer></div>';
}

async function loadCrmCalendar() {
  if (crmState.view !== 'calendar') return;
  const state = crmState.calendar, requestSequence = ++state.requestSequence;
  state.loading = true; state.error = ''; renderCrmWorkspace();
  const from = new Date(state.fromDate + 'T00:00:00'), to = new Date(crmCalendarAddDays(state.fromDate, 7) + 'T00:00:00');
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  if (crmState.user?.role === 'manager' && state.assigneeId) params.set('assigneeId', state.assigneeId);
  try {
    const result = await crmRequest('/api/crm/calendar/events?' + params.toString());
    if (requestSequence !== state.requestSequence || crmState.view !== 'calendar') return;
    state.events = Array.isArray(result.items) ? result.items : [];
  } catch (error) { if (requestSequence === state.requestSequence && crmState.view === 'calendar') state.error = error.message; }
  finally { if (requestSequence === state.requestSequence && crmState.view === 'calendar') { state.loading = false; renderCrmWorkspace(); } }
}
async function loadCrmCalendarProperties() {
  const state = crmState.calendar, requestSequence = ++state.propertiesRequestSequence;
  state.propertiesLoading = true; state.propertiesError = ''; renderCrmWorkspace();
  try {
    const result = await crmRequest('/api/crm/catalog/properties?limit=100&offset=0&externalAvailability=available');
    if (requestSequence !== state.propertiesRequestSequence || crmState.view !== 'calendar') return;
    state.properties = Array.isArray(result.items) ? result.items : [];
  } catch (error) { if (requestSequence === state.propertiesRequestSequence && crmState.view === 'calendar') state.propertiesError = error.message; }
  finally { if (requestSequence === state.propertiesRequestSequence && crmState.view === 'calendar') { state.propertiesLoading = false; renderCrmWorkspace(); } }
}

function closeShowingEditModal() {
  const picker = crmState.calendar.propertyPicker;
  picker.sequence+=1;
  picker.loading=false;
  picker.error='';
  picker.query='';
  picker.items=[];
  picker.selectedIds=[];
  document.querySelector('[data-showing-edit-backdrop]')?.remove();
  crmState.calendar.editingItem=null;
  crmState.calendar.editTrigger=null;
}
async function loadPropertyPicker(scope) {
  const picker = crmState.calendar.propertyPicker;
  const sequence=++picker.sequence;
  picker.loading=true;
  picker.error='';
  renderShowingEditPropertyPicker(scope);
  try {
    const result = await crmRequest('/api/crm/catalog/properties?limit=100&offset=0&externalAvailability=available');
    if(sequence!==picker.sequence)return;
    picker.items=Array.isArray(result.items)?result.items:[];
    picker.selectedIds=picker.selectedIds.filter(id=>picker.items.some(item=>item.id===id));
  } catch(error) {
    if(sequence===picker.sequence)picker.error=error.message;
  } finally {
    if(sequence===picker.sequence){picker.loading=false;renderShowingEditPropertyPicker(scope);}
  }
}
async function openShowingEditModal(item, editCalendarEvent) {
  closeShowingEditModal();
  const picker=crmState.calendar.propertyPicker;
  crmState.calendar.editingItem=item;
  crmState.calendar.editTrigger=editCalendarEvent;
  picker.selectedIds=(Array.isArray(item.properties)?item.properties:[]).map(property=>property.id).filter(Boolean);
  const agent=crmState.user?.role==='agent';
  const detailFields=agent
    ? '<label class="crm-wide">Место встречи<input name="location" maxlength="500" value="'+esc(item.location||'')+'"></label><label class="crm-wide">Комментарий<textarea name="description" rows="3" maxlength="4000">'+esc(item.description||'')+'</textarea></label>'
    : '';
  const backdrop=document.createElement('div');
  backdrop.className='crm-showing-edit-backdrop';
  backdrop.dataset.showingEditBackdrop='';
  backdrop.innerHTML='<section class="crm-showing-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="crmShowingEditTitle"><div class="crm-panel-heading"><div><p class="eyebrow">ПОКАЗ НЕДВИЖИМОСТИ</p><h2 id="crmShowingEditTitle">Объекты и детали</h2></div><button type="button" class="text-button" data-showing-edit-close aria-label="Закрыть">Закрыть</button></div><form id="crmShowingEditForm" data-event-id="'+esc(item.id)+'" data-version="'+esc(item.version)+'"><section class="crm-property-picker" data-property-picker="calendar-edit"><label>Найти доступный объект<input type="search" data-property-picker-search="calendar-edit" autocomplete="off" placeholder="ЖК, корпус или номер"></label><div class="crm-property-picker-items" data-property-picker-items="calendar-edit"></div><p class="crm-form-error" data-property-picker-error="calendar-edit" role="alert"></p></section><p class="crm-hint">Для показа должен оставаться выбран хотя бы один доступный объект.</p><div class="crm-form-grid">'+detailFields+'</div><p class="crm-form-error" id="crmShowingEditError" role="alert"></p><div class="crm-create-actions"><button type="submit" class="primary-button">Сохранить изменения</button><button type="button" class="text-button" data-showing-edit-close>Отмена</button></div></form></section>';
  document.body.appendChild(backdrop);
  await loadPropertyPicker('calendar-edit');
  if(!backdrop.isConnected||document.querySelector('[data-showing-edit-backdrop]')!==backdrop)return;
  backdrop.querySelector('[data-property-picker-search="calendar-edit"]')?.focus();
}
function selectPropertyPickerItem(propertyId, scope) {
  const picker=crmState.calendar.propertyPicker;
  const id=String(propertyId||'');
  if(!picker.items.some(item=>item.id===id))return;
  picker.selectedIds=picker.selectedIds.includes(id)?picker.selectedIds.filter(value=>value!==id):[...picker.selectedIds,id];
  renderShowingEditPropertyPicker(scope);
}
function renderShowingEditPropertyPicker(scope) {
  const root=document.querySelector('[data-property-picker="'+scope+'"]');
  if(!root)return;
  const picker=crmState.calendar.propertyPicker;
  const search=root.querySelector('[data-property-picker-search="'+scope+'"]');
  if(search&&search.value!==picker.query)search.value=picker.query;
  const list=root.querySelector('[data-property-picker-items="'+scope+'"]');
  const error=root.querySelector('[data-property-picker-error="'+scope+'"]');
  if(error)error.textContent=picker.error||'';
  if(!list)return;
  if(picker.loading){list.innerHTML='<p class="crm-empty">Загружаем доступные объекты…</p>';return;}
  const query=picker.query.trim().toLocaleLowerCase('ru-RU');
  const items=picker.items.filter(item=>[item.project_name,item.unit_number,item.building,item.section].filter(Boolean).join(' ').toLocaleLowerCase('ru-RU').includes(query));
  list.innerHTML=items.map(item=>{
    const selected=picker.selectedIds.includes(item.id);
    const label=(item.project_name||'ЖК')+' · '+(item.unit_number||'Объект')+(item.building?' · корпус '+item.building:'')+(item.section?' · секция '+item.section:'');
    return '<button type="button" class="crm-property-picker-item '+(selected?'selected':'')+'" data-property-picker-select="'+esc(scope)+'" data-property-id="'+esc(item.id)+'" aria-pressed="'+(selected?'true':'false')+'"><span>'+esc(label)+'</span><strong>'+(selected?'Выбран':'Добавить')+'</strong></button>';
  }).join('')||'<p class="crm-empty">Подходящих доступных объектов нет.</p>';
}
function localDateTimeValue(value) { return crmCalendarDateTimeInput(value); }

function renderCrmCalendarWorkspace() {
  const state = crmState.calendar, manager = crmState.user?.role === 'manager', agent = crmState.user?.role === 'agent';
  const endDate = crmCalendarAddDays(state.fromDate, 6), weekStart = new Date(state.fromDate + 'T12:00:00'), weekEnd = new Date(endDate + 'T12:00:00');
  const weekLabel = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(weekStart) + ' — ' + new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(weekEnd);
  const leads = crmState.leads.filter(lead => agent || Boolean(lead.responsible_user_id));
  const selectedLeadId = leads.some(lead => lead.lead_id === crmState.selectedLeadId) ? crmState.selectedLeadId : (leads[0]?.lead_id || '');
  const leadOptions = leads.map(lead => '<option value="' + esc(lead.lead_id) + '" ' + (lead.lead_id === selectedLeadId ? 'selected' : '') + '>' + esc((lead.interest || 'Запрос покупателя') + (manager ? '' : ' · ' + (lead.contact_name || 'Клиент'))) + '</option>').join('');
  const propertyOptions = state.properties.map(property => '<option value="' + esc(property.id) + '">' + esc((property.project_name || 'ЖК') + ' · ' + (property.unit_number || 'Объект') + (property.building ? ' · корпус ' + property.building : '')) + '</option>').join('');
  const createForm = state.showCreate ? '<form id="crmCalendarCreateShowingForm" class="crm-calendar-create" novalidate>' +
    '<div class="crm-panel-heading"><div><p class="eyebrow">НОВОЕ СОБЫТИЕ</p><h2>Назначить показ</h2></div><button type="button" class="text-button" data-calendar-create-close>Закрыть</button></div>' +
    (state.propertiesLoading ? '<p class="crm-empty">Загружаем доступные объекты…</p>' : state.propertiesError ? '<p class="crm-error" role="alert">' + esc(state.propertiesError) + '</p><button type="button" class="outline-button" data-calendar-properties-retry>Повторить загрузку объектов</button>' :
    '<div class="crm-form-grid"><label class="crm-wide">Лид *<select name="leadId" required><option value="">Выберите лид…</option>' + leadOptions + '</select></label>' +
    '<label class="crm-wide">Объект недвижимости *<select name="propertyId" required><option value="">Выберите доступный объект…</option>' + propertyOptions + '</select></label>' +
    '<label>Начало показа *<input name="startsAt" type="datetime-local" required value="' + esc(crmCalendarDateTimeInput(new Date(Date.now() + 3600000))) + '"></label>' +
    '<label>Окончание показа *<input name="endsAt" type="datetime-local" required value="' + esc(crmCalendarDateTimeInput(new Date(Date.now() + 7200000))) + '"></label>' +
    '<label class="crm-wide">Место встречи<input name="location" maxlength="500" placeholder="Адрес или точка встречи"></label>' +
    '<label class="crm-wide">Комментарий<textarea name="description" rows="2" maxlength="4000" placeholder="Организационные детали показа"></textarea></label></div>' +
    '<p class="crm-hint">Выбираются только объекты, отмеченные доступными по последнему внешнему источнику. Это наблюдение не является бронированием.</p>' +
    (!leads.length ? '<p class="crm-form-error" role="alert">Нет доступных лидов с ответственным агентом. Назначьте лид агенту перед созданием показа.</p>' : '') +
    (!state.properties.length ? '<p class="crm-form-error" role="alert">Нет объектов с подтверждённой внешней доступностью. Обновите каталог объектов.</p>' : '') +
    '<p class="crm-form-error" id="crmCalendarCreateError" role="alert">' + esc(state.formError) + '</p><div class="crm-create-actions"><button class="primary-button" type="submit" ' + (!leads.length || !state.properties.length ? 'disabled' : '') + '>Сохранить показ</button></div>') + '</form>' : '';
  const attendanceLabels = { held: 'Состоялся', buyer_no_show: 'Клиент не пришёл', other_not_held: 'Не состоялся по другой причине' }, statusLabels = { scheduled: 'Запланирован', completed: 'Завершён', cancelled: 'Отменён' };
  const grouped = new Map();
  for (const item of state.events) { const key = crmCalendarDateOnly(item.starts_at); if (!grouped.has(key)) grouped.set(key, []); grouped.get(key).push(item); }
  const days = [...grouped.entries()].sort(([a],[b]) => a.localeCompare(b)).map(([dateKey,items]) => {
    const date = new Date(dateKey + 'T12:00:00'), label = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
    const cards = items.map(item => {
      const showing = item.event_purpose === 'showing', title = manager ? (showing ? 'Показ недвижимости' : 'Встреча') : (item.title || (showing ? 'Показ недвижимости' : 'Встреча'));
      const properties = Array.isArray(item.properties) ? item.properties : [], propertyText = properties.map(property => (property.project_name || 'ЖК') + ' · ' + (property.unit_number || 'Объект')).join(', ');
      const canComplete = showing && item.status === 'scheduled' && Date.parse(item.ends_at) <= Date.now(), canCancel = item.status === 'scheduled' && (manager || Date.parse(item.starts_at) > Date.now());
      const outcome = item.attendance_result ? '<p class="crm-calendar-outcome">Результат: ' + esc(attendanceLabels[item.attendance_result] || item.attendance_result) + '</p>' : '';
      const attendance = showing && item.status === 'completed' && !item.attendance_result ? '<div class="crm-calendar-attendance"><label>Результат показа<select data-calendar-attendance-result="' + esc(item.id) + '"><option value="held">Состоялся</option><option value="buyer_no_show">Клиент не пришёл</option><option value="other_not_held">Не состоялся по другой причине</option></select></label><button type="button" class="primary-button" data-calendar-record-attendance="' + esc(item.id) + '" data-version="' + esc(item.version) + '">Сохранить результат</button></div>' : '';
      const canReschedule = showing && item.status === 'scheduled' && Date.parse(item.starts_at) > Date.now() && (manager || item.responsible_agent_id === crmState.user?.id);
      const currentAttendee = (Array.isArray(item.attendees) ? item.attendees : []).find(attendee => attendee.user_id === crmState.user?.id);
      const responseActions = !showing && item.status === 'scheduled' && currentAttendee?.response === 'pending' ? '<button type="button" class="text-button" data-calendar-response="' + esc(item.id) + '" data-response="accepted">Принять</button><button type="button" class="text-button" data-calendar-response="' + esc(item.id) + '" data-response="declined">Отклонить</button>' : '';
      const actions = (canComplete ? '<button type="button" class="primary-button" data-calendar-complete="' + esc(item.id) + '" data-version="' + esc(item.version) + '">Завершить показ</button>' : '') + (canReschedule ? '<button type="button" class="text-button" data-calendar-reschedule="' + esc(item.id) + '" data-version="' + esc(item.version) + '">Перенести показ</button><button type="button" class="text-button" data-calendar-edit="' + esc(item.id) + '" data-version="' + esc(item.version) + '">Объекты и детали</button>' : '') + (canCancel ? '<button type="button" class="text-button" data-calendar-cancel="' + esc(item.id) + '" data-version="' + esc(item.version) + '">Отменить</button>' : '') + attendance + responseActions;
      const rescheduleForm = crmState.calendar.editingEventId === item.id ? '<form id="crmCalendarRescheduleForm" class="crm-calendar-create" data-version="' + esc(item.version) + '" data-event-id="' + esc(item.id) + '" novalidate><div class="crm-form-grid"><label>Новое начало *<input name="startsAt" type="datetime-local" required value="' + esc(crmCalendarDateTimeInput(item.starts_at)) + '"></label><label>Новое окончание *<input name="endsAt" type="datetime-local" required value="' + esc(crmCalendarDateTimeInput(item.ends_at)) + '"></label></div><p class="crm-form-error" id="crmCalendarRescheduleError" role="alert"></p><div class="crm-create-actions"><button class="primary-button" type="submit">Сохранить время</button><button type="button" class="text-button" data-calendar-reschedule-close>Отмена</button></div></form>' : '';
      const heldShowing = item.attendance_result === 'held';
      const followUpLabel = heldShowing ? 'Зафиксировать впечатление и следующее действие' : item.attendance_result === 'buyer_no_show' ? 'Запланировать повторный контакт' : 'Добавить следующий шаг по клиенту';
      const followUp = showing && item.status === 'completed' && Boolean(item.attendance_result) ? '<button type="button" class="text-button" data-calendar-open-lead="' + esc(item.lead_id) + '"' + (heldShowing ? ' data-calendar-showing-feedback="' + esc(item.id) + '"' : '') + '>' + followUpLabel + '</button>' : '';
      const agentName = manager && item.responsible_agent_name ? '<small>Ответственный: ' + esc(item.responsible_agent_name) + '</small>' : '';
      const contact = agent && item.contact_name ? '<small>Клиент: ' + esc(item.contact_name) + '</small>' : '';
      const location = !manager && item.location ? '<small>Место: ' + esc(item.location) + '</small>' : '';
      const description = !manager && item.description ? '<p>' + esc(item.description) + '</p>' : '';
      return '<article class="crm-calendar-event" data-calendar-event="' + esc(item.id) + '"><div class="crm-calendar-event-main"><div class="crm-calendar-event-time"><strong>' + esc(fmtDate(item.starts_at, true)) + '</strong><span>до ' + esc(new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(new Date(item.ends_at))) + '</span></div><div class="crm-calendar-event-detail"><div class="crm-calendar-event-heading"><h3>' + esc(title) + '</h3><span class="crm-calendar-status status-' + esc(item.status) + '">' + esc(statusLabels[item.status] || item.status) + '</span></div>' + (propertyText ? '<p class="crm-calendar-property">' + esc(propertyText) + '</p>' : '') + agentName + contact + location + description + outcome + '</div></div>' + (actions ? '<div class="crm-calendar-event-actions">' + actions + '</div>' : '') + rescheduleForm + (followUp ? '<div class="crm-calendar-event-actions">' + followUp + '</div>' : '') + '</article>';
    }).join('');
    return '<section class="crm-calendar-day"><h3>' + esc(label) + '</h3>' + cards + '</section>';
  }).join('');
  const agentFilter = manager ? '<label class="crm-calendar-filter">Ответственный агент<select data-calendar-assignee><option value="">Все агенты</option>' + crmState.agents.map(item => '<option value="' + esc(item.id) + '" ' + (state.assigneeId === item.id ? 'selected' : '') + '>' + esc(item.display_name || item.email) + '</option>').join('') + '</select></label>' : '';
  const error = state.error ? '<p class="crm-error" role="alert">' + esc(state.error) + '</p>' : '', eventList = state.loading ? '<p class="crm-empty">Загружаем календарь…</p>' : (days || '<p class="crm-empty">На эту неделю событий нет.</p>');
  return '<div class="crm-workspace"><header class="crm-header"><div><p class="eyebrow">KEY OS / EVENT CORE</p><h1>Календарь показов</h1><p class="crm-muted">' + (manager ? 'Менеджер · календарь агентства' : 'Агент · ваши показы') + '</p></div><button class="primary-button" type="button" data-calendar-create-toggle>+ Назначить показ</button><button class="outline-button" type="button" data-calendar-refresh ' + (state.loading ? 'disabled' : '') + '>Обновить ↻</button><button class="outline-button" type="button" data-auth-logout>Выйти</button></header>' +
    '<nav class="crm-view-switch"><button type="button" data-crm-view="leads">Лиды</button><button type="button" data-crm-view="calendar" class="active">Показы</button><button type="button" data-crm-view="catalog">Каталог недвижимости</button><button type="button" data-crm-view="deals">Бронирования</button>' + (manager ? '<button type="button" data-crm-view="contactReviews">Конфликты контактов</button>' : '') + '</nav>' + error + createForm +
    '<section class="crm-panel crm-calendar"><div class="crm-panel-heading"><div><p class="eyebrow">НЕДЕЛЬНЫЙ ОБЗОР</p><h2>' + esc(weekLabel) + '</h2></div><div class="crm-calendar-controls"><button type="button" class="outline-button" data-calendar-week="prev">←</button><button type="button" class="outline-button" data-calendar-week="today">Сегодня</button><button type="button" class="outline-button" data-calendar-week="next">→</button></div></div>' + agentFilter + eventList + '</section><footer class="crm-footer">Календарь Event Core · права и состояние проверяются сервером · внешняя доступность объекта не является бронью</footer></div>';
}

function renderCrmWorkspace() {
  document.body.classList.add('event-core-mode');
  const root = document.querySelector('.page-wrap');
  if (!root) return;
  if (crmState.view === 'calendar') { root.innerHTML = renderCrmCalendarWorkspace(); return; }
  if (crmState.view === 'catalog') { root.innerHTML = renderRealEstateCatalogWorkspace(); return; }
  if (crmState.view === 'contactReviews') { root.innerHTML = renderContactIdentityReviewWorkspace(); return; }
  if (crmState.view === 'deals') { root.innerHTML = renderCrmDealInbox(); return; }
  const agent = crmState.user?.role === 'agent';
  const manager = crmState.user?.role === 'manager';
  const selected = crmState.leads.find(item => item.lead_id === crmState.selectedLeadId) || null;
  const leadRows = crmState.leads.map(lead => {
    const agent = crmState.agents.find(item => item.id === lead.responsible_user_id);
    const assignment = manager
      ? (lead.responsible_user_id
        ? '<div class="crm-assignment-actions"><small class="crm-assigned-label">Ответственный: ' + esc(agent?.display_name || agent?.email || 'Агент') + '</small><button type="button" class="text-button" data-crm-reassign="' + esc(lead.lead_id) + '">Переназначить</button></div>'
        : '<label class="crm-assign-control"><span>Назначить</span><select data-crm-assign="' + esc(lead.lead_id) + '"><option value="">Выбрать агента…</option>' +
          crmState.agents.map(item => '<option value="' + esc(item.id) + '">' + esc(item.display_name || item.email) + '</option>').join('') +
          '</select></label>')
      : '';
    return '<div class="crm-lead-entry"><button type="button" class="crm-lead-row ' + (selected?.lead_id === lead.lead_id ? 'selected' : '') + '" data-crm-open="' + esc(lead.lead_id) + '">' +
      '<span class="crm-lead-main"><strong>' + esc((lead.request_type === 'purchase' ? 'Покупка · ' : 'Требует уточнения · ') + (lead.interest || 'Запрос покупателя')) + '</strong><small>' +
      (manager ? 'Контактные данные доступны ответственному агенту' : esc(lead.contact_name || 'Контакт') + ' · ' + esc(lead.contact_phone || lead.contact_email || 'Контакты не указаны')) + '<br>' + esc(lead.source || 'Источник не указан') + ' · ' + esc(lead.lead_id) + '</small></span><span class="crm-lead-status">' +
      esc(lead.status || '—') + '</span><span class="crm-lead-date">' + esc(fmtDate(lead.received_at, true)) + '</span></button>' + assignment + '</div>';
  }).join('');
  const createForm = manager
    ? '<form id="crmCreateLeadForm" class="crm-create-form" hidden>' +
      '<div class="crm-panel-heading"><div><p class="eyebrow">НОВАЯ ЗАПИСЬ</p><h3>Новый запрос на покупку</h3></div><button type="button" class="text-button" data-crm-create-close>Закрыть</button></div>' +
      '<input type="hidden" name="requestType" value="purchase">' +
      '<div class="crm-form-grid">' +
      '<label>Имя контакта *<input name="name" required maxlength="120" placeholder="Имя клиента"></label>' +
      '<label>Телефон<input name="phone" maxlength="40" placeholder="+7 900 000-00-00"></label>' +
      '<label>Email<input name="email" type="email" maxlength="160" placeholder="client@example.test"></label>' +
      '<label>Источник<input name="source" maxlength="80" value="Ручное добавление"></label>' +
      '<label>Канал<select name="channel"><option value="">Не указан</option><option value="phone">Телефон</option><option value="messenger">Мессенджер</option><option value="email">Email</option><option value="website">Сайт</option><option value="other">Другое</option></select></label>' +
      '<label>Ответственный агент<select name="assignedAgentId"><option value="">Автоматически по очереди</option>' +
        crmState.agents.map(item => '<option value="' + esc(item.id) + '">' + esc(item.display_name || item.email) + '</option>').join('') +
      '</select></label>' +
      '<label class="crm-wide">Потребность покупателя<input name="interest" maxlength="500" placeholder="Бюджет, район, ЖК, комнаты, срок покупки"></label></div>' +
      '<p class="crm-form-error" id="crmCreateLeadError" role="alert"></p>' +
      '<div class="crm-create-actions"><button class="primary-button" type="submit">Создать лид</button><p class="crm-hint">Контакт и лид создаются одной транзакцией. Совпадение телефона или email останавливает создание — автоматического объединения нет.</p></div></form>'
    : '';
  let detail = '<section class="crm-panel crm-empty-detail"><strong>Выберите лид</strong><p>Откройте запись слева.</p></section>';
  if (selected) {
    let interaction = '';
    if (agent) {
      const showingFeedbackEventId = crmState.calendar.followUpEventId;
      const showingFeedback = Boolean(showingFeedbackEventId);
      interaction = '<form id="crmInteractionForm" class="crm-interaction-form" data-lead-id="' + esc(selected.lead_id) + '"' + (showingFeedback ? ' data-calendar-event-id="' + esc(showingFeedbackEventId) + '"' : '') + '>' +
      '<div class="crm-panel-heading"><div><p class="eyebrow">РАБОТА С КЛИЕНТОМ</p><h3>' + (showingFeedback ? 'Впечатление от показа и следующее действие' : 'Зафиксировать взаимодействие') + '</h3></div></div>' +
      '<div class="crm-form-grid"><label>Канал<select name="channel" required><option value="phone">Телефон</option><option value="messenger">Мессенджер</option><option value="email">Email</option><option value="meeting"' + (showingFeedback ? ' selected' : '') + '>Встреча / показ</option><option value="other">Другое</option></select></label>' +
      '<label>Направление<select name="direction" required><option value="outbound">Исходящее</option><option value="inbound">Входящее</option><option value="internal">Внутреннее</option></select></label>' +
      '<label>Результат<input name="outcome" maxlength="200" placeholder="Например, договорились о звонке"></label>' +
      '<label>Следующий контакт<input name="dueAt" type="datetime-local" required></label>' +
      '<label class="crm-wide">Заметка<textarea name="notes" rows="3" maxlength="5000"></textarea></label>' +
      '<label class="crm-wide">Следующая задача<input name="taskTitle" required maxlength="200" value="Связаться с клиентом"></label></div>' +
      '<p class="crm-form-error" id="crmInteractionError" role="alert"></p><button class="primary-button" type="submit">' + (showingFeedback ? 'Сохранить впечатление и следующую задачу' : 'Сохранить взаимодействие и задачу') + '</button>' +
      '<p class="crm-hint">Взаимодействие, задача и аудит сохраняются одной транзакцией Event Core.</p></form>';
    } else interaction = '<p class="crm-hint">Менеджерский режим: просмотр лидов. Запись взаимодействий доступна ответственному агенту.</p>';
    const detailsPanel = '<section class="crm-panel crm-detail"><div class="crm-panel-heading"><div><p class="eyebrow">КАРТОЧКА ЛИДА</p><h2>' +
      esc((selected.request_type === 'purchase' ? 'Покупка · ' : 'Требует уточнения · ') + (selected.interest || 'Исторический запрос')) + '</h2></div><span class="crm-lead-status">' + esc(selected.status || '—') +
      '</span></div><dl class="crm-facts"><div><dt>Источник</dt><dd>' + esc(selected.source || 'Не указан') +
      '</dd></div>' + (manager
        ? '<div><dt>Контактные данные</dt><dd>Доступны ответственному агенту</dd></div>'
        : '<div><dt>Клиент</dt><dd>' + esc(selected.contact_name || 'Не указан') + '</dd></div><div><dt>Телефон</dt><dd>' + esc(selected.contact_phone || 'Не указан') + '</dd></div><div><dt>Email</dt><dd>' + esc(selected.contact_email || 'Не указан') + '</dd></div>') + '<div><dt>Канал</dt><dd>' + esc(selected.channel || 'Не указан') + '</dd></div><div><dt>Потребность покупателя</dt><dd>' +
      esc(selected.interest || 'Не указана') + '</dd></div><div><dt>Следующее действие</dt><dd>' +
      esc(selected.next_action || 'Не запланировано') + '</dd></div><div><dt>Срок</dt><dd>' + esc(fmtDate(selected.next_action_at, true)) +
      '</dd></div><div><dt>ID</dt><dd class="crm-id">' + esc(selected.lead_id) + '</dd></div></dl></section>';
    const allowedTabs = manager ? ['details','actions','timeline','matching','relations','deals'] : ['details','actions','matching','relations','deals'];
    if (!allowedTabs.includes(crmState.recordTab)) crmState.recordTab = 'details';
    const activeTab = crmState.recordTab;
    const tabLabels = { details: 'Данные', actions: 'Действия', timeline: 'История', matching: 'Подбор', relations: 'Связи', deals: 'Бронирования' };
    const tabs = '<nav class="crm-record-tabs" aria-label="Разделы карточки">' + allowedTabs.map(tab =>
      (tab === 'deals' ? '<button type="button" data-crm-record-tab="deals" aria-selected="' + (activeTab === tab ? 'true' : 'false') + '" class="' + (activeTab === tab ? 'active' : '') + '">' + tabLabels[tab] + '</button>' : '<button type="button" data-crm-record-tab="' + tab + '" aria-selected="' + (activeTab === tab ? 'true' : 'false') + '" class="' + (activeTab === tab ? 'active' : '') + '">' + tabLabels[tab] + '</button>')
    ).join('') + '</nav>';
    const panel = (name, html) => '<div data-crm-record-panel="' + name + '"' + (activeTab === name ? '' : ' hidden') + '>' + html + '</div>';
    const actionsPanel = '<section class="crm-panel crm-actions"><h3>Действия по лиду</h3>' + interaction + renderLeadStatusPanel(selected) + (manager ? renderLeadReassignmentPanel(selected) : '') + '</section>';
    const matchingPanel = selected.request_type === 'purchase'
      ? renderBuyerMatchingPanel(selected)
      : '<section class="crm-panel crm-empty-detail"><strong>Подбор покупателю недоступен</strong><p>Buyer Matching включён только для заявок с подтверждённым типом «покупка».</p></section>';
    detail = tabs +
      panel('details', detailsPanel) +
      panel('actions', actionsPanel) +
      (manager ? panel('timeline', renderLeadTimelinePanel(selected)) : '') +
      panel('matching', matchingPanel) +
      panel('relations', renderLeadRelationsPanel(selected)) + panel('deals', renderLeadDealsPanel(selected));
  }
  const tasks = agent ? '<section class="crm-panel crm-tasks"><div class="crm-panel-heading"><div><p class="eyebrow">МОИ ДЕЙСТВИЯ</p><h2>Задачи</h2></div><span class="crm-muted">' +
    crmState.tasks.length + ' записей</span></div>' + (crmState.tasks.length ? crmState.tasks.map(task => {
      const open = task.status === 'open';
      return '<article class="crm-task"><div><strong>' + esc(crmTaskTypeLabels[task.task_type] || 'Задача') + '</strong><small>' + esc(task.status) + ' · ' + esc(task.priority || 'normal') +
        '</small><time>' + esc(fmtDate(task.due_at, true)) + '</time></div>' +
        (open ? '<div class="crm-task-actions"><button type="button" class="outline-button" data-crm-task-status="completed" data-task-id="' + esc(task.id) + '">Выполнено</button>' +
          '<button type="button" class="text-button" data-crm-task-status="cancelled" data-task-id="' + esc(task.id) + '">Отменить</button></div>' : '') +
        '</article>';
    }).join('') :
      '<p class="crm-empty">Назначенных задач пока нет.</p>') + '</section>' : '';
  const workloadState = crmState.workload;
  const workloadSummary = workloadState.summary;
  const workloadAgents = Array.isArray(workloadSummary?.agents) ? workloadSummary.agents : [];
  const workloadPanel = manager
    ? '<section class="crm-panel crm-workload"><div class="crm-panel-heading"><div><p class="eyebrow">НАГРУЗКА КОМАНДЫ</p><h2>Задачи по агентам</h2></div></div>' +
      (workloadState.loading ? '<p class="crm-empty">Загрузка сводки…</p>' :
        workloadState.error ? '<p class="crm-error" role="alert">' + esc(workloadState.error) + '</p>' :
        workloadSummary ? '<div class="crm-workload-summary"><p>Всего лидов: <strong>' + esc(workloadSummary.totalLeads) +
          '</strong> · Нераспределённые: <strong>' + esc(workloadSummary.unassignedLeads) +
          '</strong> · У неактивных владельцев: <strong>' + esc(workloadSummary.inactiveOwnerLeads) +
          '</strong></p><div class="crm-workload-agents">' + workloadAgents.map(agent =>
            '<article class="crm-workload-agent"><strong>' + esc(agent.displayName || 'Агент') + '</strong>' +
            '<span>Лиды: ' + esc(agent.total) + ' · В работе: ' + esc(agent.active) +
            ' · Квалифицировано: ' + esc(agent.qualified) + ' · Закрыто: ' + esc(agent.closed) + '</span>' +
            '<span>Открытые задачи: ' + esc(agent.openTasks) + '</span>' +
            '<span>Просрочено: ' + esc(agent.overdueTasks) + '</span>' +
            '<span>Срок сегодня: ' + esc(agent.dueTodayTasks) + '</span></article>'
          ).join('') + '</div><p class="crm-hint">Открытые задачи у неактивных и других владельцев: <strong>' +
          esc(workloadSummary.openTasksForInactiveOwners) + '</strong>. Показываются только агрегированные количества, без содержимого задач.</p></div>' :
          '<p class="crm-empty">Сводка нагрузки недоступна.</p>') + '</section>'
    : '';
  root.innerHTML = '<div class="crm-workspace"><header class="crm-header"><div><p class="eyebrow">KEY OS / EVENT CORE</p><h1>Рабочее пространство</h1><p class="crm-muted">' +
    (manager ? 'Менеджер · все лиды агентства' : agent ? 'Агент · только назначенные вам лиды' : 'Эта роль пока не поддерживается') +
    '</p></div>' + (manager ? '<button class="primary-button" type="button" data-crm-create-toggle>+ Новый лид</button>' : '') + '<button class="outline-button" type="button" data-crm-refresh ' + (crmState.loading ? 'disabled' : '') + '>Обновить ↻</button><button class="outline-button" type="button" data-auth-logout>Выйти</button></header>' +
    '<nav class="crm-view-switch"><button type="button" data-crm-view="leads" class="active">Лиды</button><button type="button" data-crm-view="calendar">Показы</button><button type="button" data-crm-view="catalog">Каталог недвижимости</button><button type="button" data-crm-view="deals">Бронирования</button>' + (manager ? '<button type="button" data-crm-view="contactReviews">Конфликты контактов</button>' : '') + '</nav>' +
    (crmState.error ? '<div class="crm-error" role="alert">' + esc(crmState.error) + '</div>' : '') +
    ((!agent && !manager) ? '<section class="crm-panel"><h2>Нет доступа</h2><p>Рабочее пространство первого MVP пока не предусмотрено для этой роли.</p></section>' :
    '<div class="crm-metrics"><article><span>Доступные лиды</span><strong>' + crmState.leads.length + '</strong></article>' +
    (agent ? '<article><span>Мои задачи</span><strong>' + crmState.tasks.length + '</strong></article>' : '') +
    '<article><span>Роль</span><strong>' + (manager ? 'Менеджер' : 'Агент') + '</strong></article></div>' +
    workloadPanel +
    '<div class="crm-layout"><section class="crm-panel crm-leads"><div class="crm-panel-heading"><div><p class="eyebrow">ВОРОНКА</p><h2>Лиды</h2></div><span class="crm-muted">' +
    crmState.leads.length + ' загружено</span></div>' + createForm + '<label class="crm-search"><span>Поиск по интересу или источнику</span><input id="crmLeadSearch" type="search" placeholder="Начните вводить…"></label>' +
    '<div class="crm-lead-list">' + (leadRows || '<p class="crm-empty">В доступной области пока нет лидов.</p>') +
    '</div>' + (crmState.hasMoreLeads ? '<button type="button" class="outline-button crm-load-more" data-crm-load-more-leads ' + (crmState.loadingMoreLeads ? 'disabled' : '') + '>Загрузить ещё</button>' : '') +
    '<p class="crm-hint">Доступ к записям ограничивается Event Core на стороне PostgreSQL, а не фильтром интерфейса.</p></section>' +
    '<div class="crm-side">' + detail + tasks + '</div></div>') +
    '<footer class="crm-footer">Локальный MVP · Event Core — единственный источник данных · VPS не подключён</footer></div>';
  const due = root.querySelector('input[name="dueAt"]');
  if (due) due.value = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
}
const CRM_CATALOG_LABELS = Object.freeze({developers:'Застройщики',projects:'Жилые комплексы',properties:'Объекты'});
function catalogDateTime(value){
  if(!value)return '';
  const date=new Date(value);if(Number.isNaN(date.getTime()))return '';
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function catalogField(name,label,value='',type='text',required=false,options=null){
  const v=value??'';
  if(options){
    return '<label class="crm-catalog-field"><span>'+esc(label)+'</span><select name="'+esc(name)+'" '+(required?'required':'')+'>'+options.map(option=>'<option value="'+esc(option.value)+'" '+(String(v)===String(option.value)?'selected':'')+'>'+esc(option.label)+'</option>').join('')+'</select></label>';
  }
  if(type==='textarea')return '<label class="crm-catalog-field"><span>'+esc(label)+'</span><textarea name="'+esc(name)+'" rows="2" maxlength="'+(name==='sourceNote'?1000:3000)+'">'+esc(v)+'</textarea></label>';
  return '<label class="crm-catalog-field"><span>'+esc(label)+'</span><input name="'+esc(name)+'" type="'+type+'" value="'+esc(type==='datetime-local'?catalogDateTime(v):v)+'" '+(required?'required':'')+' '+(type==='number'?'step="any" min="'+(name==='floor'||name==='floorsTotal'?'1':name==='areaSqm'?'0.01':'0')+'"':'')+'></label>';
}
function catalogFields(kind,item={}){
  const fields=[];
  const statusOptions=kind==='developers'?[['active','Активен'],['inactive','Неактивен']]:[['active','Активен'],['completed','Завершён'],['paused','Приостановлен'],['archived','Архив']];
  if(kind==='developers'){
    fields.push(catalogField('name','Название',item.name,'text',true),catalogField('legalName','Юридическое название',item.legal_name),catalogField('website','Сайт',item.website,'url'),catalogField('phone','Телефон',item.phone),catalogField('email','Email',item.email,'email'),catalogField('description','Описание',item.description,'textarea'));
    fields.push(catalogField('status','Статус',item.status||'active','text',true,statusOptions.map(([value,label])=>({value,label}))));
  }else if(kind==='projects'){
    const developers=crmState.catalog.developers.filter(x=>x.status==='active'||x.id===item.developer_id);
    fields.push(catalogField('developerId','Застройщик',item.developer_id,'text',true,developers.map(x=>({value:x.id,label:x.name}))));
    fields.push(catalogField('name','Название ЖК',item.name,'text',true),catalogField('city','Город',item.city),catalogField('address','Адрес',item.address),catalogField('website','Сайт',item.website,'url'),catalogField('description','Описание',item.description,'textarea'));
    fields.push(catalogField('status','Статус',item.status||'active','text',true,statusOptions.map(([value,label])=>({value,label}))));
  }else{
    const projects=crmState.catalog.projects.filter(x=>['active','completed'].includes(x.status)||x.id===item.project_id);
    fields.push(catalogField('projectId','Жилой комплекс',item.project_id,'text',true,projects.map(x=>({value:x.id,label:x.name+(x.city?' · '+x.city:'')}))));
    fields.push(catalogField('building','Корпус',item.building),catalogField('section','Секция',item.section),catalogField('unitNumber','Номер квартиры / объекта',item.unit_number,'text',true));
    fields.push(catalogField('rooms','Комнат',item.rooms,'number'),catalogField('areaSqm','Площадь, м²',item.area_sqm,'number'),catalogField('floor','Этаж',item.floor,'number'),catalogField('floorsTotal','Этажей в доме',item.floors_total,'number'));
    fields.push(catalogField('price','Цена (точное десятичное значение)',item.price,'text'),catalogField('currency','Валюта',item.currency||'RUB'),catalogField('finishing','Отделка',item.finishing),catalogField('layoutUrl','Ссылка на планировку',item.layout_url,'url'),catalogField('description','Описание',item.description,'textarea'));
    const availability=[['unknown','Неизвестно'],['available','Доступен по источнику'],['unavailable','Недоступен по источнику']];
    const sources=[['manual','Вручную'],['nmarket_pro','Нмаркет.ПРО'],['developer','Застройщик'],['partner','Партнёр'],['other','Другое']];
    fields.push(catalogField('externalAvailability','Внешняя доступность',item.external_availability||'unknown','text',true,availability.map(([value,label])=>({value,label}))));
    fields.push(catalogField('sourceKind','Источник',item.source_kind||'manual','text',true,sources.map(([value,label])=>({value,label}))));
    fields.push(catalogField('sourceLabel','Название источника',item.source_label),catalogField('sourceNote','Примечание к источнику',item.source_note,'textarea'));
    fields.push(catalogField('availabilityCheckedAt','Когда проверена доступность',item.availability_checked_at,'datetime-local'),catalogField('priceCheckedAt','Когда проверена цена',item.price_checked_at,'datetime-local'));
  }
  return fields.join('');
}
function invalidateCrmWorkspaceReadRequests(nextSection) {
  crmLeadListLoadSequence += 1;
  crmState.loadingMoreLeads = false;
  const catalog = crmState.catalog;
  catalog.requestSequence += 1;
  catalog.loading = false;
  crmState.timeline.requestSequence += 1;
  crmState.timeline.loading = false;
  crmState.relations.requestSequence += 1;
  crmState.relations.loading = false;
  crmState.buyerMatching.requestSequence += 1;
  crmState.buyerMatching.loading = false;
  crmState.contactIdentityReview.requestSequence += 1;
  crmState.contactIdentityReview.loading = false;
  if (nextSection !== 'calendar') { crmState.calendar.requestSequence += 1; crmState.calendar.propertiesRequestSequence += 1; crmState.calendar.loading = false; crmState.calendar.propertiesLoading = false; }
  if (typeof nextSection === 'string') crmState.view = nextSection;
}

function renderCrmDealInbox() {
  const state = crmState.deals, manager = crmState.user?.role === 'manager';
  const rows = state.inboxItems.length ? state.inboxItems.map(item =>
    '<article class="crm-task" data-deal-id="' + esc(item.id) + '"><div><strong>' + esc(item.project_name || 'Жилой комплекс') + ' · ' +
    esc([item.property_building,item.property_section,item.property_unit_number].filter(Boolean).join(' / ') || item.property_id || 'Объект') +
    '</strong><small>Подтверждено · ' + esc(fmtDate(item.booked_at, true)) +
    '</small><small>Лид · ' + esc(String(item.lead_id || '').slice(-8)) +
    ' · Ответственный · ' + esc(item.booking_agent_name || item.booking_agent_id) + '</small></div></article>'
  ).join('') : '<p class="crm-empty">Бронирований в доступной области пока нет.</p>';
  return '<main class="crm-workspace"><header class="crm-page-heading"><div><p class="eyebrow">CRM · DEALS</p><h1>Бронирования</h1><p>' +
    (manager ? 'Все подтверждённые бронирования агентства.' : 'Бронирования по вашим текущим лидам и записи, которые вы оформили ранее.') +
    '</p></div></header>' +
    '<nav class="crm-view-switch"><button type="button" data-crm-view="leads">Лиды</button><button type="button" data-crm-view="calendar">Показы</button><button type="button" data-crm-view="catalog">Каталог недвижимости</button><button type="button" data-crm-view="deals" class="active">Бронирования</button>' +
    (manager ? '<button type="button" data-crm-view="contactReviews">Конфликты контактов</button>' : '') + '</nav>' +
    '<section class="crm-panel"><div class="crm-panel-heading"><h2>' + (manager ? 'Бронирования агентства' : 'Доступные вам бронирования') + '</h2></div>' +
    (state.inboxLoading ? '<p class="crm-empty">Загрузка бронирований…</p>' : '') +
    (state.inboxError ? '<p class="crm-error" role="alert">' + esc(state.inboxError) + '</p>' : '') + rows + '</section></main>';
}
async function loadCrmDealInbox() {
  const state = crmState.deals, sequence = ++state.inboxRequestSequence;
  state.inboxLoading = true; state.inboxError = '';
  renderCrmWorkspace();
  try {
    const response = await crmRequest('/api/crm/deals?limit=100');
    if (state.inboxRequestSequence === sequence && crmState.view === 'deals') {
      state.inboxItems = Array.isArray(response.items) ? response.items : [];
    }
  } catch (error) {
    if (state.inboxRequestSequence === sequence && crmState.view === 'deals') state.inboxError = error.message;
  } finally {
    if (state.inboxRequestSequence === sequence && crmState.view === 'deals') {
      state.inboxLoading = false; renderCrmWorkspace();
    }
  }
}
const crmDealLifecycleLabels = Object.freeze({
  booking_confirmed: 'Бронирование подтверждено',
  documents_preparation: 'Подготовка документов',
  documents_requested: 'Документы запрошены',
  documents_received: 'Документы получены',
  documents_handed_to_developer: 'Передано застройщику',
  mortgage_approval: 'Одобрение ипотеки',
  contract_preparation: 'Подготовка договора',
  contract_signed: 'Договор подписан',
  registration: 'Регистрация',
  completed: 'Завершено',
  cancelled: 'Отменено'
});
const crmDealLifecycleNext = Object.freeze({
  booking_confirmed: ['documents_requested', 'documents_preparation'],
  documents_preparation: ['documents_requested'],
  documents_requested: ['documents_received'],
  documents_received: ['mortgage_approval', 'documents_handed_to_developer'],
  mortgage_approval: ['documents_handed_to_developer'],
  documents_handed_to_developer: ['contract_preparation'],
  contract_preparation: ['contract_signed'],
  contract_signed: ['registration'],
  registration: ['completed']
});
async function loadCrmDealLifecycle(dealId, { render = true } = {}) {
  const state = crmState.deals;
  const sequence = (state.lifecycleRequestSequence[dealId] || 0) + 1;
  state.lifecycleRequestSequence[dealId] = sequence;
  state.lifecycleLoading[dealId] = true;
  state.lifecycleError[dealId] = '';
  try {
    const response = await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/lifecycle');
    if (state.lifecycleRequestSequence[dealId] === sequence) state.lifecycle[dealId] = Array.isArray(response.items) ? response.items : [];
  } catch (error) {
    if (state.lifecycleRequestSequence[dealId] === sequence) state.lifecycleError[dealId] = error.message;
  } finally {
    if (state.lifecycleRequestSequence[dealId] === sequence) {
      state.lifecycleLoading[dealId] = false;
      if (render && crmState.selectedLeadId && crmState.recordTab === 'deals') renderCrmWorkspace();
    }
  }
}
async function loadCrmDealFinance(dealId, { render = true } = {}) {
  const state = crmState.deals;
  if (crmState.user?.role !== 'manager') return;
  const sequence = (state.financeRequestSequence[dealId] || 0) + 1;
  state.financeRequestSequence[dealId] = sequence;
  state.financeLoading[dealId] = true;
  state.financeError[dealId] = '';
  try {
    const response = await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/finance');
    if (state.financeRequestSequence[dealId] === sequence) state.finance[dealId] = response.item || null;
  } catch (error) {
    if (state.financeRequestSequence[dealId] === sequence) state.financeError[dealId] = error.message;
  } finally {
    if (state.financeRequestSequence[dealId] === sequence) {
      state.financeLoading[dealId] = false;
      if (render && crmState.selectedLeadId && crmState.recordTab === 'deals') renderCrmWorkspace();
    }
  }
}
async function loadCrmDealAttachments(dealId, { render = true } = {}) {
  const state = crmState.deals;
  const sequence = (state.attachmentsRequestSequence[dealId] || 0) + 1;
  state.attachmentsRequestSequence[dealId] = sequence;
  state.attachmentsLoading[dealId] = true;
  state.attachmentsError[dealId] = '';
  try {
    const response = await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/attachments?limit=100');
    if (state.attachmentsRequestSequence[dealId] === sequence) state.attachments[dealId] = Array.isArray(response.items) ? response.items : [];
  } catch (error) {
    if (state.attachmentsRequestSequence[dealId] === sequence) state.attachmentsError[dealId] = error.message;
  } finally {
    if (state.attachmentsRequestSequence[dealId] === sequence) {
      state.attachmentsLoading[dealId] = false;
      if (render && crmState.selectedLeadId && crmState.recordTab === 'deals') renderCrmWorkspace();
    }
  }
}
function crmAttachmentMediaType(file) {
  const extension = String(file?.name || '').toLowerCase().match(/(\.[a-z0-9]{1,10})$/)?.[1] || '';
  return ({
    '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.png': 'image/png', '.txt': 'text/plain',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })[extension] || '';
}
function renderDealFinance(item, currentStatus) {
  const state = crmState.deals;
  if (crmState.user?.role !== 'manager') return '';
  const finance = state.finance[item.id], basis = finance?.commissionBasis;
  const eligible = ['contract_signed', 'registration', 'completed'].includes(currentStatus);
  const amount = basis?.expected_commission == null ? 'Не указана' : esc(String(basis.expected_commission)) + ' ' + esc(basis.currency || 'RUB');
  const form = eligible && !basis ? '<form class="crm-interaction-form" data-crm-deal-finance-form data-deal-id="' + esc(item.id) + '">' +
    '<h4>Ожидаемая комиссия</h4><div class="crm-form-grid">' +
    '<label>Сумма, RUB *<input name="expectedCommission" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,6})?" required maxlength="25" placeholder="250000.00"></label>' +
    '<label>Версия условий застройщика *<input name="partnerTermsVersionRef" maxlength="200" required placeholder="Например, terms-2027-01"></label></div>' +
    '<p class="crm-hint">Предварительная оценка без подтверждающих документов; не является фактическим поступлением.</p>' +
    '<p class="crm-form-error" data-crm-deal-finance-error role="alert"></p><button class="primary-button" type="submit">Сохранить оценку</button></form>' : '';
  const movements = (finance?.movements || []).filter(movement => movement.movement_type === 'commission_receipt');
  const receiptRows = movements.map(movement => {
    const reconciled = movement.reconciliation_status === 'reconciled';
    const dateLabel = String(movement.movement_date || '').slice(0, 10);
    const reconciliation = reconciled
      ? '<p class="crm-hint">Сверено · подтверждение: ' + esc(movement.evidence_ref || '') + '</p>'
      : '<form class="crm-interaction-form" data-crm-deal-finance-reconcile-form data-deal-id="' + esc(item.id) + '" data-movement-id="' + esc(movement.id) + '">' +
        '<label>Ссылка на подтверждение *<input name="evidenceRef" maxlength="300" required placeholder="Идентификатор строки выписки или документа"></label>' +
        '<p class="crm-form-error" data-crm-deal-finance-reconcile-error role="alert"></p>' +
        '<button class="outline-button" type="submit">Подтвердить сверку</button></form>';
    return '<li><strong>' + esc(dateLabel) + ' · ' + esc(String(movement.amount)) + ' ' + esc(movement.currency || 'RUB') + '</strong>' +
      '<small>' + (reconciled ? 'Сверено' : 'Ожидает сверки') + '</small>' + reconciliation + '</li>';
  }).join('');
  const receiptForm = basis?.expected_commission_confirmed === true &&
    Number(basis.verified_evidence_count) > 0 &&
    typeof basis.partner_terms_version_ref === 'string' && basis.partner_terms_version_ref.length > 0
    ? '<form class="crm-interaction-form" data-crm-deal-finance-receipt-form data-deal-id="' + esc(item.id) + '">' +
    '<h4>Фактическое поступление комиссии</h4><div class="crm-form-grid">' +
    '<label>Дата поступления *<input name="movementDate" type="date" required></label>' +
    '<label>Сумма, RUB *<input name="amount" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,6})?" required maxlength="25" placeholder="100000.00"></label></div>' +
    '<p class="crm-hint">Каждое частичное поступление записывается отдельной операцией. Это не является подтверждением полной комиссии и не формирует выплату агенту.</p>' +
    '<p class="crm-form-error" data-crm-deal-finance-receipt-error role="alert"></p><button class="primary-button" type="submit">Записать поступление</button></form>' : '';
  return '<section class="crm-deal-lifecycle crm-deal-finance" data-crm-deal-finance-panel>' +
    '<div class="crm-panel-heading"><h4>Финансы сделки</h4><span class="crm-status-pill">' + (basis?.expected_commission_confirmed ? 'Подтверждена' : 'Предварительная') + '</span></div>' +
    (state.financeLoading[item.id] ? '<p class="crm-empty">Загрузка финансов сделки…</p>' : '') +
    (state.financeError[item.id] ? '<p class="crm-error" role="alert">' + esc(state.financeError[item.id]) + '</p>' : '') +
    '<p class="crm-hint">Ожидаемая комиссия: <strong>' + amount + '</strong>. Не является фактическим поступлением и не формирует выплату агенту.</p>' +
    (basis?.partner_terms_version_ref ? '<p class="crm-hint">Версия условий: ' + esc(basis.partner_terms_version_ref) + '</p>' : '') +
    form +
    (basis && !(Number(basis.verified_evidence_count) > 0)
      ? '<p class="crm-hint">Фактические поступления заблокированы: нет проверенного чистого вложения, связанного с этой сделкой.</p>' : '') +
    (receiptForm ? receiptForm : '') +
    '<h4>Фактические поступления</h4>' + (receiptRows ? '<ol class="crm-deal-lifecycle-history">' + receiptRows + '</ol>' : '<p class="crm-empty">Поступления ещё не зарегистрированы.</p>') +
    '</section>';
}
function renderDealAttachments(item) {
  const state = crmState.deals;
  const manager = crmState.user?.role === 'manager';
  const attachments = state.attachments[item.id] || [];
  const finance = state.finance[item.id];
  const basis = finance?.commissionBasis;
  const statusLabels = { pending: 'Ожидает загрузки', quarantined: 'В карантине', scanning: 'Проверяется', available: 'Проверен', rejected: 'Отклонён', deleted: 'Удалён' };
  const reviewLabels = { not_ready: 'Не готов к проверке', pending: 'Ожидает решения менеджера', approved: 'Одобрен менеджером', rejected: 'Отклонён менеджером', changes_requested: 'Нужны исправления' };
  const rows = attachments.map(attachment => {
    const id = esc(attachment.id);
    const reviewNote = manager && attachment.review_note
      ? '<p class="crm-hint">Комментарий менеджера: ' + esc(attachment.review_note) + '</p>' : '';
    const download = attachment.state === 'available'
      ? '<button class="outline-button" type="button" data-crm-attachment-download data-deal-id="' + esc(item.id) + '" data-attachment-id="' + id + '">Скачать</button>' : '';
    const review = manager && attachment.state === 'available' && attachment.review_status === 'pending'
      ? '<textarea data-crm-attachment-review-note="' + id + '" rows="2" maxlength="1000" placeholder="Причина отклонения (обязательна для отказа)"></textarea>' +
        '<div class="crm-inline-actions"><button class="outline-button" type="button" data-crm-attachment-review="approved" data-deal-id="' + esc(item.id) + '" data-attachment-id="' + id + '">Одобрить</button>' +
        '<button class="outline-button" type="button" data-crm-attachment-review="rejected" data-deal-id="' + esc(item.id) + '" data-attachment-id="' + id + '">Отклонить</button></div>' : '';
    const link = manager && basis && attachment.review_status === 'approved' && attachment.commission_basis_linked !== true
      ? '<button class="primary-button" type="button" data-crm-attachment-link data-deal-id="' + esc(item.id) + '" data-attachment-id="' + id + '">Привязать к основанию комиссии</button>' : '';
    const linked = manager && attachment.commission_basis_linked === true
      ? '<span class="crm-status-pill">Привязано к основанию комиссии</span>' : '';
    return '<li class="crm-attachment-row"><div><strong>' + esc(attachment.original_filename || 'Документ') + '</strong>' +
      '<small>' + esc(statusLabels[attachment.state] || attachment.state) + ' · ' + esc(reviewLabels[attachment.review_status] || attachment.review_status) +
      (attachment.byte_size ? ' · ' + esc((attachment.byte_size / 1024 / 1024).toFixed(2)) + ' МБ' : '') + '</small>' +
      reviewNote + '<p class="crm-form-error" data-crm-attachment-error="' + id + '" role="alert"></p></div>' +
      '<div class="crm-inline-actions">' + download + linked + review + link + '</div></li>';
  }).join('');
  const upload = manager
    ? '<form class="crm-interaction-form" data-crm-deal-attachment-upload data-deal-id="' + esc(item.id) + '">' +
      '<h4>Документ основания комиссии</h4><label>Файл *<input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,.txt,.docx,.xlsx" required></label>' +
      '<p class="crm-hint">PDF, JPG, PNG, TXT, DOCX или XLSX · до 50 МБ. После загрузки файл проходит проверку содержимого и ClamAV, затем ожидает решения менеджера.</p>' +
      '<p class="crm-form-error" data-crm-deal-attachment-error role="alert"></p><button class="primary-button" type="submit">Загрузить документ</button></form>' : '';
  const confirm = manager && basis && basis.expected_commission_confirmed !== true && Number(basis.verified_evidence_count) > 0
    ? '<button class="primary-button" type="button" data-crm-deal-commission-confirm data-deal-id="' + esc(item.id) + '">Подтвердить основание комиссии</button>' : '';
  const verified = manager && basis
    ? '<p class="crm-hint">Одобренных действующих документов: ' + esc(String(Number(basis.verified_evidence_count) || 0)) + '</p>' : '';
  return '<section class="crm-deal-lifecycle crm-deal-attachments"><div class="crm-panel-heading"><h4>Документы сделки</h4></div>' +
    (state.attachmentsLoading[item.id] ? '<p class="crm-empty">Загрузка документов…</p>' : '') +
    (state.attachmentsError[item.id] ? '<p class="crm-error" role="alert">' + esc(state.attachmentsError[item.id]) + '</p>' : '') +
    (rows ? '<ul class="crm-deal-lifecycle-history">' + rows + '</ul>' : '<p class="crm-empty">Документы ещё не загружены.</p>') +
    upload + verified + confirm + '</section>';
}
function renderDealLifecycle(item) {
  const state = crmState.deals;
  const events = state.lifecycle[item.id] || [];
  const current = events.at(-1)?.to_status || 'booking_confirmed';
  const manager = crmState.user?.role === 'manager';
  const next = (crmDealLifecycleNext[current] || []).filter(status => status !== 'contract_signed' || manager);
  const history = events.length ? events.map(event =>
    '<li><strong>' + esc(crmDealLifecycleLabels[event.to_status] || event.to_status) + '</strong>' +
    '<small>' + esc(event.actor_name || 'Сотрудник') + ' · ' + esc(fmtDate(event.created_at, true)) + '</small>' +
    (event.note ? '<p>' + esc(event.note) + '</p>' : '') + '</li>'
  ).join('') : '<li>История этапов пока пуста.</li>';
  const form = next.length ? '<form class="crm-interaction-form" data-crm-deal-lifecycle-form data-deal-id="' + esc(item.id) + '">' +
    '<h4>Следующий этап</h4><label>Этап<select name="toStatus">' + next.map(status =>
      '<option value="' + esc(status) + '">' + esc(crmDealLifecycleLabels[status] || status) + '</option>'
    ).join('') + '</select></label>' +
    '<label>Комментарий (необязательно)<input name="note" maxlength="2000"></label>' +
    (next.includes('contract_signed') ? '<label>Дата подписания договора *<input name="signedAt" type="datetime-local"></label><p class="crm-hint">Подписание подтверждает только менеджер.</p>' : '') +
    '<p class="crm-form-error" data-crm-deal-lifecycle-error role="alert"></p><button class="primary-button" type="submit">Сохранить этап</button></form>' : '';
  return '<section class="crm-deal-lifecycle"><div class="crm-panel-heading"><h4>Ход сделки</h4><span class="crm-status-pill">' + esc(crmDealLifecycleLabels[current] || current) + '</span></div>' +
    (state.lifecycleLoading[item.id] ? '<p class="crm-empty">Загрузка истории сделки…</p>' : '') +
    (state.lifecycleError[item.id] ? '<p class="crm-error" role="alert">' + esc(state.lifecycleError[item.id]) + '</p>' : '') +
    '<ol class="crm-deal-lifecycle-history">' + history + '</ol>' + form + renderDealFinance(item, current) + renderDealAttachments(item) + '</section>';
}
async function loadCrmDeals(leadId = crmState.selectedLeadId) {
  const state = crmState.deals;
  if (!leadId) { state.items = []; state.error = ''; renderCrmWorkspace(); return; }
  const sequence = ++state.requestSequence;
  state.loading = true; state.error = '';
  try {
    const response = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/deals');
    if (state.requestSequence !== sequence || crmState.selectedLeadId !== leadId) return;
    state.items = Array.isArray(response.items) ? response.items : [];
    await Promise.all(state.items.map(async item => {
      await loadCrmDealLifecycle(item.id, { render: false });
      await loadCrmDealAttachments(item.id, { render: false });
      if (crmState.user?.role === 'manager') await loadCrmDealFinance(item.id, { render: false });
    }));
    if (crmState.user?.role === 'manager' && !state.properties.length && !state.propertiesLoading) {
      state.propertiesLoading = true;
      try {
        const catalog = await crmRequest('/api/crm/catalog/properties?limit=100');
        if (state.requestSequence === sequence) state.properties = Array.isArray(catalog.items) ? catalog.items : [];
      } finally {
        if (state.requestSequence === sequence) state.propertiesLoading = false;
      }
    }
  } catch (error) {
    if (state.requestSequence === sequence) state.error = error.message;
  } finally {
    if (state.requestSequence === sequence) { state.loading = false; renderCrmWorkspace(); }
  }
}
function renderLeadDealsPanel(lead) {
  const state = crmState.deals, manager = crmState.user?.role === 'manager';
  const items = state.items.filter(item => item.lead_id === lead.lead_id);
  const rows = items.length ? items.map(item =>
    '<article class="crm-task" data-deal-card-id="' + esc(item.id) + '"><div><strong>' + esc(item.project_name || 'Жилой комплекс') + ' · ' +
    esc([item.property_building,item.property_section,item.property_unit_number].filter(Boolean).join(' / ') || item.property_id || 'Объект') +
    '</strong><small>Бронирование · ' + esc(fmtDate(item.booked_at, true)) +
    '</small><small>Ответственный: ' + esc(item.booking_agent_name || item.booking_agent_id) + '</small>' +
    renderDealLifecycle(item) + '</div></article>'
  ).join('') : '<p class="crm-empty">Подтверждённых бронирований пока нет.</p>';
  const ownerId = lead.responsible_user_id || '';
  const propertyOptions = state.properties.map(item => {
    const label = [item.project_name || item.project_id, item.building, item.section, item.unit_number].filter(Boolean).join(' · ');
    return '<option value="' + esc(item.id) + '">' + esc(label || item.id) + '</option>';
  }).join('');
  const createForm = manager ? (ownerId
    ? '<form id="crmDealCreateForm" class="crm-interaction-form" data-lead-id="' + esc(lead.lead_id) + '">' +
      '<h3>Зафиксировать подтверждённое бронирование</h3>' +
      '<input type="hidden" name="bookingAgentId" value="' + esc(ownerId) + '">' +
      '<div class="crm-form-grid"><label>Объект недвижимости *<select name="propertyId" required><option value="">Выберите объект…</option>' + propertyOptions + '</select></label>' +
      '<label>Дата подтверждения *<input name="bookedAt" type="datetime-local" required value="' + esc(crmCalendarDateTimeInput(new Date())) + '"></label></div>' +
      '<label><input name="developerConfirmed" type="checkbox" required> Застройщик подтвердил бронирование</label>' +
      '<p class="crm-form-error" id="crmDealCreateError" role="alert"></p><button class="primary-button" type="submit"' +
      (!state.properties.length || state.propertiesLoading ? ' disabled' : '') + '>Сохранить бронирование</button>' +
      '<p class="crm-hint">Запись фиксирует внешнее подтверждение. Она не резервирует остатки и не изменяет внешнюю доступность объекта.</p></form>'
    : '<p class="crm-hint">Сначала назначьте ответственным активного агента.</p>')
    : '<p class="crm-hint">Бронирования доступны только для просмотра. Подтверждение фиксирует менеджер.</p>';
  return '<section class="crm-panel"><div class="crm-panel-heading"><div><p class="eyebrow">ПОДТВЕРЖДЕНИЕ ЗАСТРОЙЩИКА</p><h3>Бронирования по лиду</h3></div></div>' +
    (state.loading ? '<p class="crm-empty">Загрузка бронирований…</p>' : '') +
    (state.error ? '<p class="crm-error" role="alert">' + esc(state.error) + '</p>' : '') + rows +
    (manager && state.propertiesLoading ? '<p class="crm-hint">Загружаем каталог объектов…</p>' : '') +
    (manager && !state.properties.length && !state.propertiesLoading ? '<p class="crm-hint">Каталог объектов недоступен или пуст.</p>' : '') +
    createForm + '</section>';
}
async function loadRealEstateCatalog(kind=crmState.catalog.kind, {selectedId=crmState.catalog.selectedId}={}){
  if(!CRM_CATALOG_LABELS[kind] || crmState.view !== 'catalog')return;
  const state=crmState.catalog;
  const request=Object.freeze({
    sequence:state.requestSequence+1,
    kind,
    query:state.query.trim(),
    status:state.status,
    externalAvailability:state.externalAvailability,
    projectId:state.projectId,
    limit:state.limit,
    offset:state.offset,
    selectedId,
    workspaceView:crmState.view
  });
  state.requestSequence=request.sequence;
  state.kind=kind;state.offset=request.offset;state.loading=true;state.error='';state.selectedId=selectedId||null;renderCrmWorkspace();
  const isCurrentLoad=()=>state.requestSequence===request.sequence&&state.kind===request.kind&&crmState.view===request.workspaceView&&request.workspaceView==='catalog';
  try{
    if(request.kind==='projects'&&!state.developers.length){
      const d=await crmRequest('/api/crm/catalog/developers?limit=100');
      if(!isCurrentLoad())return;
      state.developers=Array.isArray(d.items)?d.items:[];
    }
    if(request.kind==='properties'&&!state.projects.length){
      const p=await crmRequest('/api/crm/catalog/projects?limit=100');
      if(!isCurrentLoad())return;
      state.projects=Array.isArray(p.items)?p.items:[];
    }
    const params=new URLSearchParams({limit:String(request.limit),offset:String(request.offset)});
    if(request.query)params.set('q',request.query);
    if(request.kind==='properties'&&request.externalAvailability)params.set('externalAvailability',request.externalAvailability);
    if(request.kind==='properties'&&request.projectId)params.set('projectId',request.projectId);
    if(request.kind!=='properties'&&request.status)params.set('status',request.status);
    const response=await crmRequest('/api/crm/catalog/'+request.kind+'?'+params.toString());
    if(!isCurrentLoad())return;
    state[request.kind]=Array.isArray(response.items)?response.items:[];
    state.total=Number.isSafeInteger(response.total)&&response.total>=0?response.total:state[request.kind].length;
    const previousSelectedId=state.selectedId;
    state.selectedId=state[request.kind].some(item=>item.id===selectedId)?selectedId:state[request.kind][0]?.id||null;
    if(previousSelectedId!==state.selectedId)writeCrmCatalogUrlState('replace');
  }catch(error){
    if(!isCurrentLoad())return;
    state.error=error.message;
    if(/Сессия истекла|Войдите повторно/.test(error.message)){
      window.KEYOS_AUTH?.clear?.();
      document.querySelector('.app-shell')?.setAttribute('hidden','');
      document.querySelector('#authScreen')?.removeAttribute('hidden');
    }
  }finally{
    if(isCurrentLoad()){
      state.loading=false;
      renderCrmWorkspace();
    }
  }
}
function renderRealEstateCatalogWorkspace(){
  const state=crmState.catalog,kind=state.kind,manager=crmState.user?.role==='manager',items=state[kind]||[];
  const selected=items.find(item=>item.id===state.selectedId)||null;
  const tabs=Object.entries(CRM_CATALOG_LABELS).map(([key,label])=>'<button type="button" data-catalog-kind="'+key+'" class="'+(key===kind?'active':'')+'">'+label+'</button>').join('');
  const label=item=>kind==='properties'?(item.unit_number||'Объект')+(item.building?' · '+item.building:''):item.name;
  const sub=item=>kind==='developers'?(item.legal_name||item.website||'Застройщик'):kind==='projects'?(item.city||item.address||'Жилой комплекс'):(crmState.catalog.projects.find(p=>p.id===item.project_id)?.name||'Жилой комплекс');
  const rows=items.map(item=>'<button type="button" class="crm-catalog-row '+(item.id===state.selectedId?'selected':'')+'" data-catalog-record="'+esc(item.id)+'"><strong>'+esc(label(item))+'</strong><small>'+esc(sub(item))+'</small></button>').join('');
  const filter=kind==='properties'
    ?'<select data-catalog-availability><option value="">Любая доступность</option><option value="unknown" '+(state.externalAvailability==='unknown'?'selected':'')+'>Неизвестно</option><option value="available" '+(state.externalAvailability==='available'?'selected':'')+'>Доступен по источнику</option><option value="unavailable" '+(state.externalAvailability==='unavailable'?'selected':'')+'>Недоступен по источнику</option></select><select data-catalog-project><option value="">Все ЖК</option>'+state.projects.map(project=>'<option value="'+esc(project.id)+'" '+(state.projectId===project.id?'selected':'')+'>'+esc(project.name+(project.city?' · '+project.city:''))+'</option>').join('')+'</select>'
    :'<select data-catalog-status><option value="">Все статусы</option>'+(kind==='developers'?'<option value="active" '+(state.status==='active'?'selected':'')+'>Активен</option><option value="inactive" '+(state.status==='inactive'?'selected':'')+'>Неактивен</option>':'<option value="active" '+(state.status==='active'?'selected':'')+'>Активен</option><option value="completed" '+(state.status==='completed'?'selected':'')+'>Завершён</option><option value="paused" '+(state.status==='paused'?'selected':'')+'>Приостановлен</option><option value="archived" '+(state.status==='archived'?'selected':'')+'>Архив</option>')+'</select>';
  const details=selected?'<dl class="crm-catalog-details">'+Object.entries(selected).filter(([key,value])=>!['id','created_by','updated_by','version'].includes(key)&&value!==null&&value!=='').map(([key,value])=>'<div><dt>'+esc(key.replace(/_/g,' '))+'</dt><dd>'+esc(String(value))+'</dd></div>').join('')+'</dl>':'<p class="crm-empty">Выберите запись в списке.</p>';
  const createForm=manager?'<form class="crm-catalog-form" data-catalog-create="'+kind+'"><h3>Добавить запись</h3><div class="crm-catalog-fields">'+catalogFields(kind,{})+'</div><button class="primary-button" type="submit">Создать</button></form>':'';
  const editForm=manager&&selected?'<form class="crm-catalog-form" data-catalog-update="'+kind+'" data-record-id="'+esc(selected.id)+'" data-version="'+esc(selected.version)+'"><h3>Изменить выбранную запись</h3><div class="crm-catalog-fields">'+catalogFields(kind,selected)+'</div><button class="primary-button" type="submit">Сохранить</button></form>':'';
  return '<div class="crm-workspace"><header class="crm-header"><div><p class="eyebrow">KEY OS / EVENT CORE</p><h1>Каталог недвижимости</h1><p class="crm-muted">Единый внутренний каталог. Внешняя доступность — только наблюдение из указанного источника.</p></div><button class="outline-button" type="button" data-catalog-refresh>Обновить ↻</button><button class="outline-button" type="button" data-auth-logout>Выйти</button></header>'+
    '<nav class="crm-view-switch"><button type="button" data-crm-view="leads">Лиды</button><button type="button" data-crm-view="calendar">Показы</button><button type="button" data-crm-view="catalog" class="active">Каталог недвижимости</button></nav>'+
    '<div class="crm-catalog-tabs">'+tabs+'</div>'+
    (state.error?'<div class="crm-error" role="alert">'+esc(state.error)+'</div>':'')+
    '<div class="crm-catalog-layout"><section class="crm-panel"><div class="crm-panel-heading"><h2>'+esc(CRM_CATALOG_LABELS[kind])+'</h2><span class="crm-muted">Всего: '+state.total+'</span></div>'+
    '<div class="crm-catalog-toolbar"><input data-catalog-search type="search" value="'+esc(state.query)+'" placeholder="Поиск по каталогу">'+filter+'<button type="button" class="outline-button" data-catalog-refresh>Обновить</button></div>'+
    (state.loading?'<p class="crm-empty">Загрузка…</p>':rows||'<p class="crm-empty">Записей пока нет.</p>')+
    '<div class="crm-catalog-pagination"><span class="crm-muted">'+(state.total?('Показано '+(state.offset+1)+'–'+(state.offset+items.length)+' из '+state.total):'0 записей')+'</span><button type="button" class="outline-button" data-catalog-page="prev" '+(state.offset===0||state.loading?'disabled':'')+'>Назад</button><button type="button" class="outline-button" data-catalog-page="next" '+(state.offset+items.length>=state.total||state.loading?'disabled':'')+'>Далее</button></div></section>'+
    '<section class="crm-panel"><h2>'+(selected?esc(label(selected)):'Карточка объекта')+'</h2>'+details+editForm+createForm+'</section></div>'+
    '<footer class="crm-footer">Каталог Event Core · цены передаются точными десятичными строками · KEY OS не резервирует инвентарь застройщика</footer></div>';
}
function catalogFormPayload(form,update=false){
  const payload=Object.fromEntries(new FormData(form).entries());
  payload.requestId=crypto.randomUUID();
  for(const key of ['rooms','areaSqm','floor','floorsTotal']){
    if(Object.hasOwn(payload,key))payload[key]=payload[key]===''?null:Number(payload[key]);
  }
  if(payload.price==='')payload.price=null;
  for(const key of ['availabilityCheckedAt','priceCheckedAt']){
    if(Object.hasOwn(payload,key))payload[key]=payload[key]?new Date(payload[key]).toISOString():null;
  }
  if(update)payload.expectedVersion=Number(form.dataset.version);
  return payload;
}
async function loadCrmWorkspace() {
  if (crmState.loading) return;
  crmState.loading = true; crmState.error = '';
  try {
    const identity = await crmRequest('/api/crm/me');
    crmState.user = identity.user;
    const reviewState = crmState.contactIdentityReview;
    reviewState.requestSequence += 1;
    reviewState.loading = false; reviewState.cases = []; reviewState.merges = []; reviewState.error = ''; reviewState.pendingRequests = {};
    if (crmState.user?.role !== 'manager' && crmState.view === 'contactReviews') invalidateCrmWorkspaceReadRequests('leads');
    if (!['manager','agent'].includes(crmState.user?.role)) {
      crmState.leads = []; crmState.tasks = [];
    } else {
      await loadCrmLeads({ append: false, render: false });
      if (crmState.user.role === 'manager') {
        const agents = await crmRequest('/api/crm/agents?limit=100');
        crmState.agents = Array.isArray(agents.items) ? agents.items : [];
        await loadManagerWorkload({ render: false });
      } else {
        crmState.agents = [];
        crmState.workload.requestSequence += 1;
        crmState.workload.summary = null; crmState.workload.loading = false; crmState.workload.error = '';
      }
      if (crmState.user.role === 'agent') {
        const tasks = await crmRequest('/api/crm/tasks?limit=50');
        crmState.tasks = Array.isArray(tasks.items) ? tasks.items : [];
      } else crmState.tasks = [];
      const urlState = readCrmUrlState();
      if (urlState.recordId && !crmState.leads.some(item => item.lead_id === urlState.recordId)) {
        try {
          const selected = await crmRequest('/api/crm/leads/' + encodeURIComponent(urlState.recordId));
          if (selected.item) crmState.leads.unshift(selected.item);
        } catch { /* An inaccessible deep link falls back to the scoped lead list. */ }
      }
      const saved = readCrmCatalogUrlState();
      if (saved) {
        crmState.view = 'catalog';
        crmState.catalog.kind = saved.kind;
        crmState.catalog.query = saved.query;
        crmState.catalog.offset = saved.offset;
        crmState.catalog.status = saved.status;
        crmState.catalog.externalAvailability = saved.externalAvailability;
        crmState.catalog.projectId = saved.projectId;
        if(saved.catalogRecordId)crmState.catalog.selectedId=saved.catalogRecordId;
      } else restoreCrmWorkspaceUrlState();
    }
  } catch (error) {
    crmState.error = error.message;
    if (/Сессия истекла|Войдите повторно/.test(error.message)) {
      window.KEYOS_AUTH?.clear?.();
      document.querySelector('.app-shell')?.setAttribute('hidden', '');
      document.querySelector('#authScreen')?.removeAttribute('hidden');
    }
  } finally {
    crmState.loading = false;
    renderCrmWorkspace();
    if (crmState.view === 'catalog') loadRealEstateCatalog(crmState.catalog.kind,{selectedId:crmState.catalog.selectedId});
    if (crmState.selectedLeadId && crmState.buyerMatching.leadId !== crmState.selectedLeadId) loadBuyerMatching(crmState.selectedLeadId);
    if (crmState.selectedLeadId && crmState.recordTab === 'timeline' && crmState.user?.role === 'manager') loadCrmLeadTimeline(crmState.selectedLeadId);
    if (crmState.selectedLeadId && crmState.recordTab === 'relations') loadCrmLeadRelations(crmState.selectedLeadId);
    if (crmState.selectedLeadId && crmState.recordTab === 'deals') loadCrmDeals(crmState.selectedLeadId);
    if (crmState.view === 'contactReviews' && crmState.user?.role === 'manager') loadContactIdentityReviews();
    if (crmState.view === 'calendar') loadCrmCalendar();
    if (crmState.view === 'deals') loadCrmDealInbox();
  }
}
window.addEventListener('keyos:authenticated', loadCrmWorkspace);
window.addEventListener('popstate', () => {
  if (!crmState.user) return;
  const savedCatalog = readCrmCatalogUrlState();
  if (history.state?.crmView === 'catalog' || savedCatalog) {
    crmState.view = 'catalog';
    if (savedCatalog) {
      crmState.catalog.kind = savedCatalog.kind;
      crmState.catalog.query = savedCatalog.query;
      crmState.catalog.offset = savedCatalog.offset;
      crmState.catalog.status = savedCatalog.status;
      crmState.catalog.externalAvailability = savedCatalog.externalAvailability;
      crmState.catalog.projectId = savedCatalog.projectId;
      crmState.catalog.selectedId = savedCatalog.catalogRecordId;
    }
    renderCrmWorkspace();
    loadRealEstateCatalog(crmState.catalog.kind,{selectedId:crmState.catalog.selectedId});
    return;
  }
  const requestedView = history.state?.crmView || new URLSearchParams(location.search).get('crmView');
  if (requestedView === 'calendar') { crmState.view = 'calendar'; Object.assign(crmState.calendar, readCrmCalendarUrlState()); renderCrmWorkspace(); loadCrmCalendar(); return; }
  if (requestedView === 'deals') { crmState.view = 'deals'; renderCrmWorkspace(); loadCrmDealInbox(); return; }
  crmState.view = requestedView === 'catalog' || requestedView === 'deals' || (requestedView === 'contactReviews' && crmState.user?.role === 'manager') ? requestedView : 'leads';
  if (crmState.view === 'catalog') { renderCrmWorkspace(); loadRealEstateCatalog(); return; }
  if (crmState.view === 'contactReviews') { renderCrmWorkspace(); loadContactIdentityReviews(); return; }
  restoreCrmWorkspaceUrlState();
  renderCrmWorkspace();
  if (crmState.selectedLeadId && crmState.buyerMatching.leadId !== crmState.selectedLeadId) loadBuyerMatching(crmState.selectedLeadId);
  if (crmState.selectedLeadId && crmState.recordTab === 'timeline' && crmState.user?.role === 'manager') loadCrmLeadTimeline(crmState.selectedLeadId);
  if (crmState.selectedLeadId && crmState.recordTab === 'relations') loadCrmLeadRelations(crmState.selectedLeadId);
});
document.addEventListener('click', event => {
  const viewButton=event.target.closest('[data-crm-view]');
  if(viewButton){
    const requestedView=viewButton.dataset.crmView;
    const nextView=['catalog','contactReviews','calendar','deals'].includes(requestedView)?requestedView:'leads';
    if (nextView === 'contactReviews' && crmState.user?.role !== 'manager') return;
    invalidateCrmWorkspaceReadRequests(nextView);
    if(nextView==='catalog'){writeCrmCatalogUrlState();loadRealEstateCatalog();}
    else if(nextView==='calendar'){writeCrmCalendarUrlState();loadCrmCalendar();}
    else {writeCrmWorkspaceUrlState();if(nextView==='contactReviews')loadContactIdentityReviews();else {renderCrmWorkspace();if(nextView==='deals')loadCrmDealInbox();}}
    return;
  }
  const kindButton=event.target.closest('[data-catalog-kind]');
  if(kindButton){
    crmState.catalog.kind=kindButton.dataset.catalogKind;
    crmState.catalog.status='';crmState.catalog.externalAvailability='';crmState.catalog.offset=0;crmState.catalog.selectedId=null;
    if(kindButton.dataset.catalogKind!=='properties')crmState.catalog.projectId='';
    writeCrmCatalogUrlState();
    loadRealEstateCatalog(kindButton.dataset.catalogKind,{selectedId:null});
    return;
  }
  const recordButton=event.target.closest('[data-catalog-record]');
  if(recordButton){crmState.catalog.selectedId=recordButton.dataset.catalogRecord;writeCrmCatalogUrlState();renderCrmWorkspace();return;}
  if(event.target.closest('[data-catalog-refresh]'))loadRealEstateCatalog();
  const pageButton=event.target.closest('[data-catalog-page]');
  if(pageButton&&!pageButton.disabled){
    const state=crmState.catalog;
    const nextOffset=pageButton.dataset.catalogPage==='next'?state.offset+state.limit:Math.max(0,state.offset-state.limit);
    if(nextOffset!==state.offset){state.offset=nextOffset;state.selectedId=null;writeCrmCatalogUrlState();loadRealEstateCatalog(state.kind,{selectedId:null});}
    return;
  }
});
document.addEventListener('click', async event => {
  if (event.target.closest('[data-calendar-create-toggle]')) { crmState.calendar.showCreate = true; crmState.calendar.formError = ''; renderCrmWorkspace(); if (!crmState.calendar.properties.length && !crmState.calendar.propertiesLoading) loadCrmCalendarProperties(); return; }
  if (event.target.closest('[data-calendar-create-close]')) { crmState.calendar.showCreate = false; crmState.calendar.formError = ''; renderCrmWorkspace(); return; }
  if (event.target.closest('[data-calendar-properties-retry]')) { loadCrmCalendarProperties(); return; }
  if (event.target.closest('[data-calendar-refresh]')) { loadCrmCalendar(); return; }
  const weekButton = event.target.closest('[data-calendar-week]');
  if (weekButton) { crmState.calendar.fromDate = weekButton.dataset.calendarWeek === 'today' ? crmCalendarWeekStart() : crmCalendarAddDays(crmState.calendar.fromDate, weekButton.dataset.calendarWeek === 'next' ? 7 : -7); writeCrmCalendarUrlState(); loadCrmCalendar(); return; }
  if (event.target.closest('[data-calendar-reschedule-close]')) { crmState.calendar.editingEventId = null; delete crmState.calendar.pendingCommands['reschedule']; renderCrmWorkspace(); return; }
  const rescheduleButton = event.target.closest('[data-calendar-reschedule]');
  if (rescheduleButton) { crmState.calendar.editingEventId = rescheduleButton.dataset.calendarReschedule; renderCrmWorkspace(); return; }
  const openLeadButton = event.target.closest('[data-calendar-open-lead]');
  if (openLeadButton) { crmState.selectedLeadId = openLeadButton.dataset.calendarOpenLead; crmState.calendar.followUpEventId = openLeadButton.dataset.calendarShowingFeedback || null; crmState.recordTab = 'actions'; crmState.view = 'leads'; writeCrmUrlState(); renderCrmWorkspace(); return; }
  
  if (event.target.closest('[data-showing-edit-close]')) { closeShowingEditModal(); return; }
  const propertyPickerButton=event.target.closest('[data-property-picker-select]');
  if(propertyPickerButton){selectPropertyPickerItem(propertyPickerButton.dataset.propertyId,propertyPickerButton.dataset.propertyPickerSelect);return;}
  const editCalendarEvent=event.target.closest('[data-calendar-edit]');
  if(editCalendarEvent){const item=crmState.calendar.events.find(value=>value.id===editCalendarEvent.dataset.calendarEdit);if(item)await openShowingEditModal(item,editCalendarEvent);return;}
  const cancelButton = event.target.closest('[data-calendar-cancel]');
  if (cancelButton) {
    if (!window.confirm('Отменить событие?')) return;
    cancelButton.disabled = true; const eventId=cancelButton.dataset.calendarCancel, command={expectedVersion:Number(cancelButton.dataset.version),status:'cancelled'};
    const requestId=await crmCommandRequestId(cancelButton,command,'calendar-update:'+eventId);
    try {
      await crmRequest('/api/crm/calendar/events/' + encodeURIComponent(eventId), { method: 'PATCH', body: { ...command, requestId } });
      crmClearCommandRequestId(cancelButton); toast('Событие отменено.'); await loadCrmCalendar();
    } catch (error) { crmState.calendar.error = error.message; renderCrmWorkspace(); }
    finally { if (cancelButton.isConnected) cancelButton.disabled = false; }
    return;
  }
  const completeShowingButton = event.target.closest('[data-calendar-complete]');
  if (completeShowingButton) {
    completeShowingButton.disabled = true; const eventId=completeShowingButton.dataset.calendarComplete, command={expectedVersion:Number(completeShowingButton.dataset.version),status:'completed'};
    const requestId=await crmCommandRequestId(completeShowingButton,command,'calendar-update:'+eventId);
    try {
      await crmRequest('/api/crm/calendar/events/' + encodeURIComponent(eventId), { method: 'PATCH', body: { ...command, requestId } });
      crmClearCommandRequestId(completeShowingButton); toast('Показ завершён. Зафиксируйте результат.'); await loadCrmCalendar();
    } catch (error) { crmState.calendar.error = error.message; renderCrmWorkspace(); }
    finally { if (completeShowingButton.isConnected) completeShowingButton.disabled = false; }
    return;
  }
  const responseButton=event.target.closest('[data-calendar-response]');
  if(responseButton){
    responseButton.disabled=true;const eventId=responseButton.dataset.calendarResponse,command={response:responseButton.dataset.response};
    const requestId=await crmCommandRequestId(responseButton,command,'calendar-response:'+eventId);
    try{await crmRequest('/api/crm/calendar/events/'+encodeURIComponent(eventId)+'/response',{method:'POST',body:{...command,requestId}});crmClearCommandRequestId(responseButton);toast(command.response==='accepted'?'Встреча принята.':'Встреча отклонена.');await loadCrmCalendar();}
    catch(error){crmState.calendar.error=error.message;renderCrmWorkspace();}
    finally{if(responseButton.isConnected)responseButton.disabled=false;}
    return;
  }
  const attendanceButton = event.target.closest('[data-calendar-record-attendance]');
  if (attendanceButton) {
    const eventId = attendanceButton.dataset.calendarRecordAttendance, select = document.querySelector('[data-calendar-attendance-result="' + CSS.escape(eventId) + '"]');
    if (!select) return;
    attendanceButton.disabled = true; const command={expectedVersion:Number(attendanceButton.dataset.version),attendanceResult:select.value};
    const requestId=await crmCommandRequestId(attendanceButton,command,'calendar-attendance:'+eventId);
    try {
      await crmRequest('/api/crm/calendar/events/' + encodeURIComponent(eventId) + '/attendance', { method: 'POST', body: { ...command, requestId } });
      crmClearCommandRequestId(attendanceButton); toast('Результат показа сохранён.'); await loadCrmCalendar();
    } catch (error) { crmState.calendar.error = error.message; renderCrmWorkspace(); }
    finally { if (attendanceButton.isConnected) attendanceButton.disabled = false; }
  }
});
document.addEventListener('input', event => {
  if(event.target.matches('[data-property-picker-search]')){const picker=crmState.calendar.propertyPicker;picker.query=event.target.value;renderShowingEditPropertyPicker(event.target.dataset.propertyPickerSearch);return;}
  if(event.target.matches('[data-catalog-search]')){
    crmState.catalog.query=event.target.value;
    crmState.catalog.offset=0;
    invalidateCrmWorkspaceReadRequests();
  }
});
document.addEventListener('change', event => {
  if(event.target.matches('[data-catalog-search]')){crmState.catalog.offset=0;crmState.catalog.selectedId=null;writeCrmCatalogUrlState();loadRealEstateCatalog(crmState.catalog.kind,{selectedId:null});}
  if(event.target.matches('[data-catalog-status]')){crmState.catalog.status=event.target.value;crmState.catalog.offset=0;crmState.catalog.selectedId=null;writeCrmCatalogUrlState();loadRealEstateCatalog(crmState.catalog.kind,{selectedId:null});}
  if(event.target.matches('[data-catalog-availability]')){crmState.catalog.externalAvailability=event.target.value;crmState.catalog.offset=0;crmState.catalog.selectedId=null;writeCrmCatalogUrlState();loadRealEstateCatalog(crmState.catalog.kind,{selectedId:null});}
  if(event.target.matches('[data-catalog-project]')){crmState.catalog.projectId=event.target.value;crmState.catalog.offset=0;crmState.catalog.selectedId=null;writeCrmCatalogUrlState();loadRealEstateCatalog(crmState.catalog.kind,{selectedId:null});}
});
document.addEventListener('input', event => { if (event.target.form?.id === 'crmCalendarCreateShowingForm' || event.target.form?.id === 'crmCalendarRescheduleForm') delete event.target.form.dataset.requestId; });
document.addEventListener('change', event => {
  if (event.target.form?.id === 'crmCalendarCreateShowingForm' || event.target.form?.id === 'crmCalendarRescheduleForm') delete event.target.form.dataset.requestId;
  if (event.target.matches('[data-calendar-assignee]')) { crmState.calendar.assigneeId = event.target.value; writeCrmCalendarUrlState(); loadCrmCalendar(); }
  if (event.target.matches('[data-calendar-attendance-result]')) delete crmState.calendar.pendingCommands['attendance:' + event.target.dataset.calendarAttendanceResult];
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if(form.id==='crmShowingEditForm'){
    event.preventDefault();
    const item=crmState.calendar.editingItem,picker=crmState.calendar.propertyPicker,data=new FormData(form),button=form.querySelector('button[type="submit"]'),errorNode=document.getElementById('crmShowingEditError');
    if(!item){errorNode.textContent='Событие больше не доступно. Обновите календарь.';return;}
    if(!picker.selectedIds.length){errorNode.textContent='Выберите хотя бы один доступный объект.';return;}
    const command={expectedVersion:Number(form.dataset.version),propertyIds:[...picker.selectedIds]};
    if(crmState.user?.role==='agent'){command.location=String(data.get('location')||'');command.description=String(data.get('description')||'');}
    const editCalendarEvent=crmState.calendar.editTrigger||form;
    const requestId=await crmCommandRequestId(editCalendarEvent,command,'calendar-update:'+item.id);
    button.disabled=true;errorNode.textContent='';
    try{await crmRequest('/api/crm/calendar/events/'+encodeURIComponent(item.id),{method:'PATCH',body:{...command,requestId}});crmClearCommandRequestId(editCalendarEvent);crmClearCommandRequestId(form);closeShowingEditModal();toast('Детали показа обновлены.');await loadCrmCalendar();}
    catch(error){errorNode.textContent=error.message;}
    finally{if(button.isConnected)button.disabled=false;}
    return;
  }
  if (form.id === 'crmCalendarRescheduleForm') {
    event.preventDefault();
    const data = new FormData(form), startsAt = new Date(data.get('startsAt')), endsAt = new Date(data.get('endsAt'));
    const errorNode = document.getElementById('crmCalendarRescheduleError'), button = form.querySelector('button[type="submit"]');
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt || endsAt - startsAt > 86400000) { errorNode.textContent = 'Укажите корректное время показа продолжительностью не более 24 часов.'; return; }
    button.disabled = true; errorNode.textContent = '';
    const item=crmState.calendar.events.find(value=>value.id===form.dataset.eventId);
    if(!item){errorNode.textContent='Событие больше не доступно. Обновите календарь.';button.disabled=false;return;}
    const command={expectedVersion:Number(form.dataset.version),startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString()};
    const requestId=await crmCommandRequestId(form,command,'calendar-update:'+item.id);
    try {
      await crmRequest('/api/crm/calendar/events/' + encodeURIComponent(item.id), { method: 'PATCH', body: { ...command, requestId } });
      crmClearCommandRequestId(form); delete crmState.calendar.pendingCommands.reschedule; crmState.calendar.editingEventId = null;
      toast('Время показа перенесено.'); await loadCrmCalendar();
    } catch (error) { errorNode.textContent = error.message; crmState.calendar.error = error.message; }
    finally { if (button.isConnected) button.disabled = false; }
    return;
  }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'crmCalendarCreateShowingForm') return;
  event.preventDefault();
  const data = new FormData(form), lead = crmState.leads.find(item => item.lead_id === data.get('leadId'));
  const startsAt = new Date(data.get('startsAt')), endsAt = new Date(data.get('endsAt'));
  const propertyId = String(data.get('propertyId') || ''), button = form.querySelector('button[type="submit"]');
  const errorNode = document.getElementById('crmCalendarCreateError');
  const error = !lead ? 'Выберите доступный лид.' : crmState.user?.role === 'manager' && !lead.responsible_user_id ? 'Сначала назначьте ответственного агента.'
    : !crmState.calendar.properties.some(item => item.id === propertyId) ? 'Выберите объект с актуальным статусом доступности «Доступен».'
    : Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt ? 'Укажите корректные время начала и окончания показа.' : '';
  if (error) { errorNode.textContent = error; return; }
  button.disabled = true; errorNode.textContent = '';
  const calendarForm=form;
  const command = { leadId: lead.lead_id, eventPurpose: 'showing', title: 'Показ недвижимости', description: String(data.get('description') || ''), location: String(data.get('location') || ''), startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), propertyIds: [propertyId], ...(crmState.user?.role === 'manager' ? { responsibleAgentId: lead.responsible_user_id } : {}) };
  const requestId=await crmCommandRequestId(calendarForm,command,'calendar-create');
  const body={...command,requestId};
  try {
    const result = await crmRequest('/api/crm/calendar/events', { method: 'POST', body });
    crmClearCommandRequestId(calendarForm); crmState.calendar.showCreate = false; crmState.calendar.formError = '';
    toast(result.item?.duplicate ? 'Показ уже был создан.' : 'Показ назначен.'); await loadCrmCalendar();
  } catch (error) { crmState.calendar.formError = error.message; errorNode.textContent = error.message; }
  finally { if (button.isConnected) button.disabled = false; }
});

document.addEventListener('submit', async event => {
  const requirementForm = event.target.closest('#buyerRequirementForm');
  if (requirementForm) {
    event.preventDefault();
    const data = new FormData(requirementForm);
    const number = key => data.get(key)==='' ? null : Number(data.get(key));
    const mortgage = data.get('mortgagePreferred');
    const body = {
      city: data.get('city'), districts: String(data.get('districts')||'').split(',').map(x=>x.trim()).filter(Boolean),
      budgetMin:number('budgetMin'), budgetMax:number('budgetMax'), roomsMin:number('roomsMin'), roomsMax:number('roomsMax'),
      areaMinSqm:number('areaMinSqm'), areaMaxSqm:number('areaMaxSqm'), propertyType:data.get('propertyType')||'apartment',
      propertyTypeExplicit:data.get('propertyTypeExplicit')==='on', paymentMethods:String(data.get('paymentMethods')||'').split(',').map(x=>x.trim()).filter(Boolean),
      criterionImportance:Object.fromEntries(['city','districts','budget','rooms','area','propertyType','paymentMethods','mortgagePreferred','desiredMoveIn'].map(key=>[key,data.get('importance_'+key)])),
      mortgagePreferred:mortgage===''?null:mortgage==='true', desiredMoveIn:data.get('desiredMoveIn')||null,
      notes:data.get('notes')||''
    };
    const requestKey='save:'+requirementForm.dataset.leadId;
    const requestId=await buyerCommandRequestId(requestKey,body);
    body.requestId=requestId;
    const button=requirementForm.querySelector('button[type="submit"]'); button.disabled=true;
    try {
      await crmRequest('/api/crm/leads/'+encodeURIComponent(requirementForm.dataset.leadId)+'/buyer-requirement',{method:'POST',body});
      finishBuyerCommand(requestKey,requestId);
      toast('Требования сохранены. Подбор пересчитан.');
      await loadBuyerMatching(requirementForm.dataset.leadId);
    } catch(error) { crmState.buyerMatching.error=error.message; renderCrmWorkspace(); }
    finally { if(button.isConnected)button.disabled=false; }
    return;
  }
  const createForm=event.target.closest('form[data-catalog-create]');
  const updateForm=event.target.closest('form[data-catalog-update]');
  if(!createForm&&!updateForm)return;
  event.preventDefault();
  const form=createForm||updateForm,kind=form.dataset.catalogCreate||form.dataset.catalogUpdate;
  const isUpdate=!!updateForm;
  const body=catalogFormPayload(form,isUpdate);
  if(kind==='properties'){
    if(body.externalAvailability==='unknown')body.availabilityCheckedAt=null;
    if(body.price===null)body.priceCheckedAt=null;
  }
  const endpoint='/api/crm/catalog/'+kind+(isUpdate?'/'+encodeURIComponent(form.dataset.recordId):'');
  form.querySelector('button[type="submit"]')?.setAttribute('disabled','');
  try{
    await crmRequest(endpoint,{method:isUpdate?'PATCH':'POST',body});
    toast(isUpdate?'Запись каталога обновлена.':'Запись добавлена в каталог.');
    await loadRealEstateCatalog(kind,{selectedId:isUpdate?form.dataset.recordId:null});
  }catch(error){
    crmState.catalog.error=error.message;
    renderCrmWorkspace();
  }
});


document.addEventListener('change', event => {
  const survivorSelect = event.target.closest('[data-identity-survivor]');
  if (survivorSelect) delete crmState.contactIdentityReview.pendingRequests[survivorSelect.dataset.identitySurvivor];
});

document.addEventListener('click', async event => {
  if (event.target.closest('[data-auth-logout]')) {
    const state = crmState.contactIdentityReview;
    state.requestSequence += 1; state.loading = false; state.cases = []; state.merges = []; state.error = ''; state.pendingRequests = {};
    crmState.workload.requestSequence += 1; crmState.workload.summary = null; crmState.workload.loading = false; crmState.workload.error = '';
    return;
  }
  const identityRefresh = event.target.closest('[data-identity-refresh]');
  if (identityRefresh) { loadContactIdentityReviews(); return; }
  const mergeButton = event.target.closest('[data-identity-merge]');
  if (mergeButton) {
    if (crmState.user?.role !== 'manager') return;
    const caseId = mergeButton.dataset.identityMerge;
    const select = document.querySelector('[data-identity-survivor="' + caseId + '"]');
    const survivorContactId = select?.value;
    if (!survivorContactId) { toast('Выберите сохраняемый контакт.', 'error'); return; }
    if (!window.confirm('Объединить участников этого конфликта в выбранный контакт? Исходные записи и связи сохранятся.')) return;
    const state = crmState.contactIdentityReview;
    const requestId = state.pendingRequests[caseId] || (state.pendingRequests[caseId] = crypto.randomUUID());
    mergeButton.disabled = true;
    try {
      await crmRequest('/api/crm/contact-identity/reviews/' + encodeURIComponent(caseId) + '/merge', {
        method: 'POST', body: { requestId, survivorContactId }
      });
      delete state.pendingRequests[caseId];
      toast('Контакты объединены. Исходные записи сохранены.');
      await loadContactIdentityReviews();
    } catch (error) {
      toast(error.message, 'error');
      mergeButton.disabled = false;
    }
    return;
  }
  const unmergeButton = event.target.closest('[data-identity-unmerge]');
  if (unmergeButton) {
    if (crmState.user?.role !== 'manager') return;
    const mergeEventId = unmergeButton.dataset.identityUnmerge;
    if (!window.confirm('Отменить только эту alias-связь? История объединения останется в аудите.')) return;
    const state = crmState.contactIdentityReview, key = 'unmerge:' + mergeEventId;
    const requestId = state.pendingRequests[key] || (state.pendingRequests[key] = crypto.randomUUID());
    unmergeButton.disabled = true;
    try {
      await crmRequest('/api/crm/contact-identity/merge-events/' + encodeURIComponent(mergeEventId) + '/unmerge', {
        method: 'POST', body: { requestId }
      });
      delete state.pendingRequests[key];
      toast('Объединение отменено. История сохранена.');
      await loadContactIdentityReviews();
    } catch (error) {
      toast(error.message, 'error');
      unmergeButton.disabled = false;
    }
    return;
  }
  if (event.target.closest('[data-crm-load-more-leads]')) { loadCrmLeads({ append: true }); return; }
  const recordTab = event.target.closest('[data-crm-record-tab]');
  if (recordTab) {
    const tab = recordTab.dataset.crmRecordTab;
    const allowed = crmState.user?.role === 'agent' ? ['details','actions','matching','relations','deals'] : ['details','actions','timeline','matching','relations','deals'];
    if (!allowed.includes(tab)) return;
    crmState.recordTab = tab;
    writeCrmUrlState();
    renderCrmWorkspace();
    if (tab === 'timeline') loadCrmLeadTimeline(crmState.selectedLeadId);
    if (tab === 'relations') loadCrmLeadRelations(crmState.selectedLeadId);
    if (tab === 'deals') loadCrmDeals(crmState.selectedLeadId);
    return;
  }
  const reassignButton = event.target.closest('[data-crm-reassign]');
  if (reassignButton) {
    const leadId = reassignButton.dataset.crmReassign;
    crmState.selectedLeadId = leadId;
    crmState.recordTab = 'actions';
    if (crmState.buyerMatching.leadId !== leadId) loadBuyerMatching(leadId);
    await loadLeadReassignmentPreview(leadId);
    return;
  }
  if (event.target.closest('[data-crm-reassign-close]')) {
    crmState.reassignment = { leadId: null, loading: false, error: '', preview: null, requestId: null, needsRefresh: false };
    renderCrmWorkspace();
    return;
  }
  if (event.target.closest('[data-crm-reassign-refresh]')) {
    const leadId = crmState.reassignment.leadId;
    if (leadId) await loadLeadReassignmentPreview(leadId);
    return;
  }
  const addBuyerProperty=event.target.closest('[data-bm-add]');
  if(addBuyerProperty){
    const button=addBuyerProperty,propertyId=button.dataset.bmAdd,leadId=crmState.selectedLeadId;
    button.disabled=true;
    const requestKey='add:'+leadId+':'+propertyId, payload={propertyId};
    const requestId=await buyerCommandRequestId(requestKey,payload);
    try{
      await crmRequest('/api/crm/leads/'+encodeURIComponent(leadId)+'/shortlist',{method:'POST',body:{...payload,requestId}});
      finishBuyerCommand(requestKey,requestId);
      toast('Объект добавлен в shortlist.');
      await loadBuyerMatching(leadId);
    }catch(error){crmState.buyerMatching.error=error.message;renderCrmWorkspace();}
    return;
  }
  const taskAction = event.target.closest('[data-crm-task-status]');
  if (taskAction) {
    const taskId = taskAction.dataset.taskId;
    const status = taskAction.dataset.crmTaskStatus;
    if (!taskId || !['completed', 'cancelled'].includes(status)) return;
    taskAction.disabled = true;
    try {
      await crmRequest('/api/crm/tasks/' + encodeURIComponent(taskId) + '/status', {
        method: 'PATCH', body: { status }
      });
      toast(status === 'completed' ? 'Задача отмечена выполненной.' : 'Задача отменена.');
      await loadCrmWorkspace();
    } catch (error) {
      toast(error.message, 'error');
      taskAction.disabled = false;
    }
    return;
  }
  const open = event.target.closest('[data-crm-open]');
  if (open) {
    crmState.selectedLeadId = open.dataset.crmOpen;
    crmState.recordTab = 'details';
    writeCrmUrlState();
    renderCrmWorkspace();
    loadBuyerMatching(crmState.selectedLeadId);
    return;
  }
  if (event.target.closest('[data-bm-refresh]')) { loadBuyerMatching(crmState.selectedLeadId); return; }
  if (event.target.closest('[data-crm-timeline-refresh]')) { loadCrmLeadTimeline(crmState.selectedLeadId); return; }
  if (event.target.closest('[data-crm-relations-refresh]')) { loadCrmLeadRelations(crmState.selectedLeadId); return; }
  if (event.target.closest('[data-crm-refresh]')) loadCrmWorkspace();
  if (event.target.closest('[data-crm-create-toggle]')) { const form = document.getElementById('crmCreateLeadForm'); if (form) { form.hidden = false; form.querySelector('input[name="name"]')?.focus(); } }
  if (event.target.closest('[data-crm-create-close]')) { const form = document.getElementById('crmCreateLeadForm'); if (form) form.hidden = true; }
});
document.addEventListener('input', event => {
  if (event.target.id !== 'crmLeadSearch') return;
  const query = event.target.value.toLowerCase().trim();
  document.querySelectorAll('.crm-lead-entry').forEach(row => { row.hidden = !row.textContent.toLowerCase().includes(query); });
});
document.addEventListener('change', async event => {
  const shortlistStatus=event.target.closest('[data-bm-shortlist-status]');
  if(shortlistStatus){
    const select=shortlistStatus,leadId=crmState.selectedLeadId;
    select.disabled=true;
    const itemId=select.dataset.bmShortlistStatus,requestKey='update:'+leadId+':'+itemId,payload={status:select.value};
    const requestId=await buyerCommandRequestId(requestKey,payload);
    try{
      await crmRequest('/api/crm/leads/'+encodeURIComponent(leadId)+'/shortlist/'+encodeURIComponent(itemId),{method:'PATCH',body:{...payload,requestId}});
      finishBuyerCommand(requestKey,requestId);
      toast('Статус объекта в shortlist обновлён.');
      await loadBuyerMatching(leadId);
    }catch(error){crmState.buyerMatching.error=error.message;renderCrmWorkspace();}
    return;
  }
  const select = event.target.closest('[data-crm-assign]');
  if (!select || !select.value) return;
  const leadId = select.dataset.crmAssign, targetAgentId = select.value;
  select.disabled = true;
  try {
    const preview = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/assignment');
    if (preview.item.currentAssigneeId || preview.item.tasks?.length) throw new Error('Для этой записи требуется отдельный сценарий переназначения или передачи задач.');
    await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/assignment', {
      method: 'POST',
      body: { targetAgentId, expectedCurrentAssigneeId: null, expectedLeadVersion: preview.item.leadVersion, requestId: crypto.randomUUID() }
    });
    toast('Лид назначен агенту.');
    await loadCrmWorkspace();
  } catch (error) {
    toast(error.message, 'error');
    select.value = '';
    select.disabled = false;
  }
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'crmReassignmentForm') return;
  event.preventDefault();
  const state = crmState.reassignment;
  const preview = state?.preview;
  if (!state || state.leadId !== form.dataset.leadId || !preview || state.needsRefresh) return;
  const data = new FormData(form);
  const targetAgentId = String(data.get('targetAgentId') || '');
  const reason = String(data.get('reason') || '').trim();
  const taskHandoffs = (Array.isArray(preview.tasks) ? preview.tasks : []).map(task => ({
    taskId: task.taskId,
    expectedAssigneeId: task.assignedTo,
    expectedVersion: task.taskVersion,
    newAssigneeId: String(data.get('taskRecipient_' + task.taskId) || '')
  }));
  const button = form.querySelector('button[type="submit"]');
  if (!targetAgentId || targetAgentId === preview.currentAssigneeId) {
    state.error = 'Выберите другого активного агента.';
    renderCrmWorkspace();
    return;
  }
  if (!reason) {
    state.error = 'Укажите причину переназначения.';
    renderCrmWorkspace();
    return;
  }
  if (taskHandoffs.some(item => !item.newAssigneeId)) {
    state.error = 'Выберите исполнителя для каждой открытой задачи.';
    renderCrmWorkspace();
    return;
  }
  state.error = '';
  if (button) button.disabled = true;
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(state.leadId) + '/assignment', {
      method: 'POST',
      body: {
        targetAgentId,
        expectedCurrentAssigneeId: preview.currentAssigneeId,
        expectedLeadVersion: preview.leadVersion,
        requestId: state.requestId || (state.requestId = crypto.randomUUID()),
        reason,
        taskHandoffs
      }
    });
    crmState.reassignment = { leadId: null, loading: false, error: '', preview: null, requestId: null, needsRefresh: false };
    toast('Лид и открытые задачи переназначены атомарно.');
    await loadCrmWorkspace();
  } catch (error) {
    state.error = error.message;
    if (error.message.includes('KEY_ASSIGNMENT_')) {
      state.needsRefresh = true;
      state.requestId = null;
    }
    renderCrmWorkspace();
  } finally {
    if (button?.isConnected) button.disabled = false;
  }
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('[data-crm-deal-finance-form]')) return;
  event.preventDefault();
  if (crmState.user?.role !== 'manager') return;
  const dealId = form.dataset.dealId;
  const data = new FormData(form);
  const expectedCommission = String(data.get('expectedCommission') || '').trim();
  if (!/^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/.test(expectedCommission) || /^0(?:\.0{1,6})?$/.test(expectedCommission)) {
    form.querySelector('[data-crm-deal-finance-error]').textContent = 'Укажите положительную сумму в формате 250000.00.';
    return;
  }
  const command = {
    dealType: 'standard', currency: 'RUB', expectedCommission,
    expectedCommissionConfirmed: false, evidenceRefs: [],
    partnerTermsVersionRef: String(data.get('partnerTermsVersionRef') || '').trim() || null
  };
  const idempotencyKey = await crmCommandRequestId(form, command, 'deal-finance:' + dealId);
  const button = form.querySelector('button[type="submit"]');
  const errorNode = form.querySelector('[data-crm-deal-finance-error]');
  button.disabled = true; errorNode.textContent = '';
  try {
    const result = await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/finance/commission-basis', {
      method: 'POST', body: { ...command, idempotencyKey }
    });
    crmClearCommandRequestId(form);
    toast(result.item?.duplicate ? 'Оценка комиссии уже была сохранена.' : 'Предварительная оценка комиссии сохранена.');
    await loadCrmDealFinance(dealId);
  } catch (error) {
    errorNode.textContent = error.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
});


document.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('[data-crm-deal-attachment-upload]')) return;
  event.preventDefault();
  if (crmState.user?.role !== 'manager') return;
  const dealId = form.dataset.dealId;
  const file = form.querySelector('input[type="file"]')?.files?.[0];
  const errorNode = form.querySelector('[data-crm-deal-attachment-error]');
  const button = form.querySelector('button[type="submit"]');
  if (!file) { errorNode.textContent = 'Выберите файл.'; return; }
  if (file.size < 1 || file.size > 50 * 1024 * 1024) { errorNode.textContent = 'Размер файла должен быть от 1 байта до 50 МБ.'; return; }
  const mediaType = crmAttachmentMediaType(file);
  if (!mediaType) { errorNode.textContent = 'Разрешены только PDF, JPG, PNG, TXT, DOCX и XLSX.'; return; }
  const command = { filename: file.name, mediaType, byteSize: file.size };
  const idempotencyKey = await crmCommandRequestId(form, command, 'deal-attachment-upload:' + dealId);
  button.disabled = true; errorNode.textContent = '';
  try {
    const intent = await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/attachments', {
      method: 'POST', body: { ...command, idempotencyKey }
    });
    if (!intent.item?.id || !intent.upload?.url) throw new Error('Сервер не выдал безопасную ссылку загрузки.');
    const uploaded = await fetch(intent.upload.url, {
      method: 'PUT', mode: 'cors', credentials: 'omit', cache: 'no-store',
      headers: intent.upload.headers || { 'content-type': mediaType }, body: file
    });
    if (!uploaded.ok) throw new Error('Не удалось передать файл в приватное хранилище.');
    await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/attachments/' + encodeURIComponent(intent.item.id) + '/complete', {
      method: 'POST', body: {}
    });
    crmClearCommandRequestId(form);
    form.reset();
    toast('Файл загружен и прошёл проверку. Теперь требуется решение менеджера.');
    await Promise.all([loadCrmDealAttachments(dealId, { render: false }), loadCrmDealFinance(dealId, { render: false })]);
    renderCrmWorkspace();
  } catch (error) {
    errorNode.textContent = error.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
});

document.addEventListener('click', async event => {
  const reviewButton = event.target.closest('[data-crm-attachment-review]');
  if (reviewButton) {
    if (crmState.user?.role !== 'manager') return;
    const dealId = reviewButton.dataset.dealId, attachmentId = reviewButton.dataset.attachmentId;
    const decision = reviewButton.dataset.crmAttachmentReview;
    const noteNode = document.querySelector('[data-crm-attachment-review-note="' + attachmentId + '"]');
    const note = String(noteNode?.value || '').trim();
    const errorNode = document.querySelector('[data-crm-attachment-error="' + attachmentId + '"]');
    if (decision !== 'approved' && !note) { if (errorNode) errorNode.textContent = 'Для отклонения укажите причину.'; return; }
    reviewButton.disabled = true;
    if (errorNode) errorNode.textContent = '';
    try {
      await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/attachments/' + encodeURIComponent(attachmentId) + '/review', {
        method: 'POST', body: { decision, note: note || null }
      });
      toast(decision === 'approved' ? 'Документ одобрен менеджером.' : 'Документ отклонён.');
      await Promise.all([loadCrmDealAttachments(dealId, { render: false }), loadCrmDealFinance(dealId, { render: false })]);
      renderCrmWorkspace();
    } catch (error) {
      if (errorNode) errorNode.textContent = error.message;
    } finally {
      if (reviewButton.isConnected) reviewButton.disabled = false;
    }
    return;
  }

  const linkButton = event.target.closest('[data-crm-attachment-link]');
  if (linkButton) {
    if (crmState.user?.role !== 'manager') return;
    const dealId = linkButton.dataset.dealId, attachmentId = linkButton.dataset.attachmentId;
    const command = { attachmentId };
    const idempotencyKey = await crmCommandRequestId(linkButton, command, 'commission-evidence-link:' + dealId + ':' + attachmentId);
    linkButton.disabled = true;
    try {
      const result = await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/commission-basis/evidence', {
        method: 'POST', body: { attachmentId, idempotencyKey }
      });
      crmClearCommandRequestId(linkButton);
      toast(result.item?.duplicate ? 'Документ уже привязан к основанию комиссии.' : 'Документ привязан к основанию комиссии.');
      await Promise.all([loadCrmDealAttachments(dealId, { render: false }), loadCrmDealFinance(dealId, { render: false })]);
      renderCrmWorkspace();
    } catch (error) {
      const errorNode = document.querySelector('[data-crm-attachment-error="' + attachmentId + '"]');
      if (errorNode) errorNode.textContent = error.message;
    } finally {
      if (linkButton.isConnected) linkButton.disabled = false;
    }
    return;
  }

  const confirmButton = event.target.closest('[data-crm-deal-commission-confirm]');
  if (confirmButton) {
    if (crmState.user?.role !== 'manager') return;
    const dealId = confirmButton.dataset.dealId;
    confirmButton.disabled = true;
    try {
      const result = await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/finance/commission-basis/confirm', {
        method: 'POST', body: {}
      });
      toast(result.item?.duplicate ? 'Основание комиссии уже подтверждено.' : 'Основание комиссии подтверждено.');
      await loadCrmDealFinance(dealId);
    } catch (error) {
      const errorNode = confirmButton.closest('.crm-deal-attachments')?.querySelector('[data-crm-deal-attachment-error]');
      if (errorNode) errorNode.textContent = error.message;
    } finally {
      if (confirmButton.isConnected) confirmButton.disabled = false;
    }
    return;
  }

  const downloadButton = event.target.closest('[data-crm-attachment-download]');
  if (downloadButton) {
    const dealId = downloadButton.dataset.dealId, attachmentId = downloadButton.dataset.attachmentId;
    downloadButton.disabled = true;
    try {
      const result = await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/attachments/' + encodeURIComponent(attachmentId) + '/download');
      if (!result.item?.url) throw new Error('Ссылка скачивания недоступна.');
      window.open(result.item.url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      const errorNode = document.querySelector('[data-crm-attachment-error="' + attachmentId + '"]');
      if (errorNode) errorNode.textContent = error.message;
    } finally {
      if (downloadButton.isConnected) downloadButton.disabled = false;
    }
  }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('[data-crm-deal-finance-receipt-form]')) return;
  event.preventDefault();
  if (crmState.user?.role !== 'manager') return;
  const dealId = form.dataset.dealId;
  const data = new FormData(form);
  const movementDate = String(data.get('movementDate') || '').trim();
  const amount = String(data.get('amount') || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(movementDate) ||
      !/^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/.test(amount) || /^0(?:\.0{1,6})?$/.test(amount)) {
    form.querySelector('[data-crm-deal-finance-receipt-error]').textContent = 'Укажите дату и положительную сумму в формате 100000.00.';
    return;
  }
  const command = { movementDate, amount, currency: 'RUB' };
  const idempotencyKey = await crmCommandRequestId(form, command, 'deal-commission-receipt:' + dealId);
  const button = form.querySelector('button[type="submit"]');
  const errorNode = form.querySelector('[data-crm-deal-finance-receipt-error]');
  button.disabled = true; errorNode.textContent = '';
  try {
    const result = await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/finance/commission-receipts', {
      method: 'POST', body: { ...command, idempotencyKey }
    });
    crmClearCommandRequestId(form);
    toast(result.item?.duplicate ? 'Это поступление уже было зарегистрировано.' : 'Фактическое поступление комиссии записано.');
    await loadCrmDealFinance(dealId);
  } catch (error) {
    errorNode.textContent = error.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('[data-crm-deal-finance-reconcile-form]')) return;
  event.preventDefault();
  if (crmState.user?.role !== 'manager') return;
  const dealId = form.dataset.dealId;
  const movementId = form.dataset.movementId;
  const data = new FormData(form);
  const evidenceRef = String(data.get('evidenceRef') || '').trim();
  if (!evidenceRef || evidenceRef.length > 300) {
    form.querySelector('[data-crm-deal-finance-reconcile-error]').textContent = 'Укажите идентификатор подтверждающего документа.';
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  const errorNode = form.querySelector('[data-crm-deal-finance-reconcile-error]');
  button.disabled = true; errorNode.textContent = '';
  try {
    await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/finance/commission-receipts/' + encodeURIComponent(movementId) + '/reconcile', {
      method: 'POST', body: { evidenceRef }
    });
    toast('Поступление сверено с указанным подтверждением.');
    await loadCrmDealFinance(dealId);
  } catch (error) {
    errorNode.textContent = error.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('[data-crm-deal-lifecycle-form]')) return;
  event.preventDefault();
  const dealId = form.dataset.dealId;
  const data = new FormData(form);
  const toStatus = String(data.get('toStatus') || '');
  const signedInput = String(data.get('signedAt') || '');
  const signedAt = signedInput ? new Date(signedInput) : null;
  if (toStatus === 'contract_signed' && (!signedAt || !Number.isFinite(signedAt.getTime()))) {
    form.querySelector('[data-crm-deal-lifecycle-error]').textContent = 'Укажите дату подписания договора.';
    return;
  }
  if (toStatus === 'contract_signed' && crmState.user?.role !== 'manager') return;
  const command = { toStatus, note: String(data.get('note') || '').trim() || null, ...(signedAt ? { signedAt: signedAt.toISOString() } : {}) };
  const idempotencyKey = await crmCommandRequestId(form, command, 'deal-lifecycle:' + dealId);
  const button = form.querySelector('button[type="submit"]');
  const errorNode = form.querySelector('[data-crm-deal-lifecycle-error]');
  button.disabled = true; errorNode.textContent = '';
  try {
    const result = await crmRequest('/api/crm/deals/' + encodeURIComponent(dealId) + '/lifecycle', {
      method: 'POST', body: { ...command, idempotencyKey }
    });
    crmClearCommandRequestId(form);
    toast(result.duplicate ? 'Этап сделки уже был сохранён.' : 'Этап сделки обновлён.');
    await loadCrmDealLifecycle(dealId);
  } catch (error) {
    errorNode.textContent = error.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'crmDealCreateForm') return;
  event.preventDefault();
  if (crmState.user?.role !== 'manager') return;
  const data = new FormData(form), leadId = form.dataset.leadId;
  const propertyId = String(data.get('propertyId') || ''), bookingAgentId = String(data.get('bookingAgentId') || '');
  const bookedAt = new Date(data.get('bookedAt'));
  const button = form.querySelector('button[type="submit"]'), errorNode = document.getElementById('crmDealCreateError');
  if (data.get('developerConfirmed') !== 'on' || !propertyId ||
      !crmState.deals.properties.some(item => item.id === propertyId) || !bookingAgentId || !Number.isFinite(bookedAt.getTime())) {
    errorNode.textContent = 'Подтвердите бронирование застройщиком, выберите объект и укажите дату.';
    return;
  }
  const command = { bookingAgentId, propertyId, bookedAt: bookedAt.toISOString(), developerConfirmed: true };
  const idempotencyKey = await crmCommandRequestId(form, command, 'deal-create:' + leadId);
  button.disabled = true; errorNode.textContent = '';
  try {
    const result = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/deals', {
      method: 'POST', body: { ...command, idempotencyKey }
    });
    crmClearCommandRequestId(form);
    toast(result.duplicate ? 'Бронирование уже было зафиксировано.' : 'Подтверждённое бронирование сохранено.');
    await loadCrmDeals(leadId);
  } catch (error) {
    errorNode.textContent = error.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
});

document.addEventListener('submit', async event => {
  const createForm = event.target;
  if (createForm.id !== 'crmCreateLeadForm') return;
  event.preventDefault();
  const data = new FormData(createForm), button = createForm.querySelector('button[type="submit"]');
  const errorNode = document.getElementById('crmCreateLeadError');
  if (!String(data.get('phone') || '').trim() && !String(data.get('email') || '').trim()) {
    errorNode.textContent = 'Укажите телефон или email контакта.';
    return;
  }
  button.disabled = true; errorNode.textContent = '';
  const requestId = createForm.dataset.requestId || (createForm.dataset.requestId = crypto.randomUUID());
  try {
    const result = await crmRequest('/api/crm/leads', { method: 'POST', body: {
      requestId,
      contact: { name: data.get('name'), phone: data.get('phone'), email: data.get('email') },
      requestType: data.get('requestType'), source: data.get('source'), channel: data.get('channel'),
      interest: data.get('interest'), assignedAgentId: data.get('assignedAgentId') || undefined
    }});
    delete createForm.dataset.requestId;
    createForm.reset(); createForm.hidden = true;
    toast(result.item?.duplicate ? 'Запрос уже был обработан.' : 'Лид и контакт созданы.');
    await loadCrmWorkspace();
  } catch (error) {
    errorNode.textContent = error.message === 'Ошибка CRM: contact_identity_conflict'
      ? 'Телефон или email уже есть в CRM. Создание остановлено: автоматическое объединение запрещено.'
      : error.message;
  } finally { if (button.isConnected) button.disabled = false; }
});
document.addEventListener('input', event => {
  if (event.target.form?.id === 'crmReassignmentForm') crmState.reassignment.requestId = null;
});
document.addEventListener('change', event => {
  if (event.target.form?.id === 'crmReassignmentForm') crmState.reassignment.requestId = null;
});
document.addEventListener('input', event => {
  if (['crmInteractionForm', 'crmCreateLeadForm'].includes(event.target.form?.id)) {
    delete event.target.form.dataset.idempotencyKey;
    delete event.target.form.dataset.occurredAt;
  }
});
document.addEventListener('change', event => {
  if (event.target.form?.id === 'crmInteractionForm') {
    delete event.target.form.dataset.idempotencyKey;
    delete event.target.form.dataset.occurredAt;
  }
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'crmInteractionForm') return;
  event.preventDefault();
  const data = new FormData(form), dueAt = new Date(data.get('dueAt'));
  const errorNode = document.getElementById('crmInteractionError'), button = form.querySelector('button[type="submit"]');
  if (Number.isNaN(dueAt.getTime())) { errorNode.textContent = 'Укажите корректный срок следующей задачи.'; return; }
  button.disabled = true; errorNode.textContent = '';
  const idempotencyKey = form.dataset.idempotencyKey || (form.dataset.idempotencyKey = crypto.randomUUID());
  const occurredAt = form.dataset.occurredAt || (form.dataset.occurredAt = new Date().toISOString());
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(form.dataset.leadId) + '/interactions', {
      method: 'POST',
      body: { idempotencyKey, ...(form.dataset.calendarEventId ? { calendarEventId: form.dataset.calendarEventId } : {}), channel: data.get('channel'), direction: data.get('direction'),
        occurredAt, outcome: data.get('outcome'), notes: data.get('notes'),
        nextTask: { title: data.get('taskTitle'), dueAt: dueAt.toISOString(), priority: 'normal' } }
    });
    delete form.dataset.idempotencyKey;
    delete form.dataset.occurredAt;
    crmState.calendar.followUpEventId = null;
    toast('Взаимодействие и следующая задача сохранены атомарно.');
    await loadCrmWorkspace();
  } catch (error) { errorNode.textContent = error.message; }
  finally { if (button.isConnected) button.disabled = false; }
});


document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'crmLeadStatusForm') return;
  event.preventDefault();
  const data = new FormData(form);
  const status = String(data.get('status') || '');
  const reason = String(data.get('reason') || '').trim();
  const currentStatus = form.dataset.currentStatus;
  const version = Number(form.dataset.lifecycleVersion);
  const errorNode = document.getElementById('crmLeadStatusError');
  const button = form.querySelector('button[type="submit"]');
  if (!Number.isSafeInteger(version) || version < 1 ||
      !['new', 'in_progress', 'closed'].includes(currentStatus) ||
      !((currentStatus === 'new' && status === 'in_progress') ||
        (currentStatus === 'in_progress' && status === 'closed') ||
        (currentStatus === 'closed' && status === 'in_progress'))) {
    errorNode.textContent = 'Состояние лида изменилось. Обновите карточку.';
    return;
  }
  if ((status === 'closed' || currentStatus === 'closed') && !reason) {
    errorNode.textContent = 'Укажите обязательную причину.';
    return;
  }
  button.disabled = true;
  errorNode.textContent = '';
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(form.dataset.leadId) + '/status', {
      method: 'PATCH',
      body: { status, reason, expectedLifecycleVersion: version }
    });
    toast(status === 'closed' ? 'Лид закрыт.' : currentStatus === 'closed' ? 'Лид повторно открыт.' : 'Лид взят в работу.');
    await loadCrmWorkspace();
  } catch (error) {
    errorNode.textContent = error.message;
    button.disabled = false;
  }
});