const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { view: 'overview', leads: [], tasks: [], events: [], audit: [], pages: {}, health: null, modal: null };
const leadStatuses = { new: 'Новый', in_progress: 'В работе', qualified: 'Квалифицирован', closed: 'Закрыт' };
const taskStatuses = { open: 'Открыта', in_progress: 'В работе', done: 'Выполнена', cancelled: 'Отменена' };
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
const crmState = { user: null, leads: [], tasks: [], agents: [], selectedLeadId: null, view: 'leads', matching: { leadId: null, requirement: null, shortlist: [], suggestions: [], loading: false, error: '' }, catalog: { kind: 'developers', developers: [], projects: [], properties: [], query: '', status: '', externalAvailability: '', loading: false, error: '', selectedId: null }, loading: false, error: '' };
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
      crm_temporarily_unavailable: 'CRM временно недоступна.' };
    throw new Error(messages[body.error] || ('Ошибка CRM: ' + (body.error || response.status)));
  }
  return body;
}

async function loadBuyerMatching(leadId) {
  const state = crmState.matching;
  if (!leadId || (state.leadId === leadId && state.loading)) return;
  if (state.leadId !== leadId) {
    state.requirement = null;
    state.shortlist = [];
    state.suggestions = [];
  }
  state.leadId = leadId;
  state.loading = true;
  state.error = '';
  renderCrmWorkspace();
  try {
    const result = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/buyer-matching?limit=20');
    if (state.leadId !== leadId) return;
    state.requirement = result.requirement || null;
    state.shortlist = Array.isArray(result.shortlist) ? result.shortlist : [];
    state.suggestions = Array.isArray(result.suggestions) ? result.suggestions : [];
  } catch (error) {
    if (state.leadId === leadId) state.error = error.message;
  } finally {
    if (state.leadId === leadId) {
      state.loading = false;
      renderCrmWorkspace();
    }
  }
}

