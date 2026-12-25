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
const AP01_CALENDAR_ENABLED = false;
const crmState = { user: null, leads: [], tasks: [], agents: [], selectedLeadId: null, buyerMatching: { leadId: null, loading: false, error: '', requirement: null, shortlist: [], suggestions: [] }, view: 'leads', calendar: { from: new Date().toISOString().slice(0,10), to: new Date(Date.now()+13*86400000).toISOString().slice(0,10), items: [], properties: [], draft: null, feedback: [], feedbackEventId: null, feedbackLoading: false, feedbackError: '', loading: false, error: '', propertiesError: '' }, catalog: { kind: 'developers', developers: [], projects: [], properties: [], query: '', status: '', externalAvailability: '', loading: false, error: '', selectedId: null }, loading: false, error: '' };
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
      buyer_requirement_not_active: 'Профиль потребности покупателя не активен. Проверьте его статус и сохраните требования повторно.',
      property_not_available: 'Объект, проект или застройщик больше не доступны для этого действия.',
      showing_evidence_unavailable: 'Отметка «Показан» недоступна: требуется завершённый показ с подтверждённым участием по этому лиду и объекту.',
      shortlist_item_not_presented_at_held_showing: 'Чтобы отметить объект как показанный, сначала завершите показ и зафиксируйте, что он состоялся, по этому же лиду и объекту.',
      crm_temporarily_unavailable: 'CRM временно недоступна.' };
    throw new Error(messages[body.error] || ('Ошибка CRM: ' + (body.error || response.status)));
  }
  return body;
}
async function loadBuyerMatching(leadId) {
  if (!leadId) return;
  const state = crmState.buyerMatching;
  state.leadId = leadId; state.loading = true; state.error = ''; state.requirement = null; state.shortlist = []; state.suggestions = [];
  renderCrmWorkspace();
  try {
    const result = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/buyer-matching');
    if (crmState.selectedLeadId !== leadId) return;
    state.requirement = result.requirement || null;
    state.shortlist = Array.isArray(result.shortlist) ? result.shortlist : [];
    state.suggestions = Array.isArray(result.suggestions) ? result.suggestions : [];
  } catch (error) {
    if (crmState.selectedLeadId === leadId) state.error = error.message;
  } finally {
    if (crmState.selectedLeadId === leadId) { state.loading = false; renderCrmWorkspace(); }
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
  const shortlist = state.shortlist.map(item =>
    '<article class="crm-bm-item"><div><strong>'+esc(item.project_name||'ЖК')+' · '+esc(item.unit_number||'Объект')+'</strong><small>'+esc(item.developer_name||'Застройщик')+' · '+esc(item.city||'Город не указан')+' · '+esc(item.price==null?'Цена не указана':Number(item.price).toLocaleString('ru-RU')+' '+(item.currency||'RUB'))+'</small></div>'+
    '<span class="crm-bm-disposition">'+esc(({proposed:'Предложен',presented:'Показан',interested:'Интересен',rejected:'Отказ',removed:'Убран'}[item.status]||item.status))+'</span>'+(AP01_CALENDAR_ENABLED?'<button type="button" class="outline-button" data-bm-showing="'+esc(item.property_id)+'">Запланировать показ</button>':'')+'</article>'
  ).join('');
  const suggestions = state.suggestions.map(item => {
    const m=item.matchingV2||{}, disposition={qualified:'Подходит по проверенным критериям',needs_review:'Нужна проверка',near_match:'Есть обязательное расхождение'}[m.disposition]||'Нет оценки';
    const requiredGate=m.requiredCriteriaPassed===true?'Обязательные критерии подтверждены':m.requiredCriteriaPassed===false?(m.disposition==='near_match'?'Есть несоответствие обязательным критериям':'Обязательные критерии требуют проверки'):'Обязательные критерии не заданы';
    const confidence={high:'Высокая',medium:'Средняя',low:'Низкая'}[m.dataConfidence]||'Недостаточно данных';
    const criteria=(m.criteria||[]).map(c=>{
      const status={match:'Совпадает',mismatch:'Не совпадает',unknown:'Нет подтверждённых данных',unsupported:'Не поддерживается каталогом'}[c.status]||'Не проверено';
      const importance={required:'Обязательно',preferred:'Желательно',informational:'Для информации'}[c.importance]||'Важность не задана';
      return '<li><span>'+esc(c.label)+' · '+esc(importance)+'</span><strong>'+esc(status)+'</strong><small>'+esc(c.explanation)+'</small></li>';
    }).join('');
    return '<article class="crm-bm-suggestion"><div class="crm-bm-suggestion-head"><div><strong>'+esc(item.project_name||'ЖК')+' · '+esc(item.unit_number||'Объект')+'</strong><small>'+esc(item.developer_name||'Застройщик')+' · '+esc(item.city||'Город не указан')+' · '+esc(item.price==null?'Цена не указана':Number(item.price).toLocaleString('ru-RU')+' '+(item.currency||'RUB'))+'</small></div><span class="crm-bm-disposition">'+esc(disposition)+'</span></div>'+
    '<p class="crm-hint">'+esc(requiredGate)+'</p><p class="crm-hint">Покрытие критериев: '+esc(m.coveragePercent??0)+'% · Предпочтения: '+esc(m.preferenceScore==null?'—':m.preferenceScore+'%')+' · Уверенность данных: '+esc(confidence)+'</p>'+
    '<p class="crm-hint">Проценты показывают соответствие критериям подбора, а не финансовую готовность или вероятность покупки.</p>'+
    '<details><summary>Почему объект в подборе</summary><ul>'+criteria+'</ul></details><button type="button" class="outline-button" data-bm-add="'+esc(item.id)+'">Добавить в shortlist</button></article>';
  }).join('');
  if (state.leadId !== lead.lead_id || busy) return '<section class="crm-panel crm-buyer-matching"><h3>Требования и подбор</h3><p class="crm-empty">Загружаем требования, shortlist и предложения каталога…</p></section>';
  return '<section class="crm-panel crm-buyer-matching"><div class="crm-panel-heading"><div><p class="eyebrow">ПОТРЕБНОСТЬ ПОКУПАТЕЛЯ</p><h3>Требования и подбор</h3></div><button type="button" class="outline-button" data-bm-refresh>Обновить</button></div>'+
    (state.error?'<p class="crm-error" role="alert">'+esc(state.error)+'</p>':'')+
    '<form id="buyerRequirementForm" data-lead-id="'+esc(lead.lead_id)+'"><div class="crm-bm-grid">'+
    field('city','Город',val('city'))+field('districts','Районы (через запятую)',arrayVal('districts'))+
    field('budgetMin','Бюджет от, ₽',val('budget_min'),'number','min="0" step="1"')+field('budgetMax','Бюджет до, ₽',val('budget_max'),'number','min="0" step="1"')+
    field('roomsMin','Комнат от',val('rooms_min'),'number','min="0" step="1"')+field('roomsMax','Комнат до',val('rooms_max'),'number','min="0" step="1"')+
    field('areaMinSqm','Площадь от, м²',val('area_min_sqm'),'number','min="0" step="0.01"')+field('areaMaxSqm','Площадь до, м²',val('area_max_sqm'),'number','min="0" step="0.01"')+
    '<label class="crm-bm-field"><span>Тип недвижимости</span><select name="propertyType"><option value="">Не указан</option>'+[['apartment','Квартира'],['house','Дом'],['townhouse','Таунхаус'],['land','Участок'],['commercial','Коммерческая'],['other','Другое']].map(([v,l])=>'<option value="'+v+'" '+(val('property_type')===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
    '<label class="crm-bm-field"><span>Ипотека</span><select name="mortgagePreferred"><option value="">Не важно</option><option value="true" '+(val('mortgage_preferred')===true?'selected':'')+'>Предпочтительно</option><option value="false" '+(val('mortgage_preferred')===false?'selected':'')+'>Не нужна</option></select></label>'+
    field('paymentMethods','Способы оплаты (через запятую)',arrayVal('payment_methods'))+field('desiredMoveIn','Желаемый срок переезда',val('desired_move_in'),'date')+
    '<label class="crm-bm-check"><input type="checkbox" name="propertyTypeExplicit" '+(val('property_type_explicit')===true?'checked':'')+'> Тип недвижимости явно подтверждён покупателем</label>'+
    '<details class="crm-bm-importance"><summary>Важность критериев · обязательно / желательно / для информации</summary><div class="crm-bm-grid">'+
    importanceSelect('city','Город','preferred')+importanceSelect('districts','Район','informational')+
    importanceSelect('budget','Бюджет','preferred')+importanceSelect('rooms','Комнаты','preferred')+
    importanceSelect('area','Площадь','preferred')+importanceSelect('propertyType','Тип недвижимости','informational')+
    importanceSelect('paymentMethods','Способ оплаты','informational')+importanceSelect('mortgagePreferred','Ипотека','informational')+
    importanceSelect('desiredMoveIn','Срок переезда','informational')+'</div></details>'+
    '<label class="crm-bm-field crm-bm-wide"><span>Финансовый контекст и комментарий</span><textarea name="notes" rows="2" maxlength="3000">'+esc(val('notes'))+'</textarea><small class="crm-muted">Фиксируйте только сведения, влияющие на подбор и следующий шаг. Разделяйте слова клиента и подтверждённые данные, указывайте источник и дату проверки. Не записывайте паспортные данные, реквизиты, банковские документы и избыточные сведения о долгах.</small></label></div>'+
    '<button class="primary-button" type="submit">Сохранить требования и пересчитать подбор</button></form>'+
    '<div class="crm-bm-section"><h4>Shortlist · '+state.shortlist.length+'</h4><p class="crm-hint">Статус «Показан» подтверждается только после завершённого показа с отметкой «состоялся» по этому же лиду и объекту. Создайте показ через календарь; вручную менять статус нельзя.</p>'+(shortlist||'<p class="crm-empty">В shortlist пока нет объектов.</p>')+'</div>'+
    '<div class="crm-bm-section"><h4>Предложения каталога · '+state.suggestions.length+'</h4>'+(suggestions||'<p class="crm-empty">Нет кандидатов. Заполните требования или проверьте каталог застройщика.</p>')+'</div>'+
    '<p class="crm-hint">Подбор объяснимый: неизвестные и неподдерживаемые критерии не считаются совпадением. Это рекомендация, не подтверждение доступности квартиры.</p></section>';
}
function calendarDateTimeValue(date){const d=new Date(date);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
async function loadCalendarEvents(){
  if (!AP01_CALENDAR_ENABLED) return;
  const cal=crmState.calendar;cal.loading=true;cal.error='';renderCrmWorkspace();
  try{
    const fromDate=new Date(cal.from+'T00:00:00');const toDate=new Date(cal.to+'T00:00:00');toDate.setDate(toDate.getDate()+1);
    const params=new URLSearchParams({from:fromDate.toISOString(),to:toDate.toISOString()});
    const result=await crmRequest('/api/crm/calendar/events?'+params.toString());cal.items=Array.isArray(result.items)?result.items:[];
  }catch(error){cal.error=error.message;cal.items=[];}
  try{
    const properties=await crmRequest('/api/crm/catalog/properties?limit=100&externalAvailability=available');
    cal.properties=Array.isArray(properties.items)?properties.items:[];cal.propertiesError='';
  }catch(error){cal.properties=[];cal.propertiesError=error.message;}
  cal.loading=false;renderCrmWorkspace();
}
async function loadShowingFeedback(eventId){
  if (!AP01_CALENDAR_ENABLED) return;
  const cal=crmState.calendar;cal.feedbackEventId=eventId;cal.feedbackLoading=true;cal.feedbackError='';cal.feedback=[];
  renderCrmWorkspace();
  try{
    const result=await crmRequest('/api/crm/calendar/events/'+encodeURIComponent(eventId)+'/property-feedback');
    if(cal.feedbackEventId===eventId)cal.feedback=Array.isArray(result.items)?result.items:[];
  }catch(error){if(cal.feedbackEventId===eventId)cal.feedbackError=error.message;}
  finally{if(cal.feedbackEventId===eventId){cal.feedbackLoading=false;renderCrmWorkspace();}}
}
function renderCalendarWorkspace(){
  const cal=crmState.calendar,manager=crmState.user?.role==='manager';
  const leads=crmState.leads||[],purchaseLeads=leads.filter(lead=>lead.request_type==='purchase');
  const leadOptions=purchaseLeads.map(lead=>'<option value="'+esc(lead.lead_id)+'" '+(cal.draft?.leadId===lead.lead_id?'selected':'')+'>'+esc((lead.interest||'Запрос покупателя')+' · '+(lead.contact_name||lead.lead_id))+'</option>').join('');
  const propertyOptions=cal.properties.map(p=>'<option value="'+esc(p.id)+'" '+(cal.draft?.propertyIds?.includes(p.id)?'selected':'')+'>'+esc((p.project_name||'ЖК')+' · '+(p.unit_number||'Объект')+(p.building?' · '+p.building:''))+'</option>').join('');
  const startDefault=new Date(Date.now()+86400000);startDefault.setMinutes(0,0,0);const endDefault=new Date(startDefault.getTime()+3600000);
  const form='<form id="crmCalendarCreateForm" class="crm-panel crm-catalog-form">'+
    '<h3>Новая встреча или показ</h3><div class="crm-catalog-fields">'+
    '<label><span>Заявка покупателя</span><select name="leadId" required>'+(leadOptions||'<option value="" selected disabled>Нет доступных заявок на покупку</option>')+'</select></label>'+
    '<label><span>Тип события</span><select name="eventPurpose"><option value="meeting" '+(!cal.draft?'selected':'')+'>Встреча</option><option value="showing" '+(cal.draft?'selected':'')+'>Показ объекта</option></select></label>'+
    '<label><span>Название</span><input name="title" required maxlength="200" value="Встреча с покупателем"></label>'+
    '<label><span>Место / адрес</span><input name="location" maxlength="500"></label>'+
    '<label><span>Начало</span><input name="startsAt" type="datetime-local" required value="'+esc(calendarDateTimeValue(startDefault))+'"></label>'+
    '<label><span>Окончание</span><input name="endsAt" type="datetime-local" required value="'+esc(calendarDateTimeValue(endDefault))+'"></label>'+
    '<p class="crm-hint">Ответственный агент показа — текущий ответственный по заявке. Если нужен другой агент, сначала переназначьте лид.</p>'+
    '<label class="crm-catalog-field"><span>Объекты показа · можно выбрать несколько</span><select name="propertyIds" multiple size="4">'+propertyOptions+'</select></label>'+
    '<label class="crm-catalog-field"><span>Описание</span><textarea name="description" rows="2" maxlength="4000"></textarea></label></div>'+
    (cal.propertiesError?'<p class="crm-hint">Не удалось загрузить каталог объектов: '+esc(cal.propertiesError)+'</p>':'')+
    '<p class="crm-form-error" id="crmCalendarCreateError" role="alert"></p>'+(!purchaseLeads.length?'<p class="crm-hint">Для календарных событий нужна хотя бы одна заявка с типом «Покупка».</p>':'')+'<button class="primary-button" type="submit" '+(!purchaseLeads.length?'disabled':'')+'>Создать событие</button>'+
    '<p class="crm-hint">Для показа выберите хотя бы один доступный объект. Бронирование и резервирование инвентаря здесь не выполняются.</p></form>';
  const cards=cal.items.map(item=>{
    const properties=(item.properties||[]).map(p=>esc((p.project_name||'ЖК')+' · '+(p.unit_number||'Объект'))).join(', ');
    const attendees=(item.attendees||[]).map(a=>esc(a.name||a.user_id)+' · '+esc(a.response)).join(', ');
    const isShowing=item.event_purpose==='showing';const isScheduled=item.status==='scheduled';
    const canComplete=isScheduled&&(!isShowing||Date.now()>=new Date(item.ends_at).getTime());
    const canCancel=isScheduled&&(!isShowing||manager||Date.now()<new Date(item.starts_at).getTime());
    const currentAttendee=(item.attendees||[]).find(a=>a.user_id===crmState.user?.id);
    const responseButtons=currentAttendee&&item.created_by!==crmState.user?.id&&currentAttendee.response==='pending'&&isScheduled?'<div class="crm-task-actions"><button type="button" class="outline-button" data-cal-response="'+esc(item.id)+'" data-response="accepted">Принять</button><button type="button" class="text-button" data-cal-response="'+esc(item.id)+'" data-response="declined">Отклонить</button></div>':'';
    const feedbackForm=crmState.user?.role==='agent'&&item.responsible_agent_id===crmState.user.id&&item.lead_responsible_user_id===crmState.user.id&&isShowing&&item.status==='completed'&&item.attendance_result==='held'
      ? '<form class="crm-panel crm-showing-feedback-form" data-showing-feedback-form data-lead-id="'+esc(item.lead_id)+'" data-calendar-event-id="'+esc(item.id)+'"><h4>Впечатление покупателя и следующий шаг</h4><label>Реакция покупателя<select name="outcome" required><option value="interested">Заинтересован</option><option value="considering">Размышляет</option><option value="not_interested">Не заинтересован</option><option value="wants_another_showing">Хочет другой показ</option></select></label><label>Направление<select name="direction" required><option value="outbound">Исходящее</option><option value="inbound">Входящее</option><option value="internal">Внутреннее</option></select></label><label>Комментарий<textarea name="notes" rows="3" maxlength="5000" placeholder="Что понравилось, возражения, впечатления по объектам"></textarea></label><label>Следующая задача<input name="taskTitle" required maxlength="200" value="Связаться с покупателем по итогам показа"></label><label>Срок следующего действия<input name="dueAt" type="datetime-local" required value="'+esc(calendarDateTimeValue(new Date(Date.now()+86400000)))+'"></label><button class="primary-button" type="submit">Сохранить впечатление и задачу</button><p class="crm-hint">Запись привязывается к этому завершённому показу. Следующая задача создаётся в той же транзакции.</p></form>'
      : '';
    const actionButtons=(canComplete?'<button type="button" class="outline-button" data-cal-complete="'+esc(item.id)+'">'+(isShowing?'Завершить показ':'Завершить встречу')+'</button>':'')+
      (canCancel?'<button type="button" class="text-button" data-cal-cancel="'+esc(item.id)+'">Отменить</button>':'')+
      (isShowing&&item.status==='completed'&&!item.attendance_result?['held','buyer_no_show','other_not_held'].map((result)=>'<button type="button" class="outline-button" data-cal-attendance="'+esc(item.id)+'" data-attendance="'+result+'">'+({held:'Показ состоялся',buyer_no_show:'Клиент не пришёл',other_not_held:'Показ не состоялся'}[result])+'</button>').join(''):'');
    const canRecordFeedback=isShowing&&item.status==='completed'&&item.attendance_result==='held'&&item.responsible_agent_id===crmState.user?.id;
    const canViewFeedback=canRecordFeedback||(manager&&isShowing&&item.status==='completed'&&item.attendance_result==='held');
    const feedbackOpen=cal.feedbackEventId===item.id;
    const feedbackItems=feedbackOpen?cal.feedback.map(f=>{
      const reactionNames={interested:'Заинтересован',considering:'Рассматривает',not_interested:'Не заинтересован',wants_another_showing:'Хочет посмотреть ещё'};
      const history=Array.isArray(f.feedback_history)?f.feedback_history:[];
      const historyHtml=history.length?'<details><summary>История ('+history.length+')</summary><ol>'+history.map(v=>'<li>Версия '+esc(v.version)+' · '+esc(reactionNames[v.reaction]||v.reaction)+' · '+esc(v.createdAt?fmtDate(v.createdAt,true):'')+(v.notes?' — '+esc(v.notes):'')+(v.correctionReason?' · Причина: '+esc(v.correctionReason):'')+'</li>').join('')+'</ol></details>':'';
      const propertyTitle='<strong>'+esc((f.project_name||'ЖК')+' · '+(f.unit_number||'Объект'))+' · '+(f.version?'версия '+esc(f.version):'ещё не оценён')+'</strong>';
      if(manager)return '<article class="crm-panel crm-showing-property-feedback crm-showing-property-feedback-readonly">'+propertyTitle+'<p>Реакция: '+esc(reactionNames[f.reaction]||'Пока не зафиксирована')+'</p>'+(f.notes?'<p>'+esc(f.notes)+'</p>':'')+historyHtml+'</article>';
      const correction=f.feedback_id?'<label>Причина исправления<textarea name="correctionReason" required maxlength="1000"></textarea></label>':'';
      return '<form class="crm-showing-property-feedback" data-property-feedback-form data-event-id="'+esc(item.id)+'" data-lead-id="'+esc(item.lead_id)+'" data-property-id="'+esc(f.property_id)+'">'+propertyTitle+historyHtml+'<label>Реакция покупателя<select name="reaction" required><option value="" '+(!f.feedback_id?'selected':'')+' disabled>Выберите реакцию</option>'+[['interested','Заинтересован'],['considering','Рассматривает'],['not_interested','Не заинтересован'],['wants_another_showing','Хочет посмотреть ещё']].map(([v,n])=>'<option value="'+v+'" '+(f.reaction===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Комментарий по объекту<textarea name="notes" maxlength="5000">'+esc(f.notes||'')+'</textarea></label>'+correction+'<button type="submit" class="outline-button">Сохранить реакцию</button><p class="crm-form-error" role="alert"></p></form>';
    }).join(''):'';
    const feedbackPanel=canViewFeedback?'<div class="crm-showing-feedback">'+(feedbackOpen?'<button type="button" class="text-button" data-cal-feedback-close="'+esc(item.id)+'">Скрыть реакции</button>'+(cal.feedbackLoading?'<p>Загружаем реакции…</p>':cal.feedbackError?'<p class="crm-form-error" role="alert">'+esc(cal.feedbackError)+'</p>':feedbackItems||'<p class="crm-hint">У этого показа нет связанных объектов.</p>'):'<button type="button" class="outline-button" data-cal-feedback-open="'+esc(item.id)+'">'+(manager?'Просмотреть обратную связь':'Зафиксировать реакцию по объектам')+'</button>')+'</div>':'';
    return '<article class="crm-task"><div><strong>'+esc(item.title)+'</strong><small>'+(isShowing?'Показ':'Встреча')+' · '+esc(item.status)+' · '+esc(item.id)+'</small><time>'+esc(fmtDate(item.starts_at,true))+' — '+esc(fmtDate(item.ends_at,true))+'</time><small>Клиент: '+esc(item.contact_name||item.lead_id)+'</small>'+(item.responsible_agent_name?'<small>Ответственный: '+esc(item.responsible_agent_name)+'</small>':'')+(properties?'<small>Объекты: '+properties+'</small>':'')+(item.attendance_result?'<small>Итог: '+esc(item.attendance_result)+'</small>':'')+(item.follow_up_task?'<small class="crm-follow-up-task">Следующее действие: '+esc(item.follow_up_task.title)+' · '+esc(item.follow_up_task.status)+' · '+esc(fmtDate(item.follow_up_task.due_at,true))+(item.follow_up_task.assignee_name?' · '+esc(item.follow_up_task.assignee_name):'')+'</small>':'')+(attendees?'<small>Участники: '+attendees+'</small>':'')+feedbackPanel+'</div><div class="crm-task-actions">'+actionButtons+responseButtons+'</div>'+feedbackForm+'</article>';
  }).join('');
  return '<div class="crm-workspace"><header class="crm-header"><div><p class="eyebrow">KEY OS / EVENT CORE</p><h1>Календарь</h1><p class="crm-muted">Встречи с покупателями, показы объектов и фиксация результата.</p></div><button class="outline-button" type="button" data-cal-refresh>Обновить ↻</button></header>'+
    '<nav class="crm-view-switch"><button type="button" data-crm-view="leads">Лиды</button><button type="button" data-crm-view="catalog">Каталог недвижимости</button>'+(AP01_CALENDAR_ENABLED?'<button type="button" data-crm-view="calendar" class="active">Календарь</button>':'')+'</nav>'+
    (cal.error?'<div class="crm-error" role="alert">'+esc(cal.error)+'</div>':'')+
    '<form id="crmCalendarRangeForm" class="crm-panel crm-form-grid"><label>С даты<input name="from" type="date" required value="'+esc(cal.from)+'"></label><label>По дату<input name="to" type="date" required value="'+esc(cal.to)+'"></label><button class="outline-button" type="submit">Показать период</button></form>'+
    '<div class="crm-catalog-layout"><section class="crm-panel"><div class="crm-panel-heading"><h2>События · '+cal.items.length+'</h2></div>'+(cal.loading?'<p class="crm-empty">Загрузка календаря…</p>':cards||'<p class="crm-empty">На выбранный период событий нет.</p>')+'</section>'+form+'</div>'+
    '<footer class="crm-footer">Календарь Event Core · напоминания пока отключены · бронирование не создаётся автоматически</footer></div>';
}
function renderCrmWorkspace() {
  document.body.classList.add('event-core-mode');
  const root = document.querySelector('.page-wrap');
  if (!root) return;
  if (crmState.view === 'catalog') { root.innerHTML = renderRealEstateCatalogWorkspace(); return; }
  if (crmState.view === 'calendar' && AP01_CALENDAR_ENABLED) { root.innerHTML = renderCalendarWorkspace(); return; }
  if (crmState.view === 'calendar') crmState.view = 'leads';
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
      '</dd></div><div><dt>ID</dt><dd class="crm-id">' + esc(selected.lead_id) + '</dd></div></dl>' + interaction + '</section>';
  }
  if (selected?.request_type === 'purchase') detail += renderBuyerMatchingPanel(selected);
  else if (selected) detail += '<section class="crm-panel crm-empty-detail"><strong>Подбор покупателю недоступен</strong><p>Buyer Matching включён только для заявок с подтверждённым типом «покупка».</p></section>';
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
    '<nav class="crm-view-switch"><button type="button" data-crm-view="leads" class="active">Лиды</button><button type="button" data-crm-view="catalog">Каталог недвижимости</button>'+(AP01_CALENDAR_ENABLED?'<button type="button" data-crm-view="calendar">Календарь</button>':'')+'</nav>' +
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
    '<nav class="crm-view-switch"><button type="button" data-crm-view="leads">Лиды</button><button type="button" data-crm-view="catalog" class="active">Каталог недвижимости</button>'+(AP01_CALENDAR_ENABLED?'<button type="button" data-crm-view="calendar">Календарь</button>':'')+'</nav>'+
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
    crmState.user = identity.user;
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
    }
  } catch (error) {
    crmState.error = error.message;
    if (/Сессия истекла|Войдите повторно/.test(error.message)) {
      window.KEYOS_AUTH?.clear?.();
      document.querySelector('.app-shell')?.setAttribute('hidden', '');
      document.querySelector('#authScreen')?.removeAttribute('hidden');
    }
  } finally { crmState.loading = false; renderCrmWorkspace(); if (crmState.selectedLeadId && crmState.buyerMatching.leadId !== crmState.selectedLeadId) loadBuyerMatching(crmState.selectedLeadId); }
}
window.addEventListener('keyos:authenticated', loadCrmWorkspace);
document.addEventListener('click', event => {
  const viewButton=event.target.closest('[data-crm-view]');
  if(viewButton){
    crmState.view=viewButton.dataset.crmView==='catalog'?'catalog':(AP01_CALENDAR_ENABLED&&viewButton.dataset.crmView==='calendar'?'calendar':'leads');
    if(crmState.view==='catalog')loadRealEstateCatalog();
    else if(crmState.view==='calendar')loadCalendarEvents();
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
      notes:data.get('notes')||'', requestId:crypto.randomUUID()
    };
    const button=requirementForm.querySelector('button[type="submit"]'); button.disabled=true;
    try {
      await crmRequest('/api/crm/leads/'+encodeURIComponent(requirementForm.dataset.leadId)+'/buyer-requirement',{method:'POST',body});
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
    await loadRealEstateCatalog(kind);
  }catch(error){
    crmState.catalog.error=error.message;
    renderCrmWorkspace();
  }
});


document.addEventListener('click', async event => {
  const scheduleBuyerShowing=event.target.closest('[data-bm-showing]');
  if(scheduleBuyerShowing&&AP01_CALENDAR_ENABLED){
    crmState.calendar.draft={leadId:crmState.selectedLeadId,propertyIds:[scheduleBuyerShowing.dataset.bmShowing]};
    crmState.view='calendar';
    await loadCalendarEvents();
    return;
  }
  const addBuyerProperty=event.target.closest('[data-bm-add]');
  if(addBuyerProperty){
    const button=addBuyerProperty,propertyId=button.dataset.bmAdd,leadId=crmState.selectedLeadId;
    button.disabled=true;
    try{
      await crmRequest('/api/crm/leads/'+encodeURIComponent(leadId)+'/shortlist',{method:'POST',body:{propertyId,requestId:crypto.randomUUID()}});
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
  if (open) { crmState.selectedLeadId = open.dataset.crmOpen; renderCrmWorkspace(); loadBuyerMatching(crmState.selectedLeadId); return; }
  if (event.target.closest('[data-bm-refresh]')) { loadBuyerMatching(crmState.selectedLeadId); return; }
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
  const feedbackForm=event.target.closest('[data-showing-feedback-form]');
  if(feedbackForm){
    event.preventDefault();
    const data=new FormData(feedbackForm),button=feedbackForm.querySelector('button[type="submit"]');
    const dueAt=new Date(data.get('dueAt'));
    if(Number.isNaN(dueAt.getTime())){toast('Укажите срок следующего действия.','error');return;}
    const body={
      idempotencyKey:feedbackForm.dataset.requestId||(feedbackForm.dataset.requestId=crypto.randomUUID()),
      calendarEventId:feedbackForm.dataset.calendarEventId,channel:'meeting',direction:data.get('direction'),
      occurredAt:feedbackForm.dataset.occurredAt||(feedbackForm.dataset.occurredAt=new Date().toISOString()),outcome:data.get('outcome'),notes:data.get('notes')||'',
      nextTask:{title:data.get('taskTitle'),dueAt:dueAt.toISOString(),priority:'normal'}
    };
    button.disabled=true;
    try{
      await crmRequest('/api/crm/leads/'+encodeURIComponent(feedbackForm.dataset.leadId)+'/interactions',{method:'POST',body});
      delete feedbackForm.dataset.requestId;delete feedbackForm.dataset.occurredAt;toast('Впечатление и следующая задача сохранены.');
      await loadCalendarEvents();await loadCrmWorkspace();
    }catch(error){toast(error.message,'error');}
    finally{if(button.isConnected)button.disabled=false;}
    return;
  }
  const rangeForm=event.target.closest('#crmCalendarRangeForm');
  if(rangeForm){
    event.preventDefault();
    const data=new FormData(rangeForm),from=String(data.get('from')||''),to=String(data.get('to')||'');
    if(!from||!to||Date.parse(to+'T00:00:00')<Date.parse(from+'T00:00:00')||Date.parse(to+'T00:00:00')-Date.parse(from+'T00:00:00')>41*86400000){
      crmState.calendar.error='Выберите корректный период не более 42 дней.';renderCrmWorkspace();return;
    }
    crmState.calendar.from=from;crmState.calendar.to=to;await loadCalendarEvents();return;
  }
  const form=event.target.closest('#crmCalendarCreateForm');
  if(!form)return;
  event.preventDefault();
  const data=new FormData(form),purpose=data.get('eventPurpose');
  const propertyIds=[...form.elements.propertyIds.selectedOptions].map(option=>option.value);
  const errorNode=document.getElementById('crmCalendarCreateError'),button=form.querySelector('button[type="submit"]');
  if(purpose==='showing'&&!propertyIds.length){errorNode.textContent='Для показа выберите хотя бы один доступный объект из каталога.';return;}
  const startsAt=new Date(data.get('startsAt')),endsAt=new Date(data.get('endsAt'));
  if(Number.isNaN(startsAt.getTime())||Number.isNaN(endsAt.getTime())||endsAt<=startsAt){errorNode.textContent='Проверьте время начала и окончания события.';return;}
  const body={leadId:data.get('leadId'),startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString(),title:data.get('title'),description:data.get('description')||'',location:data.get('location')||'',attendeeIds:[],eventPurpose:purpose,propertyIds:purpose==='showing'?propertyIds:[],requestId:form.dataset.requestId||(form.dataset.requestId=crypto.randomUUID())};
  button.disabled=true;errorNode.textContent='';
  try{
    await crmRequest('/api/crm/calendar/events',{method:'POST',body});
    delete form.dataset.requestId;form.reset();crmState.calendar.draft=null;toast('Событие календаря создано.');await loadCalendarEvents();
  }catch(error){errorNode.textContent=error.message;}
  finally{if(button.isConnected)button.disabled=false;}
});
document.addEventListener('input',event=>{
  if(event.target.form?.id==='crmCalendarCreateForm')delete event.target.form.dataset.requestId;
  if(event.target.form?.matches('[data-showing-feedback-form]')){delete event.target.form.dataset.requestId;delete event.target.form.dataset.occurredAt;}
});
document.addEventListener('change',event=>{
  if(event.target.form?.id==='crmCalendarCreateForm')delete event.target.form.dataset.requestId;
  if(event.target.form?.matches('[data-showing-feedback-form]')){delete event.target.form.dataset.requestId;delete event.target.form.dataset.occurredAt;}
});
document.addEventListener('click',async event=>{
  const feedbackOpen=event.target.closest('[data-cal-feedback-open]');
  const feedbackClose=event.target.closest('[data-cal-feedback-close]');
  if(feedbackOpen){await loadShowingFeedback(feedbackOpen.dataset.calFeedbackOpen);return;}
  if(feedbackClose){crmState.calendar.feedbackEventId=null;crmState.calendar.feedback=[];crmState.calendar.feedbackError='';renderCrmWorkspace();return;}
  const refresh=event.target.closest('[data-cal-refresh]');
  if(refresh){await loadCalendarEvents();return;}
  const complete=event.target.closest('[data-cal-complete]');
  const cancel=event.target.closest('[data-cal-cancel]');
  const attendance=event.target.closest('[data-cal-attendance]');
  const response=event.target.closest('[data-cal-response]');
  const button=complete||cancel||attendance||response;
  if(!button)return;
  const eventId=button.dataset.calComplete||button.dataset.calCancel||button.dataset.calAttendance||button.dataset.calResponse;
  const item=crmState.calendar.items.find(row=>row.id===eventId);
  if(!item)return;
  const requestId=button.dataset.requestId||(button.dataset.requestId=crypto.randomUUID());
  let url='/api/crm/calendar/events/'+encodeURIComponent(eventId),method='PATCH',body;
  if(complete||cancel)body={expectedVersion:item.version,status:complete?'completed':'cancelled',requestId};
  else if(attendance){url+='/attendance';method='POST';body={expectedVersion:item.version,attendanceResult:button.dataset.attendance,requestId};}
  else {url+='/response';method='POST';body={response:button.dataset.response,requestId};}
  button.disabled=true;
  try{
    await crmRequest(url,{method,body});
    toast(complete?'Событие завершено.':cancel?'Событие отменено.':attendance?'Результат показа сохранён.':'Ответ на приглашение сохранён.');
    await loadCalendarEvents();
  }catch(error){toast(error.message,'error');button.disabled=false;}
});


document.addEventListener('submit',async event=>{
  const form=event.target.closest('[data-property-feedback-form]');
  if(!form)return;
  event.preventDefault();
  const data=new FormData(form),button=form.querySelector('button[type="submit"]'),errorNode=form.querySelector('.crm-form-error');
  const requestId=form.dataset.requestId||(form.dataset.requestId=crypto.randomUUID());
  const body={reaction:data.get('reaction'),notes:data.get('notes')||'',idempotencyKey:requestId};
  if(data.has('correctionReason'))body.correctionReason=data.get('correctionReason');
  button.disabled=true;errorNode.textContent='';
  try{
    await crmRequest('/api/crm/leads/'+encodeURIComponent(form.dataset.leadId)+'/calendar-events/'+encodeURIComponent(form.dataset.eventId)+'/properties/'+encodeURIComponent(form.dataset.propertyId)+'/feedback',{method:'POST',body});
    delete form.dataset.requestId;
    toast('Реакция по объекту сохранена.');
    await loadShowingFeedback(form.dataset.eventId);
  }catch(error){errorNode.textContent=error.message;button.disabled=false;}
});
