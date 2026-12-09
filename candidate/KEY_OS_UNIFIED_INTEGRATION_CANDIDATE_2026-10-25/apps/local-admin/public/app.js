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