function renderBuyerMatchingPanel(lead) {
  if (!lead) return '';
  const state = crmState.matching;
  const sameLead = state.leadId === lead.lead_id;
  const requirement = sameLead ? (state.requirement || {}) : {};
  const importance = requirement.criterion_importance || {};
  const value = (key, fallback = '') => esc(requirement[key] ?? fallback);
  const checked = key => importance[key] === 'required' ? ' checked' : '';
  const propertyTypes = [
    ['apartment', 'Квартира'], ['house', 'Дом'], ['townhouse', 'Таунхаус'],
    ['land', 'Участок'], ['commercial', 'Коммерческая недвижимость'], ['other', 'Другое']
  ];
  const typeOptions = propertyTypes.map(([key, label]) =>
    '<option value="' + key + '"' + ((requirement.property_type || 'apartment') === key ? ' selected' : '') + '>' + label + '</option>'
  ).join('');
  const mortgage = requirement.mortgage_preferred == null ? '' : String(requirement.mortgage_preferred);
  const mortgageOptions = [
    ['', 'Не уточнено'], ['true', 'Ипотека нужна'], ['false', 'Ипотека не нужна']
  ].map(([key, label]) => '<option value="' + key + '"' + (mortgage === key ? ' selected' : '') + '>' + label + '</option>').join('');
  const form = '<form id="crmBuyerMatchingForm" data-lead-id="' + esc(lead.lead_id) + '">' +
    '<div class="crm-panel-heading"><div><p class="eyebrow">ПОТРЕБНОСТИ ПОКУПАТЕЛЯ</p><h3>Критерии подбора</h3></div></div>' +
    '<div class="crm-form-grid">' +
    '<label>Город<input name="city" maxlength="160" value="' + value('city') + '" placeholder="Воронеж"></label>' +
    '<label>Районы через запятую<input name="districts" value="' + esc(Array.isArray(requirement.districts) ? requirement.districts.join(', ') : '') + '" placeholder="Центральный, Коминтерновский"></label>' +
    '<label>Бюджет от, ₽<input name="budgetMin" type="number" min="0" step="1" value="' + value('budget_min') + '"></label>' +
    '<label>Бюджет до, ₽<input name="budgetMax" type="number" min="0" step="1" value="' + value('budget_max') + '"></label>' +
    '<label>Комнат от<input name="roomsMin" type="number" min="0" step="0.5" value="' + value('rooms_min') + '"></label>' +
    '<label>Комнат до<input name="roomsMax" type="number" min="0" step="0.5" value="' + value('rooms_max') + '"></label>' +
    '<label>Площадь от, м²<input name="areaMinSqm" type="number" min="0" step="0.01" value="' + value('area_min_sqm') + '"></label>' +
    '<label>Площадь до, м²<input name="areaMaxSqm" type="number" min="0" step="0.01" value="' + value('area_max_sqm') + '"></label>' +
    '<label>Тип недвижимости<select name="propertyType">' + typeOptions + '</select></label>' +
    '<label>Способы оплаты через запятую<input name="paymentMethods" value="' + esc(Array.isArray(requirement.payment_methods) ? requirement.payment_methods.join(', ') : '') + '" placeholder="Наличные, ипотека"></label>' +
    '<label>Ипотека<select name="mortgagePreferred">' + mortgageOptions + '</select></label>' +
    '<label>Желаемый срок переезда<input name="desiredMoveIn" type="date" value="' + value('desired_move_in') + '"></label>' +
    '<label class="crm-wide">Дополнительные пожелания<textarea name="notes" rows="2" maxlength="3000">' + value('notes') + '</textarea></label>' +
    '</div>' +
    '<p class="crm-hint">Обязательные критерии влияют на классификацию. Неизвестные данные и неподдерживаемые условия не считаются подтверждённым совпадением.</p>' +
    '<div class="crm-form-grid">' +
    '<label><span><input type="checkbox" name="requiredCity"' + checked('city') + '> Город обязателен</span></label>' +
    '<label><span><input type="checkbox" name="requiredBudget"' + checked('budget') + '> Бюджет обязателен</span></label>' +
    '<label><span><input type="checkbox" name="requiredRooms"' + checked('rooms') + '> Комнаты обязательны</span></label>' +
    '<label><span><input type="checkbox" name="requiredArea"' + checked('area') + '> Площадь обязательна</span></label>' +
    '<label><span><input type="checkbox" name="propertyTypeExplicit"' + (requirement.property_type_explicit === true ? ' checked' : '') + '> Тип недвижимости явно подтверждён покупателем</span></label>' +
    '</div>' +
    '<p class="crm-form-error" role="alert">' + (sameLead ? esc(state.error) : '') + '</p>' +
    '<button class="primary-button" type="submit"' + (state.loading ? ' disabled' : '') + '>Сохранить потребности</button></form>';
  const shortlist = sameLead ? state.shortlist : [];
  const shortlistHtml = shortlist.length ? shortlist.map(item =>
    '<article class="crm-task" data-buyer-shortlist-row="' + esc(item.id) + '"><div><strong>' +
    esc(item.unit_number || item.property_id || 'Объект') + '</strong><small>' +
    esc([item.project_name, item.developer_name].filter(Boolean).join(' · ') || 'Объект каталога') +
    '</small></div><div class="crm-task-actions"><select data-buyer-shortlist-status><option value="proposed"' + (item.status === 'proposed' ? ' selected' : '') + '>Предложен</option><option value="presented"' + (item.status === 'presented' ? ' selected' : '') + '>Показан</option><option value="interested"' + (item.status === 'interested' ? ' selected' : '') + '>Интересен</option><option value="rejected"' + (item.status === 'rejected' ? ' selected' : '') + '>Отказ</option><option value="removed"' + (item.status === 'removed' ? ' selected' : '') + '>Убрать</option></select><button type="button" class="outline-button" data-buyer-shortlist-save="' + esc(item.id) + '">Сохранить</button></div></article>'
  ).join('') : '<p class="crm-empty">В коротком списке пока нет объектов.</p>';
  const suggestions = sameLead ? state.suggestions : [];
  const dispositionLabels = { qualified: 'Совпадает по проверяемым критериям', near_match: 'Не проходит обязательные критерии', needs_review: 'Нужна проверка данных' };
  const suggestionHtml = suggestions.length ? suggestions.map(item => {
    const match = item.matchingV2 || {};
    const score = match.preferenceScore == null ? 'Оценка не рассчитана' : 'Предпочтения: ' + match.preferenceScore + '/100';
    const coverage = 'Покрытие данных: ' + (match.coveragePercent ?? 0) + '%';
    const reasons = (match.criteria || []).map(criterion =>
      '<li><strong>' + esc(criterion.label || criterion.key) + ' · ' + esc(criterion.status) + '</strong><br>' +
      esc(criterion.explanation || '') + '</li>'
    ).join('');
    const price = item.price == null ? 'Цена не указана' : Number(item.price).toLocaleString('ru-RU') + ' ' + esc(item.currency || 'RUB');
    return '<article class="crm-task"><div><strong>' + esc(item.unit_number || 'Объект') + ' · ' + esc(item.project_name || 'ЖК') + '</strong><small>' +
      esc(item.developer_name || 'Застройщик') + ' · ' + esc(item.city || 'Город не указан') + ' · ' + price + '</small><small>' +
      esc(dispositionLabels[match.disposition] || 'Нужна проверка') + ' · ' + esc(score) + ' · ' + coverage + '</small>' +
      '<details><summary>Почему система предлагает этот объект</summary><ul>' + reasons + '</ul></details></div>' +
      '<button type="button" class="outline-button" data-buyer-matching-add="' + esc(item.id) + '" data-lead-id="' + esc(lead.lead_id) + '">В короткий список</button></article>';
  }).join('') : '<p class="crm-empty">Сохраните критерии покупателя, чтобы получить варианты из каталога.</p>';
  return '<section class="crm-panel crm-buyer-matching"><div class="crm-panel-heading"><div><p class="eyebrow">KEY OS / BUYER MATCHING V2</p><h3>Подбор недвижимости</h3></div>' +
    (state.loading && sameLead ? '<span class="crm-muted">Загрузка…</span>' : '') + '</div>' +
    (sameLead && state.error ? '<div class="crm-error" role="alert">' + esc(state.error) + '</div>' : '') +
    form +
    '<div class="crm-panel-heading"><h3>Короткий список</h3></div>' + shortlistHtml +
    '<div class="crm-panel-heading"><h3>Подходящие объекты</h3></div>' + (state.loading && sameLead ? '<p class="crm-empty">Подбираем варианты…</p>' : suggestionHtml) +
    '<p class="crm-hint">Оценка показывает соответствие доступным данным каталога. Это не вероятность покупки, одобрение ипотеки или подтверждение актуальности цены.</p></section>';
}

function renderCrmWorkspace() {
  document.body.classList.add('event-core-mode');
  const root = document.querySelector('.page-wrap');
  if (!root) return;
  if (crmState.view === 'catalog') { root.innerHTML = renderRealEstateCatalogWorkspace(); return; }
  const agent = crmState.user?.role === 'agent';
  const manager = crmState.user?.role === 'manager';
  const selected = crmState.leads.find(item => item.lead_id === crmState.selectedLeadId) || null;
  const leadRows = crmState.leads.map(lead => {
    const agent = crmState.agents.find(item => item.id === lead.responsible_user_id);
    const assignment = manager
      ? (lead.responsible_user_id
        ? '<small class="crm-assigned-label">Ответственный: ' + esc(agent?.display_name || agent?.email || 'Агент') + '</small>'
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
      '<label class="crm-wide">Потребность покупателя<input name="interest" maxlength="500" placeholder="Бюджет, район, ЖК, комнаты, срок покупки"></label></div>' +
      '<p class="crm-form-error" id="crmCreateLeadError" role="alert"></p>' +
      '<div class="crm-create-actions"><button class="primary-button" type="submit">Создать лид</button><p class="crm-hint">Контакт и лид создаются одной транзакцией. Совпадение телефона или email останавливает создание — автоматического объединения нет.</p></div></form>'
    : '';
  let detail = '<section class="crm-panel crm-empty-detail"><strong>Выберите лид</strong><p>Откройте запись слева.</p></section>';
  if (selected) {
    let interaction = '';
    if (agent) interaction = '<form id="crmInteractionForm" class="crm-interaction-form" data-lead-id="' + esc(selected.lead_id) + '">' +
      '<div class="crm-panel-heading"><div><p class="eyebrow">РАБОТА С КЛИЕНТОМ</p><h3>Зафиксировать взаимодействие</h3></div></div>' +
      '<div class="crm-form-grid"><label>Канал<select name="channel" required><option value="phone">Телефон</option><option value="messenger">Мессенджер</option><option value="email">Email</option><option value="meeting">Встреча</option><option value="other">Другое</option></select></label>' +
      '<label>Направление<select name="direction" required><option value="outbound">Исходящее</option><option value="inbound">Входящее</option><option value="internal">Внутреннее</option></select></label>' +
      '<label>Результат<input name="outcome" maxlength="200" placeholder="Например, договорились о звонке"></label>' +
      '<label>Следующий контакт<input name="dueAt" type="datetime-local" required></label>' +
      '<label class="crm-wide">Заметка<textarea name="notes" rows="3" maxlength="5000"></textarea></label>' +
      '<label class="crm-wide">Следующая задача<input name="taskTitle" required maxlength="200" value="Связаться с клиентом"></label></div>' +
      '<p class="crm-form-error" id="crmInteractionError" role="alert"></p><button class="primary-button" type="submit">Сохранить взаимодействие и задачу</button>' +
      '<p class="crm-hint">Взаимодействие, задача и аудит сохраняются одной транзакцией Event Core.</p></form>';
    else interaction = '<p class="crm-hint">Менеджерский режим: просмотр лидов. Запись взаимодействий доступна ответственному агенту.</p>';
    detail = '<section class="crm-panel crm-detail"><div class="crm-panel-heading"><div><p class="eyebrow">КАРТОЧКА ЛИДА</p><h2>' +
      esc((selected.request_type === 'purchase' ? 'Покупка · ' : 'Требует уточнения · ') + (selected.interest || 'Исторический запрос')) + '</h2></div><span class="crm-lead-status">' + esc(selected.status || '—') +
      '</span></div><dl class="crm-facts"><div><dt>Источник</dt><dd>' + esc(selected.source || 'Не указан') +
      '</dd></div>' + (manager
        ? '<div><dt>Контактные данные</dt><dd>Доступны ответственному агенту</dd></div>'
        : '<div><dt>Клиент</dt><dd>' + esc(selected.contact_name || 'Не указан') + '</dd></div><div><dt>Телефон</dt><dd>' + esc(selected.contact_phone || 'Не указан') + '</dd></div><div><dt>Email</dt><dd>' + esc(selected.contact_email || 'Не указан') + '</dd></div>') + '<div><dt>Канал</dt><dd>' + esc(selected.channel || 'Не указан') + '</dd></div><div><dt>Потребность покупателя</dt><dd>' +
      esc(selected.interest || 'Не указана') + '</dd></div><div><dt>Следующее действие</dt><dd>' +
      esc(selected.next_action || 'Не запланировано') + '</dd></div><div><dt>Срок</dt><dd>' + esc(fmtDate(selected.next_action_at, true)) +
      '</dd></div><div><dt>ID</dt><dd class="crm-id">' + esc(selected.lead_id) + '</dd></div></dl>' + renderBuyerMatchingPanel(selected) + interaction + '</section>';
  }
  const tasks = agent ? '<section class="crm-panel crm-tasks"><div class="crm-panel-heading"><div><p class="eyebrow">МОИ ДЕЙСТВИЯ</p><h2>Задачи</h2></div><span class="crm-muted">' +
    crmState.tasks.length + ' записей</span></div>' + (crmState.tasks.length ? crmState.tasks.map(task => {
      const open = task.status === 'open';
      return '<article class="crm-task"><div><strong>' + esc(task.title) + '</strong><small>' + esc(task.status) + ' · ' + esc(task.priority || 'normal') +
        '</small><time>' + esc(fmtDate(task.due_at, true)) + '</time></div>' +
        (open ? '<div class="crm-task-actions"><button type="button" class="outline-button" data-crm-task-status="completed" data-task-id="' + esc(task.id) + '">Выполнено</button>' +
          '<button type="button" class="text-button" data-crm-task-status="cancelled" data-task-id="' + esc(task.id) + '">Отменить</button></div>' : '') +
        '</article>';
    }).join('') :
      '<p class="crm-empty">Назначенных задач пока нет.</p>') + '</section>' : '';
  root.innerHTML = '<div class="crm-workspace"><header class="crm-header"><div><p class="eyebrow">KEY OS / EVENT CORE</p><h1>Рабочее пространство</h1><p class="crm-muted">' +
    (manager ? 'Менеджер · все лиды агентства' : agent ? 'Агент · только назначенные вам лиды' : 'Эта роль пока не поддерживается') +
    '</p></div>' + (manager ? '<button class="primary-button" type="button" data-crm-create-toggle>+ Новый лид</button>' : '') + '<button class="outline-button" type="button" data-crm-refresh ' + (crmState.loading ? 'disabled' : '') + '>Обновить ↻</button></header>' +
    '<nav class="crm-view-switch"><button type="button" data-crm-view="leads" class="active">Лиды</button><button type="button" data-crm-view="catalog">Каталог недвижимости</button></nav>' +
    (crmState.error ? '<div class="crm-error" role="alert">' + esc(crmState.error) + '</div>' : '') +
    ((!agent && !manager) ? '<section class="crm-panel"><h2>Нет доступа</h2><p>Рабочее пространство первого MVP пока не предусмотрено для этой роли.</p></section>' :
    '<div class="crm-metrics"><article><span>Доступные лиды</span><strong>' + crmState.leads.length + '</strong></article>' +
    (agent ? '<article><span>Мои задачи</span><strong>' + crmState.tasks.length + '</strong></article>' : '') +
    '<article><span>Роль</span><strong>' + (manager ? 'Менеджер' : 'Агент') + '</strong></article></div>' +
    '<div class="crm-layout"><section class="crm-panel crm-leads"><div class="crm-panel-heading"><div><p class="eyebrow">ВОРОНКА</p><h2>Лиды</h2></div><span class="crm-muted">' +
    crmState.leads.length + ' загружено</span></div>' + createForm + '<label class="crm-search"><span>Поиск по интересу или источнику</span><input id="crmLeadSearch" type="search" placeholder="Начните вводить…"></label>' +
    '<div class="crm-lead-list">' + (leadRows || '<p class="crm-empty">В доступной области пока нет лидов.</p>') +
    '</div><p class="crm-hint">Доступ к записям ограничивается Event Core на стороне PostgreSQL, а не фильтром интерфейса.</p></section>' +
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
async function loadRealEstateCatalog(kind=crmState.catalog.kind){
  if(!CRM_CATALOG_LABELS[kind])return;
  const state=crmState.catalog;state.kind=kind;state.loading=true;state.error='';state.selectedId=null;renderCrmWorkspace();
  try{
    if(kind==='projects'&&!state.developers.length){const d=await crmRequest('/api/crm/catalog/developers?limit=100');state.developers=Array.isArray(d.items)?d.items:[];}
    if(kind==='properties'&&!state.projects.length){const p=await crmRequest('/api/crm/catalog/projects?limit=100');state.projects=Array.isArray(p.items)?p.items:[];}
    const params=new URLSearchParams({limit:'100'});
    if(state.query.trim())params.set('q',state.query.trim());
    if(kind==='properties'&&state.externalAvailability)params.set('externalAvailability',state.externalAvailability);
    if(kind!=='properties'&&state.status)params.set('status',state.status);
    const response=await crmRequest('/api/crm/catalog/'+kind+'?'+params.toString());
    state[kind]=Array.isArray(response.items)?response.items:[];
    state.selectedId=state[kind][0]?.id||null;
  }catch(error){state.error=error.message;if(/Сессия истекла|Войдите повторно/.test(error.message)){window.KEYOS_AUTH?.clear?.();document.querySelector('.app-shell')?.setAttribute('hidden','');document.querySelector('#authScreen')?.removeAttribute('hidden');}}
  state.loading=false;renderCrmWorkspace();
}
function renderRealEstateCatalogWorkspace(){
  const state=crmState.catalog,kind=state.kind,manager=crmState.user?.role==='manager',items=state[kind]||[];
  const selected=items.find(item=>item.id===state.selectedId)||null;
  const tabs=Object.entries(CRM_CATALOG_LABELS).map(([key,label])=>'<button type="button" data-catalog-kind="'+key+'" class="'+(key===kind?'active':'')+'">'+label+'</button>').join('');
  const label=item=>kind==='properties'?(item.unit_number||'Объект')+(item.building?' · '+item.building:''):item.name;
  const sub=item=>kind==='developers'?(item.legal_name||item.website||'Застройщик'):kind==='projects'?(item.city||item.address||'Жилой комплекс'):(crmState.catalog.projects.find(p=>p.id===item.project_id)?.name||'Жилой комплекс');
  const rows=items.map(item=>'<button type="button" class="crm-catalog-row '+(item.id===state.selectedId?'selected':'')+'" data-catalog-record="'+esc(item.id)+'"><strong>'+esc(label(item))+'</strong><small>'+esc(sub(item))+'</small></button>').join('');
  const filter=kind==='properties'
    ?'<select data-catalog-availability><option value="">Любая доступность</option><option value="unknown" '+(state.externalAvailability==='unknown'?'selected':'')+'>Неизвестно</option><option value="available" '+(state.externalAvailability==='available'?'selected':'')+'>Доступен по источнику</option><option value="unavailable" '+(state.externalAvailability==='unavailable'?'selected':'')+'>Недоступен по источнику</option></select>'
    :'<select data-catalog-status><option value="">Все статусы</option>'+(kind==='developers'?'<option value="active" '+(state.status==='active'?'selected':'')+'>Активен</option><option value="inactive" '+(state.status==='inactive'?'selected':'')+'>Неактивен</option>':'<option value="active" '+(state.status==='active'?'selected':'')+'>Активен</option><option value="completed" '+(state.status==='completed'?'selected':'')+'>Завершён</option><option value="paused" '+(state.status==='paused'?'selected':'')+'>Приостановлен</option><option value="archived" '+(state.status==='archived'?'selected':'')+'>Архив</option>')+'</select>';
  const details=selected?'<dl class="crm-catalog-details">'+Object.entries(selected).filter(([key,value])=>!['id','created_by','updated_by','version'].includes(key)&&value!==null&&value!=='').map(([key,value])=>'<div><dt>'+esc(key.replace(/_/g,' '))+'</dt><dd>'+esc(String(value))+'</dd></div>').join('')+'</dl>':'<p class="crm-empty">Выберите запись в списке.</p>';
  const createForm=manager?'<form class="crm-catalog-form" data-catalog-create="'+kind+'"><h3>Добавить запись</h3><div class="crm-catalog-fields">'+catalogFields(kind,{})+'</div><button class="primary-button" type="submit">Создать</button></form>':'';
  const editForm=manager&&selected?'<form class="crm-catalog-form" data-catalog-update="'+kind+'" data-record-id="'+esc(selected.id)+'" data-version="'+esc(selected.version)+'"><h3>Изменить выбранную запись</h3><div class="crm-catalog-fields">'+catalogFields(kind,selected)+'</div><button class="primary-button" type="submit">Сохранить</button></form>':'';
  return '<div class="crm-workspace"><header class="crm-header"><div><p class="eyebrow">KEY OS / EVENT CORE</p><h1>Каталог недвижимости</h1><p class="crm-muted">Единый внутренний каталог. Внешняя доступность — только наблюдение из указанного источника.</p></div><button class="outline-button" type="button" data-catalog-refresh>Обновить ↻</button></header>'+
    '<nav class="crm-view-switch"><button type="button" data-crm-view="leads">Лиды</button><button type="button" data-crm-view="catalog" class="active">Каталог недвижимости</button></nav>'+
    '<div class="crm-catalog-tabs">'+tabs+'</div>'+
    (state.error?'<div class="crm-error" role="alert">'+esc(state.error)+'</div>':'')+
    '<div class="crm-catalog-layout"><section class="crm-panel"><div class="crm-panel-heading"><h2>'+esc(CRM_CATALOG_LABELS[kind])+'</h2><span class="crm-muted">'+items.length+'</span></div>'+
    '<div class="crm-catalog-toolbar"><input data-catalog-search type="search" value="'+esc(state.query)+'" placeholder="Поиск по каталогу">'+filter+'<button type="button" class="outline-button" data-catalog-refresh>Обновить</button></div>'+
    (state.loading?'<p class="crm-empty">Загрузка…</p>':rows||'<p class="crm-empty">Записей пока нет.</p>')+'</section>'+
    '<section class="crm-panel"><h2>'+(selected?esc(label(selected)):'Карточка объекта')+'</h2>'+details+editForm+createForm+'</section></div>'+
    '<footer class="crm-footer">Каталог Event Core · цены передаются точными десятичными строками · KEY OS не резервирует инвентарь застройщика</footer></div>';
}
function catalogFormPayload(form,update=false){
  const payload=Object.fromEntries(new FormData(form).entries());
  payload.requestId=crypto.randomUUID();
  for(const key of ['rooms','areaSqm','floor','floorsTotal'])payload[key]=payload[key]===''?null:Number(payload[key]);
  if(payload.price==='')payload.price=null;
  for(const key of ['availabilityCheckedAt','priceCheckedAt'])payload[key]=payload[key]?new Date(payload[key]).toISOString():null;
  if(update)payload.expectedVersion=Number(form.dataset.version);
  return payload;
}
async function loadCrmWorkspace() {
  if (crmState.loading) return;
  crmState.loading = true; crmState.error = '';
  try {
    const identity = await crmRequest('/api/crm/me');
    const previousIdentity = crmState.user;
    crmState.user = identity.user;
    if (previousIdentity && (previousIdentity.id !== identity.user?.id || previousIdentity.role !== identity.user?.role)) {
      crmState.selectedLeadId = null;
      Object.assign(crmState.matching, { leadId: null, requirement: null, shortlist: [], suggestions: [], loading: false, error: '' });
    }
    if (!['agent', 'manager'].includes(crmState.user?.role)) {
      crmState.leads = []; crmState.tasks = [];
    } else {
      const leads = await crmRequest('/api/crm/leads?limit=50');
      crmState.leads = Array.isArray(leads.items) ? leads.items : [];
      if (crmState.user.role === 'manager') {
        const agents = await crmRequest('/api/crm/agents?limit=100');
        crmState.agents = Array.isArray(agents.items) ? agents.items : [];
      } else crmState.agents = [];
      if (crmState.user.role === 'agent') {
        const tasks = await crmRequest('/api/crm/tasks?limit=50');
        crmState.tasks = Array.isArray(tasks.items) ? tasks.items : [];
      } else crmState.tasks = [];
      if (!crmState.leads.some(item => item.lead_id === crmState.selectedLeadId)) crmState.selectedLeadId = crmState.leads[0]?.lead_id || null;
      if (crmState.matching.leadId !== crmState.selectedLeadId) {
        Object.assign(crmState.matching, { leadId: null, requirement: null, shortlist: [], suggestions: [], loading: false, error: '' });
      }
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
    if (crmState.selectedLeadId && crmState.matching.leadId !== crmState.selectedLeadId) loadBuyerMatching(crmState.selectedLeadId);
  }
}
window.addEventListener('keyos:authenticated', loadCrmWorkspace);
document.addEventListener('click', event => {
  const viewButton=event.target.closest('[data-crm-view]');
  if(viewButton){
    crmState.view=viewButton.dataset.crmView==='catalog'?'catalog':'leads';
    if(crmState.view==='catalog')loadRealEstateCatalog();
    else renderCrmWorkspace();
    return;
  }
  const kindButton=event.target.closest('[data-catalog-kind]');
  if(kindButton){
    crmState.catalog.status='';crmState.catalog.externalAvailability='';
    loadRealEstateCatalog(kindButton.dataset.catalogKind);
    return;
  }
  const recordButton=event.target.closest('[data-catalog-record]');
  if(recordButton){crmState.catalog.selectedId=recordButton.dataset.catalogRecord;renderCrmWorkspace();return;}
  if(event.target.closest('[data-catalog-refresh]'))loadRealEstateCatalog();
});
document.addEventListener('input', event => {
  if(event.target.matches('[data-catalog-search]'))crmState.catalog.query=event.target.value;
});
document.addEventListener('change', event => {
  if(event.target.matches('[data-catalog-search]'))loadRealEstateCatalog();
  if(event.target.matches('[data-catalog-status]')){crmState.catalog.status=event.target.value;loadRealEstateCatalog();}
  if(event.target.matches('[data-catalog-availability]')){crmState.catalog.externalAvailability=event.target.value;loadRealEstateCatalog();}
});
document.addEventListener('submit', async event => {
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
    await loadRealEstateCatalog(kind);
  }catch(error){
    crmState.catalog.error=error.message;
    renderCrmWorkspace();
  }
});


document.addEventListener('click', async event => {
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
  if (open) { crmState.selectedLeadId = open.dataset.crmOpen; renderCrmWorkspace(); if (crmState.matching.leadId !== crmState.selectedLeadId) loadBuyerMatching(crmState.selectedLeadId); }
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
      interest: data.get('interest')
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
  if (['crmInteractionForm', 'crmCreateLeadForm'].includes(event.target.form?.id)) {
    delete event.target.form.dataset.idempotencyKey;
  }
});
document.addEventListener('change', event => {
  if (event.target.form?.id === 'crmInteractionForm') {
    delete event.target.form.dataset.idempotencyKey;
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
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(form.dataset.leadId) + '/interactions', {
      method: 'POST',
      body: { idempotencyKey, channel: data.get('channel'), direction: data.get('direction'),
        occurredAt: new Date().toISOString(), outcome: data.get('outcome'), notes: data.get('notes'),
        nextTask: { title: data.get('taskTitle'), dueAt: dueAt.toISOString(), priority: 'normal' } }
    });
    delete form.dataset.idempotencyKey;
    toast('Взаимодействие и следующая задача сохранены атомарно.');
    await loadCrmWorkspace();
  } catch (error) { errorNode.textContent = error.message; }
  finally { if (button.isConnected) button.disabled = false; }
});


document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'crmBuyerMatchingForm') return;
  event.preventDefault();
  const data = new FormData(form);
  const button = form.querySelector('button[type="submit"]');
  const errorNode = form.querySelector('.crm-form-error');
  const numberOrNull = name => {
    const raw = String(data.get(name) ?? '').trim();
    return raw === '' ? null : Number(raw);
  };
  const splitList = name => String(data.get(name) || '').split(',').map(value => value.trim()).filter(Boolean);
  const criterionImportance = {};
  for (const [field, key] of [['requiredCity', 'city'], ['requiredBudget', 'budget'], ['requiredRooms', 'rooms'], ['requiredArea', 'area']]) {
    if (data.get(field) === 'on') criterionImportance[key] = 'required';
  }
  const mortgageValue = data.get('mortgagePreferred');
  const body = {
    requestId: crypto.randomUUID(),
    city: String(data.get('city') || '').trim(),
    districts: splitList('districts'),
    budgetMin: numberOrNull('budgetMin'),
    budgetMax: numberOrNull('budgetMax'),
    roomsMin: numberOrNull('roomsMin'),
    roomsMax: numberOrNull('roomsMax'),
    areaMinSqm: numberOrNull('areaMinSqm'),
    areaMaxSqm: numberOrNull('areaMaxSqm'),
    propertyType: String(data.get('propertyType') || 'apartment'),
    propertyTypeExplicit: data.get('propertyTypeExplicit') === 'on',
    criterionImportance,
    paymentMethods: splitList('paymentMethods'),
    mortgagePreferred: mortgageValue === '' ? null : mortgageValue === 'true',
    desiredMoveIn: data.get('desiredMoveIn') || null,
    notes: String(data.get('notes') || ''),
    status: 'active'
  };
  if (Object.entries(body).some(([key, value]) => ['budgetMin', 'budgetMax', 'roomsMin', 'roomsMax', 'areaMinSqm', 'areaMaxSqm'].includes(key) && value !== null && !Number.isFinite(value))) {
    errorNode.textContent = 'Проверьте числовые диапазоны.';
    return;
  }
  button.disabled = true;
  errorNode.textContent = '';
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(form.dataset.leadId) + '/buyer-matching', {
      method: 'PUT',
      body
    });
    toast('Потребности покупателя сохранены.');
    await loadBuyerMatching(form.dataset.leadId);
  } catch (error) {
    errorNode.textContent = error.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
});

document.addEventListener('click', async event => {
  const addButton = event.target.closest('[data-buyer-matching-add]');
  if (addButton) {
    const leadId = addButton.dataset.leadId;
    const propertyId = addButton.dataset.buyerMatchingAdd;
    if (!leadId || !propertyId) return;
    addButton.disabled = true;
    try {
      await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/buyer-matching/shortlist', {
        method: 'POST',
        body: { propertyId, requestId: crypto.randomUUID(), position: crmState.matching.shortlist.length }
      });
      toast('Объект добавлен в короткий список.');
      await loadBuyerMatching(leadId);
    } catch (error) {
      toast(error.message, 'error');
      addButton.disabled = false;
    }
    return;
  }

  const saveStatus = event.target.closest('[data-buyer-shortlist-save]');
  if (saveStatus) {
    const itemId = saveStatus.dataset.buyerShortlistSave;
    const row = saveStatus.closest('[data-buyer-shortlist-row]');
    const select = row?.querySelector('[data-buyer-shortlist-status]');
    const leadId = crmState.matching.leadId;
    if (!itemId || !select || !leadId) return;
    saveStatus.disabled = true;
    try {
      await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/buyer-matching/shortlist/' + encodeURIComponent(itemId), {
        method: 'PATCH',
        body: { requestId: crypto.randomUUID(), status: select.value }
      });
      toast('Статус объекта обновлён.');
      await loadBuyerMatching(leadId);
    } catch (error) {
      toast(error.message, 'error');
      saveStatus.disabled = false;
    }
  }
});
