const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const eventLabels = { 'lead.created': 'Создание лида', 'lead.updated': 'Изменение лида', 'task.created': 'Создание задачи', 'task.updated': 'Изменение задачи' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtDate = (value, withTime = false) => {
  if (!value) return 'Не назначено';
  const date = new Date(value); if (Number.isNaN(date.getTime())) return 'Некорректная дата';
  return new Intl.DateTimeFormat('ru-RU', withTime ? { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
};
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

// Legacy demo event wiring is opt-in only; the default KEY OS shell must not activate it.
if (document.documentElement.dataset.legacyDemo === 'enabled') {
$$('[data-view]').forEach(button => button.addEventListener('click', () => go(button.dataset.view)));
$$('[data-go]').forEach(button => button.addEventListener('click', () => { go(button.dataset.go); if (button.dataset.modal) openModal(button.dataset.modal); }));
$('#refreshBtn').addEventListener('click', loadAll);
$('#loadMoreLeads').addEventListener('click', () => loadMore('leads')); $('#loadMoreTasks').addEventListener('click', () => loadMore('tasks')); $('#loadMoreEvents').addEventListener('click', () => loadMore('events')); $('#loadMoreAudit').addEventListener('click', () => loadMore('audit')); $('#healthCheckBtn').addEventListener('click', async () => { try { const h = await request('/api/health'); state.health = h; renderHealth(h); toast('Локальный backend отвечает'); } catch (e) { renderHealth(null, e.message); toast(`Проверка не пройдена: ${e.message}`, 'error'); } });
$('#newLeadBtn').addEventListener('click', () => openModal('lead')); $('#newTaskBtn').addEventListener('click', () => openModal('task')); $('#sendEventBtn').addEventListener('click', () => openModal('event')); $('#refreshAuditBtn').addEventListener('click', loadAll);
$('#modalClose').addEventListener('click', closeModal); $('#modalCancel').addEventListener('click', closeModal); $('#modalBackdrop').addEventListener('click', e => { if (e.target === $('#modalBackdrop')) closeModal(); }); $('#modalForm').addEventListener('submit', submitModal);
$('#leadSearch').addEventListener('input', renderLeads); $('#leadStatusFilter').addEventListener('change', renderLeads); $('#taskSearch').addEventListener('input', renderTasks); $('#taskStatusFilter').addEventListener('change', renderTasks);

}

let crmPageLayoutDrag = null;
document.addEventListener('dragstart', event => {
  const handle = event.target.closest('[data-page-layout-drag-handle]');
  const item = handle?.closest('[data-page-layout-drag]');
  if (item && crmState.user?.role === 'manager' && crmState.recordBrowser.pageLayoutEditing) {
    const type = item.dataset.pageLayoutDrag;
    if (type === 'section' || type === 'widget') {
      crmPageLayoutDrag = {
        type,
        sectionIndex: Number(item.dataset.section),
        widgetIndex: type === 'widget' ? Number(item.dataset.widget) : -1,
        element: item
      };
      item.classList.add('is-dragging');
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', 'key-os-page-layout:' + type);
      }
      return;
    }
  }
});
document.addEventListener('dragover', event => {
  if (!crmPageLayoutDrag) return;
  const selector = crmPageLayoutDrag.type === 'section'
    ? '[data-page-layout-drag="section"]'
    : '[data-page-layout-drag="widget"], [data-page-layout-drag="section"]';
  const target = event.target.closest(selector);
  if (!target || target === crmPageLayoutDrag.element) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
});
document.addEventListener('drop', event => {
  if (!crmPageLayoutDrag) return;
  const drag = crmPageLayoutDrag;
  const state = crmState.recordBrowser;
  const targetSelector = drag.type === 'section'
    ? '[data-page-layout-drag="section"]'
    : '[data-page-layout-drag="widget"], [data-page-layout-drag="section"]';
  const target = event.target.closest(targetSelector);
  if (!target || !state.pageLayoutEditing || !state.pageLayoutDraft) return;
  event.preventDefault();
  state.pageLayoutDraft.sections.forEach((section, index) => {
    const input = document.querySelector('[data-page-layout-label="' + index + '"]');
    if (input) section.label = input.value.trim().slice(0, 80) || section.label;
  });
  const sections = state.pageLayoutDraft.sections;
  if (drag.type === 'section') {
    const from = drag.sectionIndex;
    const to = Number(target.dataset.section);
    if (from >= 0 && to >= 0 && from < sections.length && to < sections.length && from !== to) {
      sections.splice(to, 0, sections.splice(from, 1)[0]);
    }
  } else {
    const fromSection = drag.sectionIndex;
    const fromWidget = drag.widgetIndex;
    const source = sections[fromSection];
    const toSection = Number(target.dataset.section);
    const destination = sections[toSection];
    if (source && destination && source.widgets[fromWidget]) {
      const [widget] = source.widgets.splice(fromWidget, 1);
      const targetIsWidget = target.dataset.pageLayoutDrag === 'widget';
      if (targetIsWidget) {
        let toWidget = Number(target.dataset.widget);
        if (fromSection === toSection && fromWidget < toWidget) toWidget -= 1;
        destination.widgets.splice(Math.max(0, Math.min(toWidget, destination.widgets.length)), 0, widget);
      } else {
        destination.widgets.push(widget);
      }
    }
  }
  crmPageLayoutDrag = null;
  renderCrmWorkspace();
});
document.addEventListener('dragend', () => {
  if (crmPageLayoutDrag?.element) crmPageLayoutDrag.element.classList.remove('is-dragging');
  crmPageLayoutDrag = null;
});
let crmDraggedColumn = '';
document.addEventListener('dragstart', event => {
  const header = event.target.closest('[data-crm-column-drag]');
  if (!header) return;
  crmDraggedColumn = header.dataset.crmColumnDrag;
  if (event.dataTransfer) { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', crmDraggedColumn); }
});
document.addEventListener('dragover', event => { if (crmDraggedColumn && event.target.closest('[data-crm-column-drag]')) event.preventDefault(); });
document.addEventListener('drop', event => {
  const target = event.target.closest('[data-crm-column-drag]');
  if (!target || !crmDraggedColumn) return;
  event.preventDefault();
  const columns = [...crmState.leadColumns], from = columns.indexOf(crmDraggedColumn), to = columns.indexOf(target.dataset.crmColumnDrag);
  crmDraggedColumn = '';
  if (from < 0 || to < 0 || from === to) return;
  columns.splice(to, 0, columns.splice(from, 1)[0]);
  const pinned = columns.filter(column => crmState.leadPinnedColumns.includes(column));
  crmState.leadPinnedColumns = pinned;
  crmState.leadColumns = [...pinned, ...columns.filter(column => !pinned.includes(column))];
  resetSavedLeadViewContext(); renderCrmWorkspace();
});
document.addEventListener('dragend', () => { crmDraggedColumn = ''; });
// Legacy demo data mutations and bootstrap are disabled unless explicitly opted in.
if (document.documentElement.dataset.legacyDemo === 'enabled') {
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


}

// Authenticated Event Core workspace. This path never reads or writes demo JSON data.
const crmState = { user: null, leads: [], tasks: [], globalSearch: { query: '', items: [], loading: false, error: '', open: false, activeIndex: 0 }, calendar: { month: new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0') + '-01', view: 'month', selectedDate: crmCalendarDateKey(new Date()), from: '', to: '', items: [], loading: false, error: '', assigneeId: '', eventTypes: ['task','interaction','deal','calendar_event'], propertyOptions: [], propertyOptionsLoaded: false, truncated: false, nextCursor: null, hasMore: false, requestSequence: 0, feedbackEventId: null, feedbackRequestId: null, feedbackOccurredAt: null, feedbackRecordedEventIds: [], feedbackProperties: [], feedbackPropertiesLoading: false, feedbackPropertiesError: '', feedbackPropertyRequestIds: {} }, agents: [], selectedLeadId: null, loading: false, error: '', leadView: 'table', leadQuery: '', leadStatus: 'all', leadSort: 'received_desc', leadSorts: [{ field: 'received', direction: 'desc' }], leadFilters: [], leadFilterLogic: 'and', serverViewActive: false, leadViewDefaults: {personalViewId:null,teamViewId:null}, defaultLeadViewActive: false, leadOffset: 0, leadTotal: 0, leadColumns: ['contact','phone','source','owner','status','received'], leadPinnedColumns: [], leadGroupBy: 'none', selectedSavedViewId: '', savedLeadViews: [], savedViewsLoading: false, savedViewsError: '', recordTab: 'details', timeline: { leadId: null, items: [], loading: false, error: '', nextCursor: null, hasMore: false }, relations: { leadId: null, item: null, loading: false, error: '' }, buyerMatching: { leadId: null, item: null, properties: [], suggestions: [], loading: false, error: '' }, editingLeadDetails: false, workspaceTab: 'records', leadWorkspaceCache: null, recordBrowserCache: {}, analyticsTab: 'sales', salesAnalytics: { from: '', to: '', rangeDays: 30, report: null, loading: false, error: '' }, kpi: { periodMonth: new Date().toISOString().slice(0,7)+'-01', agents: [], plans: [], performance: [], loading: false, error: '', saving: false, idempotencyKey: null }, operations: { overview: null, loading: false, error: '' }, workflowAutomation: { policies: [], preview: null, workflows: [], partialErrors: {}, loading: false, saving: false, running: false, error: '', lastRun: null }, notifications: { items: [], loading: false, error: '', open: false }, marketingAnalytics: { from: '', to: '', rangeDays: 30, report: null, loading: false, error: '', campaigns: [], utmObservations: [], utmMappings: [], reviewLoading: false, reviewError: '', reviewHasMore: false, saving: false }, finance: { accountBalances: null, from: '', to: '', rangeDays: 30, report: null, deals: [], unreconciled: [], movements: [], movementFilters: { type: '', direction: '', currency: '', status: '' }, expenses: [], compensation: [], compensationPayouts: [], compensationSummary: [], compensationTotals: [], compensationBalancesByMonth: [], compensationBalancesAsOfDate: '', dealFinance: null, dealFinanceLoading: false, dealFinanceError: '', selectedDealFinanceId: '', pagination: { deals: { offset: 0, limit: 200, hasMore: false, loading: false }, unreconciled: { offset: 0, limit: 100, hasMore: false, loading: false }, movements: { offset: 0, limit: 100, hasMore: false, loading: false }, expenses: { offset: 0, limit: 200, hasMore: false, loading: false }, compensation: { offset: 0, limit: 200, hasMore: false, loading: false }, payouts: { offset: 0, limit: 200, hasMore: false, loading: false } }, requestSequence: 0, truncation: {}, loadedSections: {}, partialErrors: {}, loading: false, error: '', saving: false }, catalog: { kind: 'projects', developers: [], projects: [], properties: [], query: '', status: '', projectId: '', offset: 0, limit: 50, total: 0, loading: false, error: '', selectedId: null, requestSequence: 0 }, propertyPickers: { buyer: { query: '', items: [], offset: 0, total: 0, loading: false, error: '', selected: [], sequence: 0 }, booking: { query: '', items: [], offset: 0, total: 0, loading: false, error: '', selected: [], sequence: 0 }, calendar: { query: '', items: [], offset: 0, total: 0, loading: false, error: '', selected: [], sequence: 0 }, 'calendar-edit': { query: '', items: [], offset: 0, total: 0, loading: false, error: '', selected: [], sequence: 0 } }, attachmentReview: { items: [], loading: false, error: '', busyId: null }, recordAttachments: { parentId: '', items: [], loading: false, uploading: false, error: '' }, recordBrowser: { objectKey: 'contacts', items: [], total: 0, groups: [], groupBy: 'none', viewMode: 'table', calendarMonth: new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0'), collapsedGroups: {}, selectedId: null, detail: null, relationSections: [], pageLayout: null, pageLayoutVersion: 0, pageLayoutConflict: false, widgetCatalog: [], widgetStates: {}, widgetConfigs: {}, widgetConfigVersions: {}, pageLayoutDraft: null, pageLayoutEditing: false, values: [], contactLeads: [], bookingProperties: [], lifecycleEvents: [], lifecycleLoading: false, documentItems: [], documentItemsLoading: false, documentItemsError: '', documentDetails: {}, loading: false, error: '', views: [], selectedViewId: '', viewDefaults: {personalViewId:null,teamViewId:null}, defaultViewActive:false, customFields: [], columns: ['name','phone','email','created_at'], pinnedColumns: [], filters: [], filterLogic: 'and', nestedFilterGroups: [], sorts: [{field:'created_at',direction:'desc'}], columnCatalog: [] }, metadata: { objects: [], loading: false, loaded: false, error: '', values: [], recordValues: [], valuesLoading: false, valuesError: '', selectedObjectKey: 'contacts', selectedObjectRecordId: '', selectedObjectValues: [], selectedObjectLoading: false, selectedObjectError: '' } };

let crmObjectRecordsLoadSequence = 0;
let crmLeadListLoadSequence = 0;
let crmObjectRecordLoadSequence = 0;
let crmWorkspaceViewportCache = Object.create(null);
let crmRenderedWorkspaceKey = '';
let crmWorkspaceRenderSequence = 0;
const CRM_CATALOG_LABELS = Object.freeze({developers:'Застройщики',projects:'Жилые комплексы',properties:'Квартиры и объекты'});
const CRM_PROPERTY_PICKER_LIMIT = 25;
function propertyPickerLabel(property){
 return [property.project_name,property.unit_number,property.building,property.section,property.rooms==null?'':property.rooms+' комн.',property.area_sqm==null?'':property.area_sqm+' м²',property.price==null?'':Number(property.price).toLocaleString('ru-RU')+' '+(property.currency||'RUB')].filter(Boolean).join(' · ')||property.id;
}
function showingPropertyStatusLabel(status){
 return ({available:'В продаже (по данным каталога)',reserved:'Забронирован (по данным каталога)',sold:'Продан (по данным каталога)',off_market:'Снят с продажи (по данным каталога)'})[status]||'Статус неизвестен';
}
function showingPropertyPickerLabel(property){
 return [property.unit_number?'Лот '+property.unit_number:'Лот без номера',property.building?'корпус '+property.building:'',property.section?'секция '+property.section:'',property.rooms==null?'':property.rooms+' комн.',property.area_sqm==null?'':property.area_sqm+' м²',property.price==null?'':Number(property.price).toLocaleString('ru-RU')+' '+(property.currency||'RUB'),showingPropertyStatusLabel(property.status)].filter(Boolean).join(' · ')||property.id;
}

function renderPropertyPickerGroups(key,properties,{selected=false}={}){
 if(!key.startsWith('calendar'))return properties.map(property=>selected
  ?'<span class="crm-property-picker-chip">'+esc(propertyPickerLabel(property))+' <button type="button" data-property-picker-remove="'+key+'" data-property-id="'+esc(property.id)+'" aria-label="Убрать объект">×</button></span>'
  :'<button type="button" class="crm-contact-option" data-property-picker-select="'+key+'" data-property-id="'+esc(property.id)+'"><strong>'+esc(propertyPickerLabel(property))+'</strong><span>'+esc(property.status||'Доступен')+'</span></button>'
 ).join('');
 const groups=new Map();
 for(const property of properties){const project=property.project_name||'ЖК не указан';if(!groups.has(project))groups.set(project,[]);groups.get(project).push(property);}
 return [...groups.entries()].sort(([a],[b])=>a.localeCompare(b,'ru')).map(([project,items])=>'<section class="crm-property-picker-group"><strong>ЖК: '+esc(project)+'</strong><div class="crm-property-picker-group-items">'+items.map(property=>selected
  ?'<span class="crm-property-picker-chip">'+esc(showingPropertyPickerLabel(property))+' <button type="button" data-property-picker-remove="'+key+'" data-property-id="'+esc(property.id)+'" aria-label="Убрать объект">×</button></span>'
  :'<button type="button" class="crm-contact-option" data-property-picker-select="'+key+'" data-property-id="'+esc(property.id)+'"><strong>'+esc(showingPropertyPickerLabel(property))+'</strong><span>'+esc(showingPropertyStatusLabel(property.status))+'</span></button>'
 ).join('')+'</div></section>').join('');
}

function renderPropertyPicker(key,{name,multiple=false,placeholder='Поиск по корпусу, секции или квартире'}={}){
 const picker=crmState.propertyPickers[key];if(!picker)throw new Error('unknown_property_picker');
 const selected=renderPropertyPickerGroups(key,picker.selected,{selected:true});
 const hidden=picker.selected.map(property=>'<input type="hidden" name="'+esc(name)+'" value="'+esc(property.id)+'">').join('');
 const rows=renderPropertyPickerGroups(key,picker.items);
 const results=picker.loading?'<p class="crm-hint">Ищем объекты…</p>':picker.error?'<p class="crm-error">'+esc(picker.error)+'</p>':rows||'<p class="crm-hint">Введите запрос для поиска объектов.</p>';
 const more=picker.items.length<picker.total?'<button type="button" class="text-button" data-property-picker-more="'+key+'">Загрузить ещё</button>':'';
 return '<div class="crm-property-picker" data-property-picker="'+key+'" data-property-picker-multiple="'+(multiple?'true':'false')+'"><label class="crm-custom-value-field"><span>'+(multiple?'Выбрать объекты':'Выбрать объект')+'</span><input type="search" data-property-picker-search="'+key+'" value="'+esc(picker.query)+'" placeholder="'+esc(placeholder)+'" autocomplete="off"></label><div class="crm-property-picker-selected">'+(selected||'<span class="crm-muted">Ничего не выбрано</span>')+'</div><div class="crm-property-picker-hidden">'+hidden+'</div><div class="crm-property-picker-results" role="listbox">'+results+'</div>'+more+'<small class="crm-hint">'+picker.total+' объектов; статус — справочная информация</small></div>';
}
function syncPropertyPickerDom(key){
 const root=document.querySelector('[data-property-picker="'+key+'"]'),picker=crmState.propertyPickers[key];if(!root||!picker)return;
 const selected=root.querySelector('.crm-property-picker-selected'),hidden=root.querySelector('.crm-property-picker-hidden'),results=root.querySelector('.crm-property-picker-results');
 if(selected)selected.innerHTML=renderPropertyPickerGroups(key,picker.selected,{selected:true})||'<span class="crm-muted">Ничего не выбрано</span>';
 if(hidden){const name=key.startsWith('calendar')?'propertyIds':'propertyId';hidden.innerHTML=picker.selected.map(property=>'<input type="hidden" name="'+name+'" value="'+esc(property.id)+'">').join('');}
 if(results){const rows=renderPropertyPickerGroups(key,picker.items);results.innerHTML=picker.loading?'<p class="crm-hint">Ищем объекты…</p>':picker.error?'<p class="crm-error">'+esc(picker.error)+'</p>':rows||'<p class="crm-hint">Совпадений не найдено.</p>';}
 const oldMore=root.querySelector('[data-property-picker-more]');if(oldMore)oldMore.remove();
 if(picker.items.length<picker.total){const button=document.createElement('button');button.type='button';button.className='text-button';button.dataset.propertyPickerMore=key;button.disabled=picker.loading;button.textContent='Загрузить ещё';root.insertBefore(button,root.querySelector('small.crm-hint'));}
 const hint=root.querySelector('small.crm-hint');if(hint)hint.textContent=picker.total+' объектов в текущем поиске; статус — справочная информация';
}
async function loadPropertyPicker(key,{query,append=false}={}){
 const picker=crmState.propertyPickers[key];if(!picker)return;
 if(query!==undefined)picker.query=query;
 const sequence=++picker.sequence;picker.loading=true;picker.error='';if(!append){picker.offset=0;picker.items=[];}syncPropertyPickerDom(key);
 try{
  const offset=append?picker.items.length:0,params=new URLSearchParams({limit:String(CRM_PROPERTY_PICKER_LIMIT),offset:String(offset)});
  if(picker.query.trim())params.set('q',picker.query.trim());
  const response=await crmRequest('/api/crm/catalog/properties?'+params.toString());if(sequence!==picker.sequence)return;
  const items=Array.isArray(response.items)?response.items:[];
  picker.items=append?[...picker.items,...items]:items;picker.offset=offset;picker.total=Number.isInteger(response.total)?response.total:picker.items.length;
 }catch(error){if(sequence===picker.sequence)picker.error=error.message;}
 finally{if(sequence===picker.sequence){picker.loading=false;syncPropertyPickerDom(key);}}
}

function localDateTimeValue(value){
 const date=new Date(value),pad=n=>String(n).padStart(2,'0');
 return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate())+'T'+pad(date.getHours())+':'+pad(date.getMinutes());
}
function closeShowingEditModal(){
 document.querySelector('[data-showing-edit-backdrop]')?.remove();
 const picker=crmState.propertyPickers['calendar-edit'];
 if(picker){picker.sequence+=1;picker.selected=[];picker.items=[];picker.query='';picker.error='';picker.loading=false;}
}
async function openShowingEditModal(item){
 const picker=crmState.propertyPickers['calendar-edit'];
 picker.selected=(item.properties||[]).map(property=>({...property}));
 picker.query='';picker.items=[];picker.error='';
 closeShowingEditModal();
 picker.selected=(item.properties||[]).map(property=>({...property}));
 const backdrop=document.createElement('div');
 backdrop.className='crm-showing-edit-backdrop';
 backdrop.dataset.showingEditBackdrop='true';
 backdrop.innerHTML='<section class="crm-showing-edit-modal" role="dialog" aria-modal="true" aria-labelledby="showingEditTitle"><header><div><p class="eyebrow">КАЛЕНДАРЬ / ПОКАЗ</p><h2 id="showingEditTitle">Редактирование показа</h2></div><button type="button" class="outline-button" data-showing-edit-close>Закрыть</button></header><form data-showing-edit-form><label>Название<input name="title" maxlength="200" required value="'+esc(item.title||'')+'"></label><div class="crm-showing-edit-dates"><label>Начало<input type="datetime-local" name="startsAt" required value="'+localDateTimeValue(item.starts_at)+'"></label><label>Окончание<input type="datetime-local" name="endsAt" required value="'+localDateTimeValue(item.ends_at)+'"></label></div><label>Статус<select name="status"><option value="scheduled" '+(item.status==='scheduled'?'selected':'')+'>Запланирован</option><option value="cancelled" '+(item.status==='cancelled'?'selected':'')+'>Отменён</option></select></label><label>Место<input name="location" maxlength="500" value="'+esc(item.location||'')+'"></label><label>Описание<textarea name="description" maxlength="4000" rows="2">'+esc(item.description||'')+'</textarea></label><label>Участники<select name="attendeeIds" multiple size="3">'+crmState.agents.map(agent=>'<option value="'+esc(agent.id)+'" '+((item.attendees||[]).some(person=>person.user_id===agent.id)?'selected':'')+'>'+esc(agent.display_name||agent.email)+'</option>').join('')+'</select></label>'+(crmState.user?.role==='manager'?'<label>Ответственный агент<select name="responsibleAgentId">'+crmState.agents.map(agent=>'<option value="'+esc(agent.id)+'" '+(item.responsible_agent_id===agent.id?'selected':'')+'>'+esc(agent.display_name||agent.email)+'</option>').join('')+'</select></label>':'')+'<div class="crm-calendar-property-picker"><strong>Квартиры и лоты показа</strong><p class="crm-hint">Показ должен содержать минимум один конкретный лот. Можно выбрать квартиры из нескольких ЖК. Доступность уточняется у застройщика и не резервируется в KEY OS.</p>'+renderPropertyPicker('calendar-edit',{name:'propertyIds',multiple:true,placeholder:'Поиск по названию ЖК, корпусу или номеру лота'})+'</div><p class="crm-error" data-showing-edit-error role="alert"></p><footer><button type="button" class="outline-button" data-showing-edit-close>Отмена</button><button type="submit" class="primary-button">Сохранить показ</button></footer></form></section>';
 document.body.appendChild(backdrop);
 backdrop.addEventListener('click',event=>{if(event.target===backdrop||event.target.closest('[data-showing-edit-close]'))closeShowingEditModal();});
 const form=backdrop.querySelector('[data-showing-edit-form]');
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  const data=new FormData(form),propertyIds=[...new Set(data.getAll('propertyIds').filter(Boolean))],error=backdrop.querySelector('[data-showing-edit-error]'),button=form.querySelector('button[type="submit"]');
  if(!propertyIds.length){error.textContent='Нельзя сохранить показ без конкретной квартиры или лота.';return;}
  const startsAt=new Date(data.get('startsAt')),endsAt=new Date(data.get('endsAt'));
  if(Number.isNaN(startsAt.getTime())||Number.isNaN(endsAt.getTime())||endsAt<=startsAt){error.textContent='Проверьте время начала и окончания.';return;}
  button.disabled=true;error.textContent='';
  try{
   const command={title:String(data.get('title')||'').trim(),startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString(),status:String(data.get('status')||item.status),location:String(data.get('location')||''),description:String(data.get('description')||''),attendeeIds:[...form.querySelector('[name="attendeeIds"]').selectedOptions].map(option=>option.value),...(data.has('responsibleAgentId')?{responsibleAgentId:String(data.get('responsibleAgentId')||'')}:{}),propertyIds,expectedVersion:item.version};
   await crmRequest('/api/crm/calendar/events/'+encodeURIComponent(item.id),{method:'PATCH',body:{...command,requestId:await crmCommandRequestId(form,command,'calendar-update:'+item.id)}});
   crmClearCommandRequestId(form);
   closeShowingEditModal();toast('Показ и список квартир обновлены. Изменения записаны в историю.');await loadCrmCalendar();
  }catch(error){error.textContent=error.message;button.disabled=false;}
 });
 await loadPropertyPicker('calendar-edit');
 if(!backdrop.isConnected||document.querySelector('[data-showing-edit-backdrop]')!==backdrop)return;
 backdrop.querySelector('[data-property-picker-search="calendar-edit"]')?.focus();
}

function selectPropertyPickerItem(key,id){
 const picker=crmState.propertyPickers[key],property=picker?.items.find(item=>item.id===id);if(!picker||!property)return;
 const root=document.querySelector('[data-property-picker="'+key+'"]'),multiple=root?.dataset.propertyPickerMultiple==='true';
 if(multiple){
  if(picker.selected.some(item=>item.id===id))picker.selected=picker.selected.filter(item=>item.id!==id);
  else{
   if(key.startsWith('calendar')&&picker.selected.length>=20){toast('Для одного показа можно выбрать не более 20 квартир или лотов.','error');return;}
   picker.selected=[...picker.selected,property];
  }
 }else picker.selected=[property];
 syncPropertyPickerDom(key);
}

async function loadRealEstateCatalog(kind=crmState.catalog.kind, {selectedId=crmState.catalog.selectedId,offset=0}={}) {
  if (!CRM_CATALOG_LABELS[kind]) return;
  const state=crmState.catalog,loadSequence=++state.requestSequence;
  const request={kind,offset,limit:state.limit,query:state.query.trim(),status:state.status,projectId:state.projectId};
  const isCurrentLoad=()=>loadSequence===state.requestSequence&&state.kind===request.kind&&crmState.workspaceTab==='catalog';
  state.kind=request.kind;state.offset=request.offset;state.loading=true;state.error='';state.selectedId=null;renderCrmWorkspace();
  try {
    const params=new URLSearchParams({limit:String(request.limit),offset:String(request.offset)});
    if(request.query)params.set('q',request.query);
    if(request.status)params.set('status',request.status);
    if(request.kind==='properties'&&request.projectId)params.set('projectId',request.projectId);
    const response=await crmRequest('/api/crm/catalog/'+request.kind+'?'+params.toString());
    if(!isCurrentLoad())return;
    state[request.kind]=Array.isArray(response.items)?response.items:[];
    state.total=Number.isInteger(response.total)?response.total:state[request.kind].length;
    if(request.kind==='projects'&&!state.developers.length){
      const result=await crmRequest('/api/crm/catalog/developers?limit=100');
      if(!isCurrentLoad())return;
      state.developers=Array.isArray(result.items)?result.items:[];
    }
    if(request.kind==='properties'&&!state.projects.length){
      const result=await crmRequest('/api/crm/catalog/projects?limit=100');
      if(!isCurrentLoad())return;
      state.projects=Array.isArray(result.items)?result.items:[];
    }
    if(!isCurrentLoad())return;
    state.selectedId=state[request.kind].some(item=>item.id===selectedId)?selectedId:(state[request.kind][0]?.id||null);
  } catch(error){
    if(!isCurrentLoad())return;
    state.error=error.message;state.total=0;state[request.kind]=[];
  } finally{
    if(isCurrentLoad()){state.loading=false;state.saving=false;renderCrmWorkspace();}
  }
}
function renderRealEstateCatalogPanel(){
 const state=crmState.catalog,kind=state.kind,manager=crmState.user?.role==='manager',items=state[kind]||[];
 const selected=items.find(item=>item.id===state.selectedId)||null;
 const projectName=id=>state.projects.find(item=>item.id===id)?.name||id||'';
 const developerName=id=>state.developers.find(item=>item.id===id)?.name||id||'';
 const label=item=>kind==='developers'?item.name:kind==='projects'?item.name:(item.unit_number||'Объект')+(item.building?' · '+item.building:'');
 const sub=item=>kind==='developers'?(item.status):kind==='projects'?[developerName(item.developer_id),item.city].filter(Boolean).join(' · '):[projectName(item.project_id),item.rooms==null?'':item.rooms+' комн.',item.area_sqm==null?'':item.area_sqm+' м²',item.price==null?'':Number(item.price).toLocaleString('ru-RU')+' ₽',item.status].filter(Boolean).join(' · ');
 const statuses=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:['available','reserved','sold','off_market'];
 const tabs=Object.entries(CRM_CATALOG_LABELS).map(([k,v])=>'<button type="button" data-catalog-kind="'+k+'" class="'+(kind===k?'active':'')+'">'+v+'</button>').join('');
 const rows=items.map(item=>'<button type="button" class="crm-object-row '+(state.selectedId===item.id?'selected':'')+'" data-catalog-record="'+esc(item.id)+'"><strong>'+esc(label(item))+'</strong><small>'+esc(sub(item)||item.id)+'</small></button>').join('');
 const details=selected?'<div class="crm-object-detail-grid">'+Object.entries(selected).filter(([k,v])=>!['id','created_by','created_at','updated_at'].includes(k)&&v!=null).map(([k,v])=>'<div class="crm-object-detail-field"><span>'+esc(k.replace(/_/g,' '))+'</span><strong>'+esc(String(v))+'</strong></div>').join('')+'</div>':'<p class="crm-hint">Выберите запись в списке.</p>';
 const developerForm=manager&&kind==='developers'?'<form class="crm-object-custom-form" data-catalog-create="developers"><h3>Новый застройщик</h3><label class="crm-custom-value-field"><span>Название</span><input name="name" required maxlength="160"></label><label class="crm-custom-value-field"><span>Юридическое название</span><input name="legalName" maxlength="160"></label><label class="crm-custom-value-field"><span>Сайт</span><input name="website" type="url" placeholder="https://"></label><label class="crm-custom-value-field"><span>Телефон</span><input name="phone" maxlength="40"></label><label class="crm-custom-value-field"><span>Email</span><input name="email" type="email" maxlength="160"></label><label class="crm-custom-value-field"><span>Описание</span><textarea name="description" maxlength="3000"></textarea></label><button class="primary-button" type="submit">Добавить застройщика</button></form>':'';
 const projectForm=manager&&kind==='projects'?'<form class="crm-object-custom-form" data-catalog-create="projects"><h3>Новый жилой комплекс</h3><label class="crm-custom-value-field"><span>Застройщик</span><select name="developerId" required><option value="">Выбрать…</option>'+state.developers.filter(x=>x.status==='active').map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')+'</select></label><label class="crm-custom-value-field"><span>Название ЖК</span><input name="name" required maxlength="160"></label><label class="crm-custom-value-field"><span>Город</span><input name="city" maxlength="160"></label><label class="crm-custom-value-field"><span>Адрес</span><input name="address" maxlength="300"></label><label class="crm-custom-value-field"><span>Сайт</span><input name="website" type="url" placeholder="https://"></label><label class="crm-custom-value-field"><span>Описание</span><textarea name="description" maxlength="3000"></textarea></label><button class="primary-button" type="submit">Добавить ЖК</button></form>':'';
 const propertyForm=manager&&kind==='properties'?'<form class="crm-object-custom-form" data-catalog-create="properties"><h3>Новая квартира / объект</h3><label class="crm-custom-value-field"><span>Жилой комплекс</span><select name="projectId" required><option value="">Выбрать…</option>'+state.projects.filter(x=>x.status==='active'||x.status==='completed').map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+(x.city?' · '+esc(x.city):'')+'</option>').join('')+'</select></label><label class="crm-custom-value-field"><span>Корпус</span><input name="building" maxlength="80"></label><label class="crm-custom-value-field"><span>Секция</span><input name="section" maxlength="80"></label><label class="crm-custom-value-field"><span>Номер квартиры / объекта</span><input name="unitNumber" required maxlength="80"></label><label class="crm-custom-value-field"><span>Комнат</span><input name="rooms" type="number" min="0" max="99" step="0.5"></label><label class="crm-custom-value-field"><span>Площадь, м²</span><input name="areaSqm" type="number" min="0.01" step="0.01"></label><label class="crm-custom-value-field"><span>Этаж</span><input name="floor" type="number" min="1" step="1"></label><label class="crm-custom-value-field"><span>Этажность</span><input name="floorsTotal" type="number" min="1" step="1"></label><label class="crm-custom-value-field"><span>Цена, ₽</span><input name="price" type="number" min="0" step="1"></label><label class="crm-custom-value-field"><span>Отделка</span><input name="finishing" maxlength="120"></label><label class="crm-custom-value-field"><span>Планировка URL</span><input name="layoutUrl" type="url" placeholder="https://"></label><label class="crm-custom-value-field"><span>Описание</span><textarea name="description" maxlength="3000"></textarea></label><button class="primary-button" type="submit">Добавить объект</button></form>':'';
 const editFields=kind==='developers'
  ?[['name','Название','text'],['legal_name','Юридическое название','text'],['website','Сайт','url'],['phone','Телефон','text'],['email','Email','email'],['description','Описание','textarea']]
  :kind==='projects'
  ?[['developer_id','Застройщик','developer'],['name','Название ЖК','text'],['city','Город','text'],['address','Адрес','text'],['website','Сайт','url'],['description','Описание','textarea']]
  :[['project_id','Жилой комплекс','project'],['building','Корпус','text'],['section','Секция','text'],['unit_number','Номер квартиры / объекта','text'],['rooms','Комнат','number'],['area_sqm','Площадь, м²','number'],['floor','Этаж','number'],['floors_total','Этажность','number'],['price','Цена, ₽','number'],['currency','Валюта','text'],['finishing','Отделка','text'],['layout_url','Планировка URL','url'],['description','Описание','textarea']];
 const statusOptions=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:['available','reserved','sold','off_market'];
 const editControl=([key,label,type])=>{
  const value=selected?.[key]??'';
  if(type==='developer')return '<label class="crm-custom-value-field"><span>'+label+'</span><select name="developerId" required><option value="">Выбрать…</option>'+state.developers.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===value?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>';
  if(type==='project')return '<label class="crm-custom-value-field"><span>'+label+'</span><select name="projectId" required><option value="">Выбрать…</option>'+state.projects.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===value?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>';
  const name=({legal_name:'legalName',unit_number:'unitNumber',area_sqm:'areaSqm',floors_total:'floorsTotal',layout_url:'layoutUrl'})[key]||key;
  if(type==='textarea')return '<label class="crm-custom-value-field"><span>'+label+'</span><textarea name="'+name+'" maxlength="3000">'+esc(String(value))+'</textarea></label>';
  return '<label class="crm-custom-value-field"><span>'+label+'</span><input name="'+name+'" type="'+type+'" value="'+esc(String(value))+'" '+(type==='number'?'step="any"':'')+'></label>';
 };
 const editForm=manager&&selected?'<form class="crm-object-custom-form" data-catalog-update="'+kind+'" data-record-id="'+esc(selected.id)+'"><h3>Редактирование записи</h3>'+editFields.map(editControl).join('')+'<label class="crm-custom-value-field"><span>Статус</span><select name="status">'+statusOptions.map(x=>'<option value="'+x+'" '+(selected.status===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label><button class="primary-button" type="submit">Сохранить изменения</button></form>':'';
 const form=developerForm+projectForm+propertyForm;
 const statusFilter='<select data-catalog-status><option value="">Все статусы</option>'+statuses.map(x=>'<option value="'+x+'" '+(state.status===x?'selected':'')+'>'+x+'</option>').join('')+'</select>';
 const projectFilter=kind==='properties'?'<select data-catalog-project><option value="">Все ЖК</option>'+state.projects.map(x=>'<option value="'+esc(x.id)+'" '+(state.projectId===x.id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select>':'';
 const pageNumber=Math.floor(state.offset/state.limit)+1,pageCount=Math.max(1,Math.ceil(state.total/state.limit));
 const pagination='<div class="crm-catalog-pagination"><span>Страница '+pageNumber+' из '+pageCount+' · '+state.total+' записей</span><button type="button" class="outline-button" data-catalog-page="-1" '+(state.offset===0||state.loading?'disabled':'')+'>Назад</button><button type="button" class="outline-button" data-catalog-page="1" '+(state.offset+state.limit>=state.total||state.loading?'disabled':'')+'>Далее</button></div>';
 return '<section class="crm-object-browser"><aside class="crm-panel crm-object-list"><div class="crm-panel-heading"><h2>Каталог недвижимости</h2><span>'+state.total+'</span></div><nav class="crm-object-switch">'+tabs+'</nav><div class="crm-view-toolbar"><input data-catalog-search type="search" placeholder="Поиск по каталогу" value="'+esc(state.query)+'">'+statusFilter+projectFilter+'<button type="button" class="outline-button" data-catalog-refresh>Обновить</button></div>'+(state.loading?'<p>Загрузка…</p>':state.error?'<p class="crm-error">'+esc(state.error)+'</p>':rows||'<p class="crm-hint">Записей пока нет.</p>')+pagination+'</aside><section class="crm-panel crm-object-detail">'+(selected?'<p class="eyebrow">КАРТОЧКА КАТАЛОГА</p><h2>'+esc(label(selected))+'</h2>'+details:'<p class="crm-hint">Выберите запись слева.</p>')+editForm+form+'</section></section>';
}
const CRM_OBJECT_LABELS = Object.freeze({contacts:'Контакты',tasks:'Задачи',deals:'Сделки',interactions:'Взаимодействия'});
const KEY_OS_RECORD_PAGE_LAYOUTS = Object.freeze({
  contacts:[{key:'overview',label:'Обзор',widgets:[{key:'summary',roles:['manager','agent']},{key:'custom_fields',roles:['manager']}]},{key:'management',label:'Редактирование',widgets:[{key:'standard_edit',roles:['manager']},{key:'custom_edit',roles:['manager']}]},{key:'relationships',label:'Связи',widgets:[{key:'relations',roles:['manager','agent']},{key:'contact_leads',roles:['manager','agent']}]}],
  tasks:[{key:'overview',label:'Обзор',widgets:[{key:'summary',roles:['manager','agent']},{key:'custom_fields',roles:['manager']}]},{key:'management',label:'Редактирование',widgets:[{key:'standard_edit',roles:['manager']},{key:'custom_edit',roles:['manager']}]},{key:'relationships',label:'Связи',widgets:[{key:'relations',roles:['manager','agent']},{key:'linked_contact',roles:['manager','agent']},{key:'linked_lead',roles:['manager','agent']}]}],
  deals:[{key:'overview',label:'Обзор сделки',widgets:[{key:'summary',roles:['manager','agent']},{key:'custom_fields',roles:['manager']}]},{key:'process',label:'Процесс сделки',widgets:[{key:'lifecycle',roles:['manager','agent']}]},{key:'relationships',label:'Связи',widgets:[{key:'relations',roles:['manager','agent']},{key:'linked_contact',roles:['manager','agent']},{key:'linked_lead',roles:['manager','agent']}]}],
  interactions:[{key:'overview',label:'Обзор',widgets:[{key:'summary',roles:['manager','agent']},{key:'custom_fields',roles:['manager']}]},{key:'relationships',label:'Связи',widgets:[{key:'relations',roles:['manager','agent']},{key:'linked_contact',roles:['manager','agent']},{key:'linked_lead',roles:['manager','agent']}]}]
});
function cloneKeyOsPageLayout(layout){return JSON.parse(JSON.stringify(layout||{sections:[]}));}
function renderKeyOsPageLayoutEditor(state,objectKey){
  if(!state.pageLayoutEditing||crmState.user?.role!=='manager')return '';
  const draft=state.pageLayoutDraft||{sections:cloneKeyOsPageLayout({sections:KEY_OS_RECORD_PAGE_LAYOUTS[objectKey]||[]}).sections};
  const labels=Object.fromEntries((state.widgetCatalog||[]).map(widget=>[widget.key,widget.label]));
  return '<section class="crm-panel crm-page-layout-editor"><div class="crm-panel-heading"><h3>Конструктор карточки</h3><span>Настройка для '+esc(CRM_OBJECT_LABELS[objectKey]||objectKey)+'</span></div>'+(state.pageLayoutConflict?'<div class="crm-error" role="alert">Конфигурация изменилась на сервере. Черновик сохранён. <button type="button" data-page-layout-action="reload-latest">Загрузить актуальную версию (заменить черновик)</button></div>':'')+'<p class="crm-hint">Перетаскивайте секции и виджеты за маркер. Кнопки со стрелками остаются доступны как альтернатива. Роли управляют отображением; доступ к данным по-прежнему проверяет сервер.</p>'+
    draft.sections.map((section,index)=>'<section class="crm-page-layout-section" draggable="true" data-page-layout-drag="section" data-section="'+index+'"><div class="crm-panel-heading"><strong class="crm-page-layout-drag-handle" data-page-layout-drag-handle title="Перетащить секцию" aria-label="Перетащить секцию">⠿ '+esc(section.label)+'</strong><div><button type="button" data-page-layout-action="up-section" data-section="'+index+'" '+(index===0?'disabled':'')+'>↑</button><button type="button" data-page-layout-action="down-section" data-section="'+index+'" '+(index===draft.sections.length-1?'disabled':'')+'>↓</button><button type="button" data-page-layout-action="remove-section" data-section="'+index+'">Удалить секцию</button></div></div><label>Название секции <input type="text" maxlength="80" data-page-layout-label="'+index+'" value="'+esc(section.label)+'"></label>'+
    section.widgets.map((widget,widgetIndex)=>'<div class="crm-page-layout-widget" draggable="true" data-page-layout-drag="widget" data-section="'+index+'" data-widget="'+widgetIndex+'"><strong class="crm-page-layout-drag-handle" data-page-layout-drag-handle title="Перетащить виджет" aria-label="Перетащить виджет">⠿ '+esc(labels[widget.key]||widget.key)+'</strong><div><button type="button" data-page-layout-action="up-widget" data-section="'+index+'" data-widget="'+widgetIndex+'" '+(widgetIndex===0?'disabled':'')+'>↑</button><button type="button" data-page-layout-action="down-widget" data-section="'+index+'" data-widget="'+widgetIndex+'" '+(widgetIndex===section.widgets.length-1?'disabled':'')+'>↓</button><button type="button" data-page-layout-action="remove-widget" data-section="'+index+'" data-widget="'+widgetIndex+'">Убрать</button></div><div class="crm-page-layout-roles">'+((state.widgetCatalog||[]).find(item=>item.key===widget.key)?.roles||['manager','agent']).map(role=>'<button type="button" data-page-layout-action="toggle-role" data-section="'+index+'" data-widget="'+widgetIndex+'" data-role="'+role+'" aria-pressed="'+widget.roles.includes(role)+'">'+(role==='manager'?'Менеджер':'Агент')+': '+(widget.roles.includes(role)?'виден':'скрыт')+'</button>').join('')+'</div></div>').join('')+
    '<button type="button" data-page-layout-action="add-widget" data-section="'+index+'">Добавить виджет</button></section>').join('')+
    '<div class="crm-page-layout-actions"><button type="button" data-page-layout-action="add-section">Добавить секцию</button><button type="button" data-page-layout-action="reset">Стандартный layout</button><button type="button" data-page-layout-action="cancel">Отмена</button><button type="button" data-page-layout-action="save">Сохранить конфигурацию</button></div></section>';
}
function createKeyOsWidgetRuntime({catalog=[],objectKey,role,states={}}={}){
  const fallback=(KEY_OS_RECORD_PAGE_LAYOUTS[objectKey]||[]).flatMap(section=>section.widgets).map(widget=>({key:widget.key,roles:widget.roles,objectKey}));
  const source=catalog.length?catalog:fallback;
  const definitions=new Map(source.filter(item=>item&&item.objectKey===objectKey).map(item=>[item.key,item]));
  return Object.freeze({
    render(layout,widgetViews,widgetConfigs={}){
      return (layout?.sections||[]).map(section=>{
        const rendered=(section.widgets||[]).filter(instance=>{
          const definition=definitions.get(instance.key);
          return definition&&definition.roles.includes(role)&&instance.roles.includes(role)&&(typeof widgetViews[instance.key]==='string'||typeof widgetViews[instance.key]==='function');
        }).map(instance=>{
          const definition=definitions.get(instance.key),instanceId=instance.instanceId||instance.key,view=widgetViews[instance.key],state=states[instance.key]||{},configState=states['config:'+instanceId]||{},config=configState.draft||widgetConfigs[instanceId]||definition.config?.defaults||{};
          let html='',renderError='';
          try{html=typeof view==='function'?view(config,instance):view;if(typeof html!=='string')html='';}
          catch(error){renderError=error?.message||'Ошибка формирования виджета.';}
          const status=renderError?'error':state.status==='empty'&&config.showEmpty===true&&html.trim()?'ready':(['loading','error','empty','ready'].includes(state.status)?state.status:(html.trim()?'ready':'empty'));
          const message=renderError||state.message||'Не удалось загрузить виджет.';
          const body=status==='loading'?'<p class="crm-hint">Загрузка виджета…</p>':status==='error'?'<p class="crm-error">'+esc(message)+'</p><button type="button" data-widget-action="refresh" data-widget-key="'+esc(instance.key)+'">Повторить</button>':status==='empty'?'<p class="crm-hint">Пока нет данных для отображения.</p>':html;
          const configFields=(definition.config?.fields||[]).map(field=>{const value=config[field.key];if(field.type==='boolean')return '<label class="crm-widget-config-field"><input type="checkbox" data-widget-config-field="'+esc(field.key)+'" '+(value?'checked':'')+'> '+esc(field.label)+'</label>';if(field.type==='multi_enum')return '<fieldset class="crm-widget-config-field"><legend>'+esc(field.label)+'</legend>'+field.options.map(option=>'<label><input type="checkbox" data-widget-config-field="'+esc(field.key)+'" data-widget-config-value="'+esc(option)+'" '+((value||[]).includes(option)?'checked':'')+'> '+esc(option)+'</label>').join('')+'</fieldset>';return '<label class="crm-widget-config-field">'+esc(field.label)+'<select data-widget-config-field="'+esc(field.key)+'">'+field.options.map(option=>'<option value="'+esc(option)+'" '+(String(value)===String(option)?'selected':'')+'>'+esc(option)+'</option>').join('')+'</select></label>';}).join('');
          const configPanel=role==='manager'&&configFields?'<details class="crm-widget-config"><summary>Настроить виджет</summary>'+(configState.status==='conflict'?'<p class="crm-error" role="alert">Настройки изменены другим пользователем. <button type="button" data-widget-action="reload-config" data-widget-key="'+esc(instance.key)+'" data-widget-instance="'+esc(instanceId)+'">Загрузить актуальные настройки</button></p>':'')+configFields+'<button type="button" data-widget-action="save-config" data-widget-key="'+esc(instance.key)+'" data-widget-instance="'+esc(instanceId)+'">Сохранить настройки</button></details>':'';
          return '<article class="crm-record-widget" data-keyos-widget="'+esc(instance.key)+'" data-widget-instance="'+esc(instanceId)+'" data-widget-status="'+status+'">'+body+configPanel+'</article>';
        }).join('');
        return rendered?'<section class="crm-record-page-section crm-record-page-section-'+esc(section.key)+'" data-record-page-section="'+esc(section.key)+'"><h3>'+esc(section.label)+'</h3>'+rendered+'</section>':'';
      }).join('');
    }
  });
}
function renderKeyOsRecordPageLayout(objectKey,role,widgets,persistedLayout=null,widgetCatalog=[],widgetStates={},widgetConfigs={}){
  const layout=Array.isArray(persistedLayout?.sections)&&persistedLayout.sections.length?persistedLayout.sections:(KEY_OS_RECORD_PAGE_LAYOUTS[objectKey]||[{key:'overview',label:'Обзор',widgets:[{key:'summary',roles:['manager','agent']}]}]);
  return createKeyOsWidgetRuntime({catalog:widgetCatalog,objectKey,role,states:widgetStates}).render({sections:layout},widgets,widgetConfigs);
}

const CRM_OBJECT_VIEW_FIELDS = Object.freeze({
  contacts:{columns:['name','phone','email','created_at'],filters:['name','phone','email'],sorts:['name','phone','email','created_at'],groupFields:['name','phone','email'],labels:{name:'Имя',phone:'Телефон',email:'Email',created_at:'Создан'}},
  tasks:{columns:['title','status','priority','due_at','created_at'],filters:['title','status','priority'],sorts:['title','status','priority','due_at','created_at'],groupFields:['title','status','priority','description'],labels:{title:'Задача',status:'Статус',priority:'Приоритет',description:'Описание',due_at:'Срок',created_at:'Создан'}},
  deals:{columns:['booked_at','project_ref','property_ref','booking_agent_id','created_at'],filters:['project_ref','property_ref','booking_agent_id'],sorts:['booked_at','project_ref','property_ref','booking_agent_id','created_at'],groupFields:['project_ref','property_ref','booking_agent_id'],labels:{booked_at:'Дата брони',project_ref:'ЖК',property_ref:'Объект',booking_agent_id:'Агент',created_at:'Создан'}}
});
function applySavedCrmObjectView(viewId, reload = true, {isDefault=false} = {}) {
  const state=crmState.recordBrowser;
  const view=state.views.find(item=>item.id===viewId);
  if(!view || view.objectKey!==state.objectKey) return;
  const definition=view.definition||{};
  state.selectedViewId=view.id;
  state.defaultViewActive=isDefault;
  state.viewMode=['table','kanban','calendar'].includes(definition.view)?definition.view:'table';
  state.columns=Array.isArray(definition.columns)?definition.columns.slice():CRM_OBJECT_VIEW_FIELDS[state.objectKey].columns.slice();
  state.pinnedColumns=Array.isArray(definition.pinnedColumns)?definition.pinnedColumns.filter(key=>state.columns.includes(key)).slice(0,3):[];
  state.columns=[...state.pinnedColumns,...state.columns.filter(key=>!state.pinnedColumns.includes(key))];
  state.filters=Array.isArray(definition.filterGroups?.filters)?definition.filterGroups.filters.slice(0,8):(Array.isArray(definition.filters)?definition.filters.slice(0,8):[]);
  state.filterLogic=(definition.filterGroups?.operator||definition.filterLogic)==='or'?'or':'and';
  state.nestedFilterGroups=Array.isArray(definition.filterGroups?.groups)?JSON.parse(JSON.stringify(definition.filterGroups.groups)):[];
  state.sorts=Array.isArray(definition.sorts)&&definition.sorts.length?definition.sorts.slice(0,3):[{field:CRM_OBJECT_VIEW_FIELDS[state.objectKey].sorts[0],direction:'desc'}];
  const availableGroups=new Set(state.columnCatalog.filter(column=>column.groupable).map(column=>column.key));
  state.groupBy=availableGroups.has(definition.groupBy)?definition.groupBy:(/^custom:[a-z][a-z0-9_]{1,62}$/.test(definition.groupBy||'')&&state.customFields.some(field=>'custom:'+field.key===definition.groupBy)?definition.groupBy:'none');
  if(reload) loadCrmObjectRecords(state.objectKey,{preserveView:true});
  else renderCrmWorkspace();
}
let crmObjectViewSaveSequence=0;
async function saveCrmObjectView(update = false) {
  const state=crmState.recordBrowser, key=state.objectKey, selectedViewIdAtStart=state.selectedViewId;
  if(!CRM_OBJECT_VIEW_FIELDS[key]) return;
  const current=state.views.find(item=>item.id===state.selectedViewId);
  if(update&&!current){toast('Сначала выберите представление.','error');return;}
  const name=window.prompt(update?'Название представления':'Название нового представления',update?current.name:'');
  if(name==null||!name.trim())return;
  let visibility=update?current.visibility:'personal';
  if(crmState.user?.role==='manager'){
    const shared=window.confirm(visibility==='shared'?'Оставить представление общим? Нажми «Отмена», чтобы сделать личным.':'Сделать представление общим для команды?');
    visibility=shared?'shared':'personal';
  }
  const hasNestedGroup=state.nestedFilterGroups.some(group=>group&&(group.filters?.length||group.groups?.length));
  const hasRelatedFilters=state.filters.some(filter=>String(filter.field||'').startsWith('relation:'))||hasNestedGroup;
  const definition={view:state.viewMode||'table',columns:state.columns,pinnedColumns:state.pinnedColumns,filters:hasRelatedFilters?[]:state.filters,filterGroups:hasRelatedFilters?{operator:state.filterLogic,filters:state.filters,groups:JSON.parse(JSON.stringify(state.nestedFilterGroups))}:null,filterLogic:state.filterLogic,sorts:state.sorts,groupBy:state.groupBy};
  const saveSequence=++crmObjectViewSaveSequence;
  const isCurrentSave=()=>saveSequence===crmObjectViewSaveSequence&&crmState.workspaceTab==='objects'&&state.objectKey===key;
  try{
    const response=await crmRequest(update?'/api/crm/saved-views?id='+encodeURIComponent(current.id):'/api/crm/saved-views',{
      method:update?'PATCH':'POST',
      body:update?{name:name.trim().slice(0,60),visibility,definition}:{id:crypto.randomUUID(),name:name.trim().slice(0,60),visibility,objectKey:key,definition}
    });
    if(!isCurrentSave())return;
    state.views=update?state.views.map(item=>item.id===response.item.id?response.item:item):[...state.views,response.item];
    if(state.selectedViewId===selectedViewIdAtStart){
      state.selectedViewId=response.item.id;state.defaultViewActive=false;
      writeCrmObjectUrlState({replace:update});
    }
    toast(update?'Представление обновлено.':'Представление сохранено.');
    renderCrmWorkspace();
  }catch(error){if(isCurrentSave())toast(error.message,'error');}
}
function snapshotCrmObjectWorkspaceState(state){
  return {
    selectedId:state.selectedId||null,selectedViewId:state.selectedViewId||'',defaultViewActive:!!state.defaultViewActive,
    viewMode:state.viewMode,columns:state.columns.slice(),pinnedColumns:state.pinnedColumns.slice(),
    filters:JSON.parse(JSON.stringify(state.filters||[])),filterLogic:state.filterLogic,
    
    sorts:JSON.parse(JSON.stringify(state.sorts||[])),groupBy:state.groupBy,
    collapsedGroups:{...(state.collapsedGroups||{})},calendarMonth:state.calendarMonth
  };
}
function restoreCrmObjectWorkspaceState(state,snapshot){
  if(!snapshot)return;
  state.viewMode=['table','kanban','calendar'].includes(snapshot.viewMode)?snapshot.viewMode:'table';
  state.columns=Array.isArray(snapshot.columns)?snapshot.columns.slice():state.columns;
  state.pinnedColumns=Array.isArray(snapshot.pinnedColumns)?snapshot.pinnedColumns.filter(key=>state.columns.includes(key)).slice(0,3):[];
  state.columns=[...state.pinnedColumns,...state.columns.filter(key=>!state.pinnedColumns.includes(key))];
  state.filters=Array.isArray(snapshot.filters)?JSON.parse(JSON.stringify(snapshot.filters)):[];state.filterLogic=snapshot.filterLogic==='or'?'or':'and';
  state.nestedFilterGroups=Array.isArray(snapshot.nestedFilterGroups)?JSON.parse(JSON.stringify(snapshot.nestedFilterGroups)):(snapshot.nestedFilterGroup?[JSON.parse(JSON.stringify(snapshot.nestedFilterGroup))]:[]);
  state.sorts=Array.isArray(snapshot.sorts)&&snapshot.sorts.length?JSON.parse(JSON.stringify(snapshot.sorts)):[];
  state.groupBy=snapshot.groupBy||'none';state.collapsedGroups={...(snapshot.collapsedGroups||{})};
  state.calendarMonth=snapshot.calendarMonth||state.calendarMonth;
  state.selectedViewId=snapshot.selectedViewId||'';state.defaultViewActive=!!snapshot.defaultViewActive;
}
async function loadCrmObjectRecords(objectKey,{preserveView=false,pushUrl=false}={}) {
  if (!CRM_OBJECT_LABELS[objectKey]) return;
  const state=crmState.recordBrowser,previousObjectKey=state.objectKey,requestedAtEntry=readCrmObjectUrlState();
  const loadSequence=++crmObjectRecordsLoadSequence;
  const isCurrentLoad=()=>loadSequence===crmObjectRecordsLoadSequence&&state.objectKey===objectKey&&crmState.workspaceTab==='objects';
  if(crmState.workspaceTab==='records')crmState.leadWorkspaceCache=snapshotCrmLeadWorkspaceState();
  if(previousObjectKey&&CRM_OBJECT_LABELS[previousObjectKey]&&crmState.workspaceTab==='objects'){
    crmState.recordBrowserCache[previousObjectKey]=snapshotCrmObjectWorkspaceState(state);
  }
  const cachedState=crmState.recordBrowserCache[objectKey]||null;
  const urlTargetsObject=requestedAtEntry.objectKey===objectKey;
  state.objectKey=objectKey;state.loading=true;state.error='';state.items=[];state.total=0;state.selectedId=null;state.detail=null;
  if(CRM_OBJECT_VIEW_FIELDS[objectKey]&&!preserveView){
    if(cachedState&&!urlTargetsObject)restoreCrmObjectWorkspaceState(state,cachedState);
    else{
      state.columns=CRM_OBJECT_VIEW_FIELDS[objectKey].columns.slice();state.pinnedColumns=[];state.filters=[];state.filterLogic='and';state.nestedFilterGroups=[];state.sorts=[{field:CRM_OBJECT_VIEW_FIELDS[objectKey].sorts[0],direction:'desc'}];state.groupBy='none';state.viewMode='table';state.collapsedGroups={};
      state.selectedViewId='';state.defaultViewActive=false;
    }
  }
  state.values=[];state.relationSections=[];state.widgetStates={};state.widgetConfigs={};state.widgetConfigVersions={};state.pageLayout=null;state.pageLayoutVersion=0;state.pageLayoutConflict=false;state.pageLayoutDraft=null;state.pageLayoutEditing=false;state.contactLeads=[];state.bookingProperties=[];state.lifecycleEvents=[];state.lifecycleLoading=false;state.documentItems=[];state.documentItemsLoading=false;state.documentItemsError='';state.documentDetails={};
  renderCrmWorkspace();
  try {
    if(objectKey==='deals'){
      state.bookingProperties=[];crmState.propertyPickers.booking.selected=[];crmState.propertyPickers.booking.query='';crmState.propertyPickers.booking.items=[];crmState.propertyPickers.booking.offset=0;crmState.propertyPickers.booking.total=0;
    }
    if(CRM_OBJECT_VIEW_FIELDS[objectKey]){
      const catalog=await crmRequest('/api/crm/records/'+encodeURIComponent(objectKey)+'/columns');if(!isCurrentLoad())return;state.columnCatalog=Array.isArray(catalog.columns)?catalog.columns:[];
      try{const metadata=await crmRequest('/api/crm/metadata/objects');if(!isCurrentLoad())return;const object=metadata.items?.find(item=>item.key===objectKey||item.objectKey===objectKey||item.object_key===objectKey);state.customFields=(object?.fields||[]).filter(field=>field.active!==false&&!field.system&&field.type!=='relation'&&field.settings?.[crmState.user?.role==='manager'?'managerVisible':'agentVisible']!==false&&field.settings?.[crmState.user?.role==='manager'?'managerVisible':'agentVisible']!=='false');}catch{if(isCurrentLoad())state.customFields=[];}
      const saved=await crmRequest('/api/crm/saved-views?objectKey='+encodeURIComponent(objectKey));if(!isCurrentLoad())return;
      state.views=Array.isArray(saved.items)?saved.items:[];
      state.viewDefaults=await crmRequest('/api/crm/saved-views?defaults=1&objectKey='+encodeURIComponent(objectKey));if(!isCurrentLoad())return;
      const requested=readCrmObjectUrlState();
      if(requested.objectKey===objectKey&&requested.viewId) {
        const requestedView=state.views.find(item=>item.id===requested.viewId&&item.objectKey===objectKey);
        if(requestedView)applySavedCrmObjectView(requestedView.id,false);
        else {
          state.selectedViewId='';state.defaultViewActive=false;
          writeCrmObjectUrlState({replace:true});
          const fallbackId=state.viewDefaults.personalViewId||state.viewDefaults.teamViewId;
          if(fallbackId&&state.views.some(item=>item.id===fallbackId))applySavedCrmObjectView(fallbackId,false,{isDefault:true});
        }
      } else if(cachedState&&!urlTargetsObject&&!cachedState.selectedViewId) {
        // Restore the unsaved in-session view configuration instead of replacing it with a default.
      } else if(cachedState&&!urlTargetsObject&&cachedState.selectedViewId) {
        const cachedView=state.views.find(item=>item.id===cachedState.selectedViewId&&item.objectKey===objectKey);
        if(cachedView)applySavedCrmObjectView(cachedView.id,false,{isDefault:cachedState.defaultViewActive});
        else {
          state.selectedViewId='';state.defaultViewActive=false;
          const fallbackId=state.viewDefaults.personalViewId||state.viewDefaults.teamViewId;
          if(fallbackId&&state.views.some(item=>item.id===fallbackId))applySavedCrmObjectView(fallbackId,false,{isDefault:true});
        }
      } else {
        const defaultId=state.viewDefaults.personalViewId||state.viewDefaults.teamViewId;
        if(defaultId&&state.views.some(item=>item.id===defaultId))applySavedCrmObjectView(defaultId,false,{isDefault:true});
      }
    }
    const params=new URLSearchParams({limit:state.viewMode==='table'?'50':'100'});
    if(state.selectedViewId)params.set('viewId',state.selectedViewId);
    else{
      const hasNestedGroup=state.nestedFilterGroups.some(group=>group&&(group.filters?.length||group.groups?.length));
      const requiresFilterGroups=state.filters.some(filter=>String(filter.field||'').startsWith('relation:'))||hasNestedGroup;
      if(requiresFilterGroups)params.set('filterGroups',JSON.stringify({operator:state.filterLogic,filters:state.filters,groups:state.nestedFilterGroups}));
      else if(state.filters.length)params.set('filters',JSON.stringify(state.filters));
      params.set('filterLogic',state.filterLogic);
      if(state.sorts.length)params.set('sorts',JSON.stringify(state.sorts));
      if(state.groupBy&&state.groupBy!=='none')params.set('groupBy',state.groupBy);
      const customColumns=state.columns.filter(column=>column.startsWith('custom:'));
      if(state.groupBy.startsWith('custom:')&&!customColumns.includes(state.groupBy))customColumns.push(state.groupBy);
      if(customColumns.length)params.set('customColumns',JSON.stringify(customColumns));
      const relatedColumns=state.columns.filter(column=>column.startsWith('relation:'));
      if(state.groupBy.startsWith('relation:')&&!relatedColumns.includes(state.groupBy))relatedColumns.push(state.groupBy);
      if(relatedColumns.length)params.set('relatedColumns',JSON.stringify(relatedColumns));
    }
    const response=await crmRequest('/api/crm/records/'+encodeURIComponent(objectKey)+'?'+params.toString());if(!isCurrentLoad())return;
    state.items=Array.isArray(response.items)?response.items:[];
    state.total=Number(response.total||state.items.length);state.groups=Array.isArray(response.groups)?response.groups:[];
    const requestedRecord=readCrmObjectUrlState();
    const first=state.items[0];
    const selectedRecordId=requestedRecord.objectKey===objectKey?requestedRecord.recordId:(!urlTargetsObject&&cachedState?.selectedId?cachedState.selectedId:'');
    const selectedRecord=selectedRecordId&&state.items.some(item=>item.id===selectedRecordId)?selectedRecordId:first?.id;
    if(selectedRecord)await loadCrmObjectRecord(objectKey,selectedRecord,{pushUrl});
    else if(selectedRecordId) {
      try { await loadCrmObjectRecord(objectKey,selectedRecordId,{pushUrl}); }
      catch { /* Scoped record endpoint controls whether a deep-linked record is visible. */ }
    } else if(pushUrl) writeCrmObjectUrlState();
  }catch(error){if(isCurrentLoad())state.error=error.message;}
  finally{if(isCurrentLoad()){state.loading=false;renderCrmWorkspace();}}
  return {loadSequence,selectedId:state.selectedId};
}
let crmRecordAttachmentsRequestSequence=0;
async function loadCrmRecordAttachments(parentId,{render=true}={}) {
  const attachments=crmState.recordAttachments,requestSequence=++crmRecordAttachmentsRequestSequence,recordLoadSequence=crmObjectRecordLoadSequence;
  const isCurrentLoad=()=>requestSequence===crmRecordAttachmentsRequestSequence&&crmState.recordAttachments===attachments&&attachments.parentId===parentId&&crmState.recordBrowser.objectKey==='deals'&&crmState.recordBrowser.selectedId===parentId&&crmState.workspaceTab==='objects'&&recordLoadSequence===crmObjectRecordLoadSequence;
  attachments.parentId=parentId;attachments.loading=true;attachments.error='';
  if(render)renderCrmWorkspace();
  try{
    const query=new URLSearchParams({parentType:'deal',parentId,limit:'50'});
    const response=await crmRequest('/api/crm/attachments?'+query.toString());
    if(!isCurrentLoad())return;
    attachments.items=Array.isArray(response.items)?response.items:[];
  }catch(error){
    if(isCurrentLoad())attachments.error=error.message;
  }finally{
    if(requestSequence===crmRecordAttachmentsRequestSequence&&crmState.recordAttachments===attachments){
      attachments.loading=false;
      if(render&&crmState.workspaceTab==='objects'&&crmState.recordBrowser.objectKey==='deals'&&crmState.recordBrowser.selectedId===parentId&&recordLoadSequence===crmObjectRecordLoadSequence)renderCrmWorkspace();
    }
  }
}
let crmDealDocumentItemsRequestSequence=0;
async function loadCrmDealDocumentItems(dealId,{render=false}={}) {
  const state=crmState.recordBrowser,requestSequence=++crmDealDocumentItemsRequestSequence,recordLoadSequence=crmObjectRecordLoadSequence;
  const isCurrentLoad=()=>requestSequence===crmDealDocumentItemsRequestSequence&&state.objectKey==='deals'&&state.selectedId===dealId&&crmState.workspaceTab==='objects'&&recordLoadSequence===crmObjectRecordLoadSequence;
  state.documentItemsLoading=true;state.documentItemsError='';
  if(render)renderCrmWorkspace();
  try{
    const response=await crmRequest('/api/crm/deals/'+encodeURIComponent(dealId)+'/document-items');
    if(!isCurrentLoad())return;
    state.documentItems=Array.isArray(response.items)?response.items:[];
  }catch(error){
    if(isCurrentLoad())state.documentItemsError=error.message;
  }finally{
    if(requestSequence===crmDealDocumentItemsRequestSequence&&recordLoadSequence===crmObjectRecordLoadSequence){
      state.documentItemsLoading=false;
      if(render&&crmState.workspaceTab==='objects'&&state.objectKey==='deals'&&state.selectedId===dealId)renderCrmWorkspace();
    }
  }
}
const crmDealDocumentDetailRequestSequences=new Map();
async function loadCrmDealDocumentItemDetail(dealId,itemId) {
  const state=crmState.recordBrowser,requestSequence=(crmDealDocumentDetailRequestSequences.get(itemId)||0)+1;
  crmDealDocumentDetailRequestSequences.set(itemId,requestSequence);
  const recordLoadSequence=crmObjectRecordLoadSequence;
  const isCurrentLoad=()=>crmDealDocumentDetailRequestSequences.get(itemId)===requestSequence&&state.objectKey==='deals'&&state.selectedId===dealId&&crmState.workspaceTab==='objects'&&recordLoadSequence===crmObjectRecordLoadSequence;
  try{
    const detail=await crmRequest('/api/crm/deals/'+encodeURIComponent(dealId)+'/document-items/'+encodeURIComponent(itemId));
    if(!isCurrentLoad())return;
    state.documentDetails={...(state.documentDetails||{}),[itemId]:detail};
    renderCrmWorkspace();
  }catch(error){if(isCurrentLoad())toast(error.message,'error');}
}
async function loadCrmObjectRecord(objectKey, recordId, {forceWidgetSources=[],pushUrl=false}={}) {
  const state=crmState.recordBrowser;
  const loadSequence=++crmObjectRecordLoadSequence;
  const isCurrentLoad=()=>loadSequence===crmObjectRecordLoadSequence&&state.objectKey===objectKey&&state.selectedId===recordId&&crmState.workspaceTab==='objects';
  state.objectKey=objectKey;state.selectedId=recordId;state.detail=null;state.values=[];state.relationSections=[];
  state.documentItems=[];state.documentItemsLoading=false;state.documentItemsError='';state.documentDetails={};
  crmState.recordAttachments={parentId:'',items:[],loading:false,uploading:false,error:''};
  writeCrmObjectUrlState({replace:!pushUrl});
  state.pageLayout=null;state.pageLayoutDraft=null;state.pageLayoutEditing=false;state.contactLeads=[];state.lifecycleEvents=[];
  state.lifecycleLoading=objectKey==='deals';state.error='';
  try{
    const response=await crmRequest('/api/crm/records/'+encodeURIComponent(objectKey)+'/'+encodeURIComponent(recordId));if(!isCurrentLoad())return;
    if(!response?.item||typeof response.item!=='object')throw new Error('Запись не найдена или недоступна.');
    state.detail=response.item;
    if(objectKey==='deals'){await Promise.all([loadCrmRecordAttachments(recordId,{render:false}),loadCrmDealDocumentItems(recordId)]);}else {state.documentItems=[];state.documentItemsError='';state.documentDetails={};crmState.recordAttachments={parentId:'',items:[],loading:false,uploading:false,error:''};}
    if(!isCurrentLoad())return;
    const context={objectKey,recordId,role:crmState.user?.role};
    const [layoutResult,catalogResult]=await Promise.allSettled([
      crmRequest('/api/crm/metadata/objects/'+encodeURIComponent(objectKey)+'/page-layout'),
      crmRequest('/api/crm/metadata/page-widgets?objectKey='+encodeURIComponent(objectKey))
    ]);if(!isCurrentLoad())return;
    state.pageLayout=layoutResult.status==='fulfilled'?layoutResult.value.item?.layout||null:null;state.pageLayoutVersion=layoutResult.status==='fulfilled'?Number(layoutResult.value.item?.version||0):0;state.pageLayoutConflict=false;
    state.widgetCatalog=catalogResult.status==='fulfilled'&&Array.isArray(catalogResult.value.items)?catalogResult.value.items:[];
    state.widgetStates=Object.fromEntries(state.widgetCatalog.map(widget=>[widget.key,{status:['summary','standard_edit','custom_edit'].includes(widget.key)?'ready':'loading'}]));
    const activeLayout=state.pageLayout?.sections||KEY_OS_RECORD_PAGE_LAYOUTS[objectKey]||[];
    const instances=activeLayout.flatMap(section=>section.widgets||[]);
    const configEntries=await Promise.all(instances.map(async instance=>{
      const instanceId=instance.instanceId||instance.key,definition=state.widgetCatalog.find(widget=>widget.key===instance.key);
      try{const result=await crmRequest('/api/crm/metadata/objects/'+encodeURIComponent(objectKey)+'/widgets/'+encodeURIComponent(instance.key)+'/instances/'+encodeURIComponent(instanceId)+'/config');return [instanceId,{config:result.item?.config||definition?.config?.defaults||{},version:Number(result.item?.version||0)}];}
      catch{return [instanceId,{config:definition?.config?.defaults||{},version:0}];}
    }));if(!isCurrentLoad())return;
    state.widgetConfigs=Object.fromEntries(configEntries.map(([id,value])=>[id,value.config]));state.widgetConfigVersions=Object.fromEntries(configEntries.map(([id,value])=>[id,value.version]));
    const sources=['relations','lifecycle','custom_fields','contact_leads'];
    const queryPlan=keyOsWidgetQueryEngine.plan({sections:activeLayout},state.widgetConfigs);
    state.widgetQueryPlan=queryPlan;
    const settled=await Promise.allSettled(sources.map(source=>keyOsWidgetDataSources.load(source,context,{force:forceWidgetSources.includes(source),query:queryPlan[source]})));if(!isCurrentLoad())return;
    const results=settled.map((result,index)=>[sources[index],result.status==='fulfilled'?result.value:{status:'error',data:[],message:result.reason?.message||'Не удалось загрузить источник данных.'}]);
    for(const [source,result] of results){
      const definition=KEY_OS_WIDGET_DATA_SOURCES[source],data=result.data||[];
      if(result.status!=='error')state[definition.stateKey]=data;
      state.widgetStates[source]={status:result.status,...(result.message?{message:result.message}:{})};
    }
    state.lifecycleLoading=false;
    if(state.widgetStates.linked_contact)state.widgetStates.linked_contact={status:state.detail?.contact_id?'ready':'empty'};
    if(state.widgetStates.linked_lead)state.widgetStates.linked_lead={status:state.detail?.lead_id?'ready':'empty'};
    const failed=results.filter(([,result])=>result.status==='error');
    if(failed.length)state.error=failed.map(([source,result])=>source+': '+result.message).join(' · ');
  }catch(error){if(!isCurrentLoad())return;state.error=error.message;state.detail=null;state.lifecycleLoading=false;}
  if(isCurrentLoad())renderCrmWorkspace();
}
async function refreshKeyOsRecordWidget(widgetKey){
  const state=crmState.recordBrowser,objectKey=state.objectKey,recordId=state.selectedId;
  if(!recordId||crmState.workspaceTab!=='objects')return;
  const source=KEY_OS_WIDGET_DATA_SOURCES[widgetKey]?widgetKey:null;
  if(!source){state.widgetStates[widgetKey]={status:'ready'};renderCrmWorkspace();return;}
  if(!state.widgetRefreshSequences)state.widgetRefreshSequences={};
  const sequence=(state.widgetRefreshSequences[widgetKey]||0)+1;state.widgetRefreshSequences[widgetKey]=sequence;
  const isCurrent=()=>crmState.workspaceTab==='objects'&&state.objectKey===objectKey&&state.selectedId===recordId&&state.widgetRefreshSequences[widgetKey]===sequence;
  state.widgetStates[widgetKey]={status:'loading'};renderCrmWorkspace();
  const context={objectKey,recordId,role:crmState.user?.role},query=(state.widgetQueryPlan||{})[source]||{};
  try{
    const result=await keyOsWidgetDataSources.load(source,context,{force:true,query});
    if(!isCurrent())return;
    const definition=KEY_OS_WIDGET_DATA_SOURCES[source];
    if(result.status!=='error')state[definition.stateKey]=result.data||[];
    state.widgetStates[widgetKey]={status:result.status,...(result.message?{message:result.message}:{})};
  }catch(error){
    if(!isCurrent())return;
    state.widgetStates[widgetKey]={status:'error',message:error?.message||'Не удалось обновить виджет.'};
  }
  if(source==='lifecycle')state.lifecycleLoading=false;
  renderCrmWorkspace();
}
let crmRelatedLeadOpenSequence = 0;
async function openCrmRelatedLead(leadId) {
  const requestSequence=++crmRelatedLeadOpenSequence;
  const workspaceAtStart=crmState.workspaceTab,objectKeyAtStart=crmState.recordBrowser.objectKey,recordIdAtStart=crmState.recordBrowser.selectedId,selectedLeadAtStart=crmState.selectedLeadId,recordTabAtStart=crmState.recordTab,leadViewAtStart=crmState.leadView;
  const isCurrentLoad=()=>requestSequence===crmRelatedLeadOpenSequence&&crmState.workspaceTab===workspaceAtStart&&crmState.recordBrowser.objectKey===objectKeyAtStart&&crmState.recordBrowser.selectedId===recordIdAtStart&&crmState.selectedLeadId===selectedLeadAtStart&&crmState.recordTab===recordTabAtStart&&crmState.leadView===leadViewAtStart;
  try {
    if(crmState.workspaceTab==='objects'&&CRM_OBJECT_LABELS[crmState.recordBrowser.objectKey])crmState.recordBrowserCache[crmState.recordBrowser.objectKey]=snapshotCrmObjectWorkspaceState(crmState.recordBrowser);
    const response = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId));
    if(!isCurrentLoad())return;
    const lead = response.item;
    if (!lead) throw new Error('Лид не найден или недоступен.');
    if (!crmState.leads.some(item => item.lead_id === leadId)) crmState.leads.unshift(lead);
    crmState.workspaceTab = 'records';
    crmState.selectedLeadId = leadId;
    crmState.recordTab = 'relations';
    crmState.editingLeadDetails = false;
    crmState.relations = { leadId: null, item: null, loading: false, error: '' };
    writeCrmWorkspaceUrlState();
    renderCrmWorkspace();
    loadCrmRelations();
  } catch(error) { if(isCurrentLoad())toast(error.message,'error'); }
}
let crmRelatedObjectOpenSequence=0;
async function openCrmRelatedObject(objectKey, recordId) {
  if (!recordId) return;
  const openSequence=++crmRelatedObjectOpenSequence;
  if(crmState.workspaceTab==='records')crmState.leadWorkspaceCache=snapshotCrmLeadWorkspaceState();
  if(objectKey==='leads'){openCrmRelatedLead(recordId);return;}
  if (!CRM_OBJECT_LABELS[objectKey]) return;
  crmState.workspaceTab = 'objects';
  const collection=await loadCrmObjectRecords(objectKey);
  if(openSequence!==crmRelatedObjectOpenSequence||!collection||collection.loadSequence!==crmObjectRecordsLoadSequence||crmState.workspaceTab!=='objects'||crmState.recordBrowser.objectKey!==objectKey||crmState.recordBrowser.selectedId!==collection.selectedId)return;
  await loadCrmObjectRecord(objectKey,recordId);
}
function renderCrmDealAttachmentsPanel(selected) {
  const state=crmState.recordAttachments;
  if(state.parentId!==selected.id)return '<section class="crm-related-links"><h3>Файлы сделки</h3><p class="crm-hint">Загружаем вложения…</p></section>';
  const scanLabels={pending:'Ожидает загрузки',quarantined:'В карантине',scanning:'Проверяется',available:'Антивирусная проверка пройдена',rejected:'Отклонён проверкой',deleted:'Удалён'};
  const reviewLabels={not_ready:'Ожидает технической проверки',pending:'Ожидает внутренней проверки',approved:'Проверено внутри агентства',rejected:'Отклонено внутри агентства',changes_requested:'Нужны исправления'};
  const items=state.items.map(item=>'<article class="crm-deal-attachment-item"><div><strong>'+esc(item.original_filename||'Файл без имени')+'</strong><small>'+esc(scanLabels[item.state]||item.state)+' · '+esc(reviewLabels[item.review_status]||'')+'</small>'+(item.review_note?'<p class="crm-hint">Комментарий: '+esc(item.review_note)+'</p>':'')+'<small>Загружен: '+esc(fmtDate(item.created_at,true))+'</small></div>'+(item.state==='available'?'<button type="button" class="outline-button" data-attachment-download="'+esc(item.id)+'">Открыть</button>':'')+'</article>').join('');
  return '<section class="crm-related-links crm-deal-attachments"><h3>Файлы сделки</h3><p class="crm-hint">Загруженные файлы проходят техническую проверку содержимого и ClamAV. Внутренняя проверка комплектности руководителем — отдельная необязательная операция; это не юридическая проверка застройщика.</p>'+
    (state.error?'<p class="crm-error">'+esc(state.error)+'</p>':'')+
    (state.loading?'<p class="crm-hint">Загружаем документы…</p>':items||'<p class="crm-hint">Документов пока нет.</p>')+
    '<form class="crm-object-custom-form crm-deal-attachment-upload" data-deal-attachment-upload data-deal-id="'+esc(selected.id)+'"><label class="crm-custom-value-field"><span>Добавить документ (PDF, DOCX, XLSX, PNG, JPG, TXT; до 50 МБ)</span><input type="file" name="file" accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.txt" required></label><button class="primary-button" type="submit" '+(state.uploading?'disabled':'')+'>'+(state.uploading?'Загружаем…':'Загрузить и проверить безопасность')+'</button></form></section>';
}

function renderCrmDealDocumentRegister(selected) {
  if(!selected)return '';
  const state=crmState.recordBrowser,files=crmState.recordAttachments.parentId===selected.id?crmState.recordAttachments.items.filter(file=>file.state==='available'):[];
  const labels={needed:'Нужно получить',requested:'Запрошен',received:'Получен',handed_off:'Передан застройщику',acknowledged:'Застройщик подтвердил получение'};
  const next={needed:'requested',requested:'received',received:'handed_off',handed_off:'acknowledged'};
  const rows=(state.documentItems||[]).map(item=>{
    const action=next[item.status],actionLabels={requested:'Зафиксировать запрос',received:'Отметить полученным',handed_off:'Отметить передачу застройщику',acknowledged:'Зафиксировать подтверждение'};
    const attached=Number(item.attachment_count)||0,detail=state.documentDetails?.[item.id],eventLabels={created:'Требование добавлено',status_changed:'Статус: '+(labels[detail?.events?.at(-1)?.to_status]||'изменён'),attachment_linked:'Файл привязан'};
    const history=detail?'<div class="crm-deal-document-history">'+(detail.events||[]).map(event=>'<small>'+esc(event.event_type==='created'?'Требование добавлено':event.event_type==='status_changed'?'Статус: '+(labels[event.to_status]||event.to_status):'Файл привязан')+' · '+esc(event.actor_name||'Сотрудник')+' · '+esc(fmtDate(event.created_at,true))+'</small>'+(event.note?'<small>'+esc(event.note)+'</small>':'')).join('')+(detail.attachments||[]).map(file=>'<small>Файл: '+esc(file.original_filename||file.id)+'</small>').join('')+'</div>':'';
    return '<article class="crm-deal-attachment-item"><div><strong>'+esc(item.title)+'</strong><small>'+(item.is_required?'Обязательный':'Необязательный')+' · '+esc(labels[item.status]||item.status)+' · Файлов: '+attached+'</small>'+(item.responsible_employee_name?'<small>Ответственный: '+esc(item.responsible_employee_name)+'</small>':'')+(item.due_at?'<small>Срок: '+esc(fmtDate(item.due_at,true))+'</small>':'')+history+'</div><div class="crm-deal-document-actions">'+(action?'<button type="button" class="outline-button" data-deal-document-transition="'+esc(item.id)+'" data-to-status="'+action+'" data-version="'+item.version+'">'+actionLabels[action]+'</button>':'<span class="crm-hint">Последний этап</span>')+'<button type="button" class="text-button" data-deal-document-history="'+esc(item.id)+'">'+(detail?'Обновить историю':'История')+'</button></div>'+(files.length?'<form class="crm-deal-document-link" data-deal-document-link data-item-id="'+esc(item.id)+'" data-deal-id="'+esc(selected.id)+'"><select name="attachmentId"><option value="">Привязать проверенный файл…</option>'+files.map(file=>'<option value="'+esc(file.id)+'">'+esc(file.original_filename||file.id)+'</option>').join('')+'</select><button type="submit" class="text-button">Привязать</button></form>':'')+'</article>';
  }).join('');
  return '<section class="crm-related-links crm-deal-document-register"><h3>Чек-лист документов</h3><p class="crm-hint">Добавляйте только документы, которые действительно нужны по этой сделке. Статусы отражают действия и подтверждения, внесённые сотрудниками агентства; KEY OS не проверяет юридическую достаточность и не получает подтверждение от застройщика автоматически.</p>'+
    (state.documentItemsError?'<p class="crm-error">'+esc(state.documentItemsError)+'</p>':'')+
    (state.documentItemsLoading?'<p class="crm-hint">Загружаем чек-лист…</p>':rows||'<p class="crm-hint">Требования к документам ещё не добавлены.</p>')+
    '<form class="crm-object-custom-form" data-deal-document-create data-deal-id="'+esc(selected.id)+'"><label class="crm-custom-value-field"><span>Название документа</span><input name="title" maxlength="160" required placeholder="Например, паспорт покупателя"></label><label class="crm-custom-value-field"><span>Обязательность</span><select name="isRequired" required><option value="" selected disabled>Выберите…</option><option value="true">Обязательный</option><option value="false">Необязательный</option></select></label><label class="crm-custom-value-field"><span>Срок (необязательно)</span><input type="date" name="dueAt"></label><button class="primary-button" type="submit">Добавить в чек-лист</button></form></section>';
}
function renderCrmObjectRecordsPanel() {
  const state = crmState.recordBrowser, key = state.objectKey, manager = crmState.user?.role === 'manager';
  const items = state.items || [], selected = state.detail;
  const title = item => item.name || item.title || item.project_ref || item.outcome || item.id;
  const subtitle = item => key === 'contacts' ? (item.phone || item.email || '') : key === 'tasks' ? (item.status || '') : key === 'deals' ? ([item.project_name,item.property_unit_number || item.property_ref || item.project_ref].filter(Boolean).join(' · ')) : (item.channel || '');
  const viewFields=CRM_OBJECT_VIEW_FIELDS[key];
  const objectFieldLabel=field=>state.columnCatalog.find(item=>item.key===field)?.label||(field.startsWith('relation:')&&!field.includes('.')?'Связь: '+field.slice(9):field.startsWith('custom:')?(state.customFields.find(item=>item.key===field.slice(7))?.label||field):viewFields?.labels[field]||field);
  const objectColumns=viewFields?state.columns.filter(column=>state.columnCatalog.some(item=>item.key===column)||viewFields.labels[column]||column.startsWith('custom:')):[];
  const objectValue=(item,column)=>{const value=column.startsWith('custom:')?item.custom_fields?.[column.slice(7)]:column.startsWith('relation:')?item.related_fields?.[column]:item[column];if(value==null||value==='')return '—';const columnType=state.columnCatalog.find(entry=>entry.key===column)?.type;if(columnType==='datetime'||['created_at','due_at','booked_at','received_at','occurred_at'].includes(column))return fmtDate(value,true);if(column==='booking_agent_id')return crmState.agents.find(agent=>agent.id===value)?.display_name||'Назначен';return typeof value==='object'?JSON.stringify(value):String(value);};
  const objectPinnedStyle=(column,header=false)=>{const index=state.pinnedColumns.indexOf(column);return index<0?'':'position:sticky;left:'+(index*180)+'px;z-index:'+(header?5:3)+';background:var(--panel,#fff);min-width:180px;max-width:180px;box-shadow:1px 0 0 var(--border,#e5e7eb);'};
  const objectRow=item=>'<tr>'+objectColumns.map((column,index)=>'<td style="'+objectPinnedStyle(column)+'">'+ (index===0?'<button type="button" class="crm-table-record" data-crm-object-record="'+esc(item.id)+'"><strong>'+esc(objectValue(item,column))+'</strong></button>':esc(objectValue(item,column)))+'</td>').join('')+'</tr>';
  const objectGroupValue=item=>{const value=state.groupBy.startsWith('custom:')?item.custom_fields?.[state.groupBy.slice(7)]:state.groupBy.startsWith('relation:')?item.related_fields?.[state.groupBy]:item[state.groupBy];return value==null||value===''?'Без значения':String(value);};
  const objectRows=viewFields?(state.groupBy==='none'?'<tbody>'+items.map(objectRow).join('')+'</tbody>':(state.groups||[]).map(group=>{const pageItems=items.filter(item=>objectGroupValue(item)===group.key),collapsed=!!state.collapsedGroups[key+':'+group.key];if(!pageItems.length)return '';const label=state.groupBy==='booking_agent_id'?(crmState.agents.find(agent=>agent.id===group.key)?.display_name||group.label):group.label;return '<tbody class="crm-object-group"><tr class="crm-object-group-heading"><td colspan="'+Math.max(1,objectColumns.length)+'"><button type="button" data-crm-object-group-toggle="'+esc(group.key)+'" aria-expanded="'+(!collapsed)+'"><span class="crm-object-group-chevron">'+(collapsed?'›':'⌄')+'</span><strong>'+esc(label)+'</strong><span class="crm-object-group-count">'+group.count+'</span></button></td></tr>'+(collapsed?'':pageItems.map(objectRow).join(''))+'</tbody>';}).join('')):items.map(item=>'<button type="button" class="crm-object-row '+(state.selectedId===item.id?'selected':'')+'" data-crm-object-record="'+esc(item.id)+'"><strong>'+esc(title(item))+'</strong><small>'+esc(subtitle(item)||item.id)+'</small></button>').join('');
  const rows=viewFields?'<div class="crm-table-wrap"><table class="crm-data-table crm-object-reorder-table"><thead><tr>'+objectColumns.map(column=>'<th draggable="true" data-crm-object-column-drag="'+esc(column)+'" style="'+objectPinnedStyle(column,true)+'" title="Перетащите, чтобы изменить порядок">'+esc(objectFieldLabel(column))+(state.pinnedColumns.includes(column)?' · Закреплена':' · ⋮⋮')+'</th>').join('')+'</tr></thead>'+objectRows+'</table></div>':objectRows;
  const taskStatusLabel=status=>({open:'Открыта',completed:'Выполнена',cancelled:'Отменена'}[status]||status||'Без статуса');
  const taskStatusColumns=[{key:'open',label:'Открытые'},{key:'completed',label:'Выполненные'},{key:'cancelled',label:'Отменённые'}];
  const taskKanban=()=>'<div class="crm-task-kanban">'+taskStatusColumns.map(column=>{const cards=items.filter(item=>(item.status||'open')===column.key);return '<section class="crm-task-kanban-column" data-task-kanban-drop="'+column.key+'"><header><strong>'+column.label+'</strong><span>'+cards.length+'</span></header><div class="crm-task-kanban-cards">'+(cards.length?cards.map(task=>'<article class="crm-task-kanban-card" draggable="'+(column.key==='open'&&crmState.user?.role==='agent')+'" data-task-kanban-drag="'+esc(task.id)+'"><button type="button" class="crm-task-kanban-open" data-crm-object-record="'+esc(task.id)+'"><strong>'+esc(task.title||'Без названия')+'</strong></button><p>'+esc(task.description||'')+'</p><small>'+esc(task.priority||'normal')+' · '+esc(task.due_at?fmtDate(task.due_at,true):'Без срока')+'</small>'+(column.key==='open'&&crmState.user?.role==='agent'?'<div><button type="button" class="outline-button" data-task-board-status="completed" data-task-id="'+esc(task.id)+'">Выполнено</button><button type="button" class="text-button" data-task-board-status="cancelled" data-task-id="'+esc(task.id)+'">Отменить</button></div>':'')+'</article>').join(''):'<p class="crm-hint">Нет задач</p>')+'</div></section>';}).join('')+'</div>'+(state.total>items.length?'<p class="crm-hint">Показаны первые '+items.length+' задач из '+state.total+'. Увеличьте фильтрацию для работы с большим объёмом.</p>':'');
  const taskCalendar=()=>{const [year,month]=((state.calendarMonth||new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0')).split('-').map(Number)),first=new Date(year,month-1,1),start=new Date(year,month-1,1-((first.getDay()+6)%7)),days=Array.from({length:42},(_,index)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+index)),monthLabel=first.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});return '<section class="crm-task-calendar"><header><h3>'+esc(monthLabel)+'</h3><div><button type="button" class="outline-button" data-task-calendar-nav="prev">‹</button><button type="button" class="outline-button" data-task-calendar-nav="today">Сегодня</button><button type="button" class="outline-button" data-task-calendar-nav="next">›</button></div></header><div class="crm-task-calendar-grid">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(day=>'<div class="crm-task-calendar-weekday">'+day+'</div>').join('')+days.map(date=>{const keyDate=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0'),tasks=items.filter(task=>task.due_at&&new Date(task.due_at).getFullYear()===date.getFullYear()&&new Date(task.due_at).getMonth()===date.getMonth()&&new Date(task.due_at).getDate()===date.getDate());return '<section class="crm-task-calendar-day '+(date.getMonth()!==month-1?'outside':'')+'"><header><span>'+date.getDate()+'</span><small>'+tasks.length+'</small></header>'+tasks.slice(0,3).map(task=>'<button type="button" data-crm-object-record="'+esc(task.id)+'" title="'+esc(task.title||'')+'">'+esc(task.title||'Без названия')+'</button>').join('')+(tasks.length>3?'<small>+'+(tasks.length-3)+' ещё</small>':'')+'</section>';}).join('')+'</div>'+(state.total>items.length?'<p class="crm-hint">Календарь показывает '+items.length+' загруженных задач из '+state.total+'. Примените фильтр для сужения периода.</p>':'')+'</section>';};
  const objectPresentation=key==='tasks'&&state.viewMode==='kanban'?taskKanban():key==='tasks'&&state.viewMode==='calendar'?taskCalendar():rows;
  const selectedObjectView=state.views.find(view=>view.id===state.selectedViewId);
  const canManageObjectView=!!selectedObjectView&&(selectedObjectView.visibility==='personal'?selectedObjectView.ownerUserId===crmState.user?.id:manager);
  const customViewKeys=state.customFields.map(field=>'custom:'+field.key);
  const objectColumnChoices=state.columnCatalog.length?state.columnCatalog.map(column=>column.key):[...viewFields.columns,...customViewKeys];
  const objectFilterChoices=state.columnCatalog.length?state.columnCatalog.filter(column=>column.filterable||column.filterGroupFilterable).map(column=>column.key):[...viewFields.filters,...customViewKeys];
  const relationExistenceChoices=[...new Set(state.columnCatalog.filter(column=>column.kind==='relation').map(column=>String(column.key).split('.')[0]).filter(Boolean))];
  const objectFilterFieldChoices=[...objectFilterChoices,...relationExistenceChoices];
  const countFilterTree=(group)=>!group?{groups:0,filters:0}:{
    groups:1+(group.groups||[]).reduce((sum,child)=>sum+countFilterTree(child).groups,0),
    filters:(group.filters||[]).length+(group.groups||[]).reduce((sum,child)=>sum+countFilterTree(child).filters,0)
  };
  const countFilterTrees=(groups)=>(groups||[]).reduce((sum,group)=>{const count=countFilterTree(group);return {groups:sum.groups+count.groups,filters:sum.filters+count.filters};},{groups:0,filters:0});
  const renderNestedFilterGroup=(group,path='')=>{
    const counts=countFilterTree(group),depth=path?path.split('.').length:0;
    return '<section class="crm-filter-group-editor" data-crm-filter-group-path="'+esc(path)+'"><div class="crm-filter-builder"><strong>'+(depth>1?'Вложенная группа':'Группа условий')+'</strong><select data-crm-filter-group-logic="'+esc(path)+'" aria-label="Логика группы"><option value="and" '+(group.operator==='and'?'selected':'')+'>Все условия (AND)</option><option value="or" '+(group.operator==='or'?'selected':'')+'>Любое условие (OR)</option></select>'+(path?'<button type="button" class="text-button" data-crm-filter-group-move="'+esc(path)+'" data-direction="-1" '+(Number(path.split('.').at(-1))===0?'disabled':'')+'>↑ Выше</button><button type="button" class="text-button" data-crm-filter-group-move="'+esc(path)+'" data-direction="1">↓ Ниже</button><button type="button" class="text-button" data-crm-filter-group-remove-path="'+esc(path)+'">Удалить группу</button>':'<button type="button" class="text-button" data-crm-filter-group-remove-path="">Удалить группу</button>')+'</div><div class="crm-filter-builder"><select data-crm-filter-group-field>'+objectFilterFieldChoices.map(field=>'<option value="'+esc(field)+'">'+esc(objectFieldLabel(field))+'</option>').join('')+'</select><select data-crm-filter-group-op><option value="contains">Содержит</option><option value="eq">Равно</option><option value="empty">Пусто</option><option value="not_empty">Не пусто</option><option value="has_related">Есть связь</option><option value="not_related">Нет связи</option></select><input data-crm-filter-group-value maxlength="120" placeholder="Значение"><button type="button" class="outline-button" data-crm-filter-group-filter-add="'+esc(path)+'" '+(countFilterTrees(state.nestedFilterGroups).filters+state.filters.length>=32?'disabled':'')+'>Добавить условие</button></div>'+(group.filters?.length?'<div class="crm-active-filters">'+group.filters.map((filter,index)=>'<span class="crm-filter-chip"><span>'+esc(objectFieldLabel(filter.field))+' · '+esc(filter.op)+(filter.value?' · '+esc(filter.value):'')+'</span><button type="button" data-crm-filter-group-filter-move="'+esc(path)+'" data-filter-index="'+index+'" data-direction="-1" '+(index===0?'disabled':'')+' aria-label="Переместить условие выше">↑</button><button type="button" data-crm-filter-group-filter-move="'+esc(path)+'" data-filter-index="'+index+'" data-direction="1" '+(index===group.filters.length-1?'disabled':'')+' aria-label="Переместить условие ниже">↓</button><button type="button" data-crm-filter-group-filter-remove="'+esc(path)+'" data-filter-index="'+index+'" aria-label="Удалить условие">×</button></span>').join('')+'</div>':'<p class="crm-hint">Добавьте условия в эту группу.</p>')+(group.groups||[]).map((child,index)=>renderNestedFilterGroup(child,path?path+'.'+index:String(index))).join('')+(depth<3&&countFilterTrees(state.nestedFilterGroups).groups<15?'<button type="button" class="outline-button" data-crm-filter-group-child-add="'+esc(path)+'">Добавить вложенную группу</button>':'')+'</section>';
  };
  const objectSortChoices=state.columnCatalog.length?state.columnCatalog.filter(column=>column.sortable).map(column=>column.key):[...viewFields.sorts,...customViewKeys];
  const objectGroupChoices=state.columnCatalog.length?state.columnCatalog.filter(column=>column.groupable).map(column=>column.key):[...viewFields.groupFields,...customViewKeys];
  const objectViewToolbar=viewFields?'<div class="crm-object-view-toolbar"><select id="crmObjectSavedViews" aria-label="Сохранённые представления"><option value="">Представления · '+esc(CRM_OBJECT_LABELS[key])+'</option>'+state.views.map(view=>'<option value="'+esc(view.id)+'" '+(state.selectedViewId===view.id?'selected':'')+'>'+(view.visibility==='shared'?'Команда · ':'Личное · ')+esc(view.name)+'</option>').join('')+'</select><button type="button" class="outline-button" data-crm-object-save-view>Сохранить как новое</button><button type="button" class="text-button" data-crm-object-update-view '+(!canManageObjectView?'disabled':'')+'>Обновить</button>'+(canManageObjectView?'<button type="button" class="text-button danger" data-crm-object-delete-view>Удалить</button>':'')+(state.selectedViewId?'<button type="button" class="text-button" data-crm-object-default="personal">'+(state.viewDefaults.personalViewId===state.selectedViewId?'Личное по умолчанию ✓':'Сделать личным default')+'</button>':'')+(crmState.user?.role==='manager'&&state.selectedViewId&&state.views.find(view=>view.id===state.selectedViewId)?.visibility==='shared'?'<button type="button" class="text-button" data-crm-object-default="team">'+(state.viewDefaults.teamViewId===state.selectedViewId?'Командное по умолчанию ✓':'Сделать командным default')+'</button>':'')+'<select id="crmObjectViewMode" aria-label="Режим представления" '+(key!=='tasks'?'disabled':'')+'><option value="table" '+(state.viewMode==='table'?'selected':'')+'>Таблица</option><option value="kanban" '+(state.viewMode==='kanban'?'selected':'')+'>Kanban</option><option value="calendar" '+(state.viewMode==='calendar'?'selected':'')+'>Календарь</option></select><details class="crm-view-config"><summary>Колонки</summary><div class="crm-view-config-options">'+objectColumnChoices.map(column=>'<div class="crm-column-option"><label><input type="checkbox" data-crm-object-column="'+column+'" '+(state.columns.includes(column)?'checked':'')+'> '+esc(objectFieldLabel(column))+'</label><button type="button" class="crm-pin-column" data-crm-object-pin-column="'+esc(column)+'" aria-pressed="'+state.pinnedColumns.includes(column)+'" '+(!state.columns.includes(column)?'disabled':'')+' title="'+(state.pinnedColumns.includes(column)?'Открепить колонку':'Закрепить слева')+'">'+(state.pinnedColumns.includes(column)?'Закреплена':'Закрепить')+'</button></div>').join('')+'</div><p class="crm-hint">Перетаскивайте заголовки таблицы для изменения порядка. Закрепить слева можно до трёх выбранных колонок.</p></details><div class="crm-filter-builder"><select id="crmObjectFilterField">'+objectFilterFieldChoices.map(field=>'<option value="'+field+'">'+esc(objectFieldLabel(field))+'</option>').join('')+'</select><select id="crmObjectFilterOp"><option value="contains">Содержит</option><option value="eq">Равно</option><option value="empty">Пусто</option><option value="not_empty">Не пусто</option></select><input id="crmObjectFilterValue" maxlength="120" placeholder="Значение"><button type="button" class="outline-button" data-crm-object-filter-add '+(state.filters.length>=8?'disabled':'')+'>Добавить фильтр</button></div>'+state.nestedFilterGroups.map((group,index)=>renderNestedFilterGroup(group,String(index))).join('')+'<button type="button" class="outline-button" data-crm-object-filter-group-add '+(countFilterTrees(state.nestedFilterGroups).groups>=15?'disabled':'')+'>Добавить группу условий</button>'+ '<div class="crm-filter-builder"><label for="crmObjectGroupBy">Группировать по</label><select id="crmObjectGroupBy"><option value="none">Без группировки</option>'+objectGroupChoices.map(field=>'<option value="'+field+'" '+(state.groupBy===field?'selected':'')+'>'+esc(objectFieldLabel(field))+'</option>').join('')+'</select></div><select id="crmObjectFilterLogic" aria-label="Логика фильтров"><option value="and" '+(state.filterLogic==='and'?'selected':'')+'>Все условия (AND)</option><option value="or" '+(state.filterLogic==='or'?'selected':'')+'>Любое условие (OR)</option></select>'+(state.filters.length?'<div class="crm-active-filters">'+state.filters.map((filter,index)=>'<span>'+esc(objectFieldLabel(filter.field))+' · '+esc(filter.op)+(filter.value?' · '+esc(filter.value):'')+' <button type="button" data-crm-object-filter-remove="'+index+'">×</button></span>').join('')+'</div>':'')+'<div class="crm-filter-builder"><select id="crmObjectSortField">'+objectSortChoices.map(field=>'<option value="'+field+'">'+esc(objectFieldLabel(field))+'</option>').join('')+'</select><select id="crmObjectSortDirection"><option value="asc">По возрастанию</option><option value="desc" selected>По убыванию</option></select><button type="button" class="outline-button" data-crm-object-sort-add '+(state.sorts.length>=3?'disabled':'')+'>Добавить сортировку</button></div>'+(state.sorts.length?'<div class="crm-active-filters">'+state.sorts.map((sort,index)=>'<span>'+esc(objectFieldLabel(sort.field))+' · '+esc(sort.direction)+' <button type="button" data-crm-object-sort-remove="'+index+'">×</button></span>').join('')+'</div>':'')+'<p class="crm-view-count">Показано '+items.length+' из '+state.total+' записей</p></div>':'';

  const baseFields = selected ? Object.entries(selected).filter(([name,value]) => !['id','created_at','updated_at','created_by','actor_id'].includes(name) && value != null).map(([name,value]) => '<div class="crm-object-detail-field"><span>' + esc(name.replace(/_/g,' ')) + '</span><strong>' + esc(typeof value === 'object' ? JSON.stringify(value) : String(value)) + '</strong></div>').join('') : '';
  const summaryWidget = (config={}) => '<div class="crm-object-detail-grid crm-widget-density-'+(config.density==='compact'?'compact':'comfortable')+'">' + (config.showEmpty&&selected?Object.entries(selected).filter(([name])=>!['id','created_at','updated_at','created_by','actor_id'].includes(name)).map(([name,value])=>'<div class="crm-object-detail-field"><span>'+esc(name.replace(/_/g,' '))+'</span><strong>'+esc(value==null||value===''?'—':typeof value==='object'?JSON.stringify(value):String(value))+'</strong></div>').join(''):baseFields) + '</div>';
  const standardEditForm = manager && selected && ['contacts','tasks'].includes(key) ? '<form class="crm-object-custom-form" data-record-standard-save="' + esc(key) + '" data-record-id="' + esc(selected.id) + '">' +
    (key === 'contacts'
      ? '<label class="crm-custom-value-field"><span>Имя</span><input name="name" required maxlength="120" value="' + esc(selected.name || '') + '"></label><label class="crm-custom-value-field"><span>Телефон</span><input name="phone" maxlength="40" value="' + esc(selected.phone || '') + '"></label><label class="crm-custom-value-field"><span>Email</span><input name="email" type="email" maxlength="160" value="' + esc(selected.email || '') + '"></label>'
      : '<label class="crm-custom-value-field"><span>Название задачи</span><input name="title" required maxlength="200" value="' + esc(selected.title || '') + '"></label><label class="crm-custom-value-field"><span>Описание</span><textarea name="description" maxlength="2000">' + esc(selected.description || '') + '</textarea></label><label class="crm-custom-value-field"><span>Срок</span><input name="dueAt" type="datetime-local" value="' + esc(selected.due_at ? new Date(selected.due_at).toISOString().slice(0,16) : '') + '"></label><label class="crm-custom-value-field"><span>Приоритет</span><select name="priority">' + ['low','normal','high','urgent'].map(value => '<option value="' + value + '" ' + ((selected.priority || 'normal') === value ? 'selected' : '') + '>' + value + '</option>').join('') + '</select></label>') +
    '<button class="primary-button" type="submit">Сохранить стандартные поля</button></form>' : '';
  const createInteractionForm = !manager && key === 'interactions' ? '<form class="crm-object-custom-form" data-record-create-interaction><h3>Новое взаимодействие и следующая задача</h3><label class="crm-custom-value-field"><span>Лид</span><select name="leadId" required>' + crmState.leads.map(lead => '<option value="' + esc(lead.lead_id) + '">' + esc(lead.contact_name || lead.interest || lead.lead_id) + '</option>').join('') + '</select></label><label class="crm-custom-value-field"><span>Канал</span><select name="channel"><option value="phone">Телефон</option><option value="messenger">Мессенджер</option><option value="email">Email</option><option value="meeting">Встреча</option><option value="other">Другое</option></select></label><label class="crm-custom-value-field"><span>Направление</span><select name="direction"><option value="outbound">Исходящее</option><option value="inbound">Входящее</option><option value="internal">Внутреннее</option></select></label><label class="crm-custom-value-field"><span>Результат</span><input name="outcome" maxlength="200"></label><label class="crm-custom-value-field"><span>Заметки</span><textarea name="notes" maxlength="5000"></textarea></label><label class="crm-custom-value-field"><span>Дата взаимодействия</span><input name="occurredAt" type="datetime-local" required></label><h4>Следующая задача</h4><label class="crm-custom-value-field"><span>Название</span><input name="taskTitle" required maxlength="200"></label><label class="crm-custom-value-field"><span>Описание</span><textarea name="taskDescription" maxlength="2000"></textarea></label><label class="crm-custom-value-field"><span>Срок</span><input name="dueAt" type="datetime-local" required></label><label class="crm-custom-value-field"><span>Приоритет</span><select name="priority"><option value="normal">Обычный</option><option value="low">Низкий</option><option value="high">Высокий</option><option value="urgent">Срочный</option></select></label><button class="primary-button" type="submit">Записать взаимодействие</button></form>' : '';
  const bookingPropertyPicker = renderPropertyPicker('booking',{name:'propertyId',placeholder:'Найти квартиру, по которой застройщик подтвердил бронирование'});
  const createDealForm = manager && key === 'deals' ? '<form class="crm-object-custom-form" data-record-create-deal><h3>Зафиксировать подтверждённое застройщиком бронирование</h3><label class="crm-custom-value-field"><span>Лид</span><select name="leadId" required>' + crmState.leads.filter(lead => lead.responsible_user_id).map(lead => '<option value="' + esc(lead.lead_id) + '" data-booking-agent="' + esc(lead.responsible_user_id) + '">' + esc(lead.contact_name || lead.interest || lead.lead_id) + '</option>').join('') + '</select></label><label class="crm-custom-value-field"><span>Дата подтверждения застройщиком</span><input name="bookedAt" type="datetime-local" required></label><div class="crm-custom-value-field"><span>Объект из каталога</span>'+bookingPropertyPicker+'</div><label class="crm-custom-value-field"><span>Проект / ЖК (текст для старых записей)</span><input name="projectRef" maxlength="200"></label><label class="crm-custom-value-field"><span>Объект / квартира (текст для старых записей)</span><input name="propertyRef" maxlength="200"></label><button class="primary-button" type="submit">Сохранить подтверждение застройщика</button><p class="crm-hint">KEY OS не бронирует квартиру и не меняет её статус в каталоге. Сохраняйте здесь только бронирование, которое уже подтвердил застройщик. Статус квартиры в каталоге носит справочный характер. Текстовые поля оставлены для совместимости.</p></form>' : '';
  const metadataFields = crmState.metadata.objects.find(object => object.key === key)?.fields.filter(field => !field.system && field.settings?.managerVisible !== false) || [];
  const customForm = manager && selected && metadataFields.length ? '<form class="crm-object-custom-form" data-record-custom-save="' + esc(key) + '" data-record-id="' + esc(selected.id) + '">' + groupCustomFields(metadataFields).map(group => '<fieldset class="crm-custom-field-section"><legend>' + esc(group.section) + '</legend>' + group.fields.map(field => {
    const value = state.values.find(item => item.key === field.key)?.value, raw = value == null ? '' : (typeof value === 'object' ? JSON.stringify(value) : String(value));
    let input = '<input name="' + esc(field.key) + '" value="' + esc(raw) + '">';
    if (field.type === 'long_text') input = '<textarea name="' + esc(field.key) + '">' + esc(raw) + '</textarea>';
    if (field.type === 'number' || field.type === 'currency') input = '<input type="number" step="any" name="' + esc(field.key) + '" value="' + esc(raw) + '">';
    if (field.type === 'date') input = '<input type="date" name="' + esc(field.key) + '" value="' + esc(raw) + '">';
    if (field.type === 'datetime') input = '<input type="datetime-local" name="' + esc(field.key) + '" value="' + esc(raw) + '">';
    if (field.type === 'boolean') input = '<select name="' + esc(field.key) + '"><option value="">—</option><option value="true" ' + (value === true ? 'selected' : '') + '>Да</option><option value="false" ' + (value === false ? 'selected' : '') + '>Нет</option></select>';
    if (field.type === 'select') input = '<select name="' + esc(field.key) + '"><option value="">—</option>' + (field.options || []).map(option => '<option value="' + esc(option.value) + '" ' + (value === option.value ? 'selected' : '') + '>' + esc(option.label) + '</option>').join('') + '</select>';
    if (field.nullable === false || field.settings?.required === true) input = input.replace('<input ','<input required ').replace('<textarea ','<textarea required ').replace('<select ','<select required ');
    return '<label class="crm-custom-value-field"><span>' + esc(field.label) + '</span>' + input + '</label>';
  }).join('') + '</fieldset>').join('') + '<button class="primary-button" type="submit">Сохранить поля</button></form>' : '';
  const contactLeadLinks = (config={}) => key === 'contacts' && selected ? '<section class="crm-related-links"><h3>Лиды контакта · '+Math.min(state.contactLeads.length,Number(config.limit)||10)+'</h3>' + (state.contactLeads.length ? state.contactLeads.slice(0,Number(config.limit)||10).map(lead => '<button type="button" class="crm-related-link" data-crm-related-lead="' + esc(lead.lead_id) + '"><strong>' + esc(lead.interest || lead.property || 'Запрос клиента') + '</strong>'+(config.showDetails===false?'':'<span>' + esc(crmStatusLabel(lead.status)) + ' · ' + esc(fmtDate(lead.received_at)) + '</span>')+'</button>').join('') : '<p class="crm-hint">У контакта пока нет доступных лидов.</p>') + '</section>' : '';
  const lifecycleLabels = {booking_confirmed:'Бронь подтверждена',documents_preparation:'Подготовка документов',documents_requested:'Документы запрошены',documents_received:'Документы получены',documents_handed_to_developer:'Документы переданы застройщику',mortgage_approval:'Одобрение ипотеки',contract_preparation:'Застройщик оформляет договор',contract_signed:'Договор подписан',registration:'Регистрация',completed:'Сделка завершена',cancelled:'Сделка закрыта без результата'};
  const lifecycleNext = {booking_confirmed:['documents_requested','documents_preparation'],documents_preparation:['documents_requested'],documents_requested:['documents_received'],documents_received:['mortgage_approval','documents_handed_to_developer'],mortgage_approval:['documents_handed_to_developer'],documents_handed_to_developer:['contract_preparation'],contract_preparation:['contract_signed'],contract_signed:['registration'],registration:['completed'],completed:[],cancelled:[]};
  const lifecycleCurrent = state.lifecycleEvents[state.lifecycleEvents.length-1]?.to_status || 'booking_confirmed';
  const availableDealAttachments = selected && crmState.recordAttachments.parentId===selected.id ? crmState.recordAttachments.items.filter(item=>item.state==='available') : [];
  const lifecycleChoices = [...(lifecycleNext[lifecycleCurrent] || []).filter(value=>value!=='contract_signed'), ...(manager&&lifecycleCurrent==='contract_preparation'?['contract_signed']:[]), ...(!['completed','cancelled'].includes(lifecycleCurrent)?['cancelled']:[])];
  const lifecyclePanel = (config={}) => {
    const period=Number(config.periodDays)||30,cutoff=Date.now()-period*86400000;
    const events=state.lifecycleEvents.filter(item=>!item.created_at||new Date(item.created_at).getTime()>=cutoff);
    const metrics=Array.isArray(config.metrics)?config.metrics:[];
    const history=metrics.includes('stage_changes')
      ? (events.length?events.map(item=>'<div class="crm-object-detail-field"><span>'+esc((lifecycleLabels[item.to_status]||item.to_status)+(item.signed_at?' · подписан: '+fmtDate(item.signed_at,true):'')+' · зафиксировано: '+fmtDate(item.created_at,true))+'</span><strong>'+esc(item.actor_name||'Сотрудник')+(item.note?' — '+esc(item.note):'')+'</strong></div>').join(''):'<p class="crm-hint">За выбранный период переходов нет.</p>')
      : '<p class="crm-hint">История переходов скрыта настройкой показателей.</p>';
    const last=state.lifecycleEvents[state.lifecycleEvents.length-1];
    const duration=last?.created_at?Math.max(0,Math.floor((Date.now()-new Date(last.created_at).getTime())/86400000)):null;
    return key==='deals'&&selected
      ? '<section class="crm-related-links"><h3>Этап сделки · '+esc(lifecycleLabels[lifecycleCurrent]||lifecycleCurrent)+'</h3><p class="crm-hint">Период: '+period+' дней · '+events.length+' переходов</p>'
        +(metrics.includes('time_in_stage')&&duration!==null?'<div class="crm-object-detail-field"><span>В текущем этапе</span><strong>'+duration+' дн.</strong></div>':'')
        +(lifecycleCurrent==='contract_preparation'?'<p class="crm-hint">Отметьте подписание после подтверждения застройщика. Дата подписания обязательна; прикреплять копию договора в KEY OS необязательно. Подтверждение фиксирует коммерческий этап сделки, а не юридическую проверку документа.</p>':'')
        +(metrics.includes('conversion')?'<div class="crm-object-detail-field"><span>Результат сделки</span><strong>'+(['contract_signed','registration','completed'].includes(lifecycleCurrent)?'Выиграна':lifecycleCurrent==='cancelled'?'Не конвертирована':'В процессе')+'</strong></div>':'')
        +(state.lifecycleLoading?'<p class="crm-hint">Загружаем историю…</p>':history)
        +(lifecycleChoices.length?'<form class="crm-object-custom-form" data-deal-lifecycle-form data-deal-id="'+esc(selected.id)+'"><label class="crm-custom-value-field"><span>Следующий этап</span><select name="toStatus">'+lifecycleChoices.map(value=>'<option value="'+value+'">'+esc(lifecycleLabels[value])+'</option>').join('')+'</select></label>'+(lifecycleChoices.includes('contract_signed')?'<label class="crm-custom-value-field"><span>Копия договора (необязательно)</span><select name="evidenceAttachmentId"><option value="">Не прикреплять</option>'+availableDealAttachments.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.original_filename||item.id)+'</option>').join('')+'</select></label><label class="crm-custom-value-field"><span>Фактическая дата подписания</span><input type="datetime-local" name="signedAt" required></label>':'')+'<label class="crm-custom-value-field"><span>Комментарий (необязательно)</span><textarea name="note" maxlength="2000"></textarea></label><button class="primary-button" type="submit">Сохранить этап</button></form>':'<p class="crm-hint">Жизненный цикл завершён.</p>')
        +'</section>'
      : '';
  };
  const relationSections = (config={}) => {const limit=Number(config.limit)||20,sections=state.relationSections.filter(section=>config.showEmpty===true||section.items?.length);return selected?'<section class="crm-related-links crm-record-relations"><h3>Связанные записи</h3>'+(sections.length?sections.map(section=>'<div class="crm-record-relation-section"><h4>'+esc(section.label||section.key)+'</h4>'+(section.items?.length?section.items.slice(0,limit).map(item=>{const relatedTitle=item.name||item.title||item.project_name||item.outcome||item.lead_id||item.id;const relatedSubtitle=[item.phone,item.email,item.status,item.priority].filter(Boolean).join(' · ');return '<button type="button" class="crm-related-link" data-crm-related-object="'+esc(section.relatedObject)+'" data-crm-related-id="'+esc(item.id||item.lead_id)+'"><strong>'+esc(relatedTitle)+'</strong><span>'+esc(relatedSubtitle||CRM_OBJECT_LABELS[section.relatedObject]||section.relatedObject)+'</span></button>';}).join(''):'<p class="crm-hint">Связанных записей пока нет.</p>')+'</div>').join(''):'<p class="crm-hint">'+(config.showEmpty===true?'Для этой записи пока нет настроенных связей.':'Нет непустых связей.')+'</p>'+'</section>':'';};
  const linkedLead = (config={}) => selected?.lead_id ? '<section class="crm-related-links"><h3>Связанный лид</h3><button type="button" class="crm-related-link" data-crm-related-lead="'+esc(selected.lead_id)+'"><strong>Открыть карточку лида</strong>'+(config.showDetails===false?'':'<span>'+esc(selected.lead_id)+'</span>')+'</button></section>' : '';
  const linkedContact = (config={}) => selected?.contact_id && key !== 'contacts' ? '<button type="button" class="crm-related-inline" data-crm-related-object="contacts" data-crm-related-id="'+esc(selected.contact_id)+'">'+(config.showDetails===false?'Контакт':'Открыть контакт · '+esc(selected.contact_id))+'</button>' : '';
  return '<section class="crm-object-browser"><aside class="crm-panel crm-object-list"><div class="crm-panel-heading"><h2>' + esc(CRM_OBJECT_LABELS[key]) + '</h2><span>' + items.length + '</span></div><nav class="crm-object-switch">' + Object.entries(CRM_OBJECT_LABELS).map(([objectKey,label]) => '<button type="button" data-crm-object-tab="' + objectKey + '" class="' + (key === objectKey ? 'active' : '') + '">' + label + '</button>').join('') + '</nav>' + objectViewToolbar + (state.loading ? '<p>Загрузка…</p>' : state.error ? '<p class="crm-error">' + esc(state.error) + '</p>' : objectPresentation || '<p class="crm-hint">Записей в доступной области нет.</p>') + '</aside><section class="crm-panel crm-object-detail">' + (selected ? '<p class="eyebrow">КАРТОЧКА · ' + esc(CRM_OBJECT_LABELS[key]) + '</p><h2>' + esc(title(selected)) + '</h2>'+renderKeyOsRecordPageLayout(key,crmState.user?.role,{summary:summaryWidget,custom_fields:(config={})=>{const fields=state.customFields.map(field=>{const value=state.values.find(item=>(item.key||item.fieldKey||item.field_key)===field.key),empty=value==null||value.value==null||value.value==='';if(empty&&!config.showEmpty)return '';return '<div class="crm-object-detail-field"><span>'+esc(field.label||field.name||field.key)+'</span><strong>'+esc(empty?'—':typeof value.value==='object'?JSON.stringify(value.value):String(value.value))+'</strong></div>';}).join('');const content=config.layout==='list'?fields:groupCustomFields(state.customFields).map(group=>{const groupFields=group.fields.map(field=>{const value=state.values.find(item=>(item.key||item.fieldKey||item.field_key)===field.key),empty=value==null||value.value==null||value.value==='';if(empty&&!config.showEmpty)return '';return '<div class="crm-object-detail-field"><span>'+esc(field.label||field.name||field.key)+'</span><strong>'+esc(empty?'—':typeof value.value==='object'?JSON.stringify(value.value):String(value.value))+'</strong></div>';}).join('');return groupFields?'<section class="crm-custom-record-section"><h4>'+esc(group.section)+'</h4>'+groupFields+'</section>':'';}).join('');return state.values.length||config.showEmpty?'<section class="crm-custom-record-fields crm-custom-fields-layout-'+(config.layout==='list'?'list':'grouped')+'"><h3>Пользовательские поля</h3>'+content+'</section>':'';},standard_edit:standardEditForm,custom_edit:customForm,lifecycle:lifecyclePanel,relations:relationSections,linked_contact:linkedContact,contact_leads:contactLeadLinks,linked_lead:linkedLead},state.pageLayout,state.widgetCatalog,state.widgetStates,state.widgetConfigs) + (key==='deals'&&selected?renderCrmDealAttachmentsPanel(selected)+renderCrmDealDocumentRegister(selected):'') + (manager?'<button type="button" data-page-layout-action="edit">Настроить карточку</button>':'') + renderKeyOsPageLayoutEditor(state,key) + createInteractionForm + createDealForm + '</section></section>';
}
function groupCustomFields(fields) {
  const groups = new Map();
  [...fields].sort((a,b) => Number(a.position || 0) - Number(b.position || 0)).forEach(field => {
    const section = String(field.settings?.section || '').trim() || 'Основное';
    if (!groups.has(section)) groups.set(section, []);
    groups.get(section).push(field);
  });
  return [...groups.entries()].map(([section,items]) => ({section,fields:items}));
}
function customValueForLead(lead, fieldKey) {
  const projected = lead.custom_fields && Object.hasOwn(lead.custom_fields, fieldKey) ? lead.custom_fields[fieldKey] : undefined;
  const item = projected === undefined ? crmState.metadata.recordValues.find(value => value.recordId === lead.lead_id && value.key === fieldKey) : null;
  const value = projected === undefined ? item?.value : projected;
  return value == null ? '' : (typeof value === 'object' ? JSON.stringify(value) : String(value));
}
function visibleCrmLeads() {
  const query = crmState.leadQuery.trim().toLocaleLowerCase('ru');
  const items = crmState.leads.filter(lead => {
    const haystack = [lead.interest, lead.property, lead.contact_name, lead.contact_phone, lead.contact_email, lead.source, lead.status, lead.lead_id].join(' ').toLocaleLowerCase('ru');
    const fieldValue = field => String(lead[field] ?? '').toLocaleLowerCase('ru');
    const filterResults = crmState.leadFilters.map(filter => {
      const value = filter.field.startsWith('custom:') ? customValueForLead(lead,filter.field.slice(7)).toLocaleLowerCase('ru') : fieldValue(filter.field), expected = String(filter.value || '').toLocaleLowerCase('ru');
      if (filter.op === 'empty') return !value.trim();
      if (filter.op === 'not_empty') return !!value.trim();
      if (filter.op === 'eq') return value === expected;
      return value.includes(expected);
    });
    const filtersMatch = crmState.leadFilterLogic === 'or' ? filterResults.some(Boolean) : filterResults.every(Boolean);
    if (crmState.serverViewActive) return !query || haystack.includes(query);
    return (crmState.leadStatus === 'all' || (crmState.leadStatus === 'unassigned' ? !lead.responsible_user_id : lead.status === crmState.leadStatus)) && (!query || haystack.includes(query)) && filtersMatch;
  });
  const sorters = {
    received_desc: (a, b) => new Date(b.received_at || 0) - new Date(a.received_at || 0),
    received_asc: (a, b) => new Date(a.received_at || 0) - new Date(b.received_at || 0),
    name_asc: (a, b) => String(a.contact_name || '').localeCompare(String(b.contact_name || ''), 'ru'),
    name_desc: (a, b) => String(b.contact_name || '').localeCompare(String(a.contact_name || ''), 'ru')
  };
  return crmState.serverViewActive || crmState.leadGroupBy !== 'none' ? items : items.sort(sorters[crmState.leadSort] || sorters.received_desc);
}
function crmStatusLabel(status) {
  return ({ unassigned: 'Не назначен', active: 'В работе', paused: 'Приостановлен', inactive_exchange: 'Биржа', closed: 'Закрыт', completed: 'Завершён', new: 'Новый' })[status] || status || 'Без статуса';
}
function renderCrmLeadAssignmentControl(lead, manager) {
  if (!manager) return '';
  const currentAgentId = lead.responsible_user_id || '';
  const attribute = currentAgentId ? 'data-crm-reassign' : 'data-crm-assign';
  return '<label class="crm-assign-control"><span>' + (currentAgentId ? 'Ответственный' : 'Назначить') +
    '</span><select ' + attribute + '="' + esc(lead.lead_id) + '"' +
    (currentAgentId ? ' data-current-agent="' + esc(currentAgentId) + '"' : '') + '>' +
    (currentAgentId ? '' : '<option value="">Выбрать агента…</option>') +
    crmState.agents.map(item => '<option value="' + esc(item.id) + '" ' +
      (item.id === currentAgentId ? 'selected' : '') + '>' +
      esc(item.display_name || item.email) + '</option>').join('') + '</select></label>';
}
function renderCrmKanban(leads, manager) {
  const statuses = [...new Set([...['unassigned', 'active', 'paused', 'inactive_exchange', 'closed', 'completed'], ...leads.map(item => item.status).filter(Boolean)])];
  return '<div class="crm-kanban">' + statuses.map(status => {
    const items = leads.filter(item => (item.status || '') === status);
    return '<section class="crm-kanban-column"><header><strong>' + esc(crmStatusLabel(status)) + '</strong><span>' + items.length + '</span></header>' +
      (items.length ? items.map(lead => '<article class="crm-kanban-card"><button type="button" data-crm-open="' + esc(lead.lead_id) + '"><strong>' + esc(lead.interest || lead.property || 'Запрос клиента') + '</strong><span>' + esc(lead.contact_name || 'Контакт') + '</span><small>' + esc(lead.source || 'Источник не указан') + ' · ' + esc(fmtDate(lead.received_at)) + '</small></button>' +
        renderCrmLeadAssignmentControl(lead, manager) + '</article>').join('') : '<p class="crm-kanban-empty">Нет записей</p>') + '</section>';
  }).join('') + '</div>';
}
function crmCalendarDateKey(date) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}
function crmCalendarRange(monthValue, view = 'month', selectedDate = null) {
  const [year, month] = monthValue.split('-').map(Number);
  const first = new Date(year, month - 1, 1);
  let start, days;
  if (view === 'month') { start = new Date(year, month - 1, 1 - ((first.getDay() + 6) % 7)); days = 42; }
  else {
    const [dateYear,dateMonth,dateDay] = (selectedDate || crmCalendarDateKey(new Date())).split('-').map(Number);
    start = new Date(dateYear,dateMonth-1,dateDay);
    if (view === 'week') start.setDate(start.getDate()-((start.getDay()+6)%7));
    days = view === 'week' ? 7 : 1;
  }
  const end = new Date(start); end.setDate(start.getDate() + days - 1);
  return { from: crmCalendarDateKey(start), to: crmCalendarDateKey(end), start, days };
}
async function loadCrmCalendar({ append = false } = {}) {
  const state = crmState.calendar;
  const range = crmCalendarRange(state.month, state.view, state.selectedDate);
  if ((append && state.loading) || (append && !state.hasMore)) return;
  if (!append) {
    state.requestSequence += 1;
    state.nextCursor = null; state.hasMore = false; state.truncated = false; state.items = [];
  }
  const sequence = state.requestSequence;
  const cursor = append ? state.nextCursor : null;
  state.from = range.from; state.to = range.to; state.loading = true; state.error = '';
  renderCrmWorkspace();
  try {
    const params = new URLSearchParams({ from: range.from, to: range.to, limit: '100' });
    if (crmState.user?.role === 'manager' && state.assigneeId) params.set('assigneeId', state.assigneeId);
    if (cursor) params.set('cursor', cursor);
    const response = await crmRequest('/api/crm/calendar?' + params.toString());
    if (sequence !== state.requestSequence) return;
    const incoming = Array.isArray(response.items) ? response.items : [];
    if (append) {
      const seen = new Set(state.items.map(item => item.event_type + ':' + item.id));
      state.items = [...state.items, ...incoming.filter(item => !seen.has(item.event_type + ':' + item.id))];
      state.items.sort((a,b) => new Date(a.starts_at || a.due_at).getTime() - new Date(b.starts_at || b.due_at).getTime() ||
        String(a.event_type).localeCompare(String(b.event_type)) || String(a.id).localeCompare(String(b.id)));
    } else state.items = incoming;
    state.nextCursor = response.nextCursor || null;
    state.hasMore = response.hasMore === true && !!state.nextCursor;
    state.truncated = state.hasMore;
  } catch (error) {
    if (sequence === state.requestSequence) state.error = error.message;
  } finally {
    if (sequence === state.requestSequence) { state.loading = false; renderCrmWorkspace(); }
  }
}
function renderCrmCalendar() {
  const state = crmState.calendar, manager = crmState.user?.role === 'manager';
  const [year, month] = state.month.split('-').map(Number);
  const first = new Date(year, month - 1, 1);
  const range = crmCalendarRange(state.month, state.view, state.selectedDate);
  const monthLabel = state.view === 'month' ? new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(first) : state.view === 'week' ? new Intl.DateTimeFormat('ru-RU', { day:'numeric', month:'short' }).format(new Date(range.start)) + ' — ' + new Intl.DateTimeFormat('ru-RU', { day:'numeric', month:'long', year:'numeric' }).format(new Date(range.to+'T12:00:00')) : new Intl.DateTimeFormat('ru-RU', { day:'numeric', month:'long', year:'numeric' }).format(new Date(range.start));
  const enabledTypes = new Set(state.eventTypes);
  const visibleItems = state.items.filter(item => enabledTypes.has(item.event_type));
  const byDay = new Map();
  for (const task of visibleItems) {
    if (!(task.starts_at || task.due_at)) continue;
    const key = crmCalendarDateKey(new Date(task.starts_at || task.due_at));
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(task);
  }
  const days = Array.from({ length: range.days }, (_, index) => {
    const date = new Date(range.start); date.setDate(range.start.getDate() + index);
    const key = crmCalendarDateKey(date), tasks = byDay.get(key) || [];
    const outside = state.view === 'month' && date.getMonth() !== month - 1;
    const visibleEvents = state.view === 'day' ? tasks : tasks.slice(0, 3);
    const events = visibleEvents.map(task => {
      const startsAt = task.starts_at || task.due_at;
      const time = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(new Date(startsAt));
      const eventLabel = ({task:'Задача',interaction:'Взаимодействие',deal:'Бронирование',calendar_event:'Встреча'}[task.event_type] || 'Событие');
      const showingResultLabel = ({held:'Показ состоялся',buyer_no_show:'Клиент не пришёл',other_not_held:'Показ не состоялся'}[task.attendance_result] || '');
      const propertyLabel = Array.isArray(task.properties) ? task.properties.map(property => [property.project_name, property.unit_number, property.building, property.section].filter(Boolean).join(' · ')).join('; ') : '';
      const propertyAvailability = Array.isArray(task.properties) ? task.properties.map(property => property.status) : [];
      const needsAvailabilityReview = task.event_type === 'calendar_event' && task.event_purpose === 'showing' && task.status === 'scheduled' && propertyAvailability.some(status => status !== 'available');
      const availabilityReviewLabel = needsAvailabilityReview
        ? 'Проверьте доступность объекта перед показом: ' + propertyAvailability.map(status => ({ reserved: 'забронирован', sold: 'продан', off_market: 'снят с продажи', available: '' }[status] || 'статус неизвестен')).filter(Boolean).join(', ')
        : '';
      const content = '<time>' + esc(time) + '</time><span class="crm-calendar-event-kind">' + esc(task.event_purpose === 'showing' ? 'Показ недвижимости' : eventLabel) + '</span><span>' + esc(task.title || eventLabel) + '</span>' + (propertyLabel ? '<small>' + esc(propertyLabel) + '</small>' : '') + (availabilityReviewLabel ? '<small class="crm-form-error" role="status">' + esc(availabilityReviewLabel) + '</small>' : '') + (showingResultLabel ? '<small>' + esc(showingResultLabel) + '</small>' : '') + (manager && task.agent_name ? '<small>' + esc(task.agent_name) + '</small>' : '');
      const openAction = task.event_type === 'task' ? ' data-crm-calendar-task="' + esc(task.id) + '"' : task.event_type === 'calendar_event' ? ' data-crm-calendar-edit="' + esc(task.id) + '"' : ' data-crm-open="' + esc(task.lead_id) + '"';
      const mine = task.event_type === 'calendar_event' ? (task.attendees || []).find(person => person.user_id === crmState.user?.id) : null;
      const responseLabel = mine ? ({pending:'Ожидает ответа',accepted:'Участие подтверждено',declined:'Отказ'}[mine.response] || mine.response) : '';
      const responseControls = mine && task.status === 'scheduled'
        ? '<div class="crm-calendar-response"><span>' + esc(responseLabel) + '</span>' +
          (mine.response !== 'accepted' ? '<button type="button" data-calendar-response="accepted" data-event-id="' + esc(task.id) + '">Участвую</button>' : '') +
          (mine.response !== 'declined' ? '<button type="button" data-calendar-response="declined" data-event-id="' + esc(task.id) + '">Не смогу</button>' : '') + '</div>'
        : (mine ? '<small class="crm-calendar-response-state">' + esc(responseLabel) + '</small>' : '');
      const canResolveShowing = manager || (!task.attendance_result && task.responsible_agent_id === crmState.user?.id);
      const canRecordFeedback = task.attendance_result === 'held' && task.responsible_agent_id === crmState.user?.id;
      const feedbackToggle = canRecordFeedback && state.feedbackEventId !== task.id
        ? '<button type="button" data-calendar-feedback-open="' + esc(task.id) + '">Зафиксировать впечатление по объектам</button>' : '';
      const propertyFeedbackHtml = (state.feedbackProperties || []).map(item => {
        const label = [item.project_name, item.unit_number, item.building, item.section].filter(Boolean).join(' · ') || item.property_id;
        const requestId = state.feedbackPropertyRequestIds[item.property_id] || '';
        const versionLabel = item.version ? ' · версия ' + item.version : ' · ещё не оценён';
        const correction = item.feedback_id ? '<label>Причина исправления<textarea name="correctionReason" rows="2" maxlength="1000" placeholder="Почему корректируем прежнюю реакцию?"></textarea></label>' : '';
        const placeholder = item.feedback_id ? '' : '<option value="" disabled selected>Выберите реакцию</option>';
        const reactionNames={interested:'Заинтересован',considering:'Рассматривает',not_interested:'Не заинтересован',wants_another_showing:'Хочет посмотреть ещё'};
        const history=Array.isArray(item.feedback_history)?item.feedback_history:[];
        const historyHtml=history.length?'<details class="crm-feedback-history"><summary>История реакций ('+history.length+')</summary><ol>'+history.map(entry=>'<li><strong>Версия '+esc(entry.version)+' · '+esc(reactionNames[entry.reaction]||entry.reaction)+'</strong><small>'+esc(entry.createdAt?new Date(entry.createdAt).toLocaleString('ru-RU'):'')+'</small>'+(entry.notes?'<p>'+esc(entry.notes)+'</p>':'')+(entry.correctionReason?'<small>Причина исправления: '+esc(entry.correctionReason)+'</small>':'')+'</li>').join('')+'</ol></details>':'';
        return '<fieldset class="crm-showing-property-feedback" data-property-feedback data-property-id="' + esc(item.property_id) + '" data-request-id="' + esc(requestId) + '" data-initial-reaction="' + esc(item.reaction || '') + '" data-initial-notes="' + esc(item.notes || '') + '"><legend>' + esc(label + versionLabel) + '</legend>' + historyHtml + '<label>Реакция покупателя<select name="propertyReaction" required>' + placeholder + '<option value="interested" ' + (item.reaction === 'interested' ? 'selected' : '') + '>Заинтересован</option><option value="considering" ' + (item.reaction === 'considering' ? 'selected' : '') + '>Рассматривает</option><option value="not_interested" ' + (item.reaction === 'not_interested' ? 'selected' : '') + '>Не заинтересован</option><option value="wants_another_showing" ' + (item.reaction === 'wants_another_showing' ? 'selected' : '') + '>Хочет посмотреть ещё</option></select></label><label>Комментарий по объекту<textarea name="propertyNotes" rows="2" maxlength="5000">' + esc(item.notes || '') + '</textarea></label>' + correction + '</fieldset>';
      }).join('');
      const eventSummaryForm = !state.feedbackRecordedEventIds.includes(task.id)
        ? '<strong>Общее впечатление по встрече</strong><label>Реакция<select name="outcome" required><option value="interested">Заинтересован</option><option value="considering">Рассматривает</option><option value="not_interested">Не заинтересован</option><option value="wants_another_showing">Хочет посмотреть другие объекты</option></select></label><label>Направление взаимодействия<select name="direction" required><option value="inbound">Покупатель высказал мнение</option><option value="outbound">Агент дал обратную связь</option><option value="internal">Внутренняя фиксация</option></select></label><label>Общий комментарий по встрече<textarea name="notes" rows="2" maxlength="5000"></textarea></label><label>Когда выполнить следующее действие<input type="datetime-local" name="dueAt" required></label><label>Следующая задача<input name="taskTitle" required maxlength="200" value="Связаться с клиентом по итогам показа"></label>' : '<p class="crm-hint">Общее впечатление и следующая задача по встрече уже сохранены. Ниже можно зафиксировать отдельные реакции по объектам.</p>';
      const feedbackForm = canRecordFeedback && state.feedbackEventId === task.id
        ? (state.feedbackPropertiesLoading ? '<p>Загружаем объекты и ранее записанные реакции…</p>' :
          '<form class="crm-calendar-create crm-showing-feedback-form" data-showing-feedback data-event-id="' + esc(task.id) + '" data-lead-id="' + esc(task.lead_id) + '" data-request-id="' + esc(state.feedbackRequestId || '') + '" data-occurred-at="' + esc(state.feedbackOccurredAt || '') + '">' + eventSummaryForm + '<strong>Реакция по каждому объекту</strong>' + (state.feedbackPropertiesError ? '<p class="crm-form-error" role="alert">' + esc(state.feedbackPropertiesError) + '</p>' : '') + (propertyFeedbackHtml || '<p class="crm-hint">В этом показе не привязаны объекты недвижимости.</p>') + '<p class="crm-form-error" data-showing-feedback-error role="alert"></p><button class="primary-button" type="submit" ' + (state.feedbackPropertiesError ? 'disabled' : '') + '>Сохранить реакции по объектам</button><button type="button" data-calendar-feedback-close="' + esc(task.id) + '">Отмена</button><small class="crm-hint">Реакции по объектам сохраняются отдельно. Общее впечатление и задача встречи остаются отдельной CRM-записью.</small></form>') : '';
      const showingActions = task.event_type === 'calendar_event' && task.event_purpose === 'showing'
        ? (task.status === 'scheduled' && new Date(task.ends_at).getTime() <= Date.now() && canResolveShowing
          ? '<div class="crm-calendar-response"><button type="button" data-calendar-complete-showing="' + esc(task.id) + '">Завершить показ</button></div>' : '') +
          (task.status === 'completed' && new Date(task.ends_at).getTime() <= Date.now() && canResolveShowing
          ? '<div class="crm-calendar-response"><button type="button" data-calendar-attendance="' + esc(task.id) + '">' + (task.attendance_result ? 'Исправить результат показа' : 'Зафиксировать результат показа') + '</button></div>' : '') +
          (task.attendance_result === 'buyer_no_show' && task.responsible_agent_id === crmState.user?.id
          ? '<div class="crm-calendar-response"><button type="button" data-calendar-recontact="' + esc(task.id) + '">Создать задачу повторного контакта</button></div>' : '') + feedbackToggle + feedbackForm
        : '';
      return '<div class="crm-calendar-event-wrap"><button type="button" class="crm-calendar-event crm-calendar-event-' + esc(task.event_type || 'task') + '"' + openAction + ' title="' + esc((task.contact_name ? task.contact_name + ' · ' : '') + (task.title || eventLabel)) + '">' + content + '</button>' + responseControls + showingActions + '</div>';
    }).join('');
    return '<section class="crm-calendar-cell ' + (outside ? 'is-outside' : '') + (key === crmCalendarDateKey(new Date()) ? ' is-today' : '') + '"><header><button type="button" class="crm-calendar-date-open" data-crm-calendar-date="' + key + '" aria-label="Открыть события за ' + key + '">' + date.getDate() + '</button><small>' + tasks.length + '</small></header><div class="crm-calendar-cell-events">' + events + (state.view !== 'day' && tasks.length > 3 ? '<small class="crm-calendar-more">+' + (tasks.length - 3) + ' ещё · откройте день</small>' : '') + '</div></section>';
  }).join('');
  const weekdays = state.view === 'day' ? '' : ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(day => '<div class="crm-calendar-weekday">' + day + '</div>').join('');
  const assigneeFilter = manager ? '<label class="crm-calendar-assignee">Ответственный<select id="crmCalendarAssignee"><option value="">Все сотрудники</option>' + crmState.agents.map(agent => '<option value="' + esc(agent.id) + '" ' + (state.assigneeId === agent.id ? 'selected' : '') + '>' + esc(agent.display_name || agent.email) + '</option>').join('') + '</select></label>' : '';
  const viewSelector = '<label class="crm-calendar-view">Вид<select id="crmCalendarViewMode"><option value="month" '+(state.view==='month'?'selected':'')+'>Месяц</option><option value="week" '+(state.view==='week'?'selected':'')+'>Неделя</option><option value="day" '+(state.view==='day'?'selected':'')+'>День</option></select></label>';
  const eventTypeFilter = '<fieldset class="crm-calendar-types"><legend>Типы событий</legend>' + [{key:'task',label:'Задачи'},{key:'interaction',label:'Взаимодействия'},{key:'deal',label:'Бронирования'},{key:'calendar_event',label:'Встречи'}].map(item => '<label><input type="checkbox" data-crm-calendar-type="' + item.key + '" ' + (enabledTypes.has(item.key) ? 'checked' : '') + '> ' + item.label + '</label>').join('') + '</fieldset>';
  const leadOptions = crmState.leads.map(lead => '<option value="' + esc(lead.id || lead.lead_id) + '">' + esc(lead.contact_name || lead.name || lead.phone || lead.id || lead.lead_id) + '</option>').join('');
  const attendeeOptions = crmState.agents.map(agent => '<option value="' + esc(agent.id) + '">' + esc(agent.display_name || agent.email) + '</option>').join('');
  const propertyPicker = renderPropertyPicker('calendar',{name:'propertyIds',multiple:true,placeholder:'Найти лоты по ЖК, корпусу или номеру квартиры'});
  const createForm = '<form class="crm-calendar-create" data-crm-calendar-create><strong>Новая встреча или показ</strong><label>Заявка<select name="leadId" required><option value="">Выберите заявку</option>' + leadOptions + '</select></label><label>Тип события<select name="eventPurpose"><option value="meeting">Встреча</option><option value="showing">Показ недвижимости</option></select></label><div class="crm-calendar-property-picker"><strong>Квартиры и лоты для показа</strong><p class="crm-hint">Выберите минимум один конкретный лот. Рекомендуется добавить альтернативы из нескольких ЖК — система сгруппирует их по жилым комплексам.</p>'+propertyPicker+'</div>' + (manager ? '<label>Ответственный агент<select name="responsibleAgentId"><option value="">Автоматически по ответственному за заявку</option>' + attendeeOptions + '</select></label>' : '') + '<label>Название<input name="title" maxlength="200" required placeholder="Показ квартиры"></label><div class="crm-calendar-create-times"><label>Начало<input type="datetime-local" name="startsAt" required></label><label>Окончание<input type="datetime-local" name="endsAt" required></label></div><label>Место<input name="location" maxlength="500" placeholder="Адрес или ссылка"></label><label>Описание<textarea name="description" maxlength="4000" rows="2"></textarea></label><label>Участники<select name="attendeeIds" multiple size="3">' + attendeeOptions + '</select></label><button type="submit" class="primary-button">Создать событие</button></form>';
  return '<section class="crm-calendar-panel"><header class="crm-calendar-toolbar"><div><h3>' + esc(monthLabel) + '</h3><p>' + visibleItems.length + ' событий в выбранном периоде' + (state.hasMore ? ' · загружена часть, есть следующие страницы' : ' · все страницы загружены') + '</p></div><div class="crm-calendar-navigation"><button type="button" class="outline-button" data-crm-calendar-nav="prev" aria-label="Предыдущий месяц">‹</button><button type="button" class="outline-button" data-crm-calendar-nav="today">Сегодня</button><button type="button" class="outline-button" data-crm-calendar-nav="next" aria-label="Следующий месяц">›</button></div>' + viewSelector + assigneeFilter + eventTypeFilter + '</header>' + createForm + (state.error ? '<p class="crm-error">' + esc(state.error) + '</p>' : '') + (state.loading ? '<p class="crm-hint">Обновляем календарь…</p>' : '') + '<div class="crm-calendar-grid"><div class="crm-calendar-days '+(state.view==='day'?'crm-calendar-days-day':'')+'">' + weekdays + days + '</div></div>' + (state.hasMore ? '<div class="crm-calendar-pagination"><button type="button" class="outline-button" data-calendar-load-more ' + (state.loading ? 'disabled' : '') + '>Загрузить ещё 100 событий</button></div>' : '') + '</section>';
}
let crmSavedLeadViewsRequestSequence=0;
async function loadSavedLeadViews() {
  const requestSequence=++crmSavedLeadViewsRequestSequence,userId=String(crmState.user?.id||'');
  const isCurrentLoad=()=>requestSequence===crmSavedLeadViewsRequestSequence&&String(crmState.user?.id||'')===userId;
  crmState.savedViewsLoading = true; crmState.savedViewsError = '';
  try {
    const response = await crmRequest('/api/crm/saved-views?objectKey=leads');
    if(!isCurrentLoad())return;
    const defaults=await crmRequest('/api/crm/saved-views?defaults=1&objectKey=leads');
    if(!isCurrentLoad())return;
    crmState.savedLeadViews = Array.isArray(response.items) ? response.items : [];
    crmState.leadViewDefaults = defaults;
  } catch(error) {
    if(!isCurrentLoad())return;
    crmState.savedViewsError = error.message;
    const networkFailure = error instanceof TypeError || /Failed to fetch|NetworkError|Load failed|network/i.test(error.message);
    crmState.error = networkFailure
      ? 'Нет соединения с сервером. Сохранённые представления и текущий контекст сохранены; повторите загрузку после восстановления связи.'
      : 'Не удалось загрузить сохранённые представления: ' + error.message;
  } finally {
    if(isCurrentLoad()){crmState.savedViewsLoading = false;renderCrmWorkspace();}
  }
}
async function saveCurrentLeadView() {
  const name = window.prompt('Название представления');
  if (!name || !name.trim()) return;
  const visibility = crmState.user?.role === 'manager' && document.getElementById('crmViewVisibility')?.value === 'shared' ? 'shared' : 'personal';
  try {
    const response = await crmRequest('/api/crm/saved-views', { method: 'POST', body: {
      id: crypto.randomUUID(), name: name.trim().slice(0, 60), visibility, objectKey: 'leads',
      definition: { view: crmState.leadView, status: crmState.leadStatus, sort: crmState.leadSort, sorts: crmState.leadSorts, filters: crmState.leadFilters, filterLogic: crmState.leadFilterLogic, columns: crmState.leadColumns, pinnedColumns: crmState.leadPinnedColumns, groupBy: crmState.leadGroupBy, calendarView: crmState.calendar.view, calendarEventTypes: crmState.calendar.eventTypes }
    }});
    crmState.savedLeadViews = [...crmState.savedLeadViews.filter(item => item.id !== response.item.id), response.item];
    crmState.selectedSavedViewId = response.item.id;
    crmState.defaultLeadViewActive = false;
    applySavedLeadView(response.item.id);
    writeCrmWorkspaceUrlState();
    toast(visibility === 'shared' ? 'Общее представление сохранено для команды.' : 'Личное представление сохранено.');
    renderCrmWorkspace();
  } catch(error) { toast(error.message, 'error'); }
}
async function editSavedLeadView() {
  const id = crmState.selectedSavedViewId;
  const view = crmState.savedLeadViews.find(item => item.id === id);
  if (!view) { toast('Сначала выберите представление.', 'error'); return; }
  const canEdit = view.visibility === 'shared' ? crmState.user?.role === 'manager' : view.ownerUserId === crmState.user?.id;
  if (!canEdit) { toast('Это общее представление может изменять только руководитель.', 'error'); return; }
  const name = window.prompt('Название представления', view.name);
  if (name == null || !name.trim()) return;
  let visibility = view.visibility;
  if (crmState.user?.role === 'manager') {
    const makeShared = window.confirm(visibility === 'shared'
      ? 'Оставить представление общим? Нажми «Отмена», чтобы сделать его личным.'
      : 'Сделать представление общим для команды?');
    visibility = makeShared ? 'shared' : 'personal';
  }
  try {
    const response = await crmRequest('/api/crm/saved-views?id=' + encodeURIComponent(id), {
      method: 'PATCH', body: { name: name.trim().slice(0,60), visibility,
        definition: { view: crmState.leadView, status: crmState.leadStatus, sort: crmState.leadSort,
          sorts: crmState.leadSorts,
          filters: crmState.leadFilters, filterLogic: crmState.leadFilterLogic, columns: crmState.leadColumns, pinnedColumns: crmState.leadPinnedColumns, groupBy: crmState.leadGroupBy, calendarView: crmState.calendar.view, calendarEventTypes: crmState.calendar.eventTypes } }
    });
    crmState.savedLeadViews = crmState.savedLeadViews.map(item => item.id === id ? response.item : item);
    applySavedLeadView(id, { isDefault: crmState.leadViewDefaults.personalViewId === id || crmState.leadViewDefaults.teamViewId === id });
    toast('Представление обновлено.'); renderCrmWorkspace();
  } catch(error) { toast(error.message, 'error'); }
}
async function duplicateSavedLeadView() {
  const id = crmState.selectedSavedViewId;
  const view = crmState.savedLeadViews.find(item => item.id === id);
  if (!view) { toast('Сначала выберите представление.', 'error'); return; }
  const name = window.prompt('Название копии', view.name + ' — копия');
  if (name == null || !name.trim()) return;
  try {
    const response = await crmRequest('/api/crm/saved-views', { method: 'POST', body: {
      id: crypto.randomUUID(), name: name.trim().slice(0,60), visibility: 'personal', objectKey: 'leads',
      definition: view.definition
    }});
    crmState.savedLeadViews = [...crmState.savedLeadViews, response.item];
    crmState.selectedSavedViewId = response.item.id;
    crmState.defaultLeadViewActive = false;
    applySavedLeadView(response.item.id);
    toast('Личная копия создана.');
  } catch(error) { toast(error.message, 'error'); }
}
async function removeSavedLeadView(id) {
  try {
    await crmRequest('/api/crm/saved-views?id=' + encodeURIComponent(id), { method: 'DELETE' });
    crmState.savedLeadViews = crmState.savedLeadViews.filter(item => item.id !== id);
    crmState.leadViewDefaults = await crmRequest('/api/crm/saved-views?defaults=1&objectKey=leads').catch(() => ({personalViewId:null,teamViewId:null}));
    if (crmState.selectedSavedViewId === id) {
      crmState.selectedSavedViewId = '';
      crmState.serverViewActive = false;
      crmState.defaultLeadViewActive = false;
      restoreCrmWorkspaceUrlState();
      writeCrmWorkspaceUrlState({ replace: true });
      if (crmState.serverViewActive) await loadCrmLeads(crmState.selectedSavedViewId);
      else await loadCrmLeads();
    }
    toast('Представление удалено.'); renderCrmWorkspace();
  } catch(error) { toast(error.message, 'error'); }
}
function snapshotCrmLeadWorkspaceState(){
  return {
    selectedLeadId:crmState.selectedLeadId||null,recordTab:crmState.recordTab||'details',
    leadView:crmState.leadView,leadQuery:crmState.leadQuery,leadStatus:crmState.leadStatus,
    leadSort:crmState.leadSort,leadSorts:JSON.parse(JSON.stringify(crmState.leadSorts||[])),
    leadFilters:JSON.parse(JSON.stringify(crmState.leadFilters||[])),leadFilterLogic:crmState.leadFilterLogic,
    leadColumns:crmState.leadColumns.slice(),leadPinnedColumns:crmState.leadPinnedColumns.slice(),
    leadGroupBy:crmState.leadGroupBy
  };
}
function restoreCrmLeadWorkspaceState(snapshot){
  if(!snapshot)return;
  crmState.leadView=['table','kanban','calendar'].includes(snapshot.leadView)?snapshot.leadView:'table';
  crmState.leadQuery=String(snapshot.leadQuery||'');crmState.leadStatus=snapshot.leadStatus||'all';
  crmState.leadSort=snapshot.leadSort||'received_desc';
  crmState.leadSorts=Array.isArray(snapshot.leadSorts)?JSON.parse(JSON.stringify(snapshot.leadSorts)):[{field:'received',direction:'desc'}];
  crmState.leadFilters=Array.isArray(snapshot.leadFilters)?JSON.parse(JSON.stringify(snapshot.leadFilters)):[];
  crmState.leadFilterLogic=snapshot.leadFilterLogic==='or'?'or':'and';
  crmState.leadColumns=Array.isArray(snapshot.leadColumns)?snapshot.leadColumns.slice():['contact','phone','source','owner','status','received'];
  crmState.leadPinnedColumns=Array.isArray(snapshot.leadPinnedColumns)?snapshot.leadPinnedColumns.filter(key=>crmState.leadColumns.includes(key)).slice(0,3):[];
  crmState.leadColumns=[...crmState.leadPinnedColumns,...crmState.leadColumns.filter(key=>!crmState.leadPinnedColumns.includes(key))];
  crmState.leadGroupBy=snapshot.leadGroupBy||'none';
  crmState.selectedLeadId=snapshot.selectedLeadId||crmState.selectedLeadId||null;
  crmState.recordTab=['actions','timeline','relations','matching'].includes(snapshot.recordTab)?snapshot.recordTab:'details';
  crmState.selectedSavedViewId='';crmState.defaultLeadViewActive=false;crmState.serverViewActive=false;
}
function hasManualCrmLeadWorkspaceState(){
  return !!(crmState.leadQuery||crmState.leadStatus!=='all'||crmState.leadSort!=='received_desc'||crmState.leadFilters.length||crmState.leadGroupBy!=='none'||crmState.leadView!=='table'||JSON.stringify(crmState.leadColumns)!==JSON.stringify(['contact','phone','source','owner','status','received'])||crmState.leadPinnedColumns.length||JSON.stringify(crmState.leadSorts)!==JSON.stringify([{field:'received',direction:'desc'}]));
}
function applySavedLeadView(id, { load = true, isDefault = false } = {}) {
  if(!crmState.serverViewActive&&!crmState.defaultLeadViewActive&&hasManualCrmLeadWorkspaceState())crmState.leadWorkspaceCache=snapshotCrmLeadWorkspaceState();
  const view = crmState.savedLeadViews.find(item => item.id === id);
  if (!view) return;
  crmState.selectedSavedViewId = view.id;
  crmState.defaultLeadViewActive = isDefault;
  const definition = view.definition || view;
  crmState.leadView = definition.view || 'table'; crmState.leadStatus = definition.status || 'all'; crmState.leadSort = definition.sort || 'received_desc'; crmState.leadSorts = Array.isArray(definition.sorts) && definition.sorts.length ? definition.sorts.slice(0,3) : [{ field: crmState.leadSort.startsWith('name_') ? 'contact_name' : 'received', direction: crmState.leadSort.endsWith('_asc') ? 'asc' : 'desc' }]; crmState.leadFilterLogic = definition.filterLogic || 'and'; crmState.leadFilters = Array.isArray(definition.filters) ? definition.filters : []; crmState.leadColumns = Array.isArray(definition.columns) ? definition.columns : ['contact','phone','source','owner','status','received']; crmState.leadPinnedColumns = Array.isArray(definition.pinnedColumns) ? definition.pinnedColumns.filter(column => crmState.leadColumns.includes(column)).slice(0,3) : []; crmState.leadColumns = [...crmState.leadPinnedColumns, ...crmState.leadColumns.filter(column => !crmState.leadPinnedColumns.includes(column))]; crmState.leadGroupBy = definition.groupBy || 'none'; crmState.calendar.view = ['month','week','day'].includes(definition.calendarView) ? definition.calendarView : 'month'; crmState.calendar.eventTypes = Array.isArray(definition.calendarEventTypes) && definition.calendarEventTypes.length ? definition.calendarEventTypes.filter(type => ['task','interaction','deal'].includes(type)) : ['task','interaction','deal']; crmState.leadQuery = '';
  crmState.serverViewActive = true;
  renderCrmWorkspace();
  if (crmState.leadView === 'calendar') loadCrmCalendar();
  if (load) loadCrmLeads(id).catch(error => { crmState.error = error.message; renderCrmWorkspace(); toast(error.message, 'error'); });
}
function snapshotCrmHistoryUiState(){
  const state={
    ownerUserId:crmState.user?.id?String(crmState.user.id):null,
    leadViewContext:{selectedSavedViewId:crmState.selectedSavedViewId||'',defaultLeadViewActive:!!crmState.defaultLeadViewActive,serverViewActive:!!crmState.serverViewActive},
    workspaceTab:crmState.workspaceTab||'records',lead:null,object:null,viewport:{...crmWorkspaceViewportCache},
    analyticsTab:crmState.analyticsTab,catalog:{kind:crmState.catalog.kind,query:crmState.catalog.query,status:crmState.catalog.status,selectedId:crmState.catalog.selectedId},
    finance:{from:crmState.finance.from,to:crmState.finance.to,rangeDays:crmState.finance.rangeDays},
    salesAnalytics:{from:crmState.salesAnalytics.from,to:crmState.salesAnalytics.to,rangeDays:crmState.salesAnalytics.rangeDays},
    marketingAnalytics:{from:crmState.marketingAnalytics.from,to:crmState.marketingAnalytics.to,rangeDays:crmState.marketingAnalytics.rangeDays},
    metadata:{selectedObjectKey:crmState.metadata.selectedObjectKey,selectedObjectRecordId:crmState.metadata.selectedObjectRecordId},
    notificationsOpen:!!crmState.notifications.open
  };
  if(!crmState.serverViewActive&&!crmState.defaultLeadViewActive)state.lead=snapshotCrmLeadWorkspaceState();
  if(CRM_OBJECT_LABELS[crmState.recordBrowser.objectKey])state.object={...snapshotCrmObjectWorkspaceState(crmState.recordBrowser),objectKey:crmState.recordBrowser.objectKey,selectedId:crmState.recordBrowser.selectedId||null};
  return state;
}
function discardCrmHistoryUiStateForOtherUser(){
  const current=window.history.state&&typeof window.history.state==='object'?window.history.state:{};
  window.history.replaceState({...current,crmUiState:null},'',window.location.href);
  invalidateCrmWorkspaceReadRequests('records');
  crmState.workspaceTab='records';crmState.leadWorkspaceCache=null;crmState.selectedLeadId=null;
  crmState.serverViewActive=false;crmState.defaultLeadViewActive=false;crmState.selectedSavedViewId='';
  crmState.leadQuery='';crmState.leadStatus='all';crmState.leadFilters=[];crmState.leadFilterLogic='and';
  crmState.recordBrowserCache={};crmState.recordBrowser.selectedId=null;crmState.recordBrowser.detail=null;
  crmState.recordBrowser.items=[];crmState.recordBrowser.views=[];crmState.recordBrowser.selectedViewId='';
  crmState.recordBrowser.filters=[];crmState.recordBrowser.nestedFilterGroups=[];crmState.recordBrowser.sorts=[{field:'created_at',direction:'desc'}];
  crmState.catalog.query='';crmState.catalog.status='';crmState.catalog.selectedId=null;
  crmState.analyticsTab='sales';crmState.finance.rangeDays=30;crmState.salesAnalytics.rangeDays=30;crmState.marketingAnalytics.rangeDays=30;
  crmState.metadata.selectedObjectRecordId='';crmState.notifications.open=false;
  crmWorkspaceViewportCache=Object.create(null);
}
function restoreCrmHistoryUiState(snapshot){
  if(!snapshot||typeof snapshot!=='object'||!crmState.user?.id||!snapshot.ownerUserId||String(snapshot.ownerUserId)!==String(crmState.user.id))return false;
  if(snapshot.lead){restoreCrmLeadWorkspaceState(snapshot.lead);crmState.leadWorkspaceCache=snapshot.lead;}
  if(snapshot.leadViewContext&&typeof snapshot.leadViewContext==='object'){
    crmState.selectedSavedViewId=typeof snapshot.leadViewContext.selectedSavedViewId==='string'?snapshot.leadViewContext.selectedSavedViewId.slice(0,200):'';
    crmState.defaultLeadViewActive=!!snapshot.leadViewContext.defaultLeadViewActive;
    crmState.serverViewActive=!!snapshot.leadViewContext.serverViewActive;
  }
  if(snapshot.object&&CRM_OBJECT_LABELS[snapshot.object.objectKey]){
    crmState.recordBrowser.objectKey=snapshot.object.objectKey;
    restoreCrmObjectWorkspaceState(crmState.recordBrowser,snapshot.object);
    crmState.recordBrowser.selectedId=snapshot.object.selectedId||null;
    crmState.recordBrowserCache[snapshot.object.objectKey]=snapshot.object;
  }
  if(snapshot.viewport&&typeof snapshot.viewport==='object')crmWorkspaceViewportCache=Object.assign(Object.create(null),snapshot.viewport);
  if(snapshot.catalog&&typeof snapshot.catalog==='object'){
    if(CRM_CATALOG_LABELS[snapshot.catalog.kind])crmState.catalog.kind=snapshot.catalog.kind;
    crmState.catalog.query=String(snapshot.catalog.query||'');crmState.catalog.status=String(snapshot.catalog.status||'');
    crmState.catalog.selectedId=snapshot.catalog.selectedId||null;
  }
  if(['sales','marketing'].includes(snapshot.analyticsTab))crmState.analyticsTab=snapshot.analyticsTab;
  for(const key of ['finance','salesAnalytics','marketingAnalytics']){
    const saved=snapshot[key],target=crmState[key];
    if(saved&&target){target.from=String(saved.from||'');target.to=String(saved.to||'');if(Number.isFinite(saved.rangeDays))target.rangeDays=saved.rangeDays;}
  }
  if(snapshot.metadata&&typeof snapshot.metadata==='object'){
    if(typeof snapshot.metadata.selectedObjectKey==='string')crmState.metadata.selectedObjectKey=snapshot.metadata.selectedObjectKey;
    crmState.metadata.selectedObjectRecordId=snapshot.metadata.selectedObjectRecordId||'';
  }
  crmState.notifications.open=!!snapshot.notificationsOpen;
  if(['records','objects','analytics','finance','metadata','catalog','documents'].includes(snapshot.workspaceTab))crmState.workspaceTab=snapshot.workspaceTab;
  return true;
}
function readCrmSectionUrlState(){
  const params=new URLSearchParams(window.location.search);
  const section=params.get('crmSection')||'';
  const analyticsTab=params.get('crmAnalyticsTab')||'';
  const catalogKind=params.get('crmCatalogKind')||'';
  const catalogQuery=params.get('crmCatalogQuery')||'';
  const catalogRecordId=params.get('crmCatalogRecord')||'';
  const metadataObject=params.get('crmMetadataObject')||'';
  const safeDays=value=>{const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=366?n:null;};
  return {
    section:['analytics','finance','catalog','metadata','documents'].includes(section)?section:'',
    analyticsTab:['sales','marketing'].includes(analyticsTab)?analyticsTab:'',
    catalogKind:CRM_CATALOG_LABELS[catalogKind]?catalogKind:'',
    catalogQuery:catalogQuery.slice(0,200),
    catalogRecordId:/^[0-9a-f-]{36}$/i.test(catalogRecordId)?catalogRecordId:'',
    financeDays:safeDays(params.get('crmFinanceDays')),
    salesDays:safeDays(params.get('crmSalesDays')),
    marketingDays:safeDays(params.get('crmMarketingDays')),
    metadataObject:metadataObject&&/^[a-z][a-z0-9_]{0,63}$/.test(metadataObject)?metadataObject:''
  };
}
function writeCrmSectionUrlState(url,section){
  const params=url.searchParams;
  ['crmSection','crmAnalyticsTab','crmCatalogKind','crmCatalogQuery','crmCatalogRecord','crmFinanceDays','crmSalesDays','crmMarketingDays','crmMetadataObject'].forEach(key=>params.delete(key));
  if(!['analytics','finance','catalog','metadata','documents'].includes(section))return;
  params.set('crmSection',section);
  if(section==='analytics'){
    params.set('crmAnalyticsTab',crmState.analyticsTab);
    params.set('crmSalesDays',String(crmState.salesAnalytics.rangeDays||30));
    params.set('crmMarketingDays',String(crmState.marketingAnalytics.rangeDays||30));
  }
  if(section==='finance')params.set('crmFinanceDays',String(crmState.finance.rangeDays||30));
  if(section==='catalog'){
    params.set('crmCatalogKind',crmState.catalog.kind);
    if(crmState.catalog.query)params.set('crmCatalogQuery',String(crmState.catalog.query).slice(0,200));
    if(crmState.catalog.selectedId)params.set('crmCatalogRecord',String(crmState.catalog.selectedId));
  }
  if(section==='metadata'&&crmState.metadata.selectedObjectKey)params.set('crmMetadataObject',crmState.metadata.selectedObjectKey);
}
function pushCrmCatalogUrlState(){
  const url=new URL(window.location.href);
  ['crmWorkspace','crmEntity','crmSavedView','crmSelectedRecord','crmObject','crmObjectView','crmObjectRecord','crmView','crmRecord','crmRecordTab'].forEach(key=>url.searchParams.delete(key));
  writeCrmSectionUrlState(url,'catalog');
  const current=window.history.state&&typeof window.history.state==='object'?window.history.state:{};
  window.history.pushState({...current,crmUiState:snapshotCrmHistoryUiState()},'',url.pathname+url.search+url.hash);
}
function syncCrmSectionUrlState(){
  const section=crmState.workspaceTab;
  if(!['analytics','finance','catalog','metadata','documents'].includes(section))return;
  const url=new URL(window.location.href);
  writeCrmSectionUrlState(url,section);
  const current=window.history.state&&typeof window.history.state==='object'?window.history.state:{};
  window.history.replaceState({...current,crmUiState:snapshotCrmHistoryUiState()},'',url.pathname+url.search+url.hash);
}
function invalidateCrmWorkspaceReadRequests(nextSection){
  if(crmState.workspaceTab==='records'&&nextSection!=='records'){
    crmLeadListLoadSequence+=1;
    crmTimelineRequestSequence+=1;crmState.timeline.loading=false;
    crmRelationsRequestSequence+=1;crmState.relations.loading=false;
    buyerMatchingRequestSequence+=1;crmState.buyerMatching.loading=false;
    crmState.calendar.requestSequence+=1;crmState.calendar.loading=false;
  }
  if(crmState.workspaceTab==='objects'&&nextSection!=='objects'){
    crmObjectRecordsLoadSequence+=1;
    crmObjectRecordLoadSequence+=1;
  }
  if(crmState.workspaceTab==='catalog'&&nextSection!=='catalog')crmState.catalog.requestSequence+=1;
  if(crmState.workspaceTab==='finance'&&nextSection!=='finance')crmState.finance.requestSequence+=1;
}
function restoreCrmSectionUrlState(){
  const saved=readCrmSectionUrlState();
  if(!saved.section)return false;
  invalidateCrmWorkspaceReadRequests(saved.section);
  crmState.workspaceTab=saved.section;
  if(saved.analyticsTab)crmState.analyticsTab=saved.analyticsTab;
  if(saved.catalogKind)crmState.catalog.kind=saved.catalogKind;
  if(saved.catalogQuery)crmState.catalog.query=saved.catalogQuery;
  if(saved.catalogRecordId)crmState.catalog.selectedId=saved.catalogRecordId;
  if(saved.financeDays)crmState.finance.rangeDays=saved.financeDays;
  if(saved.salesDays)crmState.salesAnalytics.rangeDays=saved.salesDays;
  if(saved.marketingDays)crmState.marketingAnalytics.rangeDays=saved.marketingDays;
  if(saved.metadataObject)crmState.metadata.selectedObjectKey=saved.metadataObject;
  return true;
}
function pushCrmSectionHistoryState(section){
  if(!['analytics','finance','catalog','metadata','records','objects','documents'].includes(section))return;
  invalidateCrmWorkspaceReadRequests(section);
  persistCrmHistoryUiState();
  const url=new URL(window.location.href);
  ['crmWorkspace','crmEntity','crmSavedView','crmSelectedRecord','crmObject','crmObjectView','crmObjectRecord','crmView','crmRecord','crmRecordTab'].forEach(key=>url.searchParams.delete(key));
  writeCrmSectionUrlState(url,section);
  const current=window.history.state&&typeof window.history.state==='object'?window.history.state:{};
  window.history.pushState({...current,crmUiState:snapshotCrmHistoryUiState()},'',url.pathname+url.search+url.hash);
}
function persistCrmHistoryUiState(){
  if(!window.history?.replaceState)return;
  const current=window.history.state&&typeof window.history.state==='object'?window.history.state:{};
  window.history.replaceState({...current,crmUiState:snapshotCrmHistoryUiState()},'',window.location.href);
}
function writeCrmUrlState({workspace='leads',objectKey='',viewId='',recordId='',recordTab='details',replace=false}={}) {
  const url=new URL(window.location.href),params=url.searchParams;
  ['crmWorkspace','crmEntity','crmSavedView','crmSelectedRecord','crmObject','crmObjectView','crmObjectRecord','crmView','crmRecord','crmRecordTab','crmSection','crmAnalyticsTab','crmCatalogKind','crmFinanceDays','crmSalesDays','crmMarketingDays','crmMetadataObject'].forEach(key=>params.delete(key));
  if(workspace==='objects'&&CRM_OBJECT_LABELS[objectKey]){
    params.set('crmWorkspace','objects');params.set('crmEntity',objectKey);
    if(viewId)params.set('crmSavedView',viewId);
    if(recordId)params.set('crmSelectedRecord',recordId);
    // Keep legacy aliases readable by already-shared bookmarks.
    params.set('crmObject',objectKey);
    if(viewId)params.set('crmObjectView',viewId);
    if(recordId)params.set('crmObjectRecord',recordId);
  }else if(workspace==='leads'){
    params.set('crmWorkspace','leads');
    if(viewId)params.set('crmSavedView',viewId);
    if(recordId)params.set('crmSelectedRecord',recordId);
    if(viewId)params.set('crmView',viewId);
    if(recordId)params.set('crmRecord',recordId);
    if(recordId&&['details','actions','timeline','matching','relations'].includes(recordTab))params.set('crmRecordTab',recordTab);
  }
  const next=url.pathname+url.search+url.hash;
  if(replace)window.history.replaceState(window.history.state,'',next);
  else window.history.pushState(window.history.state,'',next);
}
function readCrmUrlState(){
  const params=new URLSearchParams(window.location.search);
  const legacyObject=params.get('crmObject')||'',canonicalObject=params.get('crmEntity')||'';
  const workspace=params.get('crmWorkspace')||(canonicalObject||legacyObject?'objects':params.has('crmView')||params.has('crmRecord')?'leads':'');
  if(workspace==='objects'){
    const objectKey=canonicalObject||legacyObject;
    return {workspace:'objects',objectKey:CRM_OBJECT_LABELS[objectKey]?objectKey:'',viewId:params.get('crmSavedView')||params.get('crmObjectView')||'',recordId:params.get('crmSelectedRecord')||params.get('crmObjectRecord')||'',recordTab:null};
  }
  if(workspace==='leads')return {workspace:'leads',objectKey:'',viewId:params.get('crmSavedView')||params.get('crmView')||'',recordId:params.get('crmSelectedRecord')||params.get('crmRecord')||'',recordTab:['details','actions','timeline','matching','relations'].includes(params.get('crmRecordTab'))?params.get('crmRecordTab'):null};
  return {workspace:'',objectKey:'',viewId:'',recordId:''};
}
function writeCrmWorkspaceUrlState({replace=false}={}){
  writeCrmUrlState({workspace:'leads',viewId:crmState.selectedSavedViewId&&!crmState.defaultLeadViewActive?crmState.selectedSavedViewId:'',recordId:crmState.selectedLeadId||'',recordTab:crmState.recordTab||'details',replace});
}
function readCrmWorkspaceUrlState(){
  const route=readCrmUrlState();
  return {viewId:route.workspace==='leads'?route.viewId:'',recordId:route.workspace==='leads'?route.recordId:''};
}
function writeCrmObjectUrlState({replace=false}={}){
  const state=crmState.recordBrowser;
  if(crmState.workspaceTab==='objects'&&CRM_OBJECT_LABELS[state.objectKey]){
    writeCrmUrlState({workspace:'objects',objectKey:state.objectKey,viewId:state.selectedViewId&&!state.defaultViewActive?state.selectedViewId:'',recordId:state.selectedId||'',replace});
  }else writeCrmUrlState({workspace:'',replace});
}
function readCrmObjectUrlState(){
  const route=readCrmUrlState();
  return {objectKey:route.workspace==='objects'?route.objectKey:'',viewId:route.workspace==='objects'?route.viewId:'',recordId:route.workspace==='objects'?route.recordId:''};
}
function clearCrmObjectViewSelection() {
  crmState.recordBrowser.selectedViewId='';
  crmState.recordBrowser.defaultViewActive=false;
  writeCrmObjectUrlState({replace:true});
}
function restoreCrmWorkspaceUrlState({preserveSession=false}={}) {
  const { viewId, recordId } = readCrmWorkspaceUrlState();
  const sessionViewContext=preserveSession&&crmState.selectedSavedViewId?{id:crmState.selectedSavedViewId,isDefault:crmState.defaultLeadViewActive}:null;
  const savedView = viewId && crmState.savedLeadViews.find(item => item.id === viewId && item.objectKey === 'leads');
  crmState.selectedLeadId = recordId || null;
  const route=readCrmUrlState();
  const requestedTab=recordId&&route.recordTab?route.recordTab:(preserveSession?crmState.recordTab:'details');
  const allowedTabs=crmState.user?.role==='agent'?['details','actions','timeline','matching','relations']:['details','actions','matching','relations'];
  crmState.recordTab=allowedTabs.includes(requestedTab)?requestedTab:'details';
  crmState.selectedSavedViewId = '';
  crmState.defaultLeadViewActive = false;
  crmState.serverViewActive = false;
  if (savedView) {
    crmState.serverViewActive = true;
    applySavedLeadView(savedView.id, { load: false });
    return;
  }
  if (crmState.savedViewsError && (viewId || sessionViewContext?.id)) {
    // Keep URL/session view context intact while the saved-view registry is temporarily unavailable.
    crmState.selectedSavedViewId = viewId || sessionViewContext.id;
    crmState.defaultLeadViewActive = !viewId && !!sessionViewContext?.isDefault;
    crmState.serverViewActive = true;
    return;
  }
  if (viewId) writeCrmWorkspaceUrlState({ replace: true });
  if(preserveSession&&!crmState.defaultLeadViewActive&&crmState.leadWorkspaceCache){
    restoreCrmLeadWorkspaceState(crmState.leadWorkspaceCache);
    crmState.selectedLeadId=recordId||crmState.leadWorkspaceCache.selectedLeadId||crmState.selectedLeadId||null;
    return;
  }
  const defaultId = crmState.leadViewDefaults.personalViewId || crmState.leadViewDefaults.teamViewId;
  const defaultView = defaultId && crmState.savedLeadViews.find(item => item.id === defaultId && item.objectKey === 'leads');
  if (defaultView) {
    crmState.serverViewActive = true;
    applySavedLeadView(defaultView.id, { load: false, isDefault: true });
    return;
  }
  crmState.selectedSavedViewId = '';
  crmState.defaultLeadViewActive = false;
  crmState.serverViewActive = false;
  crmState.leadView = 'table';
  crmState.leadStatus = 'all';
  crmState.leadQuery = '';
  crmState.leadFilters = [];
  crmState.leadFilterLogic = 'and';
  crmState.leadSort = 'received_desc';
  crmState.leadSorts = [{ field: 'received', direction: 'desc' }];
  crmState.leadGroupBy = 'none';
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
      employee_invitation_unavailable: 'Не удалось подтвердить отправку приглашения. Учётная запись могла быть создана: повторите запрос без изменения полей.',
      forbidden: 'У вашей учётной записи нет доступа к этому действию.',
      mutation_request_rejected: 'Проверка безопасности не пройдена. Войдите повторно.', page_layout_version_conflict: 'Конфигурация уже изменена другим пользователем. Черновик сохранён — загрузите актуальную версию, если хотите отказаться от своих изменений.',
      crm_temporarily_unavailable: 'CRM временно недоступна.', credential_delivery_unavailable: 'Отправка ссылок недоступна: администратор ещё не настроил почтовый relay или сервис временно не отвечает.' };
    const message = path === '/api/auth/employees' && response.status === 404
      ? 'Создание сотрудников отключено: администратор должен настроить почтовый relay.'
      : (messages[body.error] || ('Ошибка CRM: ' + (body.error || response.status)));
    throw new Error(message);
  }
  return body;
}

const crmCommandRetryKeys = new WeakMap();
async function crmCommandRequestId(element, payload, scope) {
  const fingerprint = JSON.stringify(payload);
  const previous = crmCommandRetryKeys.get(element);
  if (previous?.fingerprint === fingerprint) return previous.requestId;
  let storageKey = null;
  if (window.crypto?.subtle && typeof TextEncoder === 'function') {
    const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprint));
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    storageKey = 'key-os:calendar-command:' + scope + ':' + hash;
  }
  let requestId = null;
  if (storageKey) {
    try { requestId = window.sessionStorage.getItem(storageKey); } catch {}
  }
  if (!requestId) {
    requestId = crypto.randomUUID();
    if (storageKey) {
      try { window.sessionStorage.setItem(storageKey, requestId); } catch {}
    }
  }
  crmCommandRetryKeys.set(element, { fingerprint, requestId, storageKey });
  return requestId;
}
function crmClearCommandRequestId(element) {
  const previous = crmCommandRetryKeys.get(element);
  if (previous?.storageKey) {
    try { window.sessionStorage.removeItem(previous.storageKey); } catch {}
  }
  crmCommandRetryKeys.delete(element);
}

const KEY_OS_WIDGET_DATA_SOURCES = Object.freeze({
  relations:{stateKey:'relationSections',enabled:()=>true,path:({objectKey,recordId},query)=>'/api/crm/records/'+encodeURIComponent(objectKey)+'/'+encodeURIComponent(recordId)+'/relations?'+new URLSearchParams({limit:String(query.limit||100)}).toString(),normalize:body=>Array.isArray(body.items)?body.items:[]},
  lifecycle:{stateKey:'lifecycleEvents',enabled:({objectKey})=>objectKey==='deals',path:({recordId},query)=>'/api/crm/deals/'+encodeURIComponent(recordId)+'/lifecycle?'+new URLSearchParams({sinceDays:String(query.sinceDays||365),limit:String(query.limit||500)}).toString(),normalize:body=>Array.isArray(body.items)?body.items:[]},
  custom_fields:{stateKey:'values',enabled:({role})=>role==='manager',path:({objectKey,recordId})=>'/api/crm/metadata/objects/'+encodeURIComponent(objectKey)+'/records/'+encodeURIComponent(recordId)+'/values',normalize:body=>Array.isArray(body.items)?body.items:[]},
  contact_leads:{stateKey:'contactLeads',enabled:({objectKey})=>objectKey==='contacts',path:({recordId})=>'/api/crm/contacts/'+encodeURIComponent(recordId)+'/leads',normalize:body=>Array.isArray(body.items)?body.items:[]}
});
function createKeyOsWidgetQueryEngine(){
  const allowed={relations:['limit'],lifecycle:['sinceDays','limit'],custom_fields:[],contact_leads:[]};
  function compile(source,raw={}){
    const query={};
    for(const key of allowed[source]||[]){
      const value=Number(raw[key]);
      if(Number.isInteger(value)&&value>0)query[key]=source==='relations'?Math.min(value,100):source==='lifecycle'&&key==='sinceDays'?Math.min(value,3650):source==='lifecycle'?Math.min(value,500):value;
    }
    return Object.freeze(query);
  }
  function plan(layout,configs){
    const widgets=(layout?.sections||[]).flatMap(section=>section.widgets||[]);
    const configFor=key=>widgets.filter(item=>item.key===key).map(item=>configs[item.instanceId||item.key]||{});
    const max=(values,key,fallback)=>values.reduce((result,item)=>Math.max(result,Number(item[key])||0),fallback);
    return Object.freeze({
      relations:compile('relations',{limit:max(configFor('relations'),'limit',20)}),
      lifecycle:compile('lifecycle',{sinceDays:max(configFor('lifecycle'),'periodDays',30),limit:500}),
      custom_fields:compile('custom_fields'),
      contact_leads:compile('contact_leads',{limit:max(configFor('contact_leads'),'limit',10)})
    });
  }
  function cacheKey(source,context,query){return [source,context.objectKey,context.recordId,context.role,Object.keys(query).sort().map(key=>key+'='+query[key]).join('&')].join(':');}
  return Object.freeze({compile,plan,cacheKey});
}
const keyOsWidgetQueryEngine=createKeyOsWidgetQueryEngine();
function createKeyOsWidgetDataSourceRuntime({request,cacheTtlMs=10000,now=()=>Date.now(),queryEngine=keyOsWidgetQueryEngine}={}){
  const cache=new Map(),inflight=new Map();
  async function load(source,context,{force=false,query={}}={}){
    const definition=KEY_OS_WIDGET_DATA_SOURCES[source];
    if(!definition||!definition.enabled(context))return {status:'empty',data:[]};
    const normalized=queryEngine.compile(source,query),key=queryEngine.cacheKey(source,context,normalized),cached=cache.get(key);
    if(!force&&cached&&cached.expiresAt>now())return {status:cached.data.length?'ready':'empty',data:cached.data,cached:true,query:normalized};
    if(!force&&inflight.has(key))return inflight.get(key);
    const task=(async()=>{try{const body=await request(definition.path(context,normalized));const data=definition.normalize(body);cache.set(key,{data,expiresAt:now()+cacheTtlMs});return {status:data.length?'ready':'empty',data,cached:false,query:normalized};}catch(error){return {status:'error',data:[],message:error.message,query:normalized};}finally{if(inflight.get(key)===task)inflight.delete(key);}})();
    inflight.set(key,task);return task;
  }
  return Object.freeze({load,clear(context=null){if(!context){cache.clear();return;}for(const key of cache.keys())if(key.includes(':'+context.objectKey+':'+context.recordId+':'))cache.delete(key);}});
}
const keyOsWidgetDataSources=createKeyOsWidgetDataSourceRuntime({request:crmRequest});

let crmGlobalSearchTimer = null;
let crmGlobalSearchSequence = 0;
const CRM_SEARCH_LABELS = Object.freeze({lead:'Заявка',contact:'Контакт',task:'Задача',interaction:'Взаимодействие',deal:'Сделка',developer:'Застройщик',project:'Жилой комплекс',property:'Объект недвижимости'});
function renderCrmGlobalSearchPanel() {
  const state = crmState.globalSearch;
  if (!state.open) return '';
  if (state.loading) return '<div class="crm-global-search-state">Ищем по CRM…</div>';
  if (state.error) return '<div class="crm-global-search-state crm-error">' + esc(state.error) + '</div>';
  if (!state.items.length) return '<div class="crm-global-search-state">Ничего не найдено.</div>';
  return '<div class="crm-global-search-list">' + state.items.map((item, index) =>
    '<button type="button" role="option" id="crmGlobalSearchOption-' + index + '" aria-selected="' + (index === state.activeIndex ? 'true' : 'false') + '" tabindex="-1" class="crm-global-search-result' + (index === state.activeIndex ? ' is-active' : '') + '" data-global-search-kind="' + esc(item.kind) + '" data-global-search-id="' + esc(item.id) + '" data-global-search-lead-id="' + esc(item.lead_id || '') + '" data-global-search-title="' + esc(item.title || '') + '"><span class="crm-global-search-result-main"><strong>' + esc(item.title || 'Без названия') + '</strong><small>' + esc(item.subtitle || '') + '</small></span><span class="crm-global-search-kind">' + esc(CRM_SEARCH_LABELS[item.kind] || item.kind) + '</span></button>'
  ).join('') + '</div>';
}
function updateCrmGlobalSearchPanel() {
  const state = crmState.globalSearch;
  const panel = document.getElementById('crmGlobalSearchResults');
  if (panel) panel.innerHTML = renderCrmGlobalSearchPanel();
  const input = document.getElementById('crmGlobalSearchInput');
  if (input) {
    const activeOption = state.open && state.items[state.activeIndex]
      ? 'crmGlobalSearchOption-' + state.activeIndex
      : '';
    if (activeOption) input.setAttribute('aria-activedescendant', activeOption);
    else input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-expanded', state.open ? 'true' : 'false');
  }
}
function scheduleCrmGlobalSearch(value) {
  const state = crmState.globalSearch;
  state.query = value;
  state.error = '';
  state.items = [];
  state.activeIndex = 0;
  state.open = value.trim().length >= 2;
  const sequence = ++crmGlobalSearchSequence;
  if (crmGlobalSearchTimer) clearTimeout(crmGlobalSearchTimer);
  if (!state.open) { state.loading = false; updateCrmGlobalSearchPanel(); return; }
  state.loading = true;
  updateCrmGlobalSearchPanel();
  crmGlobalSearchTimer = setTimeout(async () => {
    try {
      const params = new URLSearchParams({ q: state.query.trim(), limit: '50' });
      const response = await crmRequest('/api/crm/search?' + params.toString());
      if (sequence !== crmGlobalSearchSequence) return;
      state.items = Array.isArray(response.items) ? response.items : [];
    } catch (error) {
      if (sequence !== crmGlobalSearchSequence) return;
      state.error = error.message;
    } finally {
      if (sequence === crmGlobalSearchSequence) { state.loading = false; updateCrmGlobalSearchPanel(); }
    }
  }, 250);
}
async function openCrmGlobalSearchResult(kind, id, leadId, title) {
  const searchQuery = crmState.globalSearch.query.trim();
  crmState.globalSearch.open = false;
  crmState.globalSearch.query = '';
  crmState.globalSearch.items = [];
  crmState.globalSearch.activeIndex = 0;
  const input = document.getElementById('crmGlobalSearchInput');
  if (input) input.value = '';
  updateCrmGlobalSearchPanel();
  if (kind === 'lead') { await openCrmRelatedLead(id); return; }
  if (['contact','task','interaction','deal'].includes(kind)) {
    const objectKey = kind === 'contact' ? 'contacts' : kind === 'task' ? 'tasks' : kind === 'interaction' ? 'interactions' : 'deals';
    if(crmState.workspaceTab==='records')crmState.leadWorkspaceCache=snapshotCrmLeadWorkspaceState();
    if(crmState.workspaceTab==='objects'&&CRM_OBJECT_LABELS[crmState.recordBrowser.objectKey])crmState.recordBrowserCache[crmState.recordBrowser.objectKey]=snapshotCrmObjectWorkspaceState(crmState.recordBrowser);
    invalidateCrmWorkspaceReadRequests('objects');
    crmState.workspaceTab = 'objects';
    writeCrmUrlState({workspace:'objects',objectKey,recordId:id});
    renderCrmWorkspace();
    await loadCrmObjectRecords(objectKey);
    return;
  }
  if (['developer','project','property'].includes(kind)) {
    const catalogKind = kind === 'developer' ? 'developers' : kind === 'project' ? 'projects' : 'properties';
    persistCrmHistoryUiState();
    invalidateCrmWorkspaceReadRequests('catalog');
    crmState.workspaceTab = 'catalog';
    crmState.catalog.kind = catalogKind;
    crmState.catalog.query = title || searchQuery;
    crmState.catalog.status = '';
    crmState.catalog.selectedId = id;
    pushCrmCatalogUrlState();
    renderCrmWorkspace();
    await loadRealEstateCatalog(catalogKind,{selectedId:id});
    renderCrmWorkspace();
  }
}
document.addEventListener('keydown', event => {
  const state = crmState.globalSearch;
  const input = document.getElementById('crmGlobalSearchInput');
  const shortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !event.altKey;
  if (shortcut && input) {
    event.preventDefault();
    input.focus();
    input.select();
    return;
  }
  if (event.key === 'Escape' && input && (state.open || document.activeElement === input)) {
    event.preventDefault();
    if (crmGlobalSearchTimer) clearTimeout(crmGlobalSearchTimer);
    crmGlobalSearchSequence += 1;
    state.query = '';
    state.items = [];
    state.activeIndex = 0;
    state.loading = false;
    state.error = '';
    state.open = false;
    input.value = '';
    input.blur();
    updateCrmGlobalSearchPanel();
    return;
  }
  if (!input || document.activeElement !== input) return;
  const options = document.querySelectorAll('#crmGlobalSearchResults [data-global-search-kind]');
  if (!options.length) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    state.activeIndex = (state.activeIndex + delta + options.length) % options.length;
    updateCrmGlobalSearchPanel();
    document.getElementById('crmGlobalSearchOption-' + state.activeIndex)?.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (event.key === 'Enter' && state.items[state.activeIndex]) {
    event.preventDefault();
    options[state.activeIndex]?.click();
  }
});
function renderCrmTimeline() {
  const timeline = crmState.timeline;
  if (timeline.loading && !timeline.items.length) return '<p class="crm-empty">Загружаем историю…</p>';
  if (timeline.error && !timeline.items.length) return '<p class="crm-error">' + esc(timeline.error) + '</p>';
  const items = timeline.items.map(item => {
    const eventPurpose = item.event_purpose === 'showing' ? 'Показ недвижимости' : item.event_purpose === 'meeting' ? 'Встреча' : '';
    const statusLabel = ({open:'Открыта',completed:'Завершена',cancelled:'Отменена',scheduled:'Запланирована'}[item.task_status] || item.task_status || '');
    const details = [item.channel, item.direction === 'outbound' ? 'Исходящее' : item.direction === 'inbound' ? 'Входящее' : item.direction === 'internal' ? 'Внутреннее' : '', eventPurpose, statusLabel].filter(Boolean).join(' · ');
    const propertyLabel = Array.isArray(item.properties) ? item.properties.map(property => [property.project_name, property.unit_number, property.building, property.section].filter(Boolean).join(' · ')).join('; ') : '';
    return '<article class="crm-timeline-item"><span class="crm-timeline-dot"></span><div class="crm-timeline-content"><header><strong>' + esc(item.title || 'Событие') + '</strong><time>' + esc(fmtDate(item.occurred_at, true)) + '</time></header>' +
      (details ? '<small>' + esc(details) + '</small>' : '') +
      (item.location ? '<small>Место: ' + esc(item.location) + '</small>' : '') +
      (propertyLabel ? '<small>Объекты: ' + esc(propertyLabel) + '</small>' : '') +
      (item.outcome ? '<p>' + esc(item.outcome) + '</p>' : '') +
      (item.notes ? '<p class="crm-timeline-notes">' + esc(item.notes) + '</p>' : '') +
      (item.actor_name ? '<small>Ответственный: ' + esc(item.actor_name) + '</small>' : '') + '</div></article>';
  }).join('');
  return '<div class="crm-timeline">' + (items || '<p class="crm-empty">История пока пуста.</p>') +
    (timeline.error ? '<p class="crm-form-error">' + esc(timeline.error) + '</p>' : '') +
    (timeline.hasMore ? '<button type="button" class="outline-button" data-crm-timeline-more ' + (timeline.loading ? 'disabled' : '') + '>Загрузить ещё</button>' : '') + '</div>';
}
let crmTimelineRequestSequence = 0;
async function loadCrmTimeline({ append = false } = {}) {
  const leadId = crmState.selectedLeadId;
  if (!leadId || (append && (crmState.timeline.loading || crmState.timeline.leadId !== leadId))) return;
  const requestSequence = ++crmTimelineRequestSequence;
  if (!append) crmState.timeline = { leadId, items: [], loading: true, error: '', nextCursor: null, hasMore: false, requestSequence };
  else {
    crmState.timeline.loading = true;
    crmState.timeline.requestSequence = requestSequence;
  }
  renderCrmWorkspace();
  try {
    const cursor = append ? crmState.timeline.nextCursor : null;
    const query = new URLSearchParams({ limit: '50' });
    if (cursor) query.set('before', cursor);
    const result = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/timeline?' + query.toString());
    if (crmState.selectedLeadId !== leadId || crmTimelineRequestSequence !== requestSequence) return;
    crmState.timeline.items = append ? [...crmState.timeline.items, ...(result.items || [])] : (result.items || []);
    crmState.timeline.nextCursor = result.nextCursor || null;
    crmState.timeline.hasMore = result.hasMore === true;
  } catch (error) {
    if (crmState.selectedLeadId === leadId && crmTimelineRequestSequence === requestSequence) {
      crmState.timeline.error = error.message;
    }
  } finally {
    if (crmTimelineRequestSequence === requestSequence) {
      crmState.timeline.loading = false;
      if (crmState.selectedLeadId === leadId) renderCrmWorkspace();
    }
  }
}
function renderCrmRelations() {
  const state = crmState.relations;
  if (state.loading && !state.item) return '<p class="crm-empty">Загружаем связанные записи…</p>';
  if (state.error && !state.item) return '<p class="crm-form-error">' + esc(state.error) + '</p>';
  const item = state.item || {};
  const contact = item.contact;
  const interactions = item.interactions || [];
  const tasks = item.tasks || [];
  const deals = item.deals || [];
  const section = (title, count, body) =>
    '<section class="crm-relation-section"><header><strong>' + title + '</strong><span>' + count + '</span></header>' + body + '</section>';
  const contactBody = contact
    ? '<article class="crm-relation-card"><button type="button" class="crm-related-inline" data-crm-related-object="contacts" data-crm-related-id="' + esc(contact.id) + '">' + esc(contact.name || 'Контакт без имени') + '</button><span>' + esc(contact.phone || 'Телефон не указан') + '</span><span>' + esc(contact.email || 'Email не указан') + '</span></article>'
    : '<p class="crm-empty">Контакт не найден.</p>';
  const taskBody = tasks.length ? tasks.map(task =>
    '<article class="crm-relation-card"><div><button type="button" class="crm-related-inline" data-crm-related-object="tasks" data-crm-related-id="' + esc(task.id) + '">' + esc(task.title) + '</button><span>' + esc(task.status) + ' · ' + esc(task.priority) + '</span></div><small>Срок: ' + esc(fmtDate(task.due_at, true)) + '</small><small>Ответственный: ' + esc(task.assignee_name || 'Не указан') + '</small></article>'
  ).join('') : '<p class="crm-empty">Связанных задач нет.</p>';
  const interactionBody = interactions.length ? interactions.map(entry =>
    '<article class="crm-relation-card"><div><button type="button" class="crm-related-inline" data-crm-related-object="interactions" data-crm-related-id="' + esc(entry.id) + '">' + esc(({phone:'Звонок',messenger:'Мессенджер',email:'Email',meeting:'Встреча',other:'Другое'})[entry.channel] || entry.channel) + '</button><span>' + esc(entry.direction) + ' · ' + esc(fmtDate(entry.occurred_at, true)) + '</span></div>' +
    (entry.outcome ? '<span>' + esc(entry.outcome) + '</span>' : '') +
    (entry.notes ? '<p>' + esc(entry.notes) + '</p>' : '') +
    '<small>' + esc(entry.actor_name || 'Сотрудник') + '</small></article>'
  ).join('') : '<p class="crm-empty">Взаимодействий пока нет.</p>';
  const dealBody = deals.length ? deals.map(deal =>
    '<article class="crm-relation-card"><div><button type="button" class="crm-related-inline" data-crm-related-object="deals" data-crm-related-id="' + esc(deal.id) + '">Бронирование</button><span>' + esc(fmtDate(deal.booked_at, true)) + '</span></div><span>' + esc(deal.project_ref || 'ЖК не указан') + ' · ' + esc(deal.property_ref || 'Объект не указан') + '</span><small>Оформил: ' + esc(deal.booking_agent_name || 'Сотрудник') + '</small></article>'
  ).join('') : '<p class="crm-empty">Бронирований пока нет.</p>';
  return '<div class="crm-relations">' +
    section('Контакт', contact ? 1 : 0, contactBody) +
    section('Задачи', tasks.length, taskBody) +
    section('Взаимодействия', interactions.length, interactionBody) +
    section('Бронирования', deals.length, dealBody) +
    (state.error ? '<p class="crm-form-error">' + esc(state.error) + '</p>' : '') +
    '</div>';
}
let crmRelationsRequestSequence = 0;
async function loadCrmRelations() {
  const leadId = crmState.selectedLeadId;
  if (!leadId) return;
  const requestSequence = ++crmRelationsRequestSequence;
  crmState.relations = { leadId, item: null, loading: true, error: '', requestSequence };
  renderCrmWorkspace();
  try {
    const result = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/relations');
    if (crmState.selectedLeadId !== leadId || crmRelationsRequestSequence !== requestSequence) return;
    crmState.relations.item = result.item || null;
  } catch (error) {
    if (crmState.selectedLeadId === leadId && crmRelationsRequestSequence === requestSequence) {
      crmState.relations.error = error.message;
    }
  } finally {
    if (crmRelationsRequestSequence === requestSequence) {
      crmState.relations.loading = false;
      if (crmState.selectedLeadId === leadId) renderCrmWorkspace();
    }
  }
}

function renderBuyerMatching(){
 const state=crmState.buyerMatching,leadId=crmState.selectedLeadId,req=state.item?.requirement,items=state.item?.items||[];
 if(state.loading&&!state.item)return '<p class="crm-empty">Загружаем потребность и подборку…</p>';
 if(state.error&&!state.item)return '<p class="crm-form-error">'+esc(state.error)+'</p>';
 const csv=value=>Array.isArray(value)?value.join(', '):'';
 const field=(label,name,value,type='text',extra='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value??'')+'" '+extra+'></label>';
 const importanceSelect=(key,label,fallback='preferred')=>{const current=req?.criterion_importance?.[key]||fallback;return '<label>'+label+'<select name="importance.'+key+'"><option value="required" '+(current==='required'?'selected':'')+'>Обязательно</option><option value="preferred" '+(current==='preferred'?'selected':'')+'>Предпочтительно</option><option value="informational" '+(current==='informational'?'selected':'')+'>Информационно</option></select></label>';};
 const requirementForm='<form class="crm-edit-details" data-buyer-requirement-save data-lead-id="'+esc(leadId)+'"><div class="crm-form-grid">'+
  '<label>Тип недвижимости<select name="propertyType">'+[['apartment','Квартира'],['house','Дом'],['townhouse','Таунхаус'],['land','Участок'],['commercial','Коммерция'],['other','Другое']].map(([v,l])=>'<option value="'+v+'" '+((req?.property_type||'apartment')===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
  '<label class="crm-wide"><input type="hidden" name="propertyTypeExplicit" value="false"><input type="checkbox" name="propertyTypeExplicit" value="true" '+(req?.property_type_explicit?'checked':'')+'> Покупатель явно подтвердил этот тип недвижимости</label>'+
  importanceSelect('propertyType','Важность типа недвижимости','informational')+
  field('Город','city',req?.city)+field('Районы (через запятую)','districts',csv(req?.districts))+
  importanceSelect('city','Важность города')+importanceSelect('districts','Важность района','informational')+
  field('Стоимость покупки от, ₽','budgetMin',req?.budget_min,'number','min="0" step="1"')+field('Стоимость покупки до, ₽','budgetMax',req?.budget_max,'number','min="0" step="1"')+importanceSelect('budget','Важность бюджета')+'<p class="crm-hint crm-wide">Указывайте диапазон со слов покупателя. Это критерий поиска объектов, а не подтверждение платёжеспособности или порог допуска.</p>'+
  field('Комнат от','roomsMin',req?.rooms_min,'number','min="0" step="0.5"')+field('Комнат до','roomsMax',req?.rooms_max,'number','min="0" step="0.5"')+importanceSelect('rooms','Важность комнат')+
  field('Площадь от, м²','areaMinSqm',req?.area_min_sqm,'number','min="0.01" step="0.01"')+field('Площадь до, м²','areaMaxSqm',req?.area_max_sqm,'number','min="0.01" step="0.01"')+importanceSelect('area','Важность площади')+
  field('Планируемый способ финансирования (через запятую)','paymentMethods',csv(req?.payment_methods))+
  importanceSelect('paymentMethods','Важность способа оплаты','informational')+
  '<label>Ипотека рассматривается?<select name="mortgagePreferred"><option value="" '+(req?.mortgage_preferred==null?'selected':'')+'>Не определено</option><option value="true" '+(req?.mortgage_preferred===true?'selected':'')+'>Предпочтительно</option><option value="false" '+(req?.mortgage_preferred===false?'selected':'')+'>Не нужна</option></select><small class="crm-muted">Это предпочтение покупателя, а не статус заявки или подтверждение одобрения банка.</small></label>'+
  importanceSelect('mortgagePreferred','Важность ипотечного способа','informational')+
  field('Желаемый срок переезда','desiredMoveIn',req?.desired_move_in||'','date')+
  importanceSelect('desiredMoveIn','Важность срока переезда','informational')+
  '<label>Статус потребности<select name="status">'+['active','paused','closed'].map(v=>'<option value="'+v+'" '+((req?.status||'active')===v?'selected':'')+'>'+({active:'Активна',paused:'Приостановлена',closed:'Закрыта'}[v])+'</option>').join('')+'</select></label>'+
  '<label class="crm-wide">Финансовый контекст и комментарий<textarea name="notes" rows="3" maxlength="3000">'+esc(req?.notes||'')+'</textarea><small class="crm-muted">Фиксируйте только сведения, влияющие на подбор и следующий шаг. Разделяйте слова клиента и подтверждённые данные, указывайте источник и дату проверки. Не записывайте паспортные данные, реквизиты, банковские документы и избыточные сведения о долгах.</small></label></div>'+
  '<button class="primary-button" type="submit">Сохранить потребность</button></form>';
 const reactionLabel={interested:'Заинтересовал',considering:'Раздумывает',not_interested:'Не заинтересовал',wants_another_showing:'Хочет повторный показ'};
 const nextActionLabel={interested:'Следующий шаг: уточнить условия и готовность перейти к бронированию.',considering:'Следующий шаг: выяснить сомнения и какие условия нужно прояснить.',not_interested:'Следующий шаг: уточнить причину отказа и подобрать альтернативы.',wants_another_showing:'Следующий шаг: согласовать дату повторного показа.'};
 const shortlist=items.length?items.map(item=>{
  const reaction=item.latest_buyer_reaction;
  const feedbackHtml=reaction?'<div class="crm-hint"><strong>Последняя реакция после показа: '+esc(reactionLabel[reaction]||'Зафиксирована')+'</strong><span> · '+esc(item.latest_buyer_reaction_at?new Date(item.latest_buyer_reaction_at).toLocaleString('ru-RU'):'дата не указана')+'</span><p>'+esc(nextActionLabel[reaction]||'Следующий шаг: уточнить потребность покупателя.')+'</p></div>':'<small class="crm-muted">Реакция по этому объекту после показа пока не зафиксирована.</small>';
  const feedbackHistory=Array.isArray(item.buyer_feedback_history)?item.buyer_feedback_history:[];
  const feedbackHistoryHtml=feedbackHistory.length?'<details class="crm-feedback-history"><summary>История показов и реакций ('+feedbackHistory.length+')</summary><ol>'+feedbackHistory.map(entry=>'<li><strong>'+esc(reactionLabel[entry.reaction]||'Реакция зафиксирована')+'</strong><span> · '+esc(entry.eventStartsAt?new Date(entry.eventStartsAt).toLocaleString('ru-RU'):'дата показа не указана')+'</span><small>Показ: '+esc(entry.eventTitle||'Без названия')+' · версия '+esc(String(entry.version))+'</small></li>').join('')+'</ol></details>':'';

  const availabilityLabels={available:'Доступен',reserved:'Забронирован',sold:'Продан',off_market:'Снят с продажи'};
  const isAvailable=item.property_status==='available';
  const availabilityHtml=isAvailable?'<small class="crm-muted">Доступность: Доступен</small>':'<p class="crm-form-error"><strong>Объект недоступен для нового бронирования.</strong> '+esc(availabilityLabels[item.property_status]||('Статус: '+(item.property_status||'неизвестен')))+'. Запись сохранена в истории подборки; не предлагайте её как актуальный вариант.</p>';
  return '<article class="crm-relation-card"><div><strong>'+esc([item.project_name,item.unit_number].filter(Boolean).join(' · ')||'Объект')+'</strong><span>'+esc([item.city,item.rooms==null?'':item.rooms+' комн.',item.area_sqm==null?'':item.area_sqm+' м²',item.price==null?'':Number(item.price).toLocaleString('ru-RU')+' '+(item.currency||'RUB')].filter(Boolean).join(' · '))+'</span></div><small>'+esc(item.developer_name||'')+'</small>'+availabilityHtml+feedbackHtml+feedbackHistoryHtml+'<form data-shortlist-update data-lead-id="'+esc(leadId)+'" data-item-id="'+esc(item.id)+'"><select name="status">'+[['proposed','Предложен'],['presented','Показан'],['interested','Заинтересовал'],['rejected','Отказ'],['removed','Убрать из подборки']].map(([v,l])=>'<option value="'+v+'" '+(item.status===v?'selected':'')+' '+(v==='interested'&&!isAvailable?'disabled':'')+'>'+l+'</option>').join('')+'</select><input name="note" value="'+esc(item.note||'')+'" maxlength="1000" placeholder="Комментарий по объекту"><button class="outline-button" type="submit">Сохранить</button></form></article>';
 }).join(''):'<p class="crm-empty">В подборке пока нет объектов.</p>';
 const suggestions=state.suggestions.length?state.suggestions.map(item=>{
  const v2=item.matchingV2||{};
  const criteria=v2.criteria||item.criteria||[];
  const statusLabel={match:'Совпадает',mismatch:'Не совпадает',unknown:'Неизвестно — недостаточно данных',unsupported:'Не поддерживается'};
  const dispositionLabel={qualified:'Соответствует обязательным требованиям',near_match:'Не выполнено обязательное требование',needs_review:'Требуется проверка данных'};
  const confidenceLabel={high:'Высокая',medium:'Средняя',low:'Низкая',insufficient:'Недостаточно данных'};
  const scoreLabel=v2.preferenceScore==null?'Нет оценённых предпочтений':v2.preferenceScore+'% по предпочтениям';
  const details=criteria.map(criterion=>'<li><strong>'+esc(criterion.label)+': '+esc(statusLabel[criterion.status]||criterion.status)+' · '+esc(criterion.importance||'informational')+'</strong><span>'+esc(criterion.explanation)+'</span></li>').join('');
  const quality=v2.unknownCount||v2.unsupportedCount?'<p class="crm-hint">Неизвестно: '+v2.unknownCount+' · Не поддерживается: '+v2.unsupportedCount+'. Эти параметры не считаются совпадениями.</p>':'';
  const warning=v2.disposition==='near_match'?'<p class="crm-form-error">Объект не прошёл одно или несколько обязательных требований. Он показан только как альтернативный вариант.</p>':v2.disposition==='needs_review'?'<p class="crm-hint">Недостаточно подтверждённых данных для уверенной оценки. Проверьте карточку объекта и требования покупателя.</p>':'';
  const required=v2.requiredCriteriaPassed===true?'Обязательные требования выполнены':v2.requiredCriteriaPassed===false?'Обязательные требования не подтверждены':'Обязательные требования не заданы';
  const dispositionText=v2.disposition==='qualified'&&v2.requiredCriteriaPassed===null?'Оценка выполнена; обязательные требования не заданы':(dispositionLabel[v2.disposition]||'Статус не определён');
  return '<article class="crm-relation-card"><div><strong>'+esc([item.project_name,item.unit_number].filter(Boolean).join(' · ')||'Объект')+'</strong><span>'+esc([item.city,item.rooms==null?'':item.rooms+' комн.',item.area_sqm==null?'':item.area_sqm+' м²',item.price==null?'':Number(item.price).toLocaleString('ru-RU')+' '+(item.currency||'RUB')].filter(Boolean).join(' · '))+'</span></div><small>'+esc(item.developer_name||'')+' · '+esc(dispositionText)+'</small><small>'+esc(scoreLabel)+' · покрытие '+esc(v2.coveragePercent??item.coveragePercent??0)+'% · полнота данных: '+esc(confidenceLabel[v2.dataConfidence]||'Не определена')+'</small><small>'+esc(required)+' · совпало: '+(v2.matchedCount??item.matchedCount??0)+' · не совпало: '+(v2.mismatchedCount??item.mismatchedCount??0)+'</small>'+quality+warning+'<details><summary>Почему объект получил такую оценку</summary><ul>'+details+'</ul></details><form data-shortlist-add data-lead-id="'+esc(leadId)+'"><input type="hidden" name="propertyId" value="'+esc(item.id)+'"><button class="outline-button" type="submit">Добавить в подборку</button></form></article>';
 }).join(''):'<p class="crm-empty">'+(state.matching?.status==='insufficient_criteria'?'Заполните хотя бы один критерий, который каталог может проверить: город, бюджет, комнаты или площадь. Район пока отображается только как текстовая подсказка.':req?'Нет подходящих объектов в текущем ограниченном списке.':'Сначала заполните и сохраните параметры поиска.')+'</p>';
 const addForm=req?.status==='active'?'<form data-shortlist-add data-lead-id="'+esc(leadId)+'">'+renderPropertyPicker('buyer',{name:'propertyId',placeholder:'Найти свободный объект для покупателя'})+'<button class="primary-button" type="submit">Добавить</button></form>':'<p class="crm-hint">Чтобы добавлять объекты, активируйте потребность покупателя.</p>';
 return '<div class="crm-relations"><section class="crm-relation-section"><header><strong>Параметры поиска</strong></header>'+requirementForm+'</section>'+
  '<section class="crm-relation-section"><header><strong>Рекомендованные объекты</strong><span>'+state.suggestions.length+'</span></header><p class="crm-hint">Подборка разделяет обязательные требования и предпочтения. Оценка предпочтений не является вероятностью покупки или оценкой платёжеспособности. Район пока не подтверждается структурированными данными; тип объекта, условия оплаты, ипотечные программы и дата готовности не поддерживаются каталогом. Показатель полноты не подтверждает свежесть сведений: дата проверки данных каталога пока не хранится.</p>'+suggestions+'</section>'+
  '<section class="crm-relation-section"><header><strong>Подборка объектов</strong><span>'+items.filter(x=>x.status!=='removed').length+'</span></header><p class="crm-hint">Статус «Показан» фиксируется только после завершённого показа по этому объекту с результатом «Состоялся». Впечатление покупателя и следующее действие фиксируются отдельно в календаре.</p>'+addForm+shortlist+'</section>'+
  (state.error?'<p class="crm-form-error">'+esc(state.error)+'</p>':'')+'</div>';
}
let buyerMatchingRequestSequence = 0;
async function loadBuyerMatching(){
 const leadId=crmState.selectedLeadId;if(!leadId)return;
 const requestSequence=++buyerMatchingRequestSequence;
 const state=crmState.buyerMatching;
 if(state.leadId!==leadId){state.item=null;state.properties=[];state.suggestions=[];crmState.propertyPickers.buyer.selected=[];crmState.propertyPickers.buyer.query='';crmState.propertyPickers.buyer.items=[];crmState.propertyPickers.buyer.total=0;crmState.propertyPickers.buyer.offset=0;}
 state.leadId=leadId;state.loading=true;state.error='';renderCrmWorkspace();
 try{
  const matching=await crmRequest('/api/crm/leads/'+encodeURIComponent(leadId)+'/buyer-matching');
  if(crmState.selectedLeadId!==leadId||buyerMatchingRequestSequence!==requestSequence)return;
  state.item=matching.item||{requirement:null,items:[]};
  try{
   const suggestions=await crmRequest('/api/crm/leads/'+encodeURIComponent(leadId)+'/buyer-matching/suggestions?limit=20');
   if(crmState.selectedLeadId!==leadId||buyerMatchingRequestSequence!==requestSequence)return;
   state.properties=[];
   state.matching=suggestions.matching||null;
   state.suggestions=Array.isArray(suggestions.items)?suggestions.items:[];
  }catch(error){
   if(crmState.selectedLeadId!==leadId||buyerMatchingRequestSequence!==requestSequence)return;
   state.error='Потребность доступна, но каталог объектов не загрузился: '+error.message;
  }
 }catch(error){
  if(crmState.selectedLeadId===leadId&&buyerMatchingRequestSequence===requestSequence)state.error=error.message;
 }finally{
  if(buyerMatchingRequestSequence===requestSequence){
   state.loading=false;
   if(crmState.selectedLeadId===leadId)renderCrmWorkspace();
  }
 }
}
let customObjectRecordRequestSequence = 0;
async function loadCustomObjectRecord(objectKey, recordId) {
  const requestSequence = ++customObjectRecordRequestSequence;
  crmState.metadata.selectedObjectKey = objectKey;
  crmState.metadata.selectedObjectRecordId = recordId;
  crmState.metadata.selectedObjectLoading = true;
  crmState.metadata.selectedObjectError = '';
  crmState.metadata.selectedObjectValues = [];
  renderCrmWorkspace();
  try {
    const response = await crmRequest('/api/crm/metadata/objects/' + encodeURIComponent(objectKey) + '/records/' + encodeURIComponent(recordId) + '/values');
    if (customObjectRecordRequestSequence !== requestSequence ||
        crmState.metadata.selectedObjectKey !== objectKey ||
        crmState.metadata.selectedObjectRecordId !== recordId) return;
    crmState.metadata.selectedObjectValues = Array.isArray(response.items) ? response.items : [];
  } catch(error) {
    if (customObjectRecordRequestSequence !== requestSequence ||
        crmState.metadata.selectedObjectKey !== objectKey ||
        crmState.metadata.selectedObjectRecordId !== recordId) return;
    crmState.metadata.selectedObjectValues = [];
    crmState.metadata.selectedObjectError = error.message;
  } finally {
    if (customObjectRecordRequestSequence === requestSequence) {
      crmState.metadata.selectedObjectLoading = false;
      renderCrmWorkspace();
    }
  }
}
function renderObjectMetadataPanel() {
  const metadata = crmState.metadata;
  if (metadata.loading) return '<section class="crm-panel crm-metadata-panel"><p>Загружаем структуру объектов…</p></section>';
  if (metadata.error) return '<section class="crm-panel crm-metadata-panel"><h2>Объекты и поля</h2><p class="crm-error">' + esc(metadata.error) + '</p><button class="outline-button" type="button" data-crm-metadata-reload>Повторить</button></section>';
  const cards = metadata.objects.map(object => '<article class="crm-metadata-card"><div class="crm-metadata-card-title"><span class="crm-metadata-icon">' + esc(object.icon || '◈') + '</span><div><strong>' + esc(object.labelPlural) + '</strong><small>' + esc(object.key) + '</small></div></div><p>' + esc(object.description || '') + '</p><div class="crm-metadata-fields"><strong>Поля</strong><span>' + object.fields.length + '</span></div>' +
    '<ul class="crm-metadata-field-list">' + object.fields.map(field => {
      const settings = field.settings || {};
      return '<li><div class="crm-metadata-field-heading"><span>' + esc(field.label) + '</span><small>' + esc(field.key) + ' · ' + esc(field.type) + (field.system ? ' · системное' : ' · пользовательское') + '</small></div>' +
        (!field.system ? '<form class="crm-field-presentation-form" data-field-presentation="' + esc(object.key) + '" data-field-key="' + esc(field.key) + '"><label>Позиция<input type="number" name="position" min="0" max="100000" value="' + Number(field.position || 0) + '"></label><label>Секция<input name="section" maxlength="80" placeholder="Основное" value="' + esc(settings.section || '') + '"></label><label class="crm-field-check"><input type="checkbox" name="required" ' + (settings.required === true || field.nullable === false ? 'checked' : '') + '> Обязательное</label><label class="crm-field-check"><input type="checkbox" name="agentVisible" ' + (settings.agentVisible !== false ? 'checked' : '') + '> Видно агенту</label><button class="text-button" type="submit">Сохранить</button></form>' : '') + '</li>';
    }).join('') + '</ul>' +
    '<form class="crm-custom-field-form" data-custom-field-add="' + esc(object.key) + '"><strong>Добавить поле</strong><input name="key" required pattern="[a-z][a-z0-9_]{1,62}" placeholder="field_key"><input name="label" required maxlength="120" placeholder="Название поля"><select name="type"><option value="text">Текст</option><option value="long_text">Длинный текст</option><option value="number">Число</option><option value="currency">Деньги</option><option value="boolean">Да / нет</option><option value="date">Дата</option><option value="datetime">Дата и время</option><option value="select">Список</option><option value="multi_select">Множественный список</option><option value="email">Email</option><option value="phone">Телефон</option><option value="url">Ссылка</option><option value="json">JSON</option></select><input name="options" placeholder=\'Опции JSON для списков: [{"value":"a","label":"А"}]\'><label><input type="checkbox" name="nullable" checked> Может быть пустым</label><button class="outline-button" type="submit">Создать поле</button><small class="crm-hint" data-form-error></small></form></article>').join('');
  const lead = crmState.leads.find(item => item.lead_id === crmState.selectedLeadId);
  const fields = metadata.objects.find(item => item.key === 'leads')?.fields.filter(field => !field.system) || [];
  const values = new Map(metadata.values.map(item => [item.key,item.value]));
  const valuesForm = lead ? '<section class="crm-panel crm-custom-values"><h2>Дополнительные поля лида</h2><p class="crm-hint">' + esc(lead.contact_name || lead.lead_id) + '</p>' +
    (metadata.valuesLoading ? '<p>Загружаем значения…</p>' : metadata.valuesError ? '<p class="crm-error">' + esc(metadata.valuesError) + '</p>' :
    (fields.length ? '<form data-custom-values-save="' + esc(lead.lead_id) + '">' + fields.map(field => {
      const value = values.get(field.key);
      let input = '<input name="' + esc(field.key) + '" value="' + esc(value == null ? '' : (typeof value === 'object' ? JSON.stringify(value) : value)) + '">';
      if (field.type === 'boolean') input = '<select name="' + esc(field.key) + '"><option value="">—</option><option value="true" ' + (value === true ? 'selected' : '') + '>Да</option><option value="false" ' + (value === false ? 'selected' : '') + '>Нет</option></select>';
      if (field.type === 'select') input = '<select name="' + esc(field.key) + '"><option value="">—</option>' + field.options.map(option => '<option value="' + esc(option.value) + '" ' + (value === option.value ? 'selected' : '') + '>' + esc(option.label) + '</option>').join('') + '</select>';
      return '<label class="crm-custom-value-field"><span>' + esc(field.label) + '</span>' + input + '</label>';
    }).join('') + '<button class="primary-button" type="submit">Сохранить значения</button></form>' : '<p class="crm-hint">Добавьте пользовательские поля для объекта «Лиды» выше.</p>')) + '</section>' :
    '<section class="crm-panel crm-custom-values"><h2>Значения полей</h2><p class="crm-hint">Выберите лид в списке, чтобы редактировать его пользовательские поля.</p></section>';
  const otherObjects = metadata.objects.filter(object => object.key !== 'leads');
  const selectedObject = metadata.objects.find(object => object.key === metadata.selectedObjectKey);
  const selectedObjectFields = (selectedObject?.fields || []).filter(field => !field.system);
  const genericValues = new Map(metadata.selectedObjectValues.map(item => [item.key,item.value]));
  const genericEditor = '<section class="crm-panel crm-custom-values"><h2>Поля других объектов</h2><p class="crm-hint">Укажите UUID существующей записи. Доступ к объектам, кроме лидов, пока открыт только руководителю.</p><form data-custom-object-load><select name="objectKey">' + otherObjects.map(object => '<option value="' + esc(object.key) + '" ' + (metadata.selectedObjectKey === object.key ? 'selected' : '') + '>' + esc(object.labelSingular) + ' · ' + esc(object.key) + '</option>').join('') + '</select><input name="recordId" required pattern="[0-9a-fA-F-]{36}" placeholder="UUID записи" value="' + esc(metadata.selectedObjectRecordId) + '"><button class="outline-button" type="submit">Загрузить запись</button></form>' +
    (metadata.selectedObjectLoading ? '<p>Загружаем…</p>' : metadata.selectedObjectError ? '<p class="crm-error">' + esc(metadata.selectedObjectError) + '</p>' : selectedObjectFields.length && metadata.selectedObjectRecordId ? '<form data-custom-object-save="' + esc(metadata.selectedObjectKey) + '" data-record-id="' + esc(metadata.selectedObjectRecordId) + '">' + groupCustomFields(selectedObjectFields).map(group => '<fieldset class="crm-custom-field-section"><legend>' + esc(group.section) + '</legend>' + group.fields.map(field => {
      const value = genericValues.get(field.key), raw = value == null ? '' : (typeof value === 'object' ? JSON.stringify(value) : String(value));
      let input = '<input name="' + esc(field.key) + '" value="' + esc(raw) + '">';
      if (field.type === 'long_text') input = '<textarea name="' + esc(field.key) + '">' + esc(raw) + '</textarea>';
      if (field.type === 'number' || field.type === 'currency') input = '<input type="number" step="any" name="' + esc(field.key) + '" value="' + esc(raw) + '">';
      if (field.type === 'date') input = '<input type="date" name="' + esc(field.key) + '" value="' + esc(raw) + '">';
      if (field.type === 'datetime') input = '<input type="datetime-local" name="' + esc(field.key) + '" value="' + esc(raw) + '">';
      if (field.type === 'boolean') input = '<select name="' + esc(field.key) + '"><option value="">—</option><option value="true" ' + (value === true ? 'selected' : '') + '>Да</option><option value="false" ' + (value === false ? 'selected' : '') + '>Нет</option></select>';
      if (field.type === 'select') input = '<select name="' + esc(field.key) + '"><option value="">—</option>' + (field.options || []).map(option => '<option value="' + esc(option.value) + '" ' + (value === option.value ? 'selected' : '') + '>' + esc(option.label) + '</option>').join('') + '</select>';
      if (field.nullable === false || field.settings?.required === true) input = input.replace('<input ', '<input required ').replace('<textarea ', '<textarea required ').replace('<select ', '<select required ');
      return '<label class="crm-custom-value-field"><span>' + esc(field.label) + '</span>' + input + '</label>';
    }).join('') + '</fieldset>').join('') + '<button class="primary-button" type="submit">Сохранить поля объекта</button></form>' : '<p class="crm-hint">Введите UUID записи и загрузите её, чтобы управлять значениями дополнительных полей.</p>') + '</section>';
  return '<section class="crm-panel crm-metadata-panel"><div class="crm-panel-heading"><div><p class="eyebrow">МОДЕЛЬ ДАННЫХ</p><h2>Объекты и поля</h2></div><span class="crm-muted">' + metadata.objects.length + ' объектов</span></div><p class="crm-hint">Добавляйте собственные поля. Их значения хранятся отдельно в PostgreSQL, без изменения основных таблиц CRM.</p><div class="crm-metadata-grid">' + cards + '</div>' + valuesForm + genericEditor + '</section>';
}
let crmCustomLeadValuesRequestSequence = 0;
async function loadCustomLeadValues() {
  const requestSequence = ++crmCustomLeadValuesRequestSequence;
  if (!crmState.metadata.loaded || !crmState.leads.length) {
    crmState.metadata.values = [];
    crmState.metadata.recordValues = [];
    crmState.metadata.valuesLoading = false;
    crmState.metadata.valuesError = '';
    return;
  }
  const leadIds = crmState.leads.map(item => item.lead_id);
  crmState.metadata.valuesLoading = true; crmState.metadata.valuesError = '';
  crmState.metadata.values = []; crmState.metadata.recordValues = [];
  try {
    const response = await crmRequest('/api/crm/metadata/objects/leads/records/values?ids=' + leadIds.map(encodeURIComponent).join(','));
    if (requestSequence !== crmCustomLeadValuesRequestSequence) return;
    crmState.metadata.recordValues = Array.isArray(response.items) ? response.items : [];
    crmState.metadata.values = crmState.metadata.recordValues.filter(item => item.recordId === crmState.selectedLeadId);
  } catch(error) {
    if (requestSequence === crmCustomLeadValuesRequestSequence) crmState.metadata.valuesError = error.message;
  } finally {
    if (requestSequence === crmCustomLeadValuesRequestSequence) crmState.metadata.valuesLoading = false;
  }
}
let crmObjectMetadataRequestSequence=0;
async function loadObjectMetadata() {
  const requestSequence=++crmObjectMetadataRequestSequence;
  crmState.metadata.loading = true;
  crmState.metadata.error = '';
  renderCrmWorkspace();
  try {
    const response = await crmRequest('/api/crm/metadata/objects');
    if(requestSequence!==crmObjectMetadataRequestSequence)return;
    crmState.metadata.objects = Array.isArray(response.items) ? response.items : [];
    crmState.metadata.loaded = true;
    await loadCustomLeadValues();
  } catch (error) {
    if(requestSequence===crmObjectMetadataRequestSequence)crmState.metadata.error = error.message;
  } finally {
    if(requestSequence===crmObjectMetadataRequestSequence){
      crmState.metadata.loading = false;
      renderCrmWorkspace();
    }
  }
}

let crmSalesAnalyticsRequestSequence = 0;
async function loadCrmSalesAnalytics(rangeDays=crmState.salesAnalytics.rangeDays) {
  const state=crmState.salesAnalytics;
  const requestSequence=++crmSalesAnalyticsRequestSequence;
  state.rangeDays=rangeDays; syncCrmSectionUrlState(); state.loading=true; state.error='';
  const end=new Date(); const start=new Date(end);
  start.setUTCDate(start.getUTCDate()-rangeDays+1);
  const from=start.toISOString().slice(0,10), to=end.toISOString().slice(0,10);
  state.from=from; state.to=to;
  renderCrmWorkspace();
  try {
    const params=new URLSearchParams({from,to,compare:'previous'});
    const response=await crmRequest('/api/crm/analytics/widgets?'+params.toString());
    if(requestSequence!==crmSalesAnalyticsRequestSequence||crmState.workspaceTab!=='analytics'||crmState.analyticsTab!=='sales')return;
    state.report=response.dashboard||null;
  } catch(error) {
    if(requestSequence===crmSalesAnalyticsRequestSequence&&crmState.workspaceTab==='analytics'&&crmState.analyticsTab==='sales')state.error=error.message;
  } finally {
    if(requestSequence===crmSalesAnalyticsRequestSequence) {
      state.loading=false;
      if(crmState.workspaceTab==='analytics'&&crmState.analyticsTab==='sales')renderCrmWorkspace();
    }
  }
}
function renderCrmSalesAnalyticsPanel() {
  const state=crmState.salesAnalytics,report=state.report,summary=report?.summary||{};
  const number=value=>Number(value||0).toLocaleString('ru-RU');
  const percent=(part,total)=>total?((Number(part||0)/Number(total))*100).toFixed(1).replace('.',',')+'%':'—';
  const showingSummary=report?.showings?.summary||{};
  const showingAgents=report?.showings?.agentActivity||[];
  const showingComparison=report?.showingsComparison?.summary||{};
  const showingMetricLabels={appointments:'Показы в периоде',upcoming:'Предстоящие в диапазоне',awaiting_result:'Прошедшие без результата',held:'Состоялись',buyer_no_show:'Неявки покупателей',other_not_held:'Не состоялись по другой причине',cancelled:'Отменены',held_follow_up_covered:'Следующий шаг создан',no_show_recontact_required:'Требуют повторного контакта',no_show_recontact_covered:'Повторный контакт запланирован',overdue_follow_up_tasks:'Просроченные задачи по показам'};
  const showingComparisonRows=Object.entries(showingMetricLabels).map(([key,label])=>{const item=showingComparison[key];return item?'<tr><td>'+esc(label)+'</td><td>'+number(item.previous)+'</td><td>'+number(item.current)+'</td><td>'+(item.delta>0?'+':'')+number(item.delta)+'</td></tr>':'';}).join('');
  const showingAgentRows=showingAgents.map(item=>'<tr><td>'+esc(item.agent_name||'Агент')+'</td><td>'+number(item.appointments)+'</td><td>'+number(item.upcoming)+'</td><td>'+number(item.awaiting_result)+'</td><td>'+number(item.held)+'</td><td>'+percent(item.held_follow_up_covered,item.held)+'</td><td>'+number(item.buyer_no_show)+'</td><td>'+percent(item.no_show_recontact_covered,item.buyer_no_show)+'</td><td>'+number(item.other_not_held)+'</td><td>'+number(item.cancelled)+'</td><td>'+number(item.overdue_follow_up_tasks)+'</td></tr>').join('');
  const labels={booking_confirmed:'Бронь подтверждена',documents_preparation:'Подготовка документов',mortgage_approval:'Одобрение ипотеки',contract_preparation:'Оформление у застройщика',contract_signed:'Договор подписан',registration:'Регистрация',completed:'Завершено',cancelled:'Закрыта без результата'};
  const stageCounts=report?.stageCounts||[],stageTotal=stageCounts.reduce((sum,item)=>sum+Number(item.deals||0),0);
  const stageRows=stageCounts.map(item=>'<tr><td>'+esc(labels[item.stage]||item.stage)+'</td><td>'+number(item.deals)+'</td><td>'+(stageTotal?((Number(item.deals||0)/stageTotal)*100).toFixed(1).replace('.',',')+'%':'—')+'</td></tr>').join('');
  const stageTransitionRows=(report?.stageTransitions||[]).map(item=>'<tr><td>'+esc(labels[item.stage]||item.stage)+'</td><td>'+esc(item.to_stage?(labels[item.to_stage]||item.to_stage):'Все переходы')+'</td><td>'+number(item.entered_deals)+'</td><td>'+number(item.transitioned_deals)+'</td><td>'+(item.to_stage&&item.transition_rate_percent!=null?number(item.transition_rate_percent)+'%':'—')+'</td><td>'+(item.to_stage?'—':number(item.not_advanced_by_period_end))+'</td></tr>').join('');
  const stageTransitionComparisonRows=(report?.stageTransitionComparison||[]).map(item=>'<tr><td>'+esc(labels[item.stage]||item.stage)+'</td><td>'+esc(item.to_stage?(labels[item.to_stage]||item.to_stage):'Все переходы')+'</td><td>'+number(item.entered_deals.previous)+'</td><td>'+number(item.entered_deals.current)+'</td><td>'+number(item.transitioned_deals.previous)+'</td><td>'+number(item.transitioned_deals.current)+'</td><td>'+(item.transition_rate_percent.previous==null?'—':number(item.transition_rate_percent.previous)+'%')+'</td><td>'+(item.transition_rate_percent.current==null?'—':number(item.transition_rate_percent.current)+'%')+'</td><td>'+(item.transition_rate_percent.delta==null?'—':(item.transition_rate_percent.delta>0?'+':'')+number(item.transition_rate_percent.delta)+' п.п.')+'</td><td>'+(item.to_stage?'—':number(item.not_advanced_by_period_end.previous)+' / '+number(item.not_advanced_by_period_end.current))+'</td></tr>').join('');
   const bottleneckRows=(report?.stageBottlenecks||[]).map(item=>'<tr><td>'+esc(labels[item.stage]||item.stage)+'</td><td>'+number(item.active_deals)+'</td><td>'+number(item.average_age_hours)+' ч</td><td>'+number(item.median_age_hours)+' ч</td><td>'+number(item.max_age_hours)+' ч</td><td>'+number(item.deals_older_than_24h)+'</td><td>'+number(item.deals_older_than_72h)+'</td><td>'+number(item.deals_older_than_7d)+'</td></tr>').join('');
  const agentRows=(report?.agents||[]).map(item=>'<tr><td>'+esc(item.agent_name||'Агент')+'</td><td>'+number(item.bookings)+'</td><td>'+number(item.won)+'</td><td>'+number(item.completed)+'</td><td>'+number(item.cancelled)+'</td><td>'+number(item.active)+'</td></tr>').join('');
  const durationRows=(report?.stageDurations||[]).map(item=>'<tr><td>'+esc(labels[item.stage]||item.stage)+'</td><td>'+number(item.samples)+'</td><td>'+number(item.average_hours)+' ч</td><td>'+number(item.median_hours)+' ч</td></tr>').join('');
  const activityRows=(report?.agentActivity||[]).map(item=>'<tr><td>'+esc(item.agent_name||'Агент')+'</td><td>'+number(item.first_responses)+'</td><td>'+(item.average_first_response_hours==null?'—':number(item.average_first_response_hours)+' ч')+'</td><td>'+(item.median_first_response_hours==null?'—':number(item.median_first_response_hours)+' ч')+'</td><td>'+number(item.outbound_interactions)+'</td><td>'+number(item.meetings_logged)+'</td><td>'+number(item.completed_tasks)+'</td><td>'+number(item.overdue_open_tasks)+'</td></tr>').join('');
   const agentOutcomeComparisonRows=(report?.agentOutcomeComparison||[]).map(item=>'<tr><td>'+esc(item.agent_name)+'</td><td>'+number(item.bookings.current)+'</td><td>'+number(item.bookings.previous)+'</td><td>'+(item.bookings.delta>0?'+':'')+number(item.bookings.delta)+'</td><td>'+number(item.completed.current)+'</td><td>'+number(item.completed.previous)+'</td><td>'+(item.completed.delta>0?'+':'')+number(item.completed.delta)+'</td></tr>').join('');
   const responseTimeByAgent=new Map((report?.agentResponseTimeComparison||[]).map(item=>[item.agent_id,item]));
   const agentActivityComparisonRows=(report?.agentActivityComparison||[]).map(item=>{const timing=responseTimeByAgent.get(item.agent_id)||{};const avg=timing.average_first_response_hours,median=timing.median_first_response_hours;return '<tr><td>'+esc(item.agent_name)+'</td><td>'+number(item.first_responses.current)+'</td><td>'+number(item.first_responses.previous)+'</td><td>'+number(item.outbound_interactions.current)+'</td><td>'+number(item.outbound_interactions.previous)+'</td><td>'+number(item.meetings_logged.current)+'</td><td>'+number(item.meetings_logged.previous)+'</td><td>'+number(item.completed_tasks.current)+'</td><td>'+number(item.completed_tasks.previous)+'</td><td>'+(avg?.current==null?'—':number(avg.current)+' ч')+'</td><td>'+(avg?.previous==null?'—':number(avg.previous)+' ч')+'</td><td>'+(median?.current==null?'—':number(median.current)+' ч')+'</td><td>'+(median?.previous==null?'—':number(median.previous)+' ч')+'</td></tr>';}).join('');
  const sourceRows=(report?.sources||[]).map(item=>{const hours=value=>value==null?'—':number(value)+' ч';return '<tr><td>'+esc(item.source||'Не указан')+'</td><td>'+esc(item.channel||'—')+'</td><td>'+number(item.leads)+'</td><td>'+number(item.leads_with_first_response)+'</td><td>'+(item.leads==null||Number(item.leads)===0?'—':number((Number(item.leads_with_first_response||0)/Number(item.leads)*100).toFixed(1))+'%')+'</td><td>'+hours(item.average_first_response_hours)+'</td><td>'+hours(item.median_first_response_hours)+'</td><td>'+number(item.bookings)+'</td><td>'+(item.booking_conversion_percent==null?'—':number(item.booking_conversion_percent)+'%')+'</td><td>'+number(item.completed_deals)+'</td><td>'+(item.completed_lead_conversion_percent==null?'—':number(item.completed_lead_conversion_percent)+'%')+'</td><td>'+number(item.leads_with_cancelled_booking)+'</td><td>'+(item.booking_cancellation_rate_percent==null?'—':number(item.booking_cancellation_rate_percent)+'%')+'</td><td>'+(item.booking_completion_rate_percent==null?'—':number(item.booking_completion_rate_percent)+'%')+'</td><td>'+hours(item.average_lead_to_booking_hours)+'</td><td>'+hours(item.median_lead_to_booking_hours)+'</td><td>'+hours(item.average_booking_to_completion_hours)+'</td><td>'+hours(item.median_booking_to_completion_hours)+'</td></tr>';}).join('');
   const sourceComparisonRows=(report?.sourceComparison||[]).map(item=>{const rate=x=>x==null?'—':number(x)+'%';const hours=x=>x==null?'—':number(x)+' ч';return '<tr><td>'+esc(item.source||'Не указан')+'</td><td>'+esc(item.channel||'—')+'</td><td>'+number(item.leads.current)+'</td><td>'+number(item.leads.previous)+'</td><td>'+rate(item.first_response_rate.current)+'</td><td>'+rate(item.first_response_rate.previous)+'</td><td>'+hours(item.average_first_response_hours.current)+'</td><td>'+hours(item.average_first_response_hours.previous)+'</td><td>'+hours(item.median_first_response_hours.current)+'</td><td>'+hours(item.median_first_response_hours.previous)+'</td><td>'+rate(item.booking_conversion.current)+'</td><td>'+rate(item.booking_conversion.previous)+'</td><td>'+rate(item.completed_lead_conversion.current)+'</td><td>'+rate(item.completed_lead_conversion.previous)+'</td><td>'+rate(item.booking_cancellation_rate.current)+'</td><td>'+rate(item.booking_cancellation_rate.previous)+'</td><td>'+rate(item.booking_completion_rate.current)+'</td><td>'+rate(item.booking_completion_rate.previous)+'</td><td>'+hours(item.average_lead_to_booking_hours.current)+'</td><td>'+hours(item.average_lead_to_booking_hours.previous)+'</td><td>'+hours(item.average_booking_to_completion_hours.current)+'</td><td>'+hours(item.average_booking_to_completion_hours.previous)+'</td></tr>';}).join('');
  const metricCards=(Array.isArray(report?.metrics)?report.metrics:[]).map(item=>'<article><span>'+esc(item.label||item.key)+'</span><strong>'+(item.value==null?'—':number(item.value)+(item.unit==='percent'?'%':item.unit==='hours'?' ч':''))+'</strong></article>').join('');
  const comparisonLabels={leads_received:'Получено лидов',bookings:'Бронирования',booking_conversion:'Конверсия в бронирование',completed_deals:'Завершённые сделки',completion_conversion:'Доля завершённых броней',cancelled_bookings:'Отменённые брони',booking_cancellation_rate:'Доля отменённых броней',booking_completion_rate:'Доля завершённых броней',leads_with_cancelled_booking:'Лиды с отменённой бронью',active_bookings:'Активные брони',utm_attributed_leads:'Лиды с UTM',leads_with_first_response:'Лиды с первым ответом',first_response_rate:'Доля лидов с первым ответом',average_first_response_hours:'Среднее время первого ответа',median_first_response_hours:'Медианное время первого ответа'};
  const comparisonRows=Object.entries(report?.comparison?.metrics||{}).map(([key,item])=>{
    const isRate=['booking_conversion','completion_conversion','first_response_rate','booking_cancellation_rate','booking_completion_rate'].includes(key);
    const isHours=['average_first_response_hours','median_first_response_hours'].includes(key);
    const unit=isRate?' п.п.':isHours?' ч':'';
    const delta=item.delta==null?'—':(item.delta>0?'+':'')+number(item.delta)+unit;
    const previous=item.previous==null?'—':number(item.previous)+(isRate?'%':isHours?' ч':'');
    const current=item.current==null?'—':number(item.current)+(isRate?'%':isHours?' ч':'');
    const percentDelta=item.deltaPercent==null?'':' ('+(item.deltaPercent>0?'+':'')+number(item.deltaPercent)+'%)';
    return '<tr><td>'+esc(comparisonLabels[key]||key)+'</td><td>'+previous+'</td><td>'+current+'</td><td>'+delta+percentDelta+'</td></tr>';
  }).join('');
  const funnel=Array.isArray(report?.funnel)?report.funnel:[];
  const funnelMax=Math.max(0,...funnel.map(item=>Number(item.value)||0));
  const funnelRows=funnel.map(item=>{const value=Math.max(0,Number(item.value)||0);const width=funnelMax>0?Math.max(0,Math.min(100,value/funnelMax*100)):0;return '<div class="crm-funnel-row"><div class="crm-funnel-label"><strong>'+esc(item.label||item.key)+'</strong><span>'+number(value)+(item.conversion_percent==null?'':' · '+number(item.conversion_percent)+'%')+'</span></div><div class="crm-funnel-track" role="img" aria-label="'+esc(item.label||item.key)+': '+number(value)+'"><span style="width:'+width.toFixed(2)+'%"></span></div></div>';}).join('');
  return '<section class="crm-panel crm-sales-analytics"><div class="crm-panel-heading"><div><p class="eyebrow">УПРАВЛЕНИЕ / АНАЛИТИКА</p><h2>Продажи и воронка</h2><p class="crm-muted">'+esc(state.from||'')+' — '+esc(state.to||'')+'</p></div><div class="crm-view-toolbar"><button type="button" class="outline-button" data-sales-range="30" '+(state.rangeDays===30?'aria-pressed="true"':'')+'>30 дней</button><button type="button" class="outline-button" data-sales-range="90" '+(state.rangeDays===90?'aria-pressed="true"':'')+'>90 дней</button><button type="button" class="outline-button" data-sales-refresh '+(state.loading?'disabled':'')+'>Обновить</button></div></div>'+
  '<p class="crm-hint">Все платежи и переводы выполняются в банке или кассе вне KEY OS. Здесь фиксируются уже состоявшиеся движения и контролируется их учёт и сверка.</p>'+(state.error?'<div class="crm-error" role="alert">'+esc(state.error)+'</div>':'')+
  (state.loading&&!report?'<p class="crm-empty">Загружаем аналитику…</p>':!report?'<p class="crm-empty">Нет данных для отчёта.</p>':
  '<div class="crm-metrics">'+(metricCards||'<article><span>Новые лиды</span><strong>'+number(summary.leads_received)+'</strong></article><article><span>Лиды с бронью</span><strong>'+number(summary.leads_with_booking)+'</strong></article><article><span>Конверсия в бронь</span><strong>'+percent(summary.leads_with_booking,summary.leads_received)+'</strong></article><article><span>Выиграно · договор подписан</span><strong>'+number(summary.won_deals)+'</strong></article><article><span>Завершено операционно</span><strong>'+number(summary.completed_deals)+'</strong></article><article><span>Отменённые брони</span><strong>'+number(summary.cancelled_bookings)+'</strong></article><article><span>Активные сделки</span><strong>'+number(summary.active_bookings)+'</strong></article>')+'</div>'+(report?.comparison?'<section class="crm-panel"><div class="crm-panel-heading"><div><h3>Динамика к предыдущему периоду</h3><p class="crm-muted">'+esc(report.comparison.period.from)+' — '+esc(report.comparison.period.to)+'</p></div></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Показатель</th><th>Предыдущий период</th><th>Текущий период</th><th>Изменение</th></tr></thead><tbody>'+(comparisonRows||'<tr><td colspan="4">Нет данных для сравнения</td></tr>')+'</tbody></table></div></section>':'')+
  '<section class="crm-panel crm-funnel-panel"><div class="crm-panel-heading"><div><h3>Воронка сделок</h3><p class="crm-muted">Когорта лидов, полученных за выбранный период</p></div></div><div class="crm-funnel">'+(funnelRows||'<p class="crm-empty">Нет данных по воронке</p>')+'</div></section>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><div><h3>Показы — операционный контроль</h3><p class="crm-muted">Когорта по дате назначенного показа; это отдельный срез активности, не конверсия лидов в бронирование.</p></div></div>'+
  '<div class="crm-metrics">'+
  '<article><span>Показы в периоде</span><strong>'+number(showingSummary.appointments)+'</strong></article>'+
  '<article><span>Предстоящие в диапазоне</span><strong>'+number(showingSummary.upcoming)+'</strong></article>'+
  '<article><span>Прошедшие без результата</span><strong>'+number(showingSummary.awaiting_result)+'</strong></article>'+
  '<article><span>Состоялись</span><strong>'+number(showingSummary.held)+'</strong></article>'+
  '<article><span>Неявки покупателей</span><strong>'+number(showingSummary.buyer_no_show)+'</strong></article>'+
  '<article><span>Не состоялись по другой причине</span><strong>'+number(showingSummary.other_not_held)+'</strong></article>'+
  '<article><span>Отменены</span><strong>'+number(showingSummary.cancelled)+'</strong></article>'+
  '<article><span>Просроченные задачи по показам</span><strong>'+number(showingSummary.overdue_follow_up_tasks)+'</strong></article>'+
  '</div>'+
  '<div class="crm-layout"><section class="crm-panel"><div class="crm-panel-heading"><h3>Следующий шаг после показа</h3></div><div class="crm-metrics"><article><span>Состоявшиеся показы (знаменатель покрытия)</span><strong>'+number(showingSummary.held_follow_up_denominator)+'</strong></article><article><span>Задача создана</span><strong>'+number(showingSummary.held_follow_up_covered)+'</strong><small>'+percent(showingSummary.held_follow_up_covered,showingSummary.held_follow_up_denominator)+'</small></article></div></section>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Повторный контакт после неявки</h3></div><div class="crm-metrics"><article><span>Неявки, требующие контакта</span><strong>'+number(showingSummary.no_show_recontact_required)+'</strong></article><article><span>Задача создана</span><strong>'+number(showingSummary.no_show_recontact_covered)+'</strong><small>'+percent(showingSummary.no_show_recontact_covered,showingSummary.no_show_recontact_required)+'</small></article></div></section></div>'+
  (report?.showingsComparison?'<section class="crm-panel"><div class="crm-panel-heading"><h3>Динамика показов к предыдущему периоду</h3><p class="crm-muted">'+esc(report.showingsComparison.period.from)+' — '+esc(report.showingsComparison.period.to)+'</p></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Показатель</th><th>Ранее</th><th>Сейчас</th><th>Δ</th></tr></thead><tbody>'+(showingComparisonRows||'<tr><td colspan="4">Нет данных для сравнения</td></tr>')+'</tbody></table></div></section>':'')+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Показы по ответственному агенту</h3><p class="crm-muted">Атрибуция по ответственному, закреплённому на момент показа, а не по создателю события или текущему владельцу лида.</p></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Агент</th><th>Всего</th><th>Предстоящие в диапазоне</th><th>Без результата</th><th>Состоялись</th><th>Следующий шаг</th><th>Неявки</th><th>Повторный контакт</th><th>Другие причины</th><th>Отменены</th><th>Просроченные задачи</th></tr></thead><tbody>'+(showingAgentRows||'<tr><td colspan="11">Нет показов по ответственным агентам за период</td></tr>')+'</tbody></table></div></section>'+
  '<p class="crm-hint">Период определяется по starts_at показа. «Прошедшие без результата» — события, у которых ends_at уже прошло, результат не записан и событие не отменено. Задача считается покрытием, если по событию существует задача не в статусе «Отменена». Процент покрытия рассчитывается только от состоявшихся показов или неявок соответственно. Это контроль регистрации следующего действия, а не оценка качества работы агента.</p></section>'+
  (report?.comparison?'<section class="crm-panel"><div class="crm-panel-heading"><div><h3>Динамика переходов между этапами</h3><p class="crm-muted">Сравнение когорт входа в этап за два равных периода; изменение конверсии показано в процентных пунктах.</p></div></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Этап</th><th>Следующий этап</th><th>Вошли ранее</th><th>Вошли сейчас</th><th>Перешли ранее</th><th>Перешли сейчас</th><th>Конверсия ранее</th><th>Конверсия сейчас</th><th>Δ конверсии</th><th>Без следующего события ранее / сейчас</th></tr></thead><tbody>'+(stageTransitionComparisonRows||'<tr><td colspan="10">Нет данных для сравнения переходов</td></tr>')+'</tbody></table></div></section>':'')+
  '<section class="crm-panel"><div class="crm-panel-heading"><div><h3>Текущий портфель по этапам</h3><p class="crm-muted">Брони по лидам выбранного периода; статус на конец периода.</p></div></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Этап</th><th>Сделок</th><th>Доля</th></tr></thead><tbody>'+(stageRows||'<tr><td colspan="3">Нет бронирований в выбранной когорте</td></tr>')+'</tbody></table></div></section>'+
     '<section class="crm-panel"><div class="crm-panel-heading"><div><h3>Переходы между этапами</h3><p class="crm-muted">Когорта: сделки, вошедшие в этап в выбранном периоде. Конверсия показывает долю входов, после которых следующий этап зафиксирован до конца периода. Строка «Все переходы» показывает общий итог по этапу и число сделок без следующего события к концу периода; строки ниже раскрывают фактические направления переходов.</p></div></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Из этапа</th><th>Следующий этап</th><th>Вошли в этап</th><th>Перешли</th><th>Конверсия перехода</th><th>Без следующего перехода к концу периода</th></tr></thead><tbody>'+(stageTransitionRows||'<tr><td colspan="6">Нет переходов в выбранной когорте</td></tr>')+'</tbody></table></div></section>'+
     '<section class="crm-panel"><div class="crm-panel-heading"><div><h3>Узкие места воронки</h3><p class="crm-muted">Возраст активных сделок на конец выбранного периода. Пороговые интервалы — аналитические срезы, не нормативы SLA.</p></div></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Этап</th><th>Активных сделок</th><th>Средний возраст</th><th>Медианный возраст</th><th>Максимальный возраст</th><th>Старше 24 ч</th><th>Старше 72 ч</th><th>Старше 7 дней</th></tr></thead><tbody>'+(bottleneckRows||'<tr><td colspan="8">Нет активных сделок в выбранной когорте</td></tr>')+'</tbody></table></div></section>'+'<section class="crm-panel"><div class="crm-panel-heading"><div><h3>Эффективность источников</h3><p class="crm-muted">Первый ответ — от получения лида до первого исходящего взаимодействия в CRM.</p></div></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Источник</th><th>Канал</th><th>Лиды</th><th>С первым ответом</th><th>Доля ответов</th><th>Среднее время</th><th>Медианное время</th><th>Брони</th><th>Конверсия в бронь</th><th>Завершено</th><th>Конверсия в сделку</th><th>Лиды с отменой</th><th>Отмены / брони</th><th>Завершение / брони</th><th>Среднее до брони</th><th>Медиана до брони</th><th>Среднее до завершения</th><th>Медиана до завершения</th></tr></thead><tbody>'+(sourceRows||'<tr><td colspan="18">Нет данных по источникам</td></tr>')+'</tbody></table></div></section>'+
   (report?.comparison?'<section class="crm-panel"><div class="crm-panel-heading"><h3>Динамика источников</h3><p class="crm-muted">Сопоставление source/channel по когортам двух равных периодов.</p></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Источник</th><th>Канал</th><th>Лиды сейчас</th><th>Лиды ранее</th><th>Ответы сейчас</th><th>Ответы ранее</th><th>Средний ответ сейчас</th><th>Средний ответ ранее</th><th>Медиана ответа сейчас</th><th>Медиана ответа ранее</th><th>Конверсия в бронь сейчас</th><th>Конверсия в бронь ранее</th><th>Конверсия в сделку сейчас</th><th>Конверсия в сделку ранее</th><th>Отмены / брони сейчас</th><th>Отмены / брони ранее</th><th>Завершение / брони сейчас</th><th>Завершение / брони ранее</th><th>Среднее до брони сейчас</th><th>Среднее до брони ранее</th><th>Среднее до завершения сейчас</th><th>Среднее до завершения ранее</th></tr></thead><tbody>'+(sourceComparisonRows||'<tr><td colspan="22">Нет данных для сравнения источников</td></tr>')+'</tbody></table></div></section>':'')+
  '<div class="crm-layout"><section class="crm-panel"><div class="crm-panel-heading"><h3>Результаты агентов</h3></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Агент</th><th>Брони</th><th>Выиграно · договор подписан</th><th>Завершено</th><th>Закрыто без результата</th><th>В работе</th></tr></thead><tbody>'+(agentRows||'<tr><td colspan="6">Нет броней за выбранный период</td></tr>')+'</tbody></table></div></section><section class="crm-panel"><div class="crm-panel-heading"><h3>Время на этапах</h3></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Этап</th><th>Выборка</th><th>Среднее</th><th>Медиана</th></tr></thead><tbody>'+(durationRows||'<tr><td colspan="4">Недостаточно завершённых переходов</td></tr>')+'</tbody></table></div></section></div>'+
   (report?.comparison?'<section class="crm-panel"><div class="crm-panel-heading"><h3>Сравнение результатов агентов</h3><p class="crm-muted">Бронирования и завершения относятся к booking_agent_id.</p></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Агент</th><th>Брони сейчас</th><th>Брони ранее</th><th>Δ</th><th>Завершено сейчас</th><th>Завершено ранее</th><th>Δ</th></tr></thead><tbody>'+(agentOutcomeComparisonRows||'<tr><td colspan="7">Нет данных для сравнения</td></tr>')+'</tbody></table></div></section>':'')+
  '<section class="crm-panel"><div class="crm-panel-heading"><div><h3>Операционная активность агентов</h3><p class="crm-muted">Показатели по событиям CRM за выбранный период; просроченные задачи — текущий открытый остаток.</p></div></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Агент</th><th>Первые ответы</th><th>Среднее время ответа</th><th>Медиана ответа</th><th>Исходящие контакты</th><th>Встречи</th><th>Выполнено задач</th><th>Просрочено сейчас</th></tr></thead><tbody>'+(activityRows||'<tr><td colspan="8">Нет активности за выбранный период</td></tr>')+'</tbody></table></div></section>'+
   (report?.comparison?'<section class="crm-panel"><div class="crm-panel-heading"><h3>Сравнение операционной активности</h3><p class="crm-muted">Активность относится к фактическому автору события (actor_id), отдельно от результатов бронирований.</p></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Агент</th><th>Ответы сейчас</th><th>Ответы ранее</th><th>Исходящие сейчас</th><th>Исходящие ранее</th><th>Встречи сейчас</th><th>Встречи ранее</th><th>Задачи сейчас</th><th>Задачи ранее</th><th>Средний ответ сейчас</th><th>Средний ответ ранее</th><th>Медиана ответа сейчас</th><th>Медиана ответа ранее</th></tr></thead><tbody>'+(agentActivityComparisonRows||'<tr><td colspan="13">Нет данных для сравнения</td></tr>')+'</tbody></table></div></section>':'')+
  '<p class="crm-hint">Время первого ответа считается от получения лида до первого исходящего взаимодействия, привязанного к лиду. Встречи считаются по взаимодействиям с каналом «встреча». Активность относится к фактическому автору события (actor_id), а бронирования — к booking_agent_id; эти показатели не объединяются в одну персональную конверсию. Время на этапах пока не распределяется по агентам: историческая привязка ответственного к каждому переходу не подтверждена. Показатели отражают только зарегистрированные в CRM события и не заменяют оценку качества общения. Выручка и фактически полученная комиссия показываются только в финансовом контуре.</p>')+'</section>';
}
function crmFinanceMovementHistoryUrl(state, limit, offset) {
  const params = new URLSearchParams({ from: state.from, to: state.to, limit: String(limit), offset: String(offset) });
  const filters = {
    type: state.movementFilters.type,
    direction: state.movementFilters.direction,
    currency: state.movementFilters.currency,
    status: state.movementFilters.status
  };
  for (const [key, value] of Object.entries(filters)) {
    if (typeof value === 'string' && value.trim()) params.set(key, value.trim());
  }
  return '/api/crm/finance/movements/history?' + params.toString();
}
async function loadCrmFinanceOverview(rangeDays=crmState.finance.rangeDays) {
  const state=crmState.finance,loadSequence=++state.requestSequence;const isCurrentLoad=()=>loadSequence===state.requestSequence&&crmState.workspaceTab==='finance';state.rangeDays=rangeDays;syncCrmSectionUrlState();state.loading=true;state.error='';state.partialErrors={};state.loadedSections={};state.truncation={};state.accountBalances=null;state.report=null;state.deals=[];state.unreconciled=[];state.movements=[];state.expenses=[];state.compensation=[];state.compensationPayouts=[];state.compensationSummary=[];state.compensationTotals=[];state.compensationBalancesByMonth=[];state.compensationBalancesAsOfDate='';
  const end=new Date();const start=new Date(end);start.setUTCDate(start.getUTCDate()-rangeDays+1);
  state.from=start.toISOString().slice(0,10);state.to=end.toISOString().slice(0,10);const pages=state.pagination;for(const [key,limit] of Object.entries({deals:200,unreconciled:100,movements:100,expenses:200,compensation:200,payouts:200}))pages[key]={offset:0,limit,hasMore:false,loading:false};renderCrmWorkspace();
  try {
  const params=new URLSearchParams({from:state.from,to:state.to});const summaryEnd=new Date();const summaryStart=new Date(Date.UTC(summaryEnd.getUTCFullYear(),summaryEnd.getUTCMonth()-11,1));const summaryParams=new URLSearchParams({from:summaryStart.toISOString().slice(0,10),to:summaryEnd.toISOString().slice(0,10)});
  const requests=[['balances','Остатки по счетам',()=>crmRequest('/api/crm/finance/accounts/balances')],['report','Обзор финансов',()=>crmRequest('/api/crm/finance/overview?'+params.toString())],['deals','Сделки',()=>crmRequest('/api/crm/finance/deals?limit=200&offset=0')],['unreconciled','Очередь сверки',()=>crmRequest('/api/crm/finance/unreconciled-movements?limit=100&offset=0')],['movements','История движений',()=>crmRequest(crmFinanceMovementHistoryUrl(state,100,0))],['expenses','Расходы',()=>crmRequest('/api/crm/finance/expenses?limit=200&offset=0')],['compensation','Вознаграждения',()=>crmRequest('/api/crm/finance/agent-compensation?limit=200&offset=0')],['summary','Помесячная ведомость',()=>crmRequest('/api/crm/finance/agent-compensation/summary?'+summaryParams.toString())]];
  const results=await Promise.allSettled(requests.map(([,label,run])=>run()));if(!isCurrentLoad())return;state.partialErrors={};
  results.forEach((result,index)=>{const [key,label]=requests[index];if(result.status==='rejected'){state.partialErrors[key]=label+': '+(result.reason?.message||'ошибка загрузки');return;}const value=result.value;const valid=key==='balances'?Array.isArray(value?.accounts)&&Array.isArray(value?.unallocated):key==='report'?!!value?.report&&typeof value.report==='object':key==='summary'?Array.isArray(value?.items)&&Array.isArray(value?.totals)&&Array.isArray(value?.balancesByMonth):Array.isArray(value?.items);if(!valid){state.partialErrors[key]=label+': некорректный формат ответа';return;}state.loadedSections[key]=true;if(key==='balances')state.accountBalances=value;else if(key==='report')state.report=value.report||null;else if(key==='deals'){state.deals=Array.isArray(value.items)?value.items:[];pages.deals.hasMore=value.hasMore===true;}else if(key==='unreconciled'){state.unreconciled=Array.isArray(value.items)?value.items:[];pages.unreconciled.hasMore=value.hasMore===true;}else if(key==='movements'){state.movements=Array.isArray(value.items)?value.items:[];pages.movements.hasMore=value.hasMore===true;}else if(key==='expenses'){state.expenses=Array.isArray(value.items)?value.items:[];pages.expenses.hasMore=value.hasMore===true;}else if(key==='compensation'){state.compensation=Array.isArray(value.items)?value.items:[];state.compensationPayouts=Array.isArray(value.payouts)?value.payouts:[];pages.compensation.hasMore=value.hasMore===true;pages.payouts.hasMore=value.payoutsHasMore===true;}else if(key==='summary'){state.compensationSummary=Array.isArray(value.items)?value.items:[];state.compensationTotals=Array.isArray(value.totals)?value.totals:[];state.compensationBalancesByMonth=Array.isArray(value.balancesByMonth)?value.balancesByMonth:[];state.compensationBalancesAsOfDate=typeof value.asOfDate==='string'?value.asOfDate:'';}});
  state.truncation={unreconciled:pages.unreconciled.hasMore,movements:pages.movements.hasMore,expenses:pages.expenses.hasMore,deals:pages.deals.hasMore,compensation:pages.compensation.hasMore,payouts:pages.payouts.hasMore};
  } catch(error) { if(isCurrentLoad())state.error=error.message||'Не удалось загрузить финансовые данные'; }
  finally{if(isCurrentLoad()){state.loading=false;renderCrmWorkspace();}}
}
async function refreshCrmFinanceAfterMutation({dealId=null}={}) {
 const state=crmState.finance,failures=[];
 if(crmState.workspaceTab!=='finance')return true;
 if(dealId&&state.selectedDealFinanceId===dealId){
  await loadCrmDealFinanceEvidence(dealId);
  if(crmState.workspaceTab==='finance'&&state.selectedDealFinanceId===dealId&&state.dealFinanceError)failures.push('доказательства сделки: '+state.dealFinanceError);
 }
 if(crmState.workspaceTab!=='finance')return failures.length===0;
 await loadCrmFinanceOverview(state.rangeDays);
 if(crmState.workspaceTab!=='finance')return failures.length===0;
 if(state.error)failures.push('финансовый обзор: '+state.error);
 for(const message of Object.values(state.partialErrors||{}))failures.push(message);
 if(failures.length)toast('Операция сохранена, но обновление данных не завершилось: '+failures.join('; ')+'. Повторите обновление обзора; не отправляйте операцию повторно.','error');
 return failures.length===0;
}

async function loadMoreCrmFinance(collection) {
  const state=crmState.finance,page=state.pagination?.[collection];
  const routes={
    deals:'/api/crm/finance/deals',
    unreconciled:'/api/crm/finance/unreconciled-movements',
    movements:'/api/crm/finance/movements/history',
    expenses:'/api/crm/finance/expenses',
    compensation:'/api/crm/finance/agent-compensation',
    payouts:'/api/crm/finance/agent-compensation'
  };
  if(!page||!routes[collection]||!page.hasMore||page.loading)return;
  const overviewSequence=state.requestSequence;
  page.loading=true;renderCrmWorkspace();
  try{
    const offset=page.offset+page.limit;
    const url=collection==='movements'?crmFinanceMovementHistoryUrl(state,page.limit,offset):routes[collection]+'?'+new URLSearchParams({limit:String(page.limit),offset:String(offset)}).toString();
    const value=await crmRequest(url);
    if(state.requestSequence!==overviewSequence||state.pagination?.[collection]!==page||crmState.workspaceTab!=='finance')return;
    if(collection==='deals')state.deals=[...state.deals,...(value.items||[])];
    if(collection==='unreconciled')state.unreconciled=[...state.unreconciled,...(value.items||[])];
    if(collection==='movements')state.movements=[...state.movements,...(value.items||[])];
    if(collection==='expenses')state.expenses=[...state.expenses,...(value.items||[])];
    if(collection==='compensation')state.compensation=[...state.compensation,...(value.items||[])];
    if(collection==='payouts')state.compensationPayouts=[...state.compensationPayouts,...(value.payouts||[])];
    page.offset=offset;
    page.hasMore=collection==='payouts'?value.payoutsHasMore===true:value.hasMore===true;
    state.truncation[collection]=page.hasMore;
  }catch(error){
    if(state.requestSequence===overviewSequence&&state.pagination?.[collection]===page&&crmState.workspaceTab==='finance')toast('Не удалось загрузить следующую страницу: '+error.message,'error');
  }finally{
    if(state.pagination?.[collection]===page){
      page.loading=false;
      if(crmState.workspaceTab==='finance')renderCrmWorkspace();
    }
  }
}
let crmMarketingAnalyticsRequestSequence = 0;
async function loadCrmMarketingAnalytics(rangeDays=crmState.marketingAnalytics.rangeDays) {
  const state=crmState.marketingAnalytics;
  const requestSequence=++crmMarketingAnalyticsRequestSequence;
  const isCurrentLoad=()=>requestSequence===crmMarketingAnalyticsRequestSequence&&crmState.workspaceTab==='marketing';
  state.rangeDays=rangeDays; syncCrmSectionUrlState(); state.loading=true; state.error='';
  const end=new Date(); const start=new Date(end);
  start.setUTCDate(start.getUTCDate()-rangeDays+1);
  state.from=start.toISOString().slice(0,10); state.to=end.toISOString().slice(0,10);
  renderCrmWorkspace();
  try {
    const params=new URLSearchParams({from:state.from,to:state.to});
    const response=await crmRequest('/api/crm/analytics/marketing?'+params.toString());
    if(!isCurrentLoad())return;
    state.report=response.report||null;
    state.reviewLoading=true;state.reviewError='';
    try{
      const [campaigns,observations,mappings]=await Promise.all([
        crmRequest('/api/crm/marketing/campaigns'),
        crmRequest('/api/crm/marketing/campaigns/utm-observations?'+params.toString()),
        crmRequest('/api/crm/marketing/campaigns/utm-mappings')
      ]);
      if(!isCurrentLoad())return;
      state.campaigns=campaigns.items||[];
      state.utmObservations=observations.items||[];
      state.reviewHasMore=Boolean(observations.hasMore);
      state.utmMappings=mappings.items||[];
    }catch(reviewError){if(isCurrentLoad())state.reviewError=reviewError.message;}
    finally{state.reviewLoading=false;}
  } catch(error) { if(isCurrentLoad())state.error=error.message; }
  finally { if(isCurrentLoad()){state.loading=false;renderCrmWorkspace();} }
}
function renderCrmMarketingAnalyticsPanel() {
  const state=crmState.marketingAnalytics,report=state.report,summary=report?.summary||{};
  const number=value=>Number(value||0).toLocaleString('ru-RU');
  const percent=(part,total)=>total?((Number(part||0)/Number(total))*100).toFixed(1).replace('.',',')+'%':'—';
  const spend=(report?.spendRows||[]);
  const reconciliationRows=(report?.spendReconciliation||[]).map(item=>{
    const labels={campaign_id_missing:'Нет Campaign ID',explicit_utm_mapping:'Связано по проверенной UTM-связке',no_matching_leads_for_campaign:'Пока нет лидов по этой кампании'};
    return '<tr><td>'+esc(item.campaign_name||'—')+'</td><td><code>'+esc(item.campaign_id||'—')+'</code></td><td>'+esc(item.source||'—')+' / '+esc(item.channel||'—')+' / '+esc(item.campaign||'—')+'</td><td>'+number(item.total_spend)+' '+esc(item.currency)+'</td><td>'+number(item.campaign_attributed_leads)+'</td><td>'+esc(labels[item.match_status]||'Требует проверки')+'</td></tr>';
  }).join('');
  const directoryReviewRows=(()=>{
    const dimensions=[
      ['Источник лида',(report?.sources||[]).map(x=>x.source)],
      ['UTM source',(report?.campaigns||[]).map(x=>x.utm_source)],
      ['Канал лида',(report?.sources||[]).map(x=>x.channel)],
      ['UTM medium',(report?.campaigns||[]).map(x=>x.utm_medium)],
      ['Источник расхода',spend.map(x=>x.source)],
      ['Канал расхода',spend.map(x=>x.channel)],
      ['Кампания расхода',spend.map(x=>x.campaign)]
    ];
    const rows=[];
    for(const [dimension,values] of dimensions){
      const grouped=new Map();
      for(const value of values){
        if(typeof value!=='string'||!value.trim())continue;
        const normalized=value.trim().replace(/\s+/g,' ').toLocaleLowerCase('ru-RU');
        if(!grouped.has(normalized))grouped.set(normalized,new Map());
        const variants=grouped.get(normalized);
        variants.set(value,(variants.get(value)||0)+1);
      }
      for(const variants of grouped.values())if(variants.size>1)rows.push({dimension,variants:[...variants.entries()].sort((x,y)=>x[0].localeCompare(y[0],'ru'))});
    }
    const reconciliationCandidates='';
    return rows.map(row=>'<tr><td>'+esc(row.dimension)+'</td><td>'+row.variants.map(([value,count])=>esc(value)+' <span class="crm-muted">('+count+' строк отчёта)</span>').join(' <span class="crm-muted">↔</span> ')+'</td><td>Технический вариант написания</td><td>Проверить вручную</td></tr>').join('')+reconciliationCandidates;
  })();
  const sourceRows=(report?.sources||[]).map(item=>{const costs=spend.filter(x=>x.source===item.source&&x.channel===item.channel);const spendLabel=costs.length?costs.map(x=>number(x.total_spend)+' '+x.currency).join(' / '):'—';const unitCosts=denominator=>costs.length&&Number(denominator)>0?costs.map(x=>number((Number(x.total_spend)/Number(denominator)).toFixed(2))+' '+x.currency).join(' / '):'—';const cpl=unitCosts(item.leads),cpb=unitCosts(item.bookings),costPerCompleted=unitCosts(item.completed_deals);const responseRate=Number(item.leads)>0?number((Number(item.leads_with_first_response||0)/Number(item.leads)*100).toFixed(1))+'%':'—';const hours=value=>value==null?'—':number(value)+' ч';return '<tr><td>'+esc(item.source)+'</td><td>'+esc(item.channel)+'</td><td>'+number(item.leads)+'</td><td>'+number(item.leads_with_first_response)+'</td><td>'+responseRate+'</td><td>'+hours(item.average_first_response_hours)+'</td><td>'+number(item.leads_with_booking)+'</td><td>'+percent(item.leads_with_booking,item.leads)+'</td><td>'+number(item.completed_deals)+'</td><td>'+(Number(item.leads)>0?number((Number(item.leads_with_completed_deal||0)/Number(item.leads)*100).toFixed(1))+'%':'—')+'</td><td>'+number(item.leads_with_cancelled_booking)+'</td><td>'+(item.booking_cancellation_rate_percent==null?'—':number(item.booking_cancellation_rate_percent)+'%')+'</td><td>'+(item.booking_completion_rate_percent==null?'—':number(item.booking_completion_rate_percent)+'%')+'</td><td>'+hours(item.average_lead_to_booking_hours)+'</td><td>'+hours(item.median_lead_to_booking_hours)+'</td><td>'+hours(item.average_booking_to_completion_hours)+'</td><td>'+hours(item.median_booking_to_completion_hours)+'</td><td>'+spendLabel+'</td><td>'+cpl+'</td><td>'+cpb+'</td><td>'+costPerCompleted+'</td></tr>';}).join('');
  const campaignRows=(report?.campaigns||[]).map(item=>{
    const hours=value=>value==null?'—':number(value)+' ч';
    return '<tr><td>'+esc(item.utm_source||'—')+'</td><td>'+esc(item.utm_medium||'—')+'</td><td>'+esc(item.utm_campaign||'Без названия')+'</td><td>'+number(item.leads)+'</td><td>'+number(item.leads_with_booking)+'</td><td>'+percent(item.leads_with_booking,item.leads)+'</td><td>'+number(item.completed_deals)+'</td><td>'+number(item.leads_with_cancelled_booking)+'</td><td>'+(item.booking_cancellation_rate_percent==null?'—':number(item.booking_cancellation_rate_percent)+'%')+'</td><td>'+(item.booking_completion_rate_percent==null?'—':number(item.booking_completion_rate_percent)+'%')+'</td><td>'+hours(item.average_lead_to_booking_hours)+'</td><td>'+hours(item.median_lead_to_booking_hours)+'</td><td>'+hours(item.average_booking_to_completion_hours)+'</td><td>'+hours(item.median_booking_to_completion_hours)+'</td></tr>';
  }).join('');
  const canonicalCampaignRows=(report?.canonicalCampaigns||[]).map(item=>{
    const costs=spend.filter(x=>x.campaign_id===item.campaign_id);
    const currencies=[...new Set(costs.map(x=>x.currency))];
    const spendForCurrency=currency=>costs.filter(x=>x.currency===currency).reduce((sum,x)=>sum+Number(x.total_spend||0),0);
    const costLabel=denominator=>currencies.length?currencies.map(currency=>denominator>0?(spendForCurrency(currency)/denominator).toLocaleString('ru-RU',{maximumFractionDigits:2})+' '+currency:'— '+currency).join(' / '):'—';
    return '<tr><td>'+esc(item.campaign_name)+'</td><td><code>'+esc(item.campaign_id)+'</code></td><td>'+number(item.leads)+'</td><td>'+number(item.leads_with_booking)+'</td><td>'+number(item.bookings)+'</td><td>'+number(item.completed_deals)+'</td><td>'+costLabel(Number(item.leads))+'</td><td>'+costLabel(Number(item.bookings))+'</td><td>'+costLabel(Number(item.completed_deals))+'</td></tr>';
  }).join('');
  const campaignFinancialRows=(report?.canonicalCampaignFinancials||[]).map(item=>{
    const money=value=>number(value)+' '+esc(item.currency);
    const agentStatus=item.agent_share_status==='complete'?'Распределение агентов полное':item.agent_share_status==='missing_agent_allocations'?'Не хватает распределений агентов':'Нет поступлений для проверки';
    const marketingStatus=item.marketing_cost_reconciliation_status==='allocation_present'?'Расходы распределены':item.marketing_cost_reconciliation_status==='unreconciled_payment_present'?'Есть несверенная оплата':item.marketing_cost_reconciliation_status==='overpaid_expense_review_required'?'Переплата — требуется проверка':'Нет распределения расходов';
    return '<tr><td>'+esc(item.campaign_name)+'</td><td><code>'+esc(item.campaign_id)+'</code></td><td>'+money(item.reconciled_commission_receipts)+'</td><td>'+money(item.accrued_direct_deal_costs)+'</td><td>'+money(item.derived_agent_commission_share)+'</td><td>'+money(item.allocated_marketing_spend)+'</td><td>'+money(item.reconciled_allocated_marketing_cash_cost)+'</td><td>'+money(item.unreconciled_allocated_payment_amount)+'</td><td>'+esc(agentStatus)+'</td><td>'+esc(marketingStatus)+'</td></tr>';
  }).join('');
  const utmObservationRows=(state.utmObservations||[]).map((item,index)=>{
    const statusLabels={needs_review:'Требует решения',already_mapped:'Связано',mapping_effective_after_observed_period:'Связка действует позже наблюдений',mapping_effective_within_observed_period:'Связка действует внутри периода'};
    const firstSeen=item.first_seen_at?String(item.first_seen_at).slice(0,10):'';
    const action=item.review_status==='needs_review'?'<button type="button" class="outline-button" data-utm-review-fill="'+index+'">Сопоставить</button>':'—';
    return '<tr><td>'+esc(item.utm_source)+'</td><td>'+esc(item.utm_medium)+'</td><td>'+esc(item.utm_campaign)+'</td><td>'+number(item.lead_count)+'</td><td>'+esc(firstSeen||'—')+'</td><td>'+esc(statusLabels[item.review_status]||item.review_status)+'</td><td>'+action+'</td></tr>';
  }).join('');
  const utmMappingRows=(state.utmMappings||[]).map(item=>'<tr><td>'+esc(item.campaign_name)+'</td><td>'+esc(item.utm_source)+' / '+esc(item.utm_medium)+' / '+esc(item.utm_campaign)+'</td><td>'+esc(String(item.effective_from).slice(0,10))+'</td><td>'+esc(item.created_by||'—')+'</td></tr>').join('');
  const campaignOptions=(state.campaigns||[]).map(item=>'<option value="'+esc(item.id)+'">'+esc(item.display_name)+' · '+esc(item.id)+'</option>').join('');
  return '<section class="crm-panel crm-sales-analytics"><div class="crm-panel-heading"><div><p class="eyebrow">УПРАВЛЕНИЕ / МАРКЕТИНГ</p><h2>Источники и кампании</h2><p class="crm-muted">'+esc(state.from||'')+' — '+esc(state.to||'')+'</p></div><div class="crm-view-toolbar"><button type="button" class="outline-button" data-marketing-range="30" '+(state.rangeDays===30?'aria-pressed="true"':'')+'>30 дней</button><button type="button" class="outline-button" data-marketing-range="90" '+(state.rangeDays===90?'aria-pressed="true"':'')+'>90 дней</button><button type="button" class="outline-button" data-marketing-refresh '+(state.loading?'disabled':'')+'>Обновить</button></div></div>'+
  (state.error?'<div class="crm-error" role="alert">'+esc(state.error)+'</div>':'')+
  (state.loading&&!report?'<p class="crm-empty">Загружаем маркетинговую аналитику…</p>':!report?'<p class="crm-empty">Нет данных для отчёта.</p>':
  '<div class="crm-metrics"><article><span>Новые лиды</span><strong>'+number(summary.leads)+'</strong></article><article><span>Лиды с наблюдаемыми UTM</span><strong>'+number(summary.utm_observed_leads??summary.utm_attributed_leads)+'</strong></article><article><span>Доля лидов с UTM</span><strong>'+percent(summary.utm_observed_leads??summary.utm_attributed_leads,summary.leads)+'</strong></article><article><span>Лиды с бронью</span><strong>'+number(summary.leads_with_booking)+'</strong></article><article><span>Брони</span><strong>'+number(summary.bookings)+'</strong></article><article><span>Завершённые сделки</span><strong>'+number(summary.completed_deals)+'</strong></article><article><span>Доля отменённых броней</span><strong>'+(summary.booking_cancellation_rate_percent==null?'—':number(summary.booking_cancellation_rate_percent)+'%')+'</strong></article><article><span>Доля завершённых броней</span><strong>'+(summary.booking_completion_rate_percent==null?'—':number(summary.booking_completion_rate_percent)+'%')+'</strong></article></div>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Эффективность источников</h3></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Источник</th><th>Канал</th><th>Лиды</th><th>С первым ответом</th><th>Доля ответов</th><th>Среднее время ответа</th><th>С бронью</th><th>Конверсия</th><th>Завершено</th><th>Конверсия в сделку</th><th>Лиды с отменой</th><th>Отмены / брони</th><th>Завершение / брони</th><th>Среднее до брони</th><th>Медиана до брони</th><th>Среднее до завершения</th><th>Медиана до завершения</th><th>Расходы</th><th>CPL</th><th>Стоимость брони</th><th>Стоимость завершённой сделки</th></tr></thead><tbody>'+(sourceRows||'<tr><td colspan="21">Нет лидов за выбранный период</td></tr>')+'</tbody></table></div></section>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Наблюдаемые UTM-когорты</h3><span class="crm-muted">Сами по себе UTM-метки ещё не являются подтверждённой атрибуцией</span></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>UTM source</th><th>UTM medium</th><th>UTM campaign</th><th>Лиды</th><th>С бронью</th><th>Конверсия</th><th>Сделки</th><th>Лиды с отменой</th><th>Отмены / брони</th><th>Завершение / брони</th><th>Среднее до брони</th><th>Медиана до брони</th><th>Среднее до завершения</th><th>Медиана до завершения</th></tr></thead><tbody>'+(campaignRows||'<tr><td colspan="14">UTM-метки пока не поступали</td></tr>')+'</tbody></table></div></section>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Кампании с проверенной UTM-связкой</h3><span class="crm-muted">Только точные утверждённые Campaign ID</span></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Кампания</th><th>Campaign ID</th><th>Лиды</th><th>Лиды с бронью</th><th>Брони</th><th>Завершённые сделки</th><th>Записанный расход на лид</th><th>Записанный расход на бронь</th><th>Записанный расход на завершённую сделку</th></tr></thead><tbody>'+(canonicalCampaignRows||'<tr><td colspan="9">Пока нет лидов с подтверждённой UTM-связкой</td></tr>')+'</tbody></table></div></section>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Финансовые компоненты кампаний</h3><span class="crm-muted">Раздельные показатели, не прибыль и не ROMI</span></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Кампания</th><th>Campaign ID</th><th>Полученная комиссия, reconciled</th><th>Прямые расходы, accrued</th><th>Доля комиссии агентов</th><th>Записанные маркетинговые расходы</th><th>Оплачено по сверенным движениям</th><th>Несверенные оплаты</th><th>Распределение агентов</th><th>Сверка маркетинговых расходов</th></tr></thead><tbody>'+(campaignFinancialRows||'<tr><td colspan="10">Нет финансовых компонентов для подтверждённых кампаний</td></tr>')+'</tbody></table></div><p class="crm-hint">Поступления комиссии, начисленные прямые расходы, агентская доля и маркетинговые платежи показаны отдельно. Это не расчёт прибыли. Оплаты распределяются пропорционально доле обязательства, закреплённой за кампанией; ROMI остаётся недоступным до утверждения политики contribution margin и полной атрибуции затрат.</p></section>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Реестр кампаний</h3><span class="crm-muted">Внутренний Campaign ID — основной ключ связи</span></div>'+
  (state.reviewError?'<p class="crm-error">'+esc(state.reviewError)+'</p>':'')+
  '<form data-marketing-campaign-form class="crm-form-grid"><label>Название кампании<input name="displayName" maxlength="160" required></label><label>Описание<input name="description" maxlength="1000"></label><label>Платформа<input name="provider" maxlength="80" placeholder="avito / vk / yandex"></label><label>Рекламный аккаунт<input name="providerAccountKey" maxlength="160"></label><label>Внешний ID кампании<input name="externalCampaignId" maxlength="200"></label><div class="crm-form-wide"><button type="submit" class="primary-button" '+(state.saving?'disabled':'')+'>Создать кампанию</button></div></form>'+
  '<div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Кампания</th><th>Campaign ID</th><th>Расходов</th><th>Внешние идентификаторы</th></tr></thead><tbody>'+((state.campaigns||[]).map(x=>'<tr><td>'+esc(x.display_name)+'</td><td><code>'+esc(x.id)+'</code></td><td>'+number(x.spend_entries)+'</td><td>'+esc((x.external_ids||[]).map(y=>y.provider+':'+y.providerAccountKey+':'+y.externalCampaignId).join(' · ')||'—')+'</td></tr>').join('')||'<tr><td colspan="4">Кампаний пока нет</td></tr>')+'</tbody></table></div></section>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Проверка UTM-связок</h3><span class="crm-muted">Только точное совпадение всех трёх UTM-полей</span></div>'+
  '<p class="crm-hint">Система не назначает кампанию автоматически. Выберите обнаруженную UTM-комбинацию, сопоставьте её с Campaign ID и явно задайте дату начала действия связи. Более ранние лиды не включаются автоматически, если дата начала позже. Подтверждённая запись неизменяема: перед сохранением проверьте Campaign ID и дату.</p>'+
  (state.reviewLoading?'<p class="crm-muted">Обновляем список UTM-наблюдений…</p>':'')+
  '<div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>UTM source</th><th>UTM medium</th><th>UTM campaign</th><th>Лидов</th><th>Первое наблюдение</th><th>Статус</th><th>Действие</th></tr></thead><tbody>'+(utmObservationRows||'<tr><td colspan="7">Полных UTM-комбинаций за период не найдено</td></tr>')+'</tbody></table></div>'+
  (state.reviewHasMore?'<p class="crm-hint">Показаны первые 500 комбинаций. Уточните период, чтобы просмотреть остальные.</p>':'')+
  '<form data-marketing-utm-mapping-form class="crm-form-grid"><label>Каноническая кампания<select name="campaignId" required><option value="">Выберите кампанию</option>'+campaignOptions+'</select></label><label>UTM source<input name="utmSource" maxlength="200" required></label><label>UTM medium<input name="utmMedium" maxlength="200" required></label><label>UTM campaign<input name="utmCampaign" maxlength="200" required></label><label>Действует с даты<input name="effectiveFrom" type="date" value="'+esc(state.from||'')+'" required></label><div class="crm-form-wide"><button type="submit" class="primary-button" '+(!state.campaigns?.length||state.saving?'disabled':'')+'>Подтвердить UTM-связку</button></div></form>'+
  '<div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Кампания</th><th>Точная UTM-комбинация</th><th>Действует с</th><th>Подтвердил</th></tr></thead><tbody>'+(utmMappingRows||'<tr><td colspan="4">Подтверждённых UTM-связок пока нет</td></tr>')+'</tbody></table></div></section>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Сопоставление расходов с кампаниями</h3><span class="crm-muted">Только Campaign ID и проверенные UTM-связки</span></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Кампания</th><th>Campaign ID</th><th>Исходные метки расходов</th><th>Расходы</th><th>Лиды по проверенной UTM-связке</th><th>Статус</th></tr></thead><tbody>'+(reconciliationRows||'<tr><td colspan="6">Нет расходов за выбранный период</td></tr>')+'</tbody></table></div><p class="crm-hint">Сопоставление выполняется по внутреннему Campaign ID. Совпадение названий, source/channel и UTM-текста не используется как доказательство атрибуции.</p></section>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Классификация кандидатов справочника</h3><span class="crm-muted">Без автоматического сопоставления</span></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Значение / группа</th><th>Классификация</th><th>Наблюдаемые данные</th><th>Следующий шаг</th></tr></thead><tbody>'+(directoryReviewRows||'<tr><td colspan="4">Нет технических вариантов написания или неполных совпадений расходов</td></tr>')+'</tbody></table></div><p class="crm-hint">Технические варианты выявляются только по регистру и пробелам. Расходы без точного совпадения или с частичным совпадением показываются отдельно по текущим source/channel/UTM данным. Это не доказательство смысловой эквивалентности: семантические совпадения не угадываются, aliases не создаются, данные и историческая аналитика не переписываются. Перед утверждением справочника требуется ручное решение владельца.</p></section>'+
  '<section class="crm-panel"><div class="crm-panel-heading"><h3>Рекламные расходы</h3><span class="crm-muted">Ручной реестр подтверждённых затрат</span></div>'+
  '<form data-marketing-spend-form class="crm-form-grid"><label>Дата<input name="spendDate" type="date" value="'+esc(state.to||new Date().toISOString().slice(0,10))+'" required></label><label>Источник<input name="source" maxlength="80" placeholder="Avito" required></label><label>Канал<input name="channel" maxlength="40" placeholder="Платное размещение"></label><label>Кампания<input name="campaign" maxlength="160" placeholder="Название кампании"></label><label>Каноническая кампания<select name="campaignId"><option value="">Не сопоставлена</option>'+campaignOptions+'</select></label><label>Сумма<input name="amount" type="number" min="0.01" step="0.01" required></label><label>Валюта<select name="currency"><option value="RUB">RUB</option><option value="EUR">EUR</option><option value="USD">USD</option></select></label><label class="crm-form-wide">Комментарий<input name="note" maxlength="1000" placeholder="Основание или номер отчёта"></label><div class="crm-form-wide"><button type="submit" class="primary-button">Добавить расход</button></div></form>'+
  (crmState.marketingSpend.error?'<p class="crm-error">'+esc(crmState.marketingSpend.error)+'</p>':'')+
  '<div class="crm-metrics">'+(crmState.marketingSpend.totals||[]).map(x=>'<article><span>Расходы · '+esc(x.currency)+'</span><strong>'+number(x.total)+'</strong><small>'+number(x.entries)+' записей</small></article>').join('')+'</div>'+
  '<div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Дата</th><th>Источник</th><th>Канал</th><th>Кампания</th><th>Сумма</th><th>Комментарий</th></tr></thead><tbody>'+(crmState.marketingSpend.items||[]).map(x=>'<tr><td>'+esc(String(x.spend_date).slice(0,10))+'</td><td>'+esc(x.source)+'</td><td>'+esc(x.channel||'—')+'</td><td>'+esc(x.campaign||'—')+'</td><td>'+number(x.amount)+' '+esc(x.currency)+'</td><td>'+esc(x.note||'—')+'</td></tr>').join('')+'</tbody></table></div></section>'+
  '<p class="crm-hint">Отчёт строится по лидам, полученным в выбранном периоде. Источник и канал берутся из карточки лида; исходные UTM — из raw_metadata. Наличие UTM означает только наблюдение. В каноническую кампанию лид попадает только при точном совпадении полного UTM-набора с утверждённой связкой и датой действия. Расходы кампании сопоставляются с лидами по Campaign ID, а не по тексту. Показатели по сырым source/channel и UTM-когортам остаются периодными ориентирами, не доказывают причинную атрибуцию и не являются когортной окупаемостью. Записанные маркетинговые расходы показываются отдельно от фактически оплаченных и сверенных банковских движений; финансовая таблица разделяет поступления комиссии, начисленные прямые расходы, долю агентов и распределённые маркетинговые платежи. Валюты не конвертируются. При нулевом знаменателе стоимость не рассчитывается. Прибыль и ROMI не рассчитываются: политика contribution margin и полная атрибуция затрат ещё не утверждены.</p>')+'</section>';
}
function renderCrmFinancePanel(){
 const state=crmState.finance,report=state.report,truncation=state.truncation||{},hasFinanceData=Object.values(state.loadedSections||{}).some(Boolean),reportUnavailable=!!state.partialErrors?.report,dealsUnavailable=!!state.partialErrors?.deals,compensationUnavailable=!!state.partialErrors?.compensation;
 const number=value=>{
  const raw=String(value??0).trim();
  const match=raw.match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if(!match)return '—';
  const fraction=(match[3]||'').padEnd(3,'0');
  let scaled=(match[2]+fraction.slice(0,2)).replace(/^0+(?=\d)/,'');
  if(fraction[2]>='5'){
   let carry=1;
   const digits=scaled.split('');
   for(let index=digits.length-1;index>=0&&carry;index--){
    const digit=digits[index].charCodeAt(0)-48+carry;
    digits[index]=String(digit%10);
    carry=digit>9?1:0;
   }
   if(carry)digits.unshift('1');
   scaled=digits.join('');
  }
  scaled=scaled.padStart(3,'0');
  const integer=scaled.slice(0,-2).replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0');
  const negative=match[1]==='-'&&/[1-9]/.test(scaled);
  return (negative?'−':'')+integer+','+scaled.slice(-2);
 };
 const balanceData=state.accountBalances||{accounts:[],unallocated:[]};
 const accountBalanceRows=(balanceData.accounts||[]).map(x=>'<tr><td>'+esc(x.displayName)+'</td><td>'+esc(x.accountRef)+'</td><td>'+esc(x.currency)+'</td><td>'+esc(x.openingBalance)+' '+esc(x.currency)+'</td><td>'+esc(x.reconciledNetMovement)+' '+esc(x.currency)+'</td><td><strong>'+esc(x.confirmedBalance)+' '+esc(x.currency)+'</strong></td><td>'+esc(x.pendingInflow)+' / '+esc(x.pendingOutflow)+' '+esc(x.currency)+'</td></tr>').join('');
 const unallocatedBalanceRows=(balanceData.unallocated||[]).map(x=>'<tr><td>'+esc(x.currency)+'</td><td>'+esc(x.accountRef||'—')+'</td><td>'+esc(x.reason==='before_opening_balance'?'До даты начального остатка':x.reason==='unknown_account'?'Счёт не зарегистрирован':x.reason==='currency_mismatch'?'Валюта движения не совпадает со счётом':'Счёт не указан')+'</td><td>'+esc(x.reconciledNetMovement)+' '+esc(x.currency)+'</td><td>'+esc(x.pendingInflow)+' / '+esc(x.pendingOutflow)+' '+esc(x.currency)+'</td><td>'+number(x.movementCount)+'</td></tr>').join('');
 const movementRows=(report?.movements||[]).map(x=>'<tr><td>'+esc(x.currency)+'</td><td>'+esc(x.direction==='inflow'?'Поступления':'Выплаты')+'</td><td>'+esc(x.reconciliation_status==='reconciled'?'Сверено':'Не сверено')+'</td><td>'+number(x.movement_count)+'</td><td>'+number(x.amount_total)+' '+esc(x.currency)+'</td></tr>').join('');
 const expenseRows=(report?.expenses||[]).map(x=>'<tr><td>'+esc(x.currency)+'</td><td>'+esc(x.status==='planned'?'План':x.status==='accrued'?'Начислено':'Отменено')+'</td><td>'+esc(x.cost_class==='direct_deal_cost'?'Прямые по сделке':'Накладные')+'</td><td>'+number(x.expense_count)+'</td><td>'+number(x.amount_total)+' '+esc(x.currency)+'</td></tr>').join('');
 const commissionRows=(report?.commissions||[]).map(x=>'<tr><td>'+esc(x.currency)+'</td><td>'+esc(x.confirmed?'Подтверждена':x.recorded_confirmed&&!x.evidence_valid?'Документ недоступен или проверка не пройдена':'Ожидает подтверждения')+'</td><td>'+number(x.basis_count)+'</td><td>'+number(x.expected_total)+' '+esc(x.currency)+'</td></tr>').join('');
 const expenseRowsDetailed=(state.expenses||[]).map(x=>{
  const payForm=x.status==='accrued'&&Number(x.outstanding)>0?'<form class="crm-inline-form" data-finance-expense-payment-form data-expense-id="'+esc(x.id)+'" data-currency="'+esc(x.currency)+'"><input name="movementDate" type="date" value="'+new Date().toISOString().slice(0,10)+'" required><input name="amount" type="number" min="0.01" max="'+esc(x.outstanding)+'" step="0.01" placeholder="Фактически оплаченная сумма" required><input name="counterpartyRef" maxlength="200" placeholder="Получатель"><input name="accountRef" maxlength="200" placeholder="Счёт / касса"><input name="purpose" maxlength="2000" placeholder="Назначение платежа"><button class="outline-button" type="submit" '+(state.saving?'disabled':'')+'>Записать факт оплаты</button></form>':'—';
  return '<tr><td>'+esc(x.category)+'</td><td>'+esc(x.cost_class==='direct_deal_cost'?'Прямые по сделке':'Накладные')+'</td><td>'+esc(x.status==='planned'?'План':x.status==='accrued'?'Начислено':'Отменено')+'</td><td>'+esc(x.due_date?new Date(x.due_date).toLocaleDateString('ru-RU'):x.incurred_date?new Date(x.incurred_date).toLocaleDateString('ru-RU'):x.planned_date?new Date(x.planned_date).toLocaleDateString('ru-RU'):'—')+'</td><td>'+number(x.amount)+' '+esc(x.currency)+'</td><td>'+number(x.paid_total)+' '+esc(x.currency)+'</td><td>'+number(x.reconciled_paid_total)+' '+esc(x.currency)+'</td><td>'+number(x.outstanding)+' '+esc(x.currency)+'</td><td>'+payForm+'</td></tr>';
 }).join('');
 const movementTypeLabel={commission_receipt:'Поступление комиссии',commission_refund:'Архивный расход комиссии',agent_payout:'Выплата агенту',expense_payment:'Оплата расхода',tax_payment:'Налог',owner_distribution:'Распределение собственнику',internal_transfer:'Внутренний перевод',other_inflow:'Прочее поступление',other_outflow:'Прочий расход'};
 const historyRows=(state.movements||[]).map(x=>'<tr><td>'+esc(new Date(x.movement_date).toLocaleDateString('ru-RU'))+'</td><td>'+esc(movementTypeLabel[x.movement_type]||x.movement_type)+'</td><td>'+esc(x.direction==='inflow'?'Поступление':'Расход')+'</td><td>'+number(x.amount)+' '+esc(x.currency)+'</td><td>'+esc(x.counterparty_ref||'—')+'</td><td>'+esc(x.agent_name||'—')+'</td><td>'+esc(x.reconciliation_status==='reconciled'?'Сверено':'Ожидает сверки')+'</td><td>'+esc(x.reversal_of_id?'Историческая связанная запись':'—')+'</td></tr>').join('');
 const queueRows=(state.unreconciled||[]).map(x=>'<tr><td>'+esc(new Date(x.movement_date).toLocaleDateString('ru-RU'))+'</td><td>'+esc(x.reversal_of_id?'Историческая связанная запись':x.movement_type==='commission_receipt'?'Комиссия':x.movement_type)+'</td><td>'+number(x.amount)+' '+esc(x.currency)+'</td><td>'+esc(x.counterparty_ref||'—')+'</td><td><form class="crm-inline-form" data-finance-reconcile-form data-movement-id="'+esc(x.id)+'"><input name="evidenceRef" maxlength="300" required placeholder="ID / ссылка банковского документа"><button class="primary-button" type="submit" '+(state.saving?'disabled':'')+'>Сверить</button></form></td></tr>').join('');
 const dealLabel=d=>(d.contact_name||'Клиент без имени')+' · '+new Date(d.booked_at).toLocaleDateString('ru-RU')+' · '+String(d.deal_id).slice(0,8);
 const basisDeals=state.deals.filter(d=>!d.has_commission_basis);
 const dealOptions=(items)=>items.map(d=>'<option value="'+esc(d.deal_id)+'">'+esc(dealLabel(d))+'</option>').join('');
 const financeAccountOptions=(balanceData.accounts||[]).map(x=>'<option value="'+esc(x.accountRef)+'">'+esc(x.displayName)+' · '+esc(x.currency)+'</option>').join('');
 const financeAccountForm='<form class="crm-object-custom-form" data-finance-account-form><h3>Добавить счёт в управленческий учёт</h3><div class="crm-form-grid"><label class="crm-custom-value-field"><span>Код счёта *</span><input name="accountRef" maxlength="120" required></label><label class="crm-custom-value-field"><span>Название *</span><input name="displayName" maxlength="160" required></label><label class="crm-custom-value-field"><span>Валюта *</span><input name="currency" value="RUB" pattern="[A-Z]{3}" maxlength="3" required></label><label class="crm-custom-value-field"><span>Начальный остаток *</span><input name="openingBalance" type="number" min="0" step="0.000001" required></label><label class="crm-custom-value-field"><span>Дата начального остатка *</span><input name="openingBalanceDate" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><label class="crm-custom-value-field"><span>Подтверждающий документ *</span><input name="openingBalanceEvidenceRef" maxlength="300" required></label></div><button class="primary-button" type="submit" '+(state.saving?'disabled':'')+'>Добавить в учёт</button><p class="crm-hint">Это не открывает банковский счёт и не выполняет банковские операции. Начальный остаток считается входящим остатком на начало указанной даты. Все движения этой даты учитываются поверх него. Запись после создания неизменяема.</p></form>';
 const financeTransferForm=financeAccountOptions?'<form class="crm-object-custom-form" data-finance-transfer-form><h3>Перевод между счетами</h3><div class="crm-form-grid"><label class="crm-custom-value-field"><span>Дата *</span><input name="movementDate" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><label class="crm-custom-value-field"><span>Сумма *</span><input name="amount" type="number" min="0.000001" step="0.000001" required></label><label class="crm-custom-value-field"><span>Валюта *</span><input name="currency" value="RUB" pattern="[A-Z]{3}" maxlength="3" required></label><label class="crm-custom-value-field"><span>Со счёта *</span><select name="sourceAccountRef" required><option value="">Выбрать…</option>'+financeAccountOptions+'</select></label><label class="crm-custom-value-field"><span>На счёт *</span><select name="destinationAccountRef" required><option value="">Выбрать…</option>'+financeAccountOptions+'</select></label><label class="crm-custom-value-field"><span>Назначение</span><input name="purpose" maxlength="2000"></label></div><button class="primary-button" type="submit" '+(state.saving?'disabled':'')+'>Записать состоявшийся перевод</button><p class="crm-hint">Используйте только после фактического перевода через банк или кассу. KEY OS не отправляет деньги: форма фиксирует две связанные стороны уже выполненного перевода. Счета должны иметь одну валюту. Каждая сторона сверяется по соответствующему банковскому или кассовому документу.</p></form>':'<p class="crm-hint">Чтобы зафиксировать уже выполненный внутренний перевод, сначала добавьте минимум два учётных счёта в одной валюте.</p>';
 const expenseForm='<form class="crm-object-custom-form" data-finance-expense-form><h3>Новое обязательство / расход</h3><div class="crm-form-grid"><label class="crm-custom-value-field"><span>Категория *</span><input name="category" maxlength="120" placeholder="Аренда, реклама, связь" required></label><label class="crm-custom-value-field"><span>Сумма *</span><input name="amount" type="number" min="0.01" step="0.01" required></label><label class="crm-custom-value-field"><span>Валюта *</span><input name="currency" value="RUB" pattern="[A-Z]{3}" maxlength="3" required></label><label class="crm-custom-value-field"><span>Статус *</span><select name="status"><option value="planned">Плановый</option><option value="accrued">Начисленный</option></select></label><label class="crm-custom-value-field"><span>Тип затрат *</span><select name="costType"><option value="fixed">Постоянные</option><option value="variable">Переменные</option></select></label><label class="crm-custom-value-field"><span>Класс затрат *</span><select name="costClass" data-finance-expense-class><option value="company_overhead">Накладные расходы</option><option value="direct_deal_cost" '+(dealsUnavailable?'disabled':'')+'>Прямые расходы сделки</option></select></label><label class="crm-custom-value-field"><span>Сделка (для прямых затрат)</span><select name="dealId" data-finance-expense-deal><option value="">Не выбрана</option>'+dealOptions(state.deals)+'</select></label><label class="crm-custom-value-field"><span>Плановая дата</span><input name="plannedDate" type="date" data-finance-planned-date required></label><label class="crm-custom-value-field"><span>Дата начисления</span><input name="incurredDate" type="date" data-finance-incurred-date></label><label class="crm-custom-value-field"><span>Срок оплаты</span><input name="dueDate" type="date"></label><label class="crm-custom-value-field"><span>Контрагент</span><input name="counterpartyRef" maxlength="200"></label><label class="crm-custom-value-field"><span>Документ / ссылка</span><input name="evidenceRef" maxlength="300"></label><label class="crm-custom-value-field"><span>Описание</span><input name="description" maxlength="2000"></label></div><button class="primary-button" type="submit" '+(state.saving?'disabled':'')+'>Сохранить расход</button><p class="crm-hint">Плановый расход требует плановую дату, начисленный — дату начисления. Прямые затраты обязательно привязываются к сделке. Факт оплаты фиксируется отдельно после выполнения платежа в банке или кассе.</p></form>';
 const allocationDeals=state.deals.filter(d=>d.has_commission_basis&&d.commission_confirmed&&!state.compensation.some(x=>x.deal_id===d.deal_id&&x.allocation_id));
 const allocationOptions=allocationDeals.map(d=>'<option value="'+esc(d.deal_id)+'">'+esc(dealLabel(d))+' · '+esc(d.booking_agent_name||'')+'</option>').join('');
 const allocationForm=!dealsUnavailable&&!compensationUnavailable&&allocationDeals.length?'<form class="crm-object-custom-form" data-finance-agent-allocation-form><h3>Условия вознаграждения агента</h3><div class="crm-form-grid"><label class="crm-custom-value-field"><span>Сделка *</span><select name="dealId" required><option value="">Выбрать сделку…</option>'+allocationOptions+'</select></label><label class="crm-custom-value-field"><span>Доля агента, % *</span><input name="ratePercent" type="number" min="0.0001" max="100" step="0.0001" placeholder="Например, 40" required></label></div><button class="primary-button" type="submit" '+(state.saving?'disabled':'')+'>Зафиксировать процент</button><p class="crm-hint">Процент фиксируется один раз на сделку и не редактируется задним числом. Настраивай его по утверждённым условиям агентства.</p></form>':dealsUnavailable||compensationUnavailable?'<p class="crm-hint">Список сделок или распределений не загружен. Новое распределение временно недоступно.</p>':'<p class="crm-hint">Сначала создай и подтверди основание комиссии по сделке.</p>';
 const compensationTotalRows=(state.compensationTotals||[]).map(x=>'<tr><td>'+esc(x.agent_name||'—')+'</td><td>'+esc(x.currency)+'</td><td>'+number(x.earned)+' '+esc(x.currency)+'</td><td>'+number(x.paid_total)+' '+esc(x.currency)+'</td><td>'+number(x.reconciled_paid)+' '+esc(x.currency)+'</td><td>'+number(x.pending_paid)+' '+esc(x.currency)+'</td><td>'+number(x.outstanding)+' '+esc(x.currency)+'</td><td>'+number(x.payable_outstanding)+' '+esc(x.currency)+'</td></tr>').join('');
 const compensationSummaryRows=(state.compensationSummary||[]).map(x=>'<tr><td>'+esc(String(x.month).slice(0,7))+'</td><td>'+esc(x.agent_name||'—')+'</td><td>'+esc(x.currency)+'</td><td>'+number(x.earned)+' '+esc(x.currency)+'</td><td>'+number(x.paid_total)+' '+esc(x.currency)+'</td><td>'+number(x.reconciled_paid)+' '+esc(x.currency)+'</td><td>'+number(x.pending_paid)+' '+esc(x.currency)+'</td><td>'+number(x.cash_paid_out)+' '+esc(x.currency)+'</td><td>'+number(x.pending_cash_out)+' '+esc(x.currency)+'</td><td>'+number(x.net_due)+' '+esc(x.currency)+' / '+number(x.payable_due)+' '+esc(x.currency)+'</td></tr>').join('');
 const sumMoney=values=>{
  let total=0n;
  for(const value of values){
   const match=String(value??'0').trim().match(/^(-?)(\d+)(?:\.(\d+))?$/);
   if(!match)return null;
   const fraction=match[3]||'';
   if(fraction.length>6)return null;
   const scaled=BigInt(match[2])*1000000n+BigInt(fraction.padEnd(6,'0')||'0');
   total+=match[1]==='-'?-scaled:scaled;
  }
  const negative=total<0n,absolute=negative?-total:total;
  const whole=(absolute/1000000n).toString(),fraction=(absolute%1000000n).toString().padStart(6,'0');
  return (negative?'-':'')+whole+'.'+fraction;
 };
 const currencyCodes=rows=>[...new Set((rows||[]).map(x=>x.currency).filter(x=>typeof x==='string'&&/^[A-Z]{3}$/.test(x)))].sort();
 const sumRows=(rows,predicate,key='amount_total')=>sumMoney((rows||[]).filter(predicate).map(x=>x[key]));
 const amountText=value=>value==null?'—':number(value);
 const movementCurrencies=currencyCodes(report?.movements||[]);
 const periodCashRows=movementCurrencies.map(currency=>{
  const amount=(direction,status)=>sumRows(report.movements,x=>x.currency===currency&&x.direction===direction&&x.reconciliation_status===status);
  const inflow=amount('inflow','reconciled'),outflow=amount('outflow','reconciled');
  return '<tr><td>'+esc(currency)+'</td><td>'+amountText(inflow)+' '+esc(currency)+'</td><td>'+amountText(outflow)+' '+esc(currency)+'</td><td><strong>'+amountText(sumMoney([inflow,'-'+outflow]))+' '+esc(currency)+'</strong></td><td>'+amountText(amount('inflow','unreconciled'))+' / '+amountText(amount('outflow','unreconciled'))+' '+esc(currency)+'</td></tr>';
 }).join('');
 const transferRows=Array.isArray(report?.internalTransfers)?currencyCodes(report.internalTransfers).map(currency=>{
  const rows=report.internalTransfers.filter(x=>x.currency===currency);
  const legs=rows.reduce((sum,x)=>sum+(Number.isSafeInteger(x.movement_leg_count)?x.movement_leg_count:0),0);
  const registered=sumMoney(rows.map(x=>x.amount_total));
  return '<tr><td>'+esc(currency)+'</td><td>'+number(legs)+' сторон</td><td>'+amountText(registered)+' '+esc(currency)+'</td><td>'+number(rows.filter(x=>x.reconciliation_status==='reconciled').reduce((sum,x)=>sum+x.movement_leg_count,0))+' сверенных сторон</td></tr>';
 }).join(''):'';
 const expenseSummaryComplete=state.loadedSections?.expenses===true&&!state.pagination.expenses.hasMore;
 const accruedExpenses=(state.expenses||[]).filter(x=>x.status==='accrued');
 const expenseCurrencies=currencyCodes(accruedExpenses);
 const expenseSummaryRows=expenseSummaryComplete?expenseCurrencies.map(currency=>{
  const rows=accruedExpenses.filter(x=>x.currency===currency);
  return '<tr><td>'+esc(currency)+'</td><td>'+amountText(sumMoney(rows.map(x=>x.amount)))+' '+esc(currency)+'</td><td>'+amountText(sumMoney(rows.map(x=>x.paid_total)))+' '+esc(currency)+'</td><td>'+amountText(sumMoney(rows.map(x=>x.reconciled_paid_total)))+' '+esc(currency)+'</td><td>'+amountText(sumMoney(rows.map(x=>x.pending_payment_total)))+' '+esc(currency)+'</td><td>'+amountText(sumMoney(rows.map(x=>x.outstanding)))+' '+esc(currency)+'</td></tr>';
 }).join(''):'';
 const agentSummaryRows=state.loadedSections?.summary?(state.compensationBalancesByMonth||[]).map(x=>'<tr><td>'+esc(String(x.month).slice(0,7))+'</td><td>'+esc(x.as_of_date||'—')+'</td><td>'+esc(x.agent_name||'—')+'</td><td>'+esc(x.currency)+'</td><td>'+amountText(x.earned_to_date)+' '+esc(x.currency)+'</td><td>'+amountText(x.evidence_eligible_under_current_evidence_state)+' '+esc(x.currency)+'</td><td>'+amountText(x.registered_payouts_to_date)+' '+esc(x.currency)+'</td><td>'+amountText(x.reconciled_payouts_to_date)+' '+esc(x.currency)+'</td><td>'+amountText(x.pending_reconciliation_payouts_to_date)+' '+esc(x.currency)+'</td><td>'+amountText(x.recorded_history_difference)+' '+esc(x.currency)+'</td><td>'+amountText(x.provisional_available_under_current_evidence_state)+' '+esc(x.currency)+'</td><td>'+esc(x.balance_status==='not_available'?'Не рассчитан: нет подтверждённого входящего остатка':'—')+'</td><td>'+(x.outstanding_as_of==null?'—':amountText(x.outstanding_as_of))+'</td></tr>').join(''):'';
 const accountCards=state.loadedSections?.balances?(balanceData.accounts||[]).map(x=>'<article><span>'+esc(x.displayName)+' · '+esc(x.currency)+'</span><strong>'+amountText(x.confirmedBalance)+' '+esc(x.currency)+'</strong><small>Срез на '+esc(balanceData.asOfDate||'—')+' · ожидает сверки: '+amountText(x.pendingInflow)+' / '+amountText(x.pendingOutflow)+' '+esc(x.currency)+'</small></article>').join(''):'<p class="crm-hint">Остатки по счетам не загружены — не показываем нулевые значения.</p>';
 const managementSummary='<section class="crm-panel"><div class="crm-panel-heading"><div><p class="eyebrow">РУКОВОДИТЕЛЮ</p><h3>Управленческая сводка</h3><span class="crm-muted">ДДС за '+esc(state.from||'—')+' — '+esc(state.to||'—')+' · остатки на '+esc(balanceData.asOfDate||'—')+'</span></div></div><h4>Подтверждённые остатки</h4><div class="crm-metrics">'+(accountCards||'<p class="crm-hint">Счета не заведены.</p>')+'</div><p class="crm-hint">Остатки показаны по каждому счёту отдельно. Валюты не суммируются; неподтверждённые движения не включены.</p><h4>Денежный поток за период</h4><p class="crm-hint">Сверенные внешние поступления и расходы. Внутренние переводы исключены из ДДС; ожидающие сверки показаны отдельно.</p><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Валюта</th><th>Сверенные поступления</th><th>Сверенные внешние списания</th><th>Чистое движение</th><th>Ожидает сверки: приход / расход</th></tr></thead><tbody>'+(state.loadedSections?.report?(periodCashRows||'<tr><td colspan="5">Нет внешних движений за период.</td></tr>'):'<tr><td colspan="5">Сводка движения денег не загружена.</td></tr>')+'</tbody></table></div><h4>Внутренние переводы — отдельно</h4><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Валюта</th><th>Сторон перевода</th><th>Сумма зарегистрированных сторон</th><th>Сверено</th></tr></thead><tbody>'+(Array.isArray(report?.internalTransfers)?(transferRows||'<tr><td colspan="4">Внутренних переводов за период нет.</td></tr>'):'<tr><td colspan="4">Отдельные данные по внутренним переводам недоступны.</td></tr>')+'</tbody></table></div><h4>Начисленные обязательства перед контрагентами</h4><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Валюта</th><th>Начислено</th><th>Зарегистрировано к оплате</th><th>Подтверждено сверкой</th><th>Ожидает сверки</th><th>Остаток к регистрации</th></tr></thead><tbody>'+(expenseSummaryComplete?(expenseSummaryRows||'<tr><td colspan="5">Начисленных обязательств нет.</td></tr>'):'<tr><td colspan="5">Полный реестр расходов не загружен. Сумма обязательств не агрегируется.</td></tr>')+'</tbody></table></div><h4>История агентских начислений и выплат по месяцам</h4><p class="crm-hint">Каждая строка — снимок накопительного расчёта на конец месяца (для текущего месяца — на дату среза). Поступления учитываются по дате фактического движения и дате фактической сверки; выплаты уменьшают подтверждённый остаток только с даты фактического движения и даты сверки. Сверка, выполненная позднее даты среза, не меняет статус выплаты в более раннем снимке. Несверенные выплаты показаны отдельно и резервируют сумму в предварительно доступном остатке. Месяц вознаграждения не подменяет дату движения денег. Временная граница сверки сейчас рассчитывается по UTC; часовой пояс агентства ещё требует утверждения перед официальным закрытием месяца.</p><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Месяц</th><th>Срез на дату</th><th>Агент</th><th>Валюта</th><th>Заработано накопительно</th><th>Допустимо по текущему статусу документов</th><th>Зарегистрировано выплат</th><th>Выплачено и сверено</th><th>Ожидает сверки</th><th>Разница по зарегистрированной истории</th><th>Предварительно доступно при текущем статусе документов</th><th>Подтверждённый остаток</th><th>Значение подтверждённого остатка</th></tr></thead><tbody>'+(state.loadedSections?.summary?(agentSummaryRows||'<tr><td colspan="13">За выбранный период снимков нет.</td></tr>'):'<tr><td colspan="13">Данные накопительного расчёта не загружены.</td></tr>')+'</tbody></table></div><p class="crm-hint">«Разница» — только аналитическое сопоставление движений в доступной базе, а не установленный остаток или автоматически созданная задолженность агента. Подтверждённый остаток намеренно не рассчитывается: полнота исторических записей и входящий остаток пока не подтверждены. Допуск по документам отражает их текущий статус на момент просмотра, а не исторический статус на каждую прошлую дату: история изменений доказательств не используется для реконструкции прежней доступности. Предварительно доступно = начисление, допустимое по текущему статусу документов, минус все зарегистрированные выплаты на дату среза, включая ожидающие сверки. Показатели не являются утверждённым окончательным начислением: условия агентского вознаграждения и ретроактивные правила требуют отдельной политики закрытия месяца. Валюты не объединяются.</p></section>';
 const compensationRows=(state.compensation||[]).map(x=>{
  const label=(x.contact_name||'Клиент без имени')+' · '+new Date(x.booked_at).toLocaleDateString('ru-RU')+' · '+(x.deal_type==='own_client'?'Свой клиент':'Стандартная');
  const payout= x.allocation_id&&Number(x.available)>0?'<form class="crm-inline-form" data-finance-agent-payout-form data-deal-id="'+esc(x.deal_id)+'" data-agent-id="'+esc(x.agent_id)+'" data-currency="'+esc(x.commission_currency||'')+'"><input name="movementDate" type="date" value="'+new Date().toISOString().slice(0,10)+'" required><input name="compensationMonth" type="date" value="'+new Date().toISOString().slice(0,7)+'-01" required><input name="amount" type="number" min="0.01" max="'+esc(x.available)+'" step="0.01" placeholder="Сумма выплаты" required><input name="counterpartyRef" maxlength="200" placeholder="Получатель"><input name="purpose" maxlength="2000" placeholder="Назначение"><button class="outline-button" type="submit" '+(state.saving?'disabled':'')+'>Записать факт выплаты</button></form>':'—';
  return '<tr><td>'+esc(label)+'</td><td>'+esc(x.agent_name||'—')+'</td><td>'+esc(x.commission_evidence_valid?'Документ действителен':'Нет действительного доказательства')+'</td><td>'+esc(x.rate_percent?x.rate_percent+'%':'Не задан')+'</td><td>'+number(x.net_received)+' '+esc(x.commission_currency||'')+'</td><td>'+number(x.earned)+' '+esc(x.commission_currency||'')+'</td><td>'+number(x.paid_total)+' '+esc(x.commission_currency||'')+'</td><td>'+number(x.advance_amount)+' '+esc(x.commission_currency||'')+'</td><td>'+number(x.available)+' '+esc(x.commission_currency||'')+'</td><td>'+payout+'</td></tr>';
 }).join('');
 const evidenceRows=(state.dealFinance?.commissionEvidence||[]).map(item=>{
  const revoked=!!item.revoked_at;
  const status=revoked?'Отозвано':item.state==='available'&&item.scan_result==='clean'&&item.has_checksum&&item.scanned_at?'Действительно':'Недействительно';
  const revokeForm=!revoked&&crmState.user?.role==='manager'?'<form class="crm-inline-form" data-finance-evidence-revoke-form data-basis-id="'+esc(state.dealFinance.commissionBasis?.id||'')+'" data-attachment-id="'+esc(item.attachment_id)+'"><input name="reason" minlength="10" maxlength="2000" placeholder="Причина отзыва (не менее 10 символов)" required><button class="outline-button" type="submit" '+(state.saving?'disabled':'')+'>Отозвать доказательство</button></form>':'—';
  return '<tr><td>'+esc(item.original_filename||item.attachment_id)+'</td><td>'+esc(status)+'</td><td>'+esc(item.scanned_at?new Date(item.scanned_at).toLocaleString('ru-RU'):'—')+'</td><td>'+esc(item.revoked_at?new Date(item.revoked_at).toLocaleString('ru-RU'):'—')+'</td><td>'+esc(item.revocation_reason||'—')+'</td><td>'+revokeForm+'</td></tr>';
 }).join('');
 const evidenceDealOptions=state.deals.map(d=>'<option value="'+esc(d.deal_id)+'" '+(state.selectedDealFinanceId===d.deal_id?'selected':'')+'>'+esc(dealLabel(d))+'</option>').join('');
 const evidencePanel=crmState.user?.role==='manager'?'<section class="crm-panel"><div class="crm-panel-heading"><h3>Доказательства основания комиссии</h3></div><div class="crm-form-grid"><label class="crm-custom-value-field"><span>Сделка *</span><select data-finance-evidence-deal '+(state.saving?'disabled':'')+'><option value="">Выбрать сделку…</option>'+evidenceDealOptions+'</select></label><button type="button" class="outline-button" data-finance-evidence-load '+(state.dealFinanceLoading||state.saving?'disabled':'')+'>Загрузить документы</button></div>'+(state.dealFinanceError?'<div class="crm-error" role="alert">'+esc(state.dealFinanceError)+'</div>':'')+(state.dealFinanceLoading?'<p class="crm-muted">Загружаем доказательства…</p>':state.dealFinance?'<p class="crm-hint">Основание: '+(state.dealFinance.commissionBasis?.commission_confirmed?'действительно подтверждено':'нет действительного подтверждения')+'. Отозванная привязка остаётся в истории; файл физически не удаляется.</p><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Файл</th><th>Состояние</th><th>Проверен</th><th>Отозван</th><th>Причина</th><th>Действие</th></tr></thead><tbody>'+(evidenceRows||'<tr><td colspan="6">Для сделки нет привязанных доказательств.</td></tr>')+'</tbody></table></div>'+(state.dealFinance.commissionBasis?'<form class="crm-inline-form" data-finance-evidence-add-form data-basis-id="'+esc(state.dealFinance.commissionBasis.id)+'"><label class="crm-custom-value-field"><span>ID нового подтверждающего вложения *</span><input name="attachmentId" maxlength="36" pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}" placeholder="UUID загруженного и проверенного файла" required></label><button class="outline-button" type="submit" '+(state.saving?'disabled':'')+'>Добавить новое доказательство</button><p class="crm-hint">Новый файл должен быть заранее загружен в карточку этой сделки и пройти проверку. Старое доказательство и отзыв останутся в истории.</p></form>':''):'<p class="crm-muted">Выберите сделку и загрузите историю доказательств.</p>')+'</section>':'';
 const commissionForm= basisDeals.length?'<form class="crm-object-custom-form" data-finance-commission-form><h3>Основание комиссии по сделке</h3><label class="crm-custom-value-field"><span>Сделка *</span><select name="dealId" required><option value="">Выбрать сделку…</option>'+dealOptions(basisDeals)+'</select></label><div class="crm-form-grid"><label class="crm-custom-value-field"><span>Тип сделки</span><select name="dealType"><option value="standard">Стандартная</option><option value="own_client">Собственный клиент</option></select></label><label class="crm-custom-value-field"><span>Валюта</span><input name="currency" value="RUB" pattern="[A-Z]{3}" maxlength="3" required></label><label class="crm-custom-value-field"><span>Ожидаемая комиссия</span><input name="expectedCommission" type="number" min="0.01" step="0.01" required></label><label class="crm-custom-value-field"><span>Партнёр / застройщик</span><input name="partnerRef" maxlength="200"></label><label class="crm-custom-value-field"><span>Версия условий партнёра</span><input name="partnerTermsVersionRef" maxlength="200"></label><label class="crm-custom-value-field"><span>Дата ДДУ</span><input name="dduDate" type="date"></label><label class="crm-custom-value-field"><span>Дата акта</span><input name="actDate" type="date"></label><label class="crm-custom-value-field"><span>ID подтверждающего вложения сделки *</span><input name="evidenceRef" maxlength="36" pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}" placeholder="UUID загруженного файла" required></label></div><label class="crm-custom-value-field"><span><input type="checkbox" name="expectedCommissionConfirmed" required> Комиссия подтверждена документом</span></label><button class="primary-button" type="submit" '+(state.saving?'disabled':'')+'>Записать основание комиссии</button><p class="crm-hint">На одну сделку — одно основание. Можно указать только UUID вложения этой сделки со статусом «доступен» и успешной проверкой файла. Внутреннее одобрение файла не требуется. Неподтверждённое основание не создаётся. Повторное изменение основания пока не открыто.</p></form>':dealsUnavailable?'<p class="crm-hint">Список сделок не загружен. Создание основания комиссии временно недоступно.</p>':'<p class="crm-hint">Нет сделок без основания комиссии. Новые сделки появятся здесь автоматически.</p>';
 const receiptDeals=state.deals.filter(d=>d.commission_confirmed===true);
 const receiptForm=receiptDeals.length?'<form class="crm-object-custom-form" data-finance-receipt-form><h3>Фактическое поступление комиссии</h3><label class="crm-custom-value-field"><span>Сделка с подтверждённым основанием комиссии *</span><select name="dealId" required><option value="">Выбрать сделку…</option>'+dealOptions(receiptDeals)+'</select></label><div class="crm-form-grid"><label class="crm-custom-value-field"><span>Дата поступления *</span><input name="movementDate" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><label class="crm-custom-value-field"><span>Сумма *</span><input name="amount" type="number" min="0.01" step="0.01" required></label><label class="crm-custom-value-field"><span>Валюта *</span><input name="currency" value="RUB" pattern="[A-Z]{3}" maxlength="3" required></label><label class="crm-custom-value-field"><span>Плательщик</span><input name="counterpartyRef" maxlength="200"></label><label class="crm-custom-value-field"><span>Счёт / касса</span><input name="accountRef" maxlength="200"></label><label class="crm-custom-value-field"><span>Назначение платежа</span><input name="purpose" maxlength="2000"></label></div><button class="primary-button" type="submit" '+(state.saving?'disabled':'')+'>Записать поступление</button><p class="crm-hint">Фиксируйте только деньги, уже поступившие на банковский счёт. KEY OS не инициирует и не отправляет платежи. Поступление можно записать только по сделке с подтверждённым документами основанием комиссии. Запись попадёт в реестр как несверенная до отдельной сверки банковского документа.</p></form>':dealsUnavailable?'<p class="crm-hint">Список сделок не загружен. Запись поступления временно недоступна.</p>':'<p class="crm-hint">Нет сделок с подтверждённым основанием комиссии. Сначала зафиксируйте основание и приложите подтверждающий документ.</p>';
 return '<section class="crm-panel crm-sales-analytics"><div class="crm-panel-heading"><div><p class="eyebrow">УПРАВЛЕНИЕ / ФИНАНСЫ</p><h2>Финансовый контур</h2><p class="crm-muted">'+esc(state.from||'')+' — '+esc(state.to||'')+'</p></div><div class="crm-view-toolbar"><button type="button" class="outline-button" data-finance-range="30" '+(state.rangeDays===30?'aria-pressed="true"':'')+' '+(state.saving||state.loading?'disabled':'')+'>30 дней</button><button type="button" class="outline-button" data-finance-range="90" '+(state.rangeDays===90?'aria-pressed="true"':'')+' '+(state.saving||state.loading?'disabled':'')+'>90 дней</button><button type="button" class="outline-button" data-finance-refresh '+(state.loading||state.saving?'disabled':'')+'>Обновить</button></div></div>'+
 (state.error?'<div class="crm-error" role="alert">'+esc(state.error)+'</div>':'')+
 (Object.values(state.partialErrors||{}).length?'<div class="crm-error" role="status">Часть финансовых данных недоступна: '+Object.values(state.partialErrors).map(esc).join(' · ')+'. Неуспешные наборы не отображаются, чтобы не смешивать данные разных загрузок. Повторите обновление.</div>':'')+
 (Object.values(truncation).some(Boolean)?'<p class="crm-hint" role="status">В одном или нескольких реестрах есть следующие страницы. Используйте кнопки «Загрузить ещё» под соответствующими списками.</p>':'')+
 (report?.limitations?.length?'<div class="crm-hint"><strong>Ограничения финансового отчёта:</strong><ul>'+report.limitations.map(item=>'<li>'+esc(item)+'</li>').join('')+'</ul></div>':'')+
 (state.loading&&!hasFinanceData?'<p class="crm-empty">Загружаем финансовые данные…</p>':!hasFinanceData?'<p class="crm-empty">Нет доступных финансовых данных. Проверьте права finance.read и повторите загрузку.</p>':
 managementSummary+'<section class="crm-panel"><div class="crm-panel-heading"><h3>Остатки по счетам</h3><span class="crm-muted">Срез на '+esc(balanceData.asOfDate||'—')+' · валюты раздельно</span></div><p class="crm-hint">Подтверждённый остаток = начальный баланс + сверенные движения после даты открытия счёта. Несверенные поступления и расходы показаны отдельно и не меняют остаток. Валюты не суммируются.</p><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Счёт</th><th>Код счёта</th><th>Валюта</th><th>Начальный баланс</th><th>Сверенные движения</th><th>Подтверждённый остаток</th><th>Ожидает сверки: приход / расход</th></tr></thead><tbody>'+(accountBalanceRows||(state.partialErrors.balances?'<tr><td colspan="7">Остатки по счетам не загружены.</td></tr>':'<tr><td colspan="7">Счета пока не заведены.</td></tr>'))+'</tbody></table></div>'+(unallocatedBalanceRows?'<h4>Движения вне подтверждённого остатка</h4><p class="crm-hint">Эти операции не включены в остатки зарегистрированных счетов: счёт не указан или не найден, валюта не совпадает либо дата движения раньше даты начального остатка. Сверенные и ожидающие сверки суммы показаны раздельно и не прибавляются к подтверждённым остаткам.</p><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Валюта</th><th>Счёт</th><th>Причина</th><th>Сверенное сальдо движений</th><th>Ожидает сверки: приход / расход</th><th>Операций</th></tr></thead><tbody>'+unallocatedBalanceRows+'</tbody></table></div>':'')+'</section>'+'<section class="crm-panel"><div class="crm-panel-heading"><h3>Очередь сверки движений</h3><span class="crm-muted">'+number(state.unreconciled.length)+' несверенных операций</span></div><p class="crm-hint">Сверяй только после проверки банковской выписки или кассового документа. Ввод ссылки сам по себе не подтверждает подлинность документа.</p><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Дата</th><th>Тип</th><th>Сумма</th><th>Контрагент</th><th>Подтверждающий документ</th></tr></thead><tbody>'+(queueRows||(state.partialErrors.unreconciled?'<tr><td colspan="5">Очередь сверки не загружена.</td></tr>':'<tr><td colspan="5">Очередь пуста — несверенных операций нет.</td></tr>'))+'</tbody></table></div>'+(state.pagination.unreconciled.hasMore?'<button type="button" class="outline-button" data-finance-load-more="unreconciled" '+(state.pagination.unreconciled.loading?'disabled':'')+'>Загрузить ещё операции сверки</button>':'')+'</section>'+
 '<section class="crm-panel"><div class="crm-panel-heading"><h3>Полная история денежных движений</h3><span class="crm-muted">'+number(state.movements.length)+' операций</span></div><div class="crm-form-grid"><label class="crm-custom-value-field"><span>Тип операции</span><select data-finance-movement-filter="type" '+(state.saving||state.loading?'disabled':'')+' ><option value="">Все типы</option><option value="commission_receipt" '+(state.movementFilters.type==='commission_receipt'?'selected':'')+'>Поступление комиссии</option><option value="agent_payout" '+(state.movementFilters.type==='agent_payout'?'selected':'')+'>Выплата агенту</option><option value="expense_payment" '+(state.movementFilters.type==='expense_payment'?'selected':'')+'>Оплата расхода</option><option value="tax_payment" '+(state.movementFilters.type==='tax_payment'?'selected':'')+'>Налог</option><option value="owner_distribution" '+(state.movementFilters.type==='owner_distribution'?'selected':'')+'>Распределение собственнику</option><option value="internal_transfer" '+(state.movementFilters.type==='internal_transfer'?'selected':'')+'>Внутренний перевод</option><option value="other_inflow" '+(state.movementFilters.type==='other_inflow'?'selected':'')+'>Прочее поступление</option><option value="other_outflow" '+(state.movementFilters.type==='other_outflow'?'selected':'')+'>Прочий расход</option></select></label><label class="crm-custom-value-field"><span>Направление</span><select data-finance-movement-filter="direction" '+(state.saving||state.loading?'disabled':'')+' ><option value="">Все</option><option value="inflow" '+(state.movementFilters.direction==='inflow'?'selected':'')+'>Поступление</option><option value="outflow" '+(state.movementFilters.direction==='outflow'?'selected':'')+'>Расход</option></select></label><label class="crm-custom-value-field"><span>Валюта</span><input data-finance-movement-filter="currency" '+(state.saving||state.loading?'disabled':'')+' value="'+esc(state.movementFilters.currency)+'" maxlength="3" pattern="[A-Z]{3}" placeholder="Например RUB"></label><label class="crm-custom-value-field"><span>Сверка</span><select data-finance-movement-filter="status" '+(state.saving||state.loading?'disabled':'')+' ><option value="">Все статусы</option><option value="reconciled" '+(state.movementFilters.status==='reconciled'?'selected':'')+'>Сверено</option><option value="unreconciled" '+(state.movementFilters.status==='unreconciled'?'selected':'')+'>Ожидает сверки</option></select></label></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Дата</th><th>Тип</th><th>Направление</th><th>Сумма</th><th>Контрагент</th><th>Агент</th><th>Сверка</th><th>Связь</th></tr></thead><tbody>'+(historyRows||(state.partialErrors.movements?'<tr><td colspan="8">История движений не загружена.</td></tr>':'<tr><td colspan="8">Операций за выбранный период нет.</td></tr>'))+'</tbody></table></div>'+(state.pagination.movements.hasMore?'<button type="button" class="outline-button" data-finance-load-more="movements" '+(state.pagination.movements.loading?'disabled':'')+'>Загрузить ещё движения</button>':'')+'</section>'+'<section class="crm-panel"><div class="crm-panel-heading"><div><h3>Движения денег за период</h3><span class="crm-muted">'+esc(state.from||'—')+' — '+esc(state.to||'—')+'</span></div></div><p class="crm-hint">Это журнал денежных операций за выбранный период, сгруппированный по валюте, направлению и статусу сверки. Он не является остатком на счетах и не заменяет блок «Остатки по счетам»: неподтверждённые операции здесь видны отдельно, а операции без счёта не означают наличие денег на зарегистрированном счёте. Валюты не складываются.</p><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Валюта</th><th>Направление</th><th>Сверка</th><th>Операций</th><th>Сумма</th></tr></thead><tbody>'+(movementRows||(reportUnavailable?'<tr><td colspan="5">Сводка движений не загружена.</td></tr>':'<tr><td colspan="5">Нет движений за период</td></tr>'))+'</tbody></table></div></section>'+
 '<section class="crm-panel"><div class="crm-panel-heading"><h3>Расходы и обязательства</h3></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Валюта</th><th>Статус</th><th>Класс затрат</th><th>Записей</th><th>Сумма</th></tr></thead><tbody>'+(expenseRows||(reportUnavailable?'<tr><td colspan="5">Сводка расходов не загружена.</td></tr>':'<tr><td colspan="5">Нет расходов за период</td></tr>'))+'</tbody></table></div></section>'+
 '<section class="crm-panel"><div class="crm-panel-heading"><h3>Реестр расходов и обязательств</h3><span class="crm-muted">'+number(state.expenses.length)+' записей</span></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Категория</th><th>Класс</th><th>Статус</th><th>Дата / срок</th><th>Сумма</th><th>Зарегистрировано к оплате</th><th>Подтверждено сверкой</th><th>Остаток к регистрации</th><th>Платёж</th></tr></thead><tbody>'+(expenseRowsDetailed||(state.partialErrors.expenses?'<tr><td colspan="9">Реестр расходов не загружен.</td></tr>':'<tr><td colspan="9">Расходов пока нет</td></tr>'))+'</tbody></table></div>'+(state.pagination.expenses.hasMore?'<button type="button" class="outline-button" data-finance-load-more="expenses" '+(state.pagination.expenses.loading?'disabled':'')+'>Загрузить ещё расходы</button>':'')+'</section>'+
 '<div class="crm-panel">'+expenseForm+'</div>'+(state.pagination.deals.hasMore?'<div class="crm-panel"><button type="button" class="outline-button" data-finance-load-more="deals" '+(state.pagination.deals.loading?'disabled':'')+'>Загрузить ещё сделки для выбора</button><p class="crm-hint">Список сделок для финансовых операций загружается постранично.</p></div>':'')+
 '<section class="crm-panel"><div class="crm-panel-heading"><h3>Обязательства перед агентами</h3></div><p class="crm-hint">Накопительный итог по всем сделкам с зафиксированной долей. Учитываются сверенные комиссии и все зарегистрированные выплаты; несверенные выплаты отдельно резервируют сумму. Отрицательный остаток означает, что агенту ранее выплачено больше текущего начисления; это информационный аванс, а не автоматически созданный долг агента.</p><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Агент</th><th>Валюта</th><th>Заработано всего</th><th>Выплачено всего</th><th>Выплачено и сверено</th><th>Ожидает сверки</th><th>Исторический остаток</th><th>Доступно к выплате</th></tr></thead><tbody>'+(compensationTotalRows||(state.partialErrors.summary?'<tr><td colspan="8">Итоги вознаграждений не загружены.</td></tr>':'<tr><td colspan="9">Начислений пока нет</td></tr>'))+'</tbody></table></div></section>'+ '<section class="crm-panel"><div class="crm-panel-heading"><h3>Помесячная ведомость агентов</h3><span class="crm-muted">Последние 12 месяцев</span></div><p class="crm-hint">Начисление рассчитывается по фактически зафиксированным и сверенным поступлениям комиссии в месяце движения. Выплаты относятся к месяцу начисления, а фактический денежный отток — к календарному месяцу даты выплаты. Несверенные выплаты показаны отдельно. Последующие самостоятельные движения денег не переписывают историю начислений и выплат. Валюты не объединяются.</p><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Месяц</th><th>Агент</th><th>Валюта</th><th>Начислено</th><th>Отнесено к периоду</th><th>Сверено по периоду</th><th>Ожидает сверки по периоду</th><th>Фактически выплачено</th><th>Несверенный денежный отток</th><th>Исторический остаток / доступно к выплате</th></tr></thead><tbody>'+(compensationSummaryRows||(state.partialErrors.summary?'<tr><td colspan="10">Помесячная ведомость не загружена.</td></tr>':'<tr><td colspan="10">За выбранный период операций нет</td></tr>'))+'</tbody></table></div></section>'+ '<section class="crm-panel"><div class="crm-panel-heading"><h3>Вознаграждения агентов</h3><span class="crm-muted">'+number(state.compensation.length)+' сделок</span></div><p class="crm-hint">Исторический заработок сохраняется после отзыва доказательства. «Доступно к выплате» учитывает только сделки с действительным подтверждающим документом; при отзыве оно приостанавливается до добавления нового проверенного файла. Зарегистрированные выплаты резервируют сумму сразу, даже пока ожидают сверки. Последующие самостоятельные денежные движения не уменьшают ранее начисленное вознаграждение или зарегистрированные выплаты.</p><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Сделка</th><th>Агент</th><th>Доказательство</th><th>Доля</th><th>Комиссия получена</th><th>Заработано</th><th>Выплачено</th><th>Аванс агенту</th><th>Доступно</th><th>Выплата</th></tr></thead><tbody>'+(compensationRows||(state.partialErrors.compensation?'<tr><td colspan="11">Реестр вознаграждений не загружен.</td></tr>':'<tr><td colspan="11">Сделок пока нет</td></tr>'))+'</tbody></table></div>'+(state.pagination.compensation.hasMore?'<button type="button" class="outline-button" data-finance-load-more="compensation" '+(state.pagination.compensation.loading?'disabled':'')+'>Загрузить ещё сделки вознаграждения</button>':'')+'<div class="crm-form-grid">'+allocationForm+'</div></section>'+
 '<section class="crm-panel"><div class="crm-panel-heading"><h3>История выплат агентам</h3><span class="crm-muted">'+number(state.compensationPayouts.length)+' операций</span></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Дата фактической выплаты</th><th>Агент</th><th>Сделка</th><th>Операция</th><th>Месяц вознаграждения</th><th>Сумма</th><th>Сверка</th></tr></thead><tbody>'+(state.compensationPayouts.length?(state.compensationPayouts.map(x=>'<tr><td>'+esc(new Date(x.movement_date).toLocaleDateString('ru-RU'))+'</td><td>'+esc(x.agent_name||'—')+'</td><td>'+esc(x.contact_name||'—')+'</td><td>Выплата</td><td>'+esc(String(x.compensation_month).slice(0,7))+'</td><td>'+number(x.amount)+' '+esc(x.currency)+'</td><td>'+esc(x.reconciliation_status==='reconciled'?'Сверено':'Ожидает сверки')+'</td></tr>').join(''):(state.partialErrors.compensation?'<tr><td colspan="7">История выплат не загружена.</td></tr>':'<tr><td colspan="7">Операций пока нет</td></tr>'))+'</tbody></table></div>'+(state.pagination.payouts.hasMore?'<button type="button" class="outline-button" data-finance-load-more="payouts" '+(state.pagination.payouts.loading?'disabled':'')+'>Загрузить ещё выплаты</button>':'')+'</section>'+ '<section class="crm-panel"><div class="crm-panel-heading"><h3>База ожидаемых комиссий</h3><p class="crm-muted">Текущий срез по всем сделкам, не только за период выше.</p></div><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Валюта</th><th>Подтверждение</th><th>Сделок</th><th>Ожидаемая комиссия</th></tr></thead><tbody>'+(commissionRows||(reportUnavailable?'<tr><td colspan="4">База комиссий не загружена.</td></tr>':'<tr><td colspan="4">Нет записей о комиссиях</td></tr>'))+'</tbody></table></div></section>'+
 '<div class="crm-panel"><h3>Ввод финансовых данных</h3><div class="crm-form-grid">'+financeAccountForm+financeTransferForm+commissionForm+receiptForm+'</div></div>'+
 evidencePanel+
 '<p class="crm-hint">Это управленческий обзор, не бухгалтерская отчётность и не P&L. Подтверждённый остаток строится только от зафиксированного начального остатка и сверенных движений. Несверенные движения не меняют его. Ожидаемая комиссия не равна полученным деньгам. Валюты не суммируются между собой.</p>')+'</section>';
}
async function createBuyerNoShowRecontactTask(eventId,button=null){
 const suggested=new Date(Date.now()+24*60*60*1000);suggested.setHours(10,0,0,0);
 const localValue=new Date(suggested.getTime()-suggested.getTimezoneOffset()*60000).toISOString().slice(0,16);
 const raw=window.prompt('Когда нужно повторно связаться с клиентом? Укажите местное время: YYYY-MM-DDTHH:mm',localValue);
 if(raw===null)return;
 const dueAt=new Date(raw);
 if(!raw.trim()||Number.isNaN(dueAt.getTime())){toast('Укажите корректные дату и время.','error');return;}
 if(button)button.disabled=true;
 try{
  const result=await crmRequest('/api/crm/calendar/events/'+encodeURIComponent(eventId)+'/recontact-task',{
   method:'POST',body:{idempotencyKey:crypto.randomUUID(),dueAt:dueAt.toISOString(),priority:'normal'}
  });
  toast(result.item?.duplicate?'Задача повторного контакта уже существует.':'Задача повторного контакта создана.');
  await loadCrmNotifications();
  if(crmState.calendar.items.some(item=>item.id===eventId))await loadCrmCalendar();
  if(crmState.workspaceTab==='objects'&&crmState.recordBrowser.objectKey==='tasks')await loadCrmObjectRecords('tasks',{preserveView:true});
 }catch(error){toast(error.message,'error');if(button)button.disabled=false;}
}
let crmNotificationsRequestSequence = 0;
async function loadCrmNotifications(){
 const s=crmState.notifications,requestSequence=++crmNotificationsRequestSequence;s.loading=true;s.error='';
 try{
  const result=await crmRequest('/api/crm/notifications?limit=100');
  if(crmNotificationsRequestSequence!==requestSequence)return;
  s.items=Array.isArray(result.items)?result.items:[];
 }catch(e){
  if(crmNotificationsRequestSequence===requestSequence)s.error=e.message;
 }finally{
  if(crmNotificationsRequestSequence===requestSequence){s.loading=false;renderCrmWorkspace();}
 }
}
function renderCrmNotificationsPanel(){
 const s=crmState.notifications,unread=s.items.filter(x=>!x.read).length;
 const rows=s.items.map(n=>'<article class="crm-notification '+(n.read?'is-read':'is-unread')+'"><div><strong>'+esc(n.title)+'</strong><p>'+esc(n.subject||'')+'</p><p class="crm-muted">'+esc(n.message)+'</p><small>'+esc(new Date(n.created_at).toLocaleString('ru-RU'))+'</small></div>'+(n.kind==='showing_buyer_no_show_recontact'&&crmState.user?.role==='agent'?'<button type="button" class="primary-button" data-notification-recontact="'+esc(n.entity_id)+'">Создать задачу</button>':'')+(n.read?'':'<button type="button" class="outline-button" data-notification-read="'+esc(n.notification_key)+'">Прочитано</button>')+'</article>').join('');
 return '<section class="crm-panel"><div class="crm-panel-heading"><div><p class="eyebrow">KEY OS / INBOX</p><h2>Уведомления <span class="crm-muted">('+unread+' новых)</span></h2></div><button type="button" class="outline-button" data-notifications-refresh '+(s.loading?'disabled':'')+'>Обновить</button></div>'+(s.error?'<div class="crm-error">'+esc(s.error)+'</div>':'')+(rows||'<p class="crm-empty">Новых уведомлений пока нет.</p>')+'<p class="crm-hint">Уведомления формируются из назначений, задач, приглашений и напоминаний о встречах, операционных сигналов и текущего сравнения KPI. Напоминание о встрече появляется в Inbox при загрузке или обновлении в течение 24 часов до начала. Прочтение не меняет состояние CRM-записей.</p></section>';
}
let crmOperationsRequestSequence = 0;
async function loadCrmOperations(){
 const s=crmState.operations,requestSequence=++crmOperationsRequestSequence;s.loading=true;s.error='';renderCrmWorkspace();
 try{
  const result=await crmRequest('/api/crm/operations/overview');
  if(crmOperationsRequestSequence!==requestSequence)return;
  s.overview=result.overview||null;
 }catch(e){
  if(crmOperationsRequestSequence===requestSequence)s.error=e.message;
 }finally{
  if(crmOperationsRequestSequence===requestSequence){s.loading=false;renderCrmWorkspace();}
 }
}
let crmWorkflowAutomationRequestSequence = 0;
async function loadCrmWorkflowAutomation(){
 if(crmState.user?.role!=='manager')return;
 const s=crmState.workflowAutomation,requestSequence=++crmWorkflowAutomationRequestSequence;s.loading=true;s.error='';renderCrmWorkspace();
 try{
  const requests=[['policies','Правила',()=>crmRequest('/api/crm/automation/policies')],['preview','Предпросмотр',()=>crmRequest('/api/crm/automation/preview?limit=100')],['workflows','Сценарии',()=>crmRequest('/api/crm/automation/workflows')]];
  const results=await Promise.allSettled(requests.map(([,label,run])=>run()));
  if(crmWorkflowAutomationRequestSequence!==requestSequence)return;
  s.partialErrors={};
  results.forEach((result,index)=>{const [key,label]=requests[index];if(result.status==='rejected'){s.partialErrors[key]=label+': '+(result.reason?.message||'ошибка загрузки');return;}const value=result.value;if(key==='policies')s.policies=Array.isArray(value.items)?value.items:[];else if(key==='preview')s.preview=value.preview||null;else s.workflows=Array.isArray(value.items)?value.items:[];});
  s.error=Object.values(s.partialErrors).join(' · ');
 }catch(e){if(crmWorkflowAutomationRequestSequence===requestSequence)s.error=e.message;}
 finally{if(crmWorkflowAutomationRequestSequence===requestSequence){s.loading=false;renderCrmWorkspace();}}
}
function renderCrmWorkflowAutomationPanel(){
 const s=crmState.workflowAutomation;
 const definitions=[
  ['first_response','Первый исходящий контакт','Время от поступления заявки до первого исходящего взаимодействия.'],
  ['lead_inactivity','Неактивность по заявке','Время с последнего зарегистрированного исходящего взаимодействия.'],
  ['task_overdue','Просрочка задачи','Время после срока открытой задачи.']
 ];
 const forms=definitions.map(([key,label,description])=>{
  const p=s.policies.find(x=>x.policy_key===key);
  return '<form class="crm-inline-form" data-workflow-policy="'+key+'"><div><strong>'+label+'</strong><p class="crm-hint">'+description+'</p></div><label>Порог, минут<input name="thresholdMinutes" type="number" min="1" max="10080" step="1" required value="'+(p?.threshold_minutes||60)+'"></label><label class="crm-checkbox"><input name="enabled" type="checkbox" '+(p?.enabled?'checked':'')+'> Включено</label><button type="submit" '+(s.saving?'disabled':'')+'>Сохранить</button></form>';
 }).join('');
 const rows=(s.preview?.candidates||[]).map(x=>{const target=x.entity_type==='lead'?'<button type="button" class="crm-table-record" data-crm-related-lead="'+esc(x.entity_id)+'">'+esc(x.subject||'Открыть лид')+'</button>':x.entity_type==='task'?'<button type="button" class="crm-table-record" data-crm-related-object="tasks" data-crm-related-id="'+esc(x.entity_id)+'">'+esc(x.subject||'Открыть задачу')+'</button>':esc(x.subject||'—');return '<tr><td>'+esc(({first_response:'Первый ответ',lead_inactivity:'Нет повторного контакта',task_overdue:'Просроченная задача'})[x.policy_key]||x.policy_key)+'</td><td>'+target+'</td><td>'+Math.floor(Number(x.elapsed_minutes||0))+' мин</td><td>'+esc(x.suggested_action)+'</td></tr>';}).join('');
 return '<section class="crm-panel"><div class="crm-panel-heading"><div><p class="eyebrow">АВТОМАТИЗАЦИЯ / SLA</p><h2>Правила контроля</h2></div><button type="button" class="outline-button" data-workflow-refresh '+(s.loading?'disabled':'')+'>Обновить</button></div>'+
 (s.error?'<div class="crm-error" role="status">Часть автоматизации недоступна: '+esc(s.error)+'. Доступные данные сохранены.</div>':'')+forms+
 '<h3>Нарушения по текущим правилам</h3><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Правило</th><th>Объект</th><th>Превышение</th><th>Рекомендуемое действие</th></tr></thead><tbody>'+(rows||'<tr><td colspan="4">Нарушений нет либо правила ещё не настроены.</td></tr>')+'</tbody></table></div>'+
 '<p class="crm-hint">Проверка выполняется по запросу, без фонового планировщика. Система не создаёт фиктивные звонки или задачи и не распределяет заявки автоматически. Порог задаёт руководитель.</p></section>';
}
function renderCrmWorkflowEnginePanel(){
 const s=crmState.workflowAutomation;
 const triggers=[
  ['lead.created.manual','Создана заявка'],
  ['lead.assigned','Заявка назначена'],
  ['lead.reassigned','Заявка переназначена'],
  ['interaction.recorded','Зафиксировано взаимодействие'],
  ['task.created','Создана задача']
 ];
 const triggerLabel=Object.fromEntries(triggers);
 const rows=(s.workflows||[]).map(w=>{const cond=w.conditions||{};const conditionLabel=[cond.source?'Источник: '+cond.source:'',cond.channel?'Канал: '+cond.channel:'',cond.status?'Статус: '+cond.status:'',cond.minEventAgeMinutes?'Возраст события от '+cond.minEventAgeMinutes+' мин.':''].filter(Boolean).join(' · ')||'Без дополнительных условий';return '<tr><td><strong>'+esc(w.name)+'</strong><div class="crm-hint">'+esc(triggerLabel[w.trigger_event_type]||w.trigger_event_type)+' → '+(w.action_type==='notify_manager'?'Уведомить руководителей':'Уведомить ответственного')+'</div><div class="crm-hint">'+esc(w.notification_title)+'</div><div class="crm-hint">Условия: '+esc(conditionLabel)+'</div></td><td>'+(w.enabled?'Включено':'Выключено')+'</td><td>v'+Number(w.version)+'</td><td><button type="button" class="outline-button" data-workflow-toggle="'+esc(w.id)+'" data-enabled="'+String(!!w.enabled)+'">'+(w.enabled?'Выключить':'Включить')+'</button></td></tr>';}).join('');
 return '<section class="crm-panel"><div class="crm-panel-heading"><div><p class="eyebrow">WORKFLOW ENGINE / V1</p><h2>Сценарии автоматизации</h2><p class="crm-muted">Событие → внутреннее уведомление</p></div><button type="button" class="outline-button" data-workflow-run '+(s.running?'disabled':'')+'>Запустить обработку</button></div>'+
 (s.error?'<div class="crm-error">'+esc(s.error)+'</div>':'')+
 (s.lastRun?'<p class="crm-hint">Последний запуск: обработано '+s.lastRun.processed+', уведомлений '+s.lastRun.notifications+', пропущено по условиям '+s.lastRun.skipped+', отложено по возрасту '+(s.lastRun.deferred||0)+'.</p>':'')+
 '<form class="crm-form-grid" data-workflow-engine-create><label>Название сценария<input name="name" maxlength="120" required placeholder="Например, уведомить руководителя о новой заявке"></label><label>Событие<select name="triggerEventType">'+triggers.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></label><label>Действие<select name="actionType"><option value="notify_manager">Уведомить руководителей</option><option value="notify_assignee">Уведомить ответственного агента</option></select></label><label>Заголовок уведомления<input name="notificationTitle" maxlength="160" required placeholder="Проверьте новую заявку"></label><label class="wide">Текст уведомления<textarea name="notificationMessage" maxlength="1000" rows="2" required placeholder="В системе произошло новое событие. Проверьте карточку."></textarea></label><h3 class="wide">Условия запуска (необязательно)</h3><label>Источник заявки<input name="conditionSource" maxlength="80" placeholder="Например, Avito"></label><label>Канал заявки<input name="conditionChannel" maxlength="80" placeholder="Например, phone"></label><label>Статус заявки<input name="conditionStatus" maxlength="80" placeholder="Точное значение статуса"></label><label>Событие не младше, минут<input name="conditionAge" type="number" min="1" max="10080" step="1" placeholder="Не учитывать"></label><label class="crm-checkbox"><input type="checkbox" name="enabled"> Сценарий включён сразу</label><button type="submit" '+(s.saving?'disabled':'')+'>Создать сценарий</button></form>'+
 '<h3>Сценарии</h3><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Правило</th><th>Состояние</th><th>Версия</th><th>Управление</th></tr></thead><tbody>'+(rows||'<tr><td colspan="4">Сценариев пока нет.</td></tr>')+'</tbody></table></div>'+
 '<p class="crm-hint">V1 обрабатывает события из журнала CRM по явному запуску. Исполняются только внутренние уведомления. Повторная обработка одного события одним сценарием не создаёт дубликатов. Нет фонового планировщика, отправки клиентам и автоматического назначения заявок.</p></section>';
}
function renderCrmOperationsPanel(){
 const s=crmState.operations,o=s.overview||{},signals=o.signals||{};
 const workload=(o.workload||[]).map(a=>'<tr><td>'+esc(a.agent_name)+'</td><td>'+Number(a.assigned_leads||0)+'</td><td>'+Number(a.open_tasks||0)+'</td><td>'+Number(a.overdue_tasks||0)+'</td><td>'+Number(a.due_24h||0)+'</td></tr>').join('');
 const tasks=(o.tasks||[]).map(t=>'<tr><td>'+esc(t.title)+'</td><td>'+esc(t.contact_name||'—')+'</td><td>'+esc(t.agent_name||'Не назначен')+'</td><td>'+esc(new Date(t.due_at).toLocaleString('ru-RU'))+'</td><td>'+(Date.parse(t.due_at)<Date.now()?'Просрочена':'До 24 часов')+'</td></tr>').join('');
 return '<section class="crm-panel"><div class="crm-panel-heading"><div><p class="eyebrow">УПРАВЛЕНИЕ / ОПЕРАЦИИ</p><h2>Панель руководителя</h2><p class="crm-muted">Срез на '+(o.generatedAt?esc(new Date(o.generatedAt).toLocaleString('ru-RU')):'момент загрузки')+'</p></div><button type="button" class="outline-button" data-operations-refresh '+(s.loading?'disabled':'')+'>Обновить</button></div>'+
 (s.error?'<div class="crm-error">'+esc(s.error)+'</div>':'')+
 '<div class="crm-metric-grid"><article><span>Просроченные задачи</span><strong>'+Number(signals.overdue_tasks||0)+'</strong></article><article><span>Срок в ближайшие 24 часа</span><strong>'+Number(signals.due_24h||0)+'</strong></article><article><span>Неназначенные лиды</span><strong>'+Number(signals.unassigned_leads||0)+'</strong></article><article><span>Без исходящего контакта 48+ ч</span><strong>'+Number(signals.untouched_48h_leads||0)+'</strong></article></div>'+
 '<h3>Нагрузка команды</h3><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Агент</th><th>Закреплённые лиды</th><th>Открытые задачи</th><th>Просроченные</th><th>Срок 24 ч</th></tr></thead><tbody>'+(workload||'<tr><td colspan="5">Нет активных агентов.</td></tr>')+'</tbody></table></div>'+
 '<h3>Очередь внимания</h3><div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Задача</th><th>Контакт</th><th>Ответственный</th><th>Срок</th><th>Состояние</th></tr></thead><tbody>'+(tasks||'<tr><td colspan="5">Нет задач с истёкшим сроком или сроком в ближайшие 24 часа.</td></tr>')+'</tbody></table></div>'+
 '<p class="crm-hint">Это операционные сигналы, а не автоматическая оценка качества агента. Показатель «без исходящего контакта» основан только на зарегистрированных взаимодействиях. Нагрузка показана по закреплённым лидам и задачам, без произвольного порога «перегрузки».</p></section>';
}
let crmKpiRequestSequence=0;
async function loadCrmKpi(){
 const s=crmState.kpi,requestSequence=++crmKpiRequestSequence,periodMonth=s.periodMonth;
 s.loading=true;s.error='';renderCrmWorkspace();
 try{
  const q=new URLSearchParams({periodMonth});
  const [agents,plans,performance]=await Promise.all([crmRequest('/api/crm/kpi/agents'),crmRequest('/api/crm/kpi/plans?'+q),crmRequest('/api/crm/kpi/performance?'+q)]);
  if(requestSequence!==crmKpiRequestSequence||s.periodMonth!==periodMonth||crmState.workspaceTab!=='analytics'||crmState.analyticsTab!=='sales')return;
  s.agents=agents.items||[];s.plans=plans.items||[];s.performance=performance.items||[];
 }catch(e){
  if(requestSequence===crmKpiRequestSequence&&s.periodMonth===periodMonth&&crmState.workspaceTab==='analytics'&&crmState.analyticsTab==='sales')s.error=e.message;
 }finally{
  if(requestSequence===crmKpiRequestSequence){
   s.loading=false;
   if(crmState.workspaceTab==='analytics'&&crmState.analyticsTab==='sales')renderCrmWorkspace();
  }
 }
}
function renderCrmKpiPanel(){
 const s=crmState.kpi,metrics={leads_received:'Новые лиды',first_responses:'Первые ответы',average_first_response_hours:'Среднее время ответа (ч)',meetings_logged:'Встречи',bookings:'Брони',completed_deals:'Завершённые сделки',completed_tasks:'Выполненные задачи'};
 const agentOptions=s.agents.map(a=>'<option value="'+esc(a.agent_id)+'">'+esc(a.agent_name)+(a.active?'':' (неактивен)')+'</option>').join('');
 const rows=s.performance.flatMap(a=>a.metrics.map(m=>'<tr><td>'+esc(a.agent_name)+'</td><td>'+esc(metrics[m.metric]||m.metric)+'</td><td>'+Number(m.target).toLocaleString('ru-RU')+'</td><td>'+(m.actual==null?'—':Number(m.actual).toLocaleString('ru-RU',{maximumFractionDigits:1}))+'</td><td>'+(m.attainmentPercent==null?'—':Number(m.attainmentPercent).toLocaleString('ru-RU')+'%')+'</td><td>'+(m.achieved==null?'Нет данных':m.achieved?'Выполнено':'Не выполнено')+'</td></tr>')).join('');
 return '<section class="crm-panel"><div class="crm-panel-heading"><div><p class="eyebrow">УПРАВЛЕНИЕ / ПЛАНИРОВАНИЕ</p><h2>Планы и KPI агентов</h2><p class="crm-muted">Период: '+esc(s.periodMonth)+'</p></div><div class="crm-view-toolbar"><input type="month" data-kpi-month value="'+esc(s.periodMonth.slice(0,7))+'"><button type="button" class="outline-button" data-kpi-refresh>Обновить</button></div></div>'+
 (s.error?'<div class="crm-error">'+esc(s.error)+'</div>':'')+
 '<form class="crm-form-grid" id="crmKpiPlanForm"><label>Агент<select name="agentId" required>'+agentOptions+'</select></label>'+Object.entries(metrics).map(([k,v])=>'<label>'+v+'<input name="target_'+k+'" type="number" min="0" step="0.01" placeholder="Не задавать"></label>').join('')+'<button type="submit" '+(s.saving?'disabled':'')+'>Сохранить план</button><p class="crm-hint">Все заполненные цели сохраняются одной версией плана. Новая версия заменяет предыдущую в текущем сравнении, но не удаляет историю.</p></form>'+
 '<div class="crm-table-wrap"><table class="crm-table"><thead><tr><th>Агент</th><th>Показатель</th><th>План</th><th>Факт</th><th>Выполнение</th><th>Статус</th></tr></thead><tbody>'+(rows||'<tr><td colspan="6">Планов на выбранный месяц пока нет.</td></tr>')+'</tbody></table></div>'+
 '<p class="crm-hint">Для времени ответа меньше — лучше; для остальных показателей больше — лучше. Факт строится из зарегистрированных событий CRM. Для показателей без наблюдений отображается прочерк, а не ноль.</p></section>';
}
function renderCrmAnalyticsPanel() {
  return '<div class="crm-view-switch"><button type="button" data-analytics-kind="sales" class="'+(crmState.analyticsTab==='sales'?'active':'')+'">Продажи</button><button type="button" data-analytics-kind="marketing" class="'+(crmState.analyticsTab==='marketing'?'active':'')+'">Маркетинг</button></div>' +
    (crmState.analyticsTab==='marketing'?renderCrmMarketingAnalyticsPanel():renderCrmSalesAnalyticsPanel()) + renderCrmKpiPanel() + renderCrmOperationsPanel() + (crmState.user?.role==='manager' ? renderCrmWorkflowAutomationPanel()+renderCrmWorkflowEnginePanel() : '');
}
function crmWorkspaceViewportKey(){
  if(crmState.workspaceTab==='records')return 'leads:'+String(crmState.selectedLeadId||'list');
  if(crmState.workspaceTab==='objects')return 'objects:'+String(crmState.recordBrowser.objectKey||'')+':'+String(crmState.recordBrowser.selectedId||'list');
  return 'section:'+String(crmState.workspaceTab||'records');
}
function renderCrmAttachmentReviewPanel() {
  const review = crmState.attachmentReview;
  const rows = review.items.map(item => {
    const size = Number(item.byte_size || 0);
    const sizeLabel = size >= 1024 * 1024 ? (size / (1024 * 1024)).toFixed(1) + ' МБ' : Math.max(1, Math.round(size / 1024)) + ' КБ';
    return '<article class="crm-panel crm-attachment-review-card" data-attachment-card="' + esc(item.id) + '">' +
      '<div class="crm-panel-heading"><div><p class="eyebrow">ДОКУМЕНТ · ' + esc(item.parent_type) + '</p><h3>' + esc(item.original_filename || 'Файл без имени') + '</h3></div><span class="crm-status-pill status-pending">Ожидает решения</span></div>' +
      '<div class="crm-attachment-review-meta"><span>' + esc(sizeLabel) + '</span><span>Загружен: ' + esc(fmtDate(item.created_at, true)) + '</span><span>Проверен ClamAV: ' + esc(fmtDate(item.scanned_at, true)) + '</span></div>' +
      '<p class="crm-hint">Запись: ' + esc(item.parent_id) + ' · Тип: ' + esc(item.detected_media_type) + '</p>' +
      '<p class="crm-hint">Антивирусная проверка: пройдена. AI-анализ документов пока не подключён и не имитируется.</p>' +
      '<label class="crm-attachment-review-note"><span>Комментарий руководителя</span><textarea rows="2" maxlength="1000" data-attachment-note placeholder="Укажите причину отказа или что нужно исправить"></textarea></label>' +
      '<div class="crm-attachment-review-actions">' +
      '<button type="button" class="outline-button" data-attachment-download="' + esc(item.id) + '">Открыть документ</button>' +
      '<button type="button" class="primary-button" data-attachment-review="' + esc(item.id) + '" data-decision="approved" ' + (review.busyId === item.id ? 'disabled' : '') + '>Одобрить</button>' +
      '<button type="button" class="outline-button" data-attachment-review="' + esc(item.id) + '" data-decision="changes_requested" ' + (review.busyId === item.id ? 'disabled' : '') + '>На исправление</button>' +
      '<button type="button" class="outline-button" data-attachment-review="' + esc(item.id) + '" data-decision="rejected" ' + (review.busyId === item.id ? 'disabled' : '') + '>Отклонить</button>' +
      '</div></article>';
  }).join('');
  return '<section class="crm-attachment-review"><div class="crm-panel-heading"><div><p class="eyebrow">КОНТРОЛЬ ДОКУМЕНТОВ</p><h2>Проверка руководителем</h2><p class="crm-muted">Чистые файлы, ожидающие бизнес-решения. Антивирусная проверка не заменяет проверку содержания.</p></div><button type="button" class="outline-button" data-attachment-review-refresh ' + (review.loading ? 'disabled' : '') + '>Обновить</button></div>' +
    (review.error ? '<div class="crm-error" role="alert">' + esc(review.error) + '</div>' : '') +
    (review.loading ? '<section class="crm-panel"><p>Загружаем очередь документов…</p></section>' : rows || '<section class="crm-panel"><h3>Очередь пуста</h3><p class="crm-hint">Нет документов, ожидающих решения руководителя.</p></section>') +
    '</section>';
}
let crmAttachmentReviewQueueRequestSequence=0;
async function loadCrmAttachmentReviewQueue() {
  const review = crmState.attachmentReview,requestSequence=++crmAttachmentReviewQueueRequestSequence;
  review.loading = true; review.error = '';
  renderCrmWorkspace();
  try {
    const response = await crmRequest('/api/crm/attachments/review-queue?limit=50');
    if(requestSequence!==crmAttachmentReviewQueueRequestSequence||crmState.workspaceTab!=='documents')return;
    review.items = Array.isArray(response.items) ? response.items : [];
  } catch (error) {
    if(requestSequence===crmAttachmentReviewQueueRequestSequence&&crmState.workspaceTab==='documents')review.error = error.message;
  } finally {
    if(requestSequence===crmAttachmentReviewQueueRequestSequence){
      review.loading = false;
      if(crmState.workspaceTab==='documents')renderCrmWorkspace();
    }
  }
}


const CRM_UNAPPROVED_WRITE_GATES = Object.freeze([
  { selector: '[data-crm-assign], [data-crm-reassign]', reason: 'Назначение и переназначение лидов временно отключены до выполнения интеграционной приёмки BFF и Event Core.' },
  { selector: '[data-crm-save-view], [data-crm-edit-view], [data-crm-duplicate-view], [data-crm-delete-view], [data-crm-lead-default], [data-crm-object-save-view], [data-crm-object-update-view], [data-crm-object-delete-view], [data-crm-object-default]', reason: 'Изменение сохранённых представлений и назначение представления по умолчанию пока не разрешены политикой доступа.' },
  { selector: '[data-buyer-requirement-save], [data-shortlist-add], [data-shortlist-update]', reason: 'Запись потребности и изменение подборки временно отключены до утверждения политики Buyer Matching.' },
  { selector: '[data-record-create-deal]', reason: 'Создание бронирования из лида временно отключено до утверждения named-action и приёмки маршрута.' },
  { selector: '[data-catalog-create], [data-catalog-update]', reason: 'Изменение каталога временно отключено до утверждения прав на создание и редактирование объектов.' },
  { selector: '[data-deal-attachment-upload]', reason: 'Загрузка документов временно отключена до интеграционной приёмки BFF, объектного хранилища и проверки файла.' },
  { selector: '[data-attachment-review]', reason: 'Решение по проверке вложений временно отключено до утверждения отдельного права review.' },
  { selector: '[data-workflow-engine-create], [data-workflow-policy], [data-workflow-run], [data-workflow-toggle]', reason: 'Изменение и запуск автоматизаций временно отключены до утверждения соответствующих разрешений.' },
  { selector: '[data-notification-read]', reason: 'Изменение статуса прочтения уведомлений временно отключено до утверждения отдельного разрешения.' },
  { selector: '#crmKpiPlanForm', reason: 'Запись планов KPI временно отключена до утверждения прав на изменение планов.' },
  { selector: '[data-marketing-spend-form]', reason: 'Запись рекламных расходов временно отключена до утверждения прав на изменение маркетинговых данных.' },
  { selector: '[data-widget-action="save-config"]', reason: 'Сохранение конфигурации виджета временно отключено до утверждения прав на изменение настроек.' },
  { selector: '[data-custom-field-add], [data-field-presentation], [data-custom-values-save], [data-custom-object-save], [data-record-custom-save]', reason: 'Изменение пользовательских полей и их значений временно отключено до утверждения политики metadata/custom records.' },
  { selector: '[data-record-standard-save]', reason: 'Изменение универсальных полей записи временно отключено: соответствующий HTTP-метод пока не входит в разрешённый BFF-контракт.' }
]);
function crmUnavailableWriteTarget(target) {
  if (!target || typeof target.closest !== 'function') return null;
  for (const gate of CRM_UNAPPROVED_WRITE_GATES) {
    const element = target.closest(gate.selector);
    if (element) return { element, reason: gate.reason };
  }
  return null;
}
function applyCrmUnavailableWriteGates(root = document) {
  for (const gate of CRM_UNAPPROVED_WRITE_GATES) {
    root.querySelectorAll(gate.selector).forEach(element => {
      if (element.dataset.keyosGateApplied === 'true') return;
      element.dataset.keyosGateApplied = 'true';
      element.dataset.keyosGateReason = gate.reason;
      element.setAttribute('aria-disabled', 'true');
      element.setAttribute('title', gate.reason);
      if (element.matches('form')) {
        element.querySelectorAll('input, select, textarea, button').forEach(control => {
          control.disabled = true;
          control.setAttribute('aria-disabled', 'true');
          control.setAttribute('title', gate.reason);
        });
      } else if ('disabled' in element) {
        element.disabled = true;
      }
      const note = document.createElement('p');
      note.className = 'crm-hint keyos-write-gate-note';
      note.dataset.keyosGateNote = 'true';
      note.setAttribute('role', 'status');
      note.textContent = gate.reason;
      element.insertAdjacentElement('afterend', note);
    });
  }
}
document.addEventListener('submit', event => {
  const blocked = crmUnavailableWriteTarget(event.target);
  if (!blocked) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);
// Assignment controls are selects handled by a delegated change listener; disable alone is not enough
// to contain a synthetic/programmatic change event, so stop it in the capture phase as well.
document.addEventListener('change', event => {
  const blocked = crmUnavailableWriteTarget(event.target);
  if (!blocked) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);
document.addEventListener('click', event => {
  const blocked = crmUnavailableWriteTarget(event.target);
  if (!blocked) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);

function renderCrmEmployeeAccessPanel() {
  const rows = crmState.agents.map(agent => {
    const activated = Boolean(agent.activated_at);
    const purpose = activated ? 'password-reset' : 'activation';
    const action = activated ? 'Отправить ссылку для сброса пароля' : 'Отправить ссылку активации';
    const email = agent.email || '';
    return '<article class="crm-employee-access-row"><div><strong>' + esc(agent.display_name || 'Сотрудник') + '</strong><small>' + esc(email || 'Email не указан') + '</small><small>' + (activated ? 'Учётная запись активирована' : 'Ожидает активации') + '</small></div><button type="button" class="outline-button" data-credential-issue="' + esc(agent.id) + '" data-credential-purpose="' + purpose + '" ' + (!email ? 'disabled' : '') + '>' + action + '</button></article>';
  }).join('');
  const createForm = '<form class="crm-employee-provision-form" data-employee-provision><h3>Добавить агента</h3><label>Имя сотрудника<input name="displayName" required maxlength="200" autocomplete="name"></label><label>Email для приглашения<input name="email" type="email" required maxlength="254" autocomplete="email"></label><label>Логин<input name="username" required minlength="3" maxlength="64" pattern="[A-Za-z0-9][A-Za-z0-9._-]*" autocomplete="username"></label><button class="primary-button" type="submit">Создать и отправить приглашение</button><p class="crm-hint">Сотрудник получит одноразовую ссылку на указанный email и задаст пароль самостоятельно.</p></form>';
  return '<section class="crm-panel crm-employee-access"><div class="crm-panel-heading"><div><p class="eyebrow">ДОСТУП</p><h2>Учётные записи сотрудников</h2></div><span class="crm-muted">' + crmState.agents.length + ' агентов</span></div>' + createForm + '<p class="crm-hint">Менеджер может создать учётную запись агента, отправить ссылку активации ожидающему сотруднику или ссылку сброса пароля действующему сотруднику. Ссылка одноразовая и отправляется только на email из карточки сотрудника.</p>' + (rows || '<p class="crm-hint">Агенты пока не добавлены.</p>') + '</section>';
}




function renderCrmWorkspace() {
  const nextWorkspaceKey=crmWorkspaceViewportKey();
  const previousWorkspaceKey=crmRenderedWorkspaceKey;
  const previousScroll={x:window.scrollX||0,y:window.scrollY||0};
  if(previousWorkspaceKey)crmWorkspaceViewportCache[previousWorkspaceKey]=previousScroll;
  const nextScroll=crmWorkspaceViewportCache[nextWorkspaceKey]|| (previousWorkspaceKey===nextWorkspaceKey?previousScroll:{x:0,y:0});
  crmRenderedWorkspaceKey=nextWorkspaceKey;
  const renderSequence=++crmWorkspaceRenderSequence;
  document.body.classList.add('event-core-mode');
  const root = document.querySelector('.page-wrap');
  if (!root) return;
  const agent = crmState.user?.role === 'agent';
  const manager = crmState.user?.role === 'manager';
  const selectedSavedView = crmState.savedLeadViews.find(item => item.id === crmState.selectedSavedViewId);
  const canManageSelectedView = !!selectedSavedView && (selectedSavedView.visibility === 'shared' ? manager : selectedSavedView.ownerUserId === crmState.user?.id);
  const selected = crmState.leads.find(item => item.lead_id === crmState.selectedLeadId) || null;
  const selectedCustomFields = crmState.metadata.objects.find(item => item.key === 'leads')?.fields.filter(field => !field.system && (field.settings?.agentVisible !== false || manager)) || [];
  const selectedCustomMarkup = selected && selectedCustomFields.length ? '<section class="crm-custom-record-fields"><h3>Дополнительные поля</h3>' +
    (crmState.metadata.valuesLoading ? '<p class="crm-hint">Загружаем значения…</p>' : '<form data-custom-values-save="' + esc(selected.lead_id) + '">' + groupCustomFields(selectedCustomFields).map(group => '<fieldset class="crm-custom-field-section"><legend>' + esc(group.section) + '</legend>' + group.fields.map(field => {
      const item = crmState.metadata.values.find(value => value.key === field.key), value = item?.value;
      const raw = value == null ? '' : (typeof value === 'object' ? JSON.stringify(value) : String(value));
      let input = '<input name="' + esc(field.key) + '" value="' + esc(raw) + '">';
      if (field.type === 'long_text') input = '<textarea name="' + esc(field.key) + '" rows="2">' + esc(raw) + '</textarea>';
      if (field.type === 'number' || field.type === 'currency') input = '<input type="number" step="any" name="' + esc(field.key) + '" value="' + esc(raw) + '">';
      if (field.type === 'date') input = '<input type="date" name="' + esc(field.key) + '" value="' + esc(raw) + '">';
      if (field.type === 'datetime') input = '<input type="datetime-local" name="' + esc(field.key) + '" value="' + esc(raw) + '">';
      if (field.type === 'boolean') input = '<select name="' + esc(field.key) + '"><option value="">—</option><option value="true" ' + (value === true ? 'selected' : '') + '>Да</option><option value="false" ' + (value === false ? 'selected' : '') + '>Нет</option></select>';
      if (field.type === 'select') input = '<select name="' + esc(field.key) + '"><option value="">—</option>' + (field.options || []).map(option => '<option value="' + esc(option.value) + '" ' + (value === option.value ? 'selected' : '') + '>' + esc(option.label) + '</option>').join('') + '</select>';
      if (field.nullable === false || field.settings?.required === true) input = input.replace('<input ', '<input required ').replace('<textarea ', '<textarea required ').replace('<select ', '<select required ');
      return '<label class="crm-custom-value-field"><span>' + esc(field.label) + '</span>' + input + '</label>';
    }).join('') + '</fieldset>').join('') + '<button class="outline-button" type="submit">Сохранить дополнительные поля</button></form>') + '</section>' : '';
  const visibleLeads = visibleCrmLeads();
  const leadRows = visibleLeads.map(lead => {
    const agent = crmState.agents.find(item => item.id === lead.responsible_user_id);
    const assignment = renderCrmLeadAssignmentControl(lead, manager);
    return '<div class="crm-lead-entry"><button type="button" class="crm-lead-row ' + (selected?.lead_id === lead.lead_id ? 'selected' : '') + '" data-crm-open="' + esc(lead.lead_id) + '">' +
      '<span class="crm-lead-main"><strong>' + esc(lead.interest || lead.property || 'Новый запрос') + '</strong><small>' +
      esc(lead.contact_name || 'Контакт') + ' · ' + esc(lead.contact_phone || lead.contact_email || 'Контакты не указаны') + '<br>' + esc(lead.source || 'Источник не указан') + ' · ' + esc(lead.lead_id) + '</small></span><span class="crm-lead-status">' +
      esc(lead.status || '—') + '</span><span class="crm-lead-date">' + esc(fmtDate(lead.received_at, true)) + '</span></button>' + assignment + '</div>';
  }).join('');
  const customLeadFields = crmState.metadata.objects.find(item => item.key === 'leads')?.fields.filter(field => !field.system && (manager ? field.settings?.managerVisible !== false : field.settings?.agentVisible !== false)) || [];
  const columnLabels = { contact: 'Клиент / запрос', phone: 'Телефон', email: 'Email', source: 'Источник', owner: 'Ответственный', status: 'Статус', received: 'Получен', property: 'Объект', interest: 'Интерес', ...Object.fromEntries(customLeadFields.map(field => ['custom:' + field.key,field.label])) };
  const columns = crmState.leadColumns.filter(column => columnLabels[column]);
  const pinnedColumns = columns.filter(column => crmState.leadPinnedColumns.includes(column));
  const pinnedCellStyle = (column, header = false) => { const index = pinnedColumns.indexOf(column); return index < 0 ? '' : ' style="position:sticky;left:' + (index * 180) + 'px;z-index:' + (header ? 4 : 2) + ';background:' + (header ? '#fafbfc' : '#fff') + ';min-width:180px;max-width:180px"'; };
  const cellFor = (lead, column) => {
    if (column === 'contact') return '<button type="button" class="crm-table-record" data-crm-open="' + esc(lead.lead_id) + '"><strong>' + esc(lead.contact_name || 'Контакт') + '</strong><small>' + esc(lead.interest || lead.property || lead.lead_id) + '</small></button>';
    if (column === 'phone') return esc(lead.contact_phone || '—');
    if (column === 'email') return esc(lead.contact_email || '—');
    if (column === 'source') return esc(lead.source || '—');
    if (column === 'owner') {
      const owner = crmState.agents.find(item => item.id === lead.responsible_user_id);
      return manager ? renderCrmLeadAssignmentControl(lead, manager) : 'Мой лид';
    }
    if (column === 'status') return '<span class="crm-status-tag">' + esc(crmStatusLabel(lead.status)) + '</span>';
    if (column === 'received') return esc(fmtDate(lead.received_at, true));
    if (column === 'property') return esc(lead.property || '—');
    if (column === 'interest') return esc(lead.interest || '—');
    if (column.startsWith('custom:')) return esc(customValueForLead(lead,column.slice(7)) || '—');
    return '—';
  };
  const groupLabel = lead => crmState.leadGroupBy === 'status' ? crmStatusLabel(lead.group_key ?? lead.status) :
    crmState.leadGroupBy === 'source' ? (lead.group_key || 'Источник не указан') :
    crmState.leadGroupBy === 'owner' ? (crmState.agents.find(item => item.id === lead.group_key)?.display_name || (lead.group_key ? 'Назначен' : 'Без ответственного')) :
    crmState.leadGroupBy.startsWith('custom:') ? ((customLeadFields.find(field => 'custom:' + field.key === crmState.leadGroupBy)?.label || 'Пользовательское поле') + ': ' + (lead.group_key || 'Не заполнено')) : ''; 
  const groups = [];
  if (crmState.leadGroupBy === 'none') groups.push({ key: '', label: '', count: visibleLeads.length, items: visibleLeads });
  else for (const lead of visibleLeads) {
    const key = String(lead.group_key ?? '');
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) { group = { key, label: groupLabel(lead), count: Number.isInteger(lead.group_count) ? lead.group_count : 0, items: [] }; groups.push(group); }
    group.items.push(lead);
  }
  const leadTable = groups.map(group =>
    (crmState.leadGroupBy !== 'none' ? '<tr class="crm-table-group"><th colspan="' + columns.length + '">' + esc(group.label) + ' · ' + (crmState.leadQuery.trim() ? group.items.length : group.count) + '</th></tr>' : '') +
    group.items.map(lead => '<tr>' + columns.map(column => '<td data-crm-column-cell="' + esc(column) + '"' + pinnedCellStyle(column) + '>' + cellFor(lead, column) + '</td>').join('') + '</tr>').join('')
  ).join('');
    const leadKanban = renderCrmKanban(visibleLeads, manager);
  const leadViewContent = crmState.leadView === 'kanban' ? leadKanban : crmState.leadView === 'calendar' ? renderCrmCalendar() : '<div class="crm-table-wrap"><table class="crm-data-table"><thead><tr>' + columns.map(column => '<th draggable="true" data-crm-column-drag="' + esc(column) + '"' + pinnedCellStyle(column,true) + '>' + esc(columnLabels[column]) + (crmState.leadPinnedColumns.includes(column) ? ' <span aria-label="Закреплено">📌</span>' : ' <span class="crm-column-drag-hint">↔</span>') + '</th>').join('') + '</tr></thead><tbody>' + (leadTable || '<tr><td colspan="' + columns.length + '" class="crm-empty">В доступной области пока нет лидов.</td></tr>') + '</tbody></table></div>';
  const statuses = [...new Set(['all','unassigned', ...crmState.leads.map(item => item.status).filter(Boolean)])];
  const createForm = manager
    ? '<form id="crmCreateLeadForm" class="crm-create-form" hidden>' +
      '<div class="crm-panel-heading"><div><p class="eyebrow">НОВАЯ ЗАПИСЬ</p><h3>Контакт и лид</h3></div><button type="button" class="text-button" data-crm-create-close>Закрыть</button></div>' +
      '<div class="crm-contact-picker"><label>Найти существующий контакт<input id="crmContactSearch" type="search" autocomplete="off" placeholder="Имя, телефон или email (от 2 символов)"></label><input type="hidden" name="contactId"><div id="crmContactResults" class="crm-contact-results" role="listbox"></div><p id="crmSelectedContact" class="crm-selected-contact" hidden></p></div>' +
      '<div class="crm-form-grid">' +
      '<label>Имя контакта *<input name="name" required maxlength="120" placeholder="Имя клиента"></label>' +
      '<label>Телефон<input name="phone" maxlength="40" placeholder="+7 900 000-00-00"></label>' +
      '<label>Email<input name="email" type="email" maxlength="160" placeholder="client@example.test"></label>' +
      '<label>Источник<input name="source" maxlength="80" value="Ручное добавление"></label>' +
      '<label>Канал<select name="channel"><option value="">Не указан</option><option value="phone">Телефон</option><option value="messenger">Мессенджер</option><option value="email">Email</option><option value="website">Сайт</option><option value="other">Другое</option></select></label>' +
      '<label>Объект<input name="property" maxlength="120" placeholder="ЖК / объект"></label>' +
      '<label>Тип интереса<input name="interestType" maxlength="80" placeholder="Покупка / продажа / аренда"></label>' +
      '<label class="crm-wide">Потребность клиента<input name="interest" maxlength="500" placeholder="Что ищет клиент"></label>' +
      '<label>UTM Source<input name="utm_source" maxlength="200" placeholder="yandex"></label><label>UTM Medium<input name="utm_medium" maxlength="200" placeholder="cpc"></label><label>UTM Campaign<input name="utm_campaign" maxlength="200" placeholder="campaign-name"></label><label>UTM Content<input name="utm_content" maxlength="200"></label><label>UTM Term<input name="utm_term" maxlength="200"></label><label>Посадочная страница<input name="landing_page" maxlength="1000"></label><label class="crm-wide">Referrer<input name="referrer" maxlength="1000"></label></div>' +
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
      esc(selected.interest || selected.property || 'Запрос клиента') + '</h2></div><span class="crm-lead-status">' + esc(crmStatusLabel(selected.status)) +
      '</span></div><nav class="crm-record-tabs" aria-label="Разделы карточки">' +
      '<button type="button" data-crm-record-tab="details" class="' + (crmState.recordTab === 'details' ? 'active' : '') + '">Данные</button>' +
      '<button type="button" data-crm-record-tab="actions" class="' + (crmState.recordTab === 'actions' ? 'active' : '') + '">Действия</button>' +
      (agent ? '<button type="button" data-crm-record-tab="timeline" class="' + (crmState.recordTab === 'timeline' ? 'active' : '') + '">История</button>' : '') +
      '<button type="button" data-crm-record-tab="matching" class="' + (crmState.recordTab === 'matching' ? 'active' : '') + '">Подбор</button>' +
      '<button type="button" data-crm-record-tab="relations" class="' + (crmState.recordTab === 'relations' ? 'active' : '') + '">Связи</button></nav>' +
      '<div class="crm-record-tab-panel" ' + (crmState.recordTab === 'details' ? '' : 'hidden') + '>' +
      (manager ? '<div class="crm-detail-toolbar"><button type="button" class="outline-button" data-crm-edit-details>' + (crmState.editingLeadDetails ? 'Закрыть редактирование' : 'Редактировать данные') + '</button></div>' : '') +
      (manager && crmState.editingLeadDetails
        ? '<form id="crmLeadDetailsForm" class="crm-edit-details" data-lead-id="' + esc(selected.lead_id) + '">' +
          '<input type="hidden" name="expectedVersion" value="' + esc(selected.assignment_version || 1) + '">' +
          '<div class="crm-form-grid">' +
          '<label>Источник<input name="source" maxlength="80" value="' + esc(selected.source || '') + '"></label>' +
          '<label>Канал<input name="channel" maxlength="40" value="' + esc(selected.channel || '') + '"></label>' +
          '<label>Объект<input name="property" maxlength="120" value="' + esc(selected.property || '') + '"></label>' +
          '<label>Тип интереса<input name="interestType" maxlength="80" value="' + esc(selected.interest_type || '') + '"></label>' +
          '<label class="crm-wide">Потребность клиента<textarea name="interest" rows="3" maxlength="500">' + esc(selected.interest || '') + '</textarea></label>' +
          '<label class="crm-wide">Следующее действие<input name="nextAction" maxlength="240" value="' + esc(selected.next_action || '') + '"></label></div>' +
          '<p class="crm-hint">Изменения сохраняются через Event Core. Контактные данные редактируются отдельно; статус пока заблокирован до утверждения жизненного цикла CRM.</p>' +
          '<p class="crm-form-error" id="crmLeadDetailsError" role="alert"></p>' +
          '<button class="primary-button" type="submit">Сохранить изменения</button></form>'
        : '<dl class="crm-facts"><div><dt>Источник</dt><dd>' + esc(selected.source || 'Не указан') +
          '</dd></div><div><dt>Клиент</dt><dd>' + esc(selected.contact_name || 'Не указан') + '</dd></div><div><dt>Телефон</dt><dd>' + esc(selected.contact_phone || 'Не указан') + '</dd></div><div><dt>Email</dt><dd>' + esc(selected.contact_email || 'Не указан') + '</dd></div><div><dt>Канал</dt><dd>' + esc(selected.channel || 'Не указан') + '</dd></div><div><dt>Объект / интерес</dt><dd>' +
          esc(selected.property || selected.interest || 'Не указан') + '</dd></div><div><dt>Следующее действие</dt><dd>' +
          esc(selected.next_action || 'Не запланировано') + '</dd></div><div><dt>Срок</dt><dd>' + esc(fmtDate(selected.next_action_at, true)) +
          '</dd></div><div><dt>Статус</dt><dd>' + esc(crmStatusLabel(selected.status)) + '</dd></div><div><dt>ID</dt><dd class="crm-id">' + esc(selected.lead_id) + '</dd></div></dl>') + selectedCustomMarkup + '</div>' +
      '<div class="crm-record-tab-panel" ' + (crmState.recordTab === 'actions' ? '' : 'hidden') + '>' + interaction + '</div>' +
      (agent ? '<div class="crm-record-tab-panel" ' + (crmState.recordTab === 'timeline' ? '' : 'hidden') + '>' + renderCrmTimeline() + '</div>' : '') +
      '<div class="crm-record-tab-panel" ' + (crmState.recordTab === 'relations' ? '' : 'hidden') + '>' + renderCrmRelations() + '</div>' +
      '<div class="crm-record-tab-panel" ' + (crmState.recordTab === 'matching' ? '' : 'hidden') + '>' + renderBuyerMatching() + '</div></section>';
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
    '</p></div>' + '<div class="crm-global-search"><label for="crmGlobalSearchInput"><span>Поиск по KEY OS</span><span class="crm-global-search-shortcut"><kbd>Ctrl / ⌘ + K</kbd></span></label><input id="crmGlobalSearchInput" type="search" autocomplete="off" role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-controls="crmGlobalSearchResults" aria-expanded="' + (crmState.globalSearch.open ? 'true' : 'false') + '" placeholder="Клиент, телефон, задача, ЖК…" value="' + esc(crmState.globalSearch.query) + '"><div id="crmGlobalSearchResults" class="crm-global-search-results" role="listbox">' + renderCrmGlobalSearchPanel() + '</div></div>' + '<button class="outline-button" type="button" data-notifications-toggle>Уведомления'+(crmState.notifications.items.some(n=>!n.read)?' · '+crmState.notifications.items.filter(n=>!n.read).length:'')+'</button>' + (manager ? '<button class="primary-button" type="button" data-crm-create-toggle>+ Новый лид</button><button class="outline-button" type="button" data-crm-metadata-toggle>' + (crmState.workspaceTab === 'metadata' ? 'К лидам' : 'Объекты и поля') + '</button>' : '') + '<button class="outline-button" type="button" data-crm-objects-toggle>' + (crmState.workspaceTab === 'objects' ? 'К лидам' : 'Другие объекты CRM') + '</button><button class="outline-button" type="button" data-crm-catalog-toggle>' + (crmState.workspaceTab === 'catalog' ? 'К лидам' : 'Каталог недвижимости') + '</button>' + (manager ? '<button class="outline-button" type="button" data-crm-access-toggle>' + (crmState.workspaceTab === 'access' ? 'К лидам' : 'Учётные записи') + '</button><button class="outline-button" type="button" data-crm-documents-toggle>' + (crmState.workspaceTab === 'documents' ? 'К лидам' : 'Документы на проверке') + '</button><button class="outline-button" type="button" data-crm-analytics-toggle>' + (crmState.workspaceTab === 'analytics' ? 'К лидам' : 'Аналитика продаж') + '</button><button class="outline-button" type="button" data-crm-finance-toggle>' + (crmState.workspaceTab === 'finance' ? 'К лидам' : 'Финансы') + '</button>' : '') + '<button class="outline-button" type="button" data-crm-refresh ' + (crmState.loading ? 'disabled' : '') + '>Обновить ↻</button></header>' +
    (crmState.error ? '<div class="crm-error" role="alert"><span>' + esc(crmState.error) + '</span>' + (/Сессия истекла|Войдите повторно/.test(crmState.error) ? '' : ' <button class="outline-button" type="button" data-crm-workspace-retry ' + (crmState.loading ? 'disabled' : '') + '>Повторить загрузку</button>') + '</div>' : '') +
    ((!agent && !manager) ? '<section class="crm-panel"><h2>Нет доступа</h2><p>Рабочее пространство первого MVP пока не предусмотрено для этой роли.</p></section>' :
    '<div class="crm-metrics"><article><span>Доступные лиды</span><strong>' + crmState.leads.length + '</strong></article>' +
    (agent ? '<article><span>Мои задачи</span><strong>' + crmState.tasks.length + '</strong></article>' : '') +
    '<article><span>Роль</span><strong>' + (manager ? 'Менеджер' : 'Агент') + '</strong></article></div>' +
    '<div class="crm-layout" ' + (crmState.workspaceTab !== 'records' ? 'hidden' : '') + '><section class="crm-panel crm-leads"><div class="crm-panel-heading"><div><p class="eyebrow">ВОРОНКА</p><h2>Лиды</h2></div><span class="crm-muted">' +
    crmState.leads.length + ' загружено</span></div>' + createForm + '<div class="crm-view-toolbar"><label class="crm-search"><span>Поиск по доступным лидам</span><input id="crmLeadSearch" type="search" value="' + esc(crmState.leadQuery) + '" placeholder="Имя, телефон, ЖК, источник…"></label>' +
    '<select id="crmLeadStatusFilter" aria-label="Фильтр по статусу">' + statuses.map(status => '<option value="' + esc(status) + '" ' + (crmState.leadStatus === status ? 'selected' : '') + '>' + esc(status === 'all' ? 'Все статусы' : crmStatusLabel(status)) + '</option>').join('') + '</select>' +
    '<select id="crmLeadSort" aria-label="Основная сортировка"><option value="received_desc" ' + (crmState.leadSort === 'received_desc' ? 'selected' : '') + '>Сначала новые</option><option value="received_asc" ' + (crmState.leadSort === 'received_asc' ? 'selected' : '') + '>Сначала старые</option><option value="name_asc" ' + (crmState.leadSort === 'name_asc' ? 'selected' : '') + '>Имя А–Я</option><option value="name_desc" ' + (crmState.leadSort === 'name_desc' ? 'selected' : '') + '>Имя Я–А</option></select>' +
    '<details class="crm-view-config"><summary>Дополнительная сортировка (' + crmState.leadSorts.length + '/3)</summary><div class="crm-filter-builder"><select id="crmSortField" aria-label="Поле сортировки"><option value="received">Дата получения</option><option value="contact_name">Имя контакта</option><option value="status">Статус</option><option value="source">Источник</option><option value="owner">Ответственный</option><option value="next_action_at">Следующее действие</option>' + customLeadFields.map(field => '<option value="custom:' + esc(field.key) + '">' + esc(field.label) + '</option>').join('') + '</select><select id="crmSortDirection" aria-label="Направление сортировки"><option value="asc">По возрастанию</option><option value="desc">По убыванию</option></select><button type="button" class="outline-button" data-crm-sort-add ' + (crmState.leadSorts.length >= 3 ? 'disabled' : '') + '>Добавить критерий</button></div>' + (crmState.leadSorts.length ? '<div class="crm-active-filters">' + crmState.leadSorts.map((sort,index) => '<span>' + esc(({...{received:'Дата получения',contact_name:'Имя контакта',status:'Статус',source:'Источник',owner:'Ответственный',next_action_at:'Следующее действие'},...Object.fromEntries(customLeadFields.map(field=>['custom:'+field.key,field.label]))})[sort.field] || sort.field) + ' · ' + (sort.direction === 'asc' ? '↑' : '↓') + (index ? ' <button type="button" data-crm-sort-remove="' + index + '" aria-label="Удалить критерий">×</button>' : ' · основной') + '</span>').join('') + '</div>' : '') + '</details>' +
    '<select id="crmLeadGroup" aria-label="Группировка"><option value="none" ' + (crmState.leadGroupBy === 'none' ? 'selected' : '') + '>Без группировки</option><option value="status" ' + (crmState.leadGroupBy === 'status' ? 'selected' : '') + '>Группировать: статус</option><option value="source" ' + (crmState.leadGroupBy === 'source' ? 'selected' : '') + '>Группировать: источник</option><option value="owner" ' + (crmState.leadGroupBy === 'owner' ? 'selected' : '') + '>Группировать: ответственный</option>' + customLeadFields.map(field => '<option value="custom:' + esc(field.key) + '" ' + (crmState.leadGroupBy === 'custom:' + field.key ? 'selected' : '') + '>Группировать: ' + esc(field.label) + '</option>').join('') + '</select>' +
    '<details class="crm-view-config"><summary>Колонки</summary><div class="crm-view-config-options">' + Object.entries({contact:'Клиент',phone:'Телефон',email:'Email',source:'Источник',owner:'Ответственный',status:'Статус',received:'Дата получения',property:'Объект',interest:'Интерес', ...Object.fromEntries(customLeadFields.map(field => ['custom:' + field.key,field.label]))}).map(([key,label]) => '<div class="crm-column-option"><label><input type="checkbox" data-crm-column="' + key + '" ' + (crmState.leadColumns.includes(key) ? 'checked' : '') + '> ' + esc(label) + '</label><button type="button" class="crm-pin-column" data-crm-pin-column="' + esc(key) + '" aria-pressed="' + crmState.leadPinnedColumns.includes(key) + '" title="' + (crmState.leadPinnedColumns.includes(key) ? 'Открепить колонку' : 'Закрепить слева') + '">' + (crmState.leadPinnedColumns.includes(key) ? 'Закреплена' : 'Закрепить') + '</button></div>').join('') + '</div><p class="crm-hint">Перетаскивайте заголовки таблицы, чтобы изменить порядок. Закреплённые колонки располагаются слева (не более трёх).</p></details>' +
    '<div class="crm-filter-builder"><select id="crmFilterLogic" aria-label="Логика фильтров"><option value="and" ' + (crmState.leadFilterLogic === 'and' ? 'selected' : '') + '>Все условия (AND)</option><option value="or" ' + (crmState.leadFilterLogic === 'or' ? 'selected' : '') + '>Любое условие (OR)</option></select><select id="crmFilterField" aria-label="Поле фильтра"><option value="status">Статус</option><option value="source">Источник</option><option value="property">Объект</option><option value="interest">Интерес</option><option value="contact_name">Имя контакта</option><option value="responsible_user_id">Ответственный ID</option>' + customLeadFields.map(field => '<option value="custom:' + esc(field.key) + '">' + esc(field.label) + '</option>').join('') + '' + '</select><select id="crmFilterOp" aria-label="Условие"><option value="contains">Содержит</option><option value="eq">Равно</option><option value="empty">Пусто</option><option value="not_empty">Не пусто</option></select><input id="crmFilterValue" maxlength="120" placeholder="Значение фильтра"><button type="button" class="outline-button" data-crm-filter-add ' + (crmState.leadFilters.length >= 8 ? 'disabled' : '') + '>Добавить фильтр</button></div>' +
    (crmState.leadFilters.length ? '<div class="crm-active-filters">' + crmState.leadFilters.map((filter,index) => '<span>' + esc(filter.field) + ' · ' + esc(filter.op) + (filter.value ? ' · ' + esc(filter.value) : '') + ' <button type="button" data-crm-filter-remove="' + index + '" aria-label="Удалить фильтр">×</button></span>').join('') + '</div>' : '') +
    '<div class="crm-view-switch"><button type="button" data-crm-view="table" class="' + (crmState.leadView === 'table' ? 'active' : '') + '">Таблица</button><button type="button" data-crm-view="kanban" class="' + (crmState.leadView === 'kanban' ? 'active' : '') + '">Канбан</button>' + '<button type="button" data-crm-view="calendar" class="' + (crmState.leadView === 'calendar' ? 'active' : '') + '">Календарь</button>' + '</div>' +
    '<select id="crmSavedLeadViews" aria-label="Сохранённые представления"><option value="">Сохранённые представления</option>' + crmState.savedLeadViews.map(view => '<option value="' + esc(view.id) + '" ' + (crmState.selectedSavedViewId === view.id ? 'selected' : '') + '>' + (view.visibility === 'shared' ? 'Команда · ' : 'Личное · ') + esc(view.name) + '</option>').join('') + '</select>' +
    (manager ? '<select id="crmViewVisibility" aria-label="Видимость нового представления"><option value="personal">Личное</option><option value="shared">Общее для команды</option></select>' : '') +
    '<button type="button" class="outline-button" data-crm-save-view>Сохранить как новое</button><button type="button" class="text-button" data-crm-edit-view ' + (canManageSelectedView ? '' : 'disabled') + '>Изменить</button><button type="button" class="text-button" data-crm-duplicate-view ' + (crmState.selectedSavedViewId ? '' : 'disabled') + '>Дублировать</button><button type="button" class="text-button" data-crm-delete-view ' + (canManageSelectedView ? '' : 'disabled') + '>Удалить</button>' + (crmState.selectedSavedViewId ? '<button type="button" class="text-button" data-crm-lead-default="personal">' + (crmState.leadViewDefaults.personalViewId === crmState.selectedSavedViewId ? 'Личное по умолчанию ✓' : 'Сделать личным default') + '</button>' : '') + (manager && selectedSavedView?.visibility === 'shared' ? '<button type="button" class="text-button" data-crm-lead-default="team">' + (crmState.leadViewDefaults.teamViewId === crmState.selectedSavedViewId ? 'Командное по умолчанию ✓' : 'Сделать командным default') + '</button>' : '') + '</div>' +
    '<div class="crm-view-count">Показано ' + visibleLeads.length + ' из ' + (crmState.serverViewActive ? crmState.leadTotal : crmState.leads.length) + ' записей</div>' + leadViewContent + (crmState.serverViewActive && crmState.leads.length < crmState.leadTotal ? '<button type="button" class="outline-button" data-crm-load-more>Загрузить ещё 50</button>' : '') +
    '<p class="crm-hint">Фильтрация и сортировка применяются к загруженной области данных. Политика доступа к записям остаётся на стороне Event Core / PostgreSQL.</p></section>' +
    '<div class="crm-side">' + detail + tasks + '</div></div>') +
    (manager && crmState.workspaceTab === 'documents' ? renderCrmAttachmentReviewPanel() : '') +
    (manager && crmState.workspaceTab === 'metadata' ? renderObjectMetadataPanel() : '') +
    (manager && crmState.workspaceTab === 'access' ? renderCrmEmployeeAccessPanel() : '') +
    (crmState.workspaceTab === 'objects' ? renderCrmObjectRecordsPanel() : '') +
    (crmState.workspaceTab === 'catalog' ? renderRealEstateCatalogPanel() : '') +
    (crmState.notifications.open ? renderCrmNotificationsPanel() : '') + (manager && crmState.workspaceTab === 'analytics' ? renderCrmAnalyticsPanel() : '') +
    (manager && crmState.workspaceTab === 'finance' ? renderCrmFinancePanel() : '') +
    '<footer class="crm-footer">Локальный MVP · Event Core — единственный источник данных · VPS не подключён</footer></div>';
  applyCrmUnavailableWriteGates(root);
  const due = root.querySelector('input[name="dueAt"]');
  if (due) due.value = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
  updateCrmGlobalSearchPanel();
  persistCrmHistoryUiState();
  window.requestAnimationFrame(()=>{
    if(renderSequence!==crmWorkspaceRenderSequence||crmRenderedWorkspaceKey!==nextWorkspaceKey)return;
    window.scrollTo(nextScroll.x,nextScroll.y);
  });
}
function resetSavedLeadViewContext() {
  const wasServerViewActive = crmState.serverViewActive;
  crmState.serverViewActive = false;
  crmState.selectedSavedViewId = '';
  crmState.defaultLeadViewActive = false;
  crmState.leadOffset = 0;
  writeCrmWorkspaceUrlState();
  if (wasServerViewActive) loadCrmLeads().catch(error => { crmState.error = error.message; renderCrmWorkspace(); toast(error.message, 'error'); });
}
async function loadCrmLeads(viewId = '', { append = false } = {}) {
  const loadSequence=++crmLeadListLoadSequence;
  const offset=append?crmState.leadOffset+50:0;
  const groupBy=crmState.leadGroupBy,requestedViewId=String(viewId||''),workspaceAtStart=crmState.workspaceTab;
  const isCurrentLoad=()=>loadSequence===crmLeadListLoadSequence&&crmState.workspaceTab===workspaceAtStart&&crmState.leadGroupBy===groupBy&&(crmState.serverViewActive?String(crmState.selectedSavedViewId||'')===requestedViewId:requestedViewId==='');
  const params=new URLSearchParams({limit:'50'});
  if(requestedViewId)params.set('viewId',requestedViewId);
  if(groupBy)params.set('groupBy',groupBy);
  if(offset)params.set('offset',String(offset));
  try{
    const response=await crmRequest('/api/crm/leads?'+params.toString());
    if(!isCurrentLoad())return;
    const items=Array.isArray(response.items)?response.items:[];
    crmState.leads=append?[...crmState.leads,...items]:items;
    crmState.leadOffset=offset;
    crmState.leadTotal=Number.isInteger(response.total)?response.total:crmState.leads.length;
    if(!crmState.leads.some(item=>item.lead_id===crmState.selectedLeadId)){
      crmState.selectedLeadId=crmState.leads[0]?.lead_id||null;
    }
    renderCrmWorkspace();
  }catch(error){if(isCurrentLoad())throw error;}
}
let crmWorkspaceAuthRequested = false;
async function loadCrmWorkspace() {
  if (crmState.loading) return;
  crmState.loading = true; crmState.error = '';
  let bootstrapRoute = window.location.href;
  const isCurrentBootstrap = () => window.location.href === bootstrapRoute;
  try {
    const identity = await crmRequest('/api/crm/me');
    if (!isCurrentBootstrap()) return;
    crmState.user = identity.user;
    loadCrmNotifications();
    await loadSavedLeadViews();
    if (!isCurrentBootstrap()) return;
    const historyUiState=window.history.state?.crmUiState||null;
    if(historyUiState&&historyUiState.ownerUserId&&String(historyUiState.ownerUserId)===String(identity.user?.id))restoreCrmHistoryUiState(historyUiState);
    else if(historyUiState)discardCrmHistoryUiStateForOtherUser();
    restoreCrmWorkspaceUrlState({preserveSession:!!(historyUiState?.lead||historyUiState?.leadViewContext)});
    const restoredSection=restoreCrmSectionUrlState();
    bootstrapRoute = window.location.href;
    if (!['agent', 'manager'].includes(crmState.user?.role)) {
      crmState.leads = []; crmState.tasks = [];
    } else {
      await loadCrmLeads(crmState.serverViewActive ? crmState.selectedSavedViewId : '');
      if (!isCurrentBootstrap()) return;
      if (crmState.user.role === 'manager') {
        const agents = await crmRequest('/api/crm/agents?limit=100');
        if (!isCurrentBootstrap()) return;
        crmState.agents = Array.isArray(agents.items) ? agents.items : [];
      } else crmState.agents = [];
      if (crmState.user.role === 'agent') {
        const tasks = await crmRequest('/api/crm/tasks?limit=50');
        if (!isCurrentBootstrap()) return;
        crmState.tasks = Array.isArray(tasks.items) ? tasks.items : [];
      } else crmState.tasks = [];
      const requestedRecordId = readCrmWorkspaceUrlState().recordId;
      if (requestedRecordId && !crmState.leads.some(item => item.lead_id === requestedRecordId)) {
        try {
          const recordResponse = await crmRequest('/api/crm/leads/' + encodeURIComponent(requestedRecordId));
          if (!isCurrentBootstrap()) return;
          if (recordResponse.item) crmState.leads.unshift(recordResponse.item);
        } catch {
          if (!isCurrentBootstrap()) return;
          /* The scoped record endpoint may reject records unavailable to this user. */
        }
      }
      if (requestedRecordId && crmState.leads.some(item => item.lead_id === requestedRecordId)) crmState.selectedLeadId = requestedRecordId;
      else if (!crmState.leads.some(item => item.lead_id === crmState.selectedLeadId)) crmState.selectedLeadId = crmState.leads[0]?.lead_id || null;
    }
      if (crmState.metadata.loaded) await loadCustomLeadValues();
      else await loadObjectMetadata();
      if (!isCurrentBootstrap()) return;
      const requestedObjectState=readCrmObjectUrlState();
      if(requestedObjectState.objectKey) {
        invalidateCrmWorkspaceReadRequests('objects');
    crmState.workspaceTab='objects';
        const historyObjectState=historyUiState?.ownerUserId&&String(historyUiState.ownerUserId)===String(identity.user?.id)&&historyUiState.object?.objectKey===requestedObjectState.objectKey?historyUiState.object:null;
        if(historyObjectState)restoreCrmObjectWorkspaceState(crmState.recordBrowser,historyObjectState);
        await loadCrmObjectRecords(requestedObjectState.objectKey,{preserveView:!!historyObjectState});
        if (!isCurrentBootstrap()) return;
        const currentObjectRoute=readCrmObjectUrlState();
        if(crmState.workspaceTab!=='objects'||crmState.recordBrowser.objectKey!==requestedObjectState.objectKey||currentObjectRoute.objectKey!==requestedObjectState.objectKey||currentObjectRoute.recordId!==requestedObjectState.recordId)return;
        if(historyObjectState)restoreCrmObjectWorkspaceState(crmState.recordBrowser,historyObjectState);
        if(requestedObjectState.recordId) await loadCrmObjectRecord(requestedObjectState.objectKey, requestedObjectState.recordId, {pushUrl:false});
      }
      if(!requestedObjectState.objectKey&&restoredSection){
        if(crmState.workspaceTab==='analytics'){
          if(crmState.analyticsTab==='marketing')await loadCrmMarketingAnalytics(crmState.marketingAnalytics.rangeDays);
          else await loadCrmSalesAnalytics(crmState.salesAnalytics.rangeDays);
          if (!isCurrentBootstrap()) return;
          await loadCrmKpi();
          if (!isCurrentBootstrap()) return;
          await loadCrmOperations();
          if (!isCurrentBootstrap()) return;
          if(crmState.user?.role==='manager')await loadCrmWorkflowAutomation();
        }else if(crmState.workspaceTab==='finance')await loadCrmFinanceOverview(crmState.finance.rangeDays);
        else if(crmState.workspaceTab==='catalog')await loadRealEstateCatalog(crmState.catalog.kind);
        if (!isCurrentBootstrap()) return;
      }
  } catch (error) {
    if (!isCurrentBootstrap()) return;
    const sessionExpired = /Сессия истекла|Войдите повторно/.test(error.message);
    const networkFailure = error instanceof TypeError || /Failed to fetch|NetworkError|Load failed|network/i.test(error.message);
    crmState.error = networkFailure
      ? 'Нет соединения с сервером. Текущий контекст сохранён; повторите загрузку после восстановления связи.'
      : error.message;
    if (sessionExpired) {
      crmWorkspaceAuthRequested = false;
      window.KEYOS_AUTH?.clear?.();
      document.querySelector('.app-shell')?.setAttribute('hidden', '');
      document.querySelector('#authScreen')?.removeAttribute('hidden');
    }
  } finally { crmState.loading = false; renderCrmWorkspace(); }
}
window.addEventListener('keyos:authenticated', () => { crmWorkspaceAuthRequested = true; loadCrmWorkspace(); });
window.addEventListener('online', () => {
  if (crmWorkspaceAuthRequested && !crmState.loading) loadCrmWorkspace();
});
window.addEventListener('popstate', () => {
  if (!['agent','manager'].includes(crmState.user?.role)) return;
  const rawHistoryUiState=window.history.state?.crmUiState||null;
  const historyUiState=rawHistoryUiState&&rawHistoryUiState.ownerUserId&&String(rawHistoryUiState.ownerUserId)===String(crmState.user?.id)?rawHistoryUiState:null;
  if(rawHistoryUiState&&!historyUiState)discardCrmHistoryUiStateForOtherUser();
  if(historyUiState){restoreCrmHistoryUiState(historyUiState);if(historyUiState.lead)crmState.leadWorkspaceCache=historyUiState.lead;}
  else if(!crmState.serverViewActive&&!crmState.defaultLeadViewActive)crmState.leadWorkspaceCache=snapshotCrmLeadWorkspaceState();
  const route=readCrmUrlState();
  const urlSection=restoreCrmSectionUrlState();
  const historySection=urlSection?crmState.workspaceTab:(historyUiState?.workspaceTab||'');
  if(route.workspace!=='objects'&&['analytics','finance','catalog','metadata'].includes(historySection)){
    crmState.workspaceTab=historySection;
    renderCrmWorkspace();
    if(historySection==='analytics'){
      if(crmState.analyticsTab==='marketing')loadCrmMarketingAnalytics(crmState.marketingAnalytics.rangeDays);
      else loadCrmSalesAnalytics(crmState.salesAnalytics.rangeDays);
      loadCrmKpi();loadCrmOperations();if(crmState.user?.role==='manager')loadCrmWorkflowAutomation();
    }else if(historySection==='finance')loadCrmFinanceOverview(crmState.finance.rangeDays);
    else if(historySection==='catalog')loadRealEstateCatalog(crmState.catalog.kind);
    else if(historySection==='metadata'&&!crmState.metadata.loaded)loadObjectMetadata();
    if(crmState.notifications.open)loadCrmNotifications();
    return;
  }
  if(route.workspace==='objects'&&route.objectKey){
    invalidateCrmWorkspaceReadRequests('objects');
    crmState.workspaceTab='objects';
    const historyObjectState=historyUiState?.object?.objectKey===route.objectKey?historyUiState.object:null;
    if(historyObjectState)restoreCrmObjectWorkspaceState(crmState.recordBrowser,historyObjectState);
    loadCrmObjectRecords(route.objectKey,{preserveView:!!historyObjectState}).then(async collection=>{
      const currentRoute=readCrmUrlState();
      if(!collection||collection.loadSequence!==crmObjectRecordsLoadSequence||crmState.workspaceTab!=='objects'||crmState.recordBrowser.objectKey!==route.objectKey||currentRoute.workspace!=='objects'||currentRoute.objectKey!==route.objectKey||currentRoute.recordId!==route.recordId||crmState.recordBrowser.selectedId!==collection.selectedId)return;
      if(historyObjectState)restoreCrmObjectWorkspaceState(crmState.recordBrowser,historyObjectState);
      const restoredRoute=readCrmUrlState();
      if(collection.loadSequence!==crmObjectRecordsLoadSequence||crmState.workspaceTab!=='objects'||crmState.recordBrowser.objectKey!==route.objectKey||restoredRoute.objectKey!==route.objectKey||restoredRoute.recordId!==route.recordId)return;
      if(route.recordId)await loadCrmObjectRecord(route.objectKey,route.recordId,{pushUrl:false});
      else renderCrmWorkspace();
    }).catch(error=>{
      const currentRoute=readCrmUrlState();
      if(crmState.workspaceTab==='objects'&&crmState.recordBrowser.objectKey===route.objectKey&&currentRoute.workspace==='objects'&&currentRoute.objectKey===route.objectKey&&currentRoute.recordId===route.recordId){crmState.recordBrowser.error=error.message;renderCrmWorkspace();}
    });
    return;
  }
  invalidateCrmWorkspaceReadRequests('records');
  crmState.workspaceTab='records';
  restoreCrmWorkspaceUrlState({preserveSession:true});
  loadCrmLeads(crmState.serverViewActive?crmState.selectedSavedViewId:'').then(async()=>{
    const recordId=readCrmUrlState().workspace==='leads'?readCrmUrlState().recordId:'';
    if(recordId&&!crmState.leads.some(item=>item.lead_id===recordId)){
      try{const response=await crmRequest('/api/crm/leads/'+encodeURIComponent(recordId));if(response.item)crmState.leads.unshift(response.item);}
      catch{/* Preserve URL; scoped endpoint may reject inaccessible records. */}
    }
    if(recordId&&crmState.leads.some(item=>item.lead_id===recordId))crmState.selectedLeadId=recordId;
    renderCrmWorkspace();
  }).catch(error=>{crmState.error=error.message;renderCrmWorkspace();});
});
document.addEventListener('click', async event => {
  if(event.target.closest('[data-crm-workspace-retry]')){loadCrmWorkspace();return;}
  const saveWidgetConfig=event.target.closest('[data-widget-action="save-config"]');
  if(saveWidgetConfig){
    const state=crmState.recordBrowser,key=saveWidgetConfig.dataset.widgetKey,instanceId=saveWidgetConfig.dataset.widgetInstance||key;
    const objectKey=state.objectKey,recordId=state.selectedId,article=saveWidgetConfig.closest('[data-keyos-widget]');
    const definition=state.widgetCatalog.find(item=>item.key===key);
    if(!article||!definition)return;
    const config={};
    for(const field of definition.config?.fields||[]){
      const controls=[...article.querySelectorAll('[data-widget-config-field="'+field.key+'"]')];
      if(field.type==='boolean')config[field.key]=Boolean(controls[0]?.checked);
      else if(field.type==='multi_enum')config[field.key]=controls.filter(control=>control.checked).map(control=>control.dataset.widgetConfigValue);
      else {const raw=controls[0]?.value;config[field.key]=field.options?.some(option=>typeof option==='number')?Number(raw):raw;}
    }
    if(!state.widgetConfigSaveSequences)state.widgetConfigSaveSequences={};
    const saveSequence=(state.widgetConfigSaveSequences[instanceId]||0)+1;
    state.widgetConfigSaveSequences[instanceId]=saveSequence;
    const isCurrentSave=()=>crmState.workspaceTab==='objects'&&state.objectKey===objectKey&&state.selectedId===recordId&&state.widgetConfigSaveSequences?.[instanceId]===saveSequence;
    saveWidgetConfig.disabled=true;
    try{
      const result=await crmRequest('/api/crm/metadata/objects/'+encodeURIComponent(objectKey)+'/widgets/'+encodeURIComponent(key)+'/instances/'+encodeURIComponent(instanceId)+'/config',{method:'PUT',body:{config,expectedVersion:Number(state.widgetConfigVersions?.[instanceId]||0)}});
      if(!isCurrentSave())return;
      state.widgetConfigs[instanceId]=result.item.config;
      state.widgetConfigVersions[instanceId]=Number(result.item.version||0);
      delete state.widgetStates['config:'+instanceId];
      renderCrmWorkspace();
    }catch(error){
      if(!isCurrentSave())return;
      if(error.message.includes('widget_config_version_conflict'))state.widgetStates['config:'+instanceId]={status:'conflict',draft:config};
      else state.error='Не удалось сохранить настройки виджета: '+error.message;
      renderCrmWorkspace();
    }
    return;
  }
  const reloadWidgetConfig=event.target.closest('[data-widget-action="reload-config"]');
  if(reloadWidgetConfig){
    const state=crmState.recordBrowser,key=reloadWidgetConfig.dataset.widgetKey,instanceId=reloadWidgetConfig.dataset.widgetInstance||key;
    const objectKey=state.objectKey,recordId=state.selectedId;
    if(!state.widgetConfigLoadSequences)state.widgetConfigLoadSequences={};
    const loadSequence=(state.widgetConfigLoadSequences[instanceId]||0)+1;
    state.widgetConfigLoadSequences[instanceId]=loadSequence;
    const isCurrentLoad=()=>crmState.workspaceTab==='objects'&&state.objectKey===objectKey&&state.selectedId===recordId&&state.widgetConfigLoadSequences?.[instanceId]===loadSequence;
    reloadWidgetConfig.disabled=true;
    try{
      const result=await crmRequest('/api/crm/metadata/objects/'+encodeURIComponent(objectKey)+'/widgets/'+encodeURIComponent(key)+'/instances/'+encodeURIComponent(instanceId)+'/config');
      if(!isCurrentLoad())return;
      state.widgetConfigs[instanceId]=result.item?.config||{};
      state.widgetConfigVersions[instanceId]=Number(result.item?.version||0);
      delete state.widgetStates['config:'+instanceId];
      renderCrmWorkspace();
    }catch(error){if(isCurrentLoad())toast(error.message,'error');}
    finally{if(isCurrentLoad())reloadWidgetConfig.disabled=false;}
    return;
  }
  const widgetRefresh=event.target.closest('[data-widget-action="refresh"]');
  if(widgetRefresh){await refreshKeyOsRecordWidget(widgetRefresh.dataset.widgetKey);return;}
  const pageLayoutControl=event.target.closest('[data-page-layout-action]');
  if(pageLayoutControl){
    const state=crmState.recordBrowser,action=pageLayoutControl.dataset.pageLayoutAction;
    if(crmState.user?.role!=='manager')return;
    if(!state.pageLayoutDraft)state.pageLayoutDraft=cloneKeyOsPageLayout(state.pageLayout||{sections:KEY_OS_RECORD_PAGE_LAYOUTS[state.objectKey]||[]});
    state.pageLayoutDraft.sections.forEach((section,index)=>{const input=document.querySelector('[data-page-layout-label="'+index+'"]');if(input)section.label=input.value.trim().slice(0,80)||section.label;});
    const sectionIndex=Number(pageLayoutControl.dataset.section),widgetIndex=Number(pageLayoutControl.dataset.widget);
    const swap=(items,a,b)=>{if(a>=0&&b>=0&&a<items.length&&b<items.length)[items[a],items[b]]=[items[b],items[a]];};
    if(action==='edit'){state.pageLayoutDraft=cloneKeyOsPageLayout(state.pageLayout||{sections:KEY_OS_RECORD_PAGE_LAYOUTS[state.objectKey]||[]});state.pageLayoutEditing=true;}
    else if(action==='add-section'){const n=state.pageLayoutDraft.sections.length+1;state.pageLayoutDraft.sections.push({key:'section_'+n,label:'Новая секция '+n,widgets:[]});}
    else if(action==='remove-section'){state.pageLayoutDraft.sections.splice(sectionIndex,1);}
    else if(action==='up-section')swap(state.pageLayoutDraft.sections,sectionIndex,sectionIndex-1);
    else if(action==='down-section')swap(state.pageLayoutDraft.sections,sectionIndex,sectionIndex+1);
    else if(action==='add-widget'){
      const section=state.pageLayoutDraft.sections[sectionIndex];if(section){const catalog=state.widgetCatalog||[];const usedCount=state.pageLayoutDraft.sections.reduce((total,item)=>total+item.widgets.length,0);const next=catalog[usedCount%Math.max(catalog.length,1)];if(next){const instanceId=globalThis.crypto?.randomUUID?.()||('widget_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,10));section.widgets.push({key:next.key,instanceId,roles:[...next.roles]});}else toast('Нет доступных виджетов.','error');}
    }else if(action==='remove-widget'){state.pageLayoutDraft.sections[sectionIndex]?.widgets.splice(widgetIndex,1);}
    else if(action==='up-widget'){const section=state.pageLayoutDraft.sections[sectionIndex];if(section)swap(section.widgets,widgetIndex,widgetIndex-1);}
    else if(action==='down-widget'){const section=state.pageLayoutDraft.sections[sectionIndex];if(section)swap(section.widgets,widgetIndex,widgetIndex+1);}
    else if(action==='toggle-role'){
      const widget=state.pageLayoutDraft.sections[sectionIndex]?.widgets[widgetIndex];if(widget){const role=pageLayoutControl.dataset.role;if(widget.roles.includes(role)){if(widget.roles.length===1){toast('У виджета должна оставаться хотя бы одна роль.','error');return;}widget.roles=widget.roles.filter(item=>item!==role);}else widget.roles.push(role);}
    }else if(action==='reset'){state.pageLayoutDraft=cloneKeyOsPageLayout({sections:KEY_OS_RECORD_PAGE_LAYOUTS[state.objectKey]||[]});}
    else if(action==='cancel'){state.pageLayoutDraft=null;state.pageLayoutEditing=false;state.pageLayoutConflict=false;}
    else if(action==='reload-latest'){
      const objectKey=state.objectKey,recordId=state.selectedId;
      if(!state.pageLayoutRequestSequence)state.pageLayoutRequestSequence=0;
      const sequence=++state.pageLayoutRequestSequence,draftAtStart=JSON.stringify(state.pageLayoutDraft);
      const isCurrent=()=>crmState.workspaceTab==='objects'&&state.objectKey===objectKey&&state.selectedId===recordId&&state.pageLayoutRequestSequence===sequence&&JSON.stringify(state.pageLayoutDraft)===draftAtStart;
      try{
        const latest=await crmRequest('/api/crm/metadata/objects/'+encodeURIComponent(objectKey)+'/page-layout');
        if(!isCurrent())return;
        state.pageLayout=latest.item?.layout||null;state.pageLayoutVersion=Number(latest.item?.version||0);state.pageLayoutDraft=null;state.pageLayoutConflict=false;toast('Актуальная конфигурация загружена.');
      }catch(error){if(isCurrent())toast(error.message,'error');}
    }
    else if(action==='save'){
      if(state.pageLayoutSaving){toast('Сохранение конфигурации уже выполняется.','error');return;}
      const objectKey=state.objectKey,recordId=state.selectedId;
      if(!state.pageLayoutRequestSequence)state.pageLayoutRequestSequence=0;
      const sequence=++state.pageLayoutRequestSequence;
      const draftSnapshot=JSON.stringify(state.pageLayoutDraft);
      const isCurrent=()=>crmState.workspaceTab==='objects'&&state.objectKey===objectKey&&state.selectedId===recordId&&state.pageLayoutRequestSequence===sequence;
      state.pageLayoutSaving=true;pageLayoutControl.disabled=true;
      try{
        const response=await crmRequest('/api/crm/metadata/objects/'+encodeURIComponent(objectKey)+'/page-layout',{method:'PUT',body:{layout:JSON.parse(draftSnapshot),expectedVersion:state.pageLayoutVersion}});
        if(!isCurrent())return;
        state.pageLayout=response.item?.layout||JSON.parse(draftSnapshot);state.pageLayoutVersion=Number(response.item?.version||state.pageLayoutVersion+1);
        if(JSON.stringify(state.pageLayoutDraft)===draftSnapshot){state.pageLayoutDraft=null;state.pageLayoutEditing=false;state.pageLayoutConflict=false;}
        toast('Конфигурация карточки сохранена.');
      }catch(error){if(!isCurrent())return;if(error.message.includes('page_layout_version_conflict'))state.pageLayoutConflict=true;toast(error.message,'error');}
      finally{if(state.pageLayoutRequestSequence===sequence){state.pageLayoutSaving=false;if(isCurrent())renderCrmWorkspace();}}
    }
    renderCrmWorkspace();return;
  }
  const globalSearchResult = event.target.closest('[data-global-search-kind]');
  if (globalSearchResult) { await openCrmGlobalSearchResult(globalSearchResult.dataset.globalSearchKind, globalSearchResult.dataset.globalSearchId, globalSearchResult.dataset.globalSearchLeadId, globalSearchResult.dataset.globalSearchTitle); return; }
  if (event.target.closest('[data-global-search-clear]')) { crmState.globalSearch.open = false; crmState.globalSearch.query = ''; crmState.globalSearch.items = []; const input = document.getElementById('crmGlobalSearchInput'); if (input) input.value = ''; updateCrmGlobalSearchPanel(); return; }
  if(event.target.closest('[data-crm-access-toggle]')){
    const next=crmState.workspaceTab==='access'?'records':'access';
    pushCrmSectionHistoryState(next);
    crmState.workspaceTab=next;
    renderCrmWorkspace();
    return;
  }
  const credentialIssueButton=event.target.closest('[data-credential-issue]');
  if(credentialIssueButton){
    if(credentialIssueButton.disabled)return;
    const userId=credentialIssueButton.dataset.credentialIssue;
    const purpose=credentialIssueButton.dataset.credentialPurpose;
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId||'')||
       !['activation','password-reset'].includes(purpose))return;
    credentialIssueButton.disabled=true;
    try{
      const route=purpose==='activation'?'activation-link':'password-reset-link';
      await crmRequest('/api/auth/employees/'+encodeURIComponent(userId)+'/'+route,{method:'POST',body:{}});
      toast(purpose==='activation'?'Ссылка активации отправлена на email сотрудника':'Ссылка сброса пароля отправлена на email сотрудника');
    }catch(error){
      toast('Не удалось отправить ссылку: '+error.message,'error');
    }finally{
      credentialIssueButton.disabled=false;
    }
    return;
  }
  if(event.target.closest('[data-crm-documents-toggle]')){const next=crmState.workspaceTab==='documents'?'records':'documents';pushCrmSectionHistoryState(next);crmState.workspaceTab=next;renderCrmWorkspace();if(crmState.workspaceTab==='documents')loadCrmAttachmentReviewQueue();return;}
  if(event.target.closest('[data-attachment-review-refresh]')){loadCrmAttachmentReviewQueue();return;}
  const attachmentReviewButton=event.target.closest('[data-attachment-review]');
  if(attachmentReviewButton){
    const attachmentId=attachmentReviewButton.dataset.attachmentReview;
    const decision=attachmentReviewButton.dataset.decision;
    const card=attachmentReviewButton.closest('[data-attachment-card]');
    const note=card?.querySelector('[data-attachment-note]')?.value?.trim()||'';
    if(decision!=='approved'&&!note){toast('Для отказа или возврата на исправление укажите комментарий','error');return;}
    crmState.attachmentReview.busyId=attachmentId;renderCrmWorkspace();
    try{
      await crmRequest('/api/crm/attachments/'+encodeURIComponent(attachmentId)+'/review',{method:'POST',body:{decision,...(note?{note}:{})}});
      toast(decision==='approved'?'Документ одобрен':decision==='rejected'?'Документ отклонён':'Документ возвращён на исправление');
      await loadCrmAttachmentReviewQueue();
    }catch(error){crmState.attachmentReview.error=error.message;toast('Не удалось сохранить решение: '+error.message,'error');renderCrmWorkspace();}
    finally{crmState.attachmentReview.busyId=null;renderCrmWorkspace();}
    return;
  }
  const attachmentDownloadButton=event.target.closest('[data-attachment-download]');
  if(attachmentDownloadButton){
    const attachmentId=attachmentDownloadButton.dataset.attachmentDownload;
    const popup=window.open('about:blank','_blank');
    if(popup)popup.opener=null;
    try{
      const response=await crmRequest('/api/crm/attachments/'+encodeURIComponent(attachmentId)+'/download');
      if(popup)popup.location.href=response.download.url;
      else toast('Разрешите всплывающие окна, чтобы открыть документ','error');
    }catch(error){if(popup)popup.close();toast('Не удалось открыть документ: '+error.message,'error');}
    return;
  }
  if(event.target.closest('[data-crm-analytics-toggle]')){const next=crmState.workspaceTab==='analytics'?'records':'analytics';pushCrmSectionHistoryState(next);crmState.workspaceTab=next;renderCrmWorkspace();if(crmState.workspaceTab==='analytics'){if(crmState.analyticsTab==='marketing'&&!crmState.marketingAnalytics.report)loadCrmMarketingAnalytics();else if(crmState.analyticsTab==='sales'&&!crmState.salesAnalytics.report)loadCrmSalesAnalytics();loadCrmKpi();loadCrmOperations();if(crmState.user?.role==='manager')loadCrmWorkflowAutomation();}return;}
  const financeToggle=event.target.closest('[data-crm-finance-toggle]');if(financeToggle){const next=crmState.workspaceTab==='finance'?'records':'finance';pushCrmSectionHistoryState(next);crmState.workspaceTab=next;renderCrmWorkspace();if(crmState.workspaceTab==='finance'&&!crmState.finance.report)loadCrmFinanceOverview();return;}
  const financeMore=event.target.closest('[data-finance-load-more]');if(financeMore){if(crmState.finance.saving)return;loadMoreCrmFinance(financeMore.dataset.financeLoadMore);return;}
  const financeRange=event.target.closest('[data-finance-range]');if(financeRange){if(crmState.finance.saving)return;loadCrmFinanceOverview(Number(financeRange.dataset.financeRange));return;}
  if(event.target.closest('[data-finance-refresh]')){if(crmState.finance.saving)return;loadCrmFinanceOverview();return;}
  const analyticsKind=event.target.closest('[data-analytics-kind]');
  if(analyticsKind){
    crmState.analyticsTab=analyticsKind.dataset.analyticsKind==='marketing'?'marketing':'sales';
    const analyticsUrl=new URL(window.location.href);writeCrmSectionUrlState(analyticsUrl,'analytics');
    window.history.pushState({...window.history.state,crmUiState:snapshotCrmHistoryUiState()},'',analyticsUrl.pathname+analyticsUrl.search+analyticsUrl.hash);
    renderCrmWorkspace();
    if(crmState.analyticsTab==='sales')loadCrmKpi();
    if(crmState.analyticsTab==='marketing'&&!crmState.marketingAnalytics.report)loadCrmMarketingAnalytics();
    if(crmState.analyticsTab==='sales'&&!crmState.salesAnalytics.report)loadCrmSalesAnalytics();
    loadCrmOperations();if(crmState.user?.role==='manager')loadCrmWorkflowAutomation();return;
  }
  const utmReviewFill=event.target.closest('[data-utm-review-fill]');
  if(utmReviewFill){
    const item=crmState.marketingAnalytics.utmObservations[Number(utmReviewFill.dataset.utmReviewFill)];
    const form=document.querySelector('[data-marketing-utm-mapping-form]');
    if(item&&form){
      form.elements.utmSource.value=item.utm_source||'';
      form.elements.utmMedium.value=item.utm_medium||'';
      form.elements.utmCampaign.value=item.utm_campaign||'';
      form.elements.effectiveFrom.value=item.first_seen_at?String(item.first_seen_at).slice(0,10):crmState.marketingAnalytics.from;
      form.scrollIntoView({behavior:'smooth',block:'center'});
      form.elements.campaignId.focus();
    }
    return;
  }
  const marketingRange=event.target.closest('[data-marketing-range]');if(marketingRange){loadCrmMarketingAnalytics(Number(marketingRange.dataset.marketingRange));return;}
  if(event.target.closest('[data-marketing-refresh]')){loadCrmMarketingAnalytics();return;}
  if(event.target.closest('[data-notifications-toggle]')){crmState.notifications.open=!crmState.notifications.open;renderCrmWorkspace();if(crmState.notifications.open)loadCrmNotifications();return;}
  if(event.target.closest('[data-notifications-refresh]')){loadCrmNotifications();return;}
  const noShowNotification=event.target.closest('[data-notification-recontact]');
  if(noShowNotification){await createBuyerNoShowRecontactTask(noShowNotification.dataset.notificationRecontact,noShowNotification);return;}
  const notificationRead=event.target.closest('[data-notification-read]');
  if(notificationRead){try{await crmRequest('/api/crm/notifications',{method:'POST',body:{notificationKey:notificationRead.dataset.notificationRead}});await loadCrmNotifications();}catch(e){toast('Не удалось отметить уведомление: '+e.message,'error');}return;}
  if(event.target.closest('[data-operations-refresh]')){loadCrmOperations();return;}
  if(event.target.closest('[data-workflow-refresh]')){loadCrmWorkflowAutomation();return;}
  if(event.target.closest('[data-workflow-run]')){
   const s=crmState.workflowAutomation;s.running=true;s.error='';renderCrmWorkspace();
   try{const r=await crmRequest('/api/crm/automation/run',{method:'POST',body:{limit:100}});s.lastRun=r.result||null;toast('Обработка сценариев завершена');await loadCrmWorkflowAutomation();}
   catch(e){s.error=e.message;s.running=false;renderCrmWorkspace();toast(e.message,'error');}return;
  }
  const workflowToggle=event.target.closest('[data-workflow-toggle]');
  if(workflowToggle){
   const s=crmState.workflowAutomation,w=s.workflows.find(x=>x.id===workflowToggle.dataset.workflowToggle);if(!w)return;
   try{await crmRequest('/api/crm/automation/workflows/'+encodeURIComponent(w.id),{method:'PUT',body:{name:w.name,triggerEventType:w.trigger_event_type,actionType:w.action_type,notificationTitle:w.notification_title,notificationMessage:w.notification_message,conditions:w.conditions||{},enabled:workflowToggle.dataset.enabled!=='true',requestId:crypto.randomUUID()}});toast('Сценарий обновлён');await loadCrmWorkflowAutomation();}
   catch(e){s.error=e.message;renderCrmWorkspace();toast(e.message,'error');}return;
  }
  const kpiMonth=event.target.closest('[data-kpi-month]');if(kpiMonth){crmState.kpi.periodMonth=kpiMonth.value+'-01';loadCrmKpi();return;}
  if(event.target.closest('[data-kpi-refresh]')){loadCrmKpi();return;}
  const salesRange=event.target.closest('[data-sales-range]');if(salesRange){loadCrmSalesAnalytics(Number(salesRange.dataset.salesRange));return;}
  if(event.target.closest('[data-sales-refresh]')){loadCrmSalesAnalytics();return;}
  if(event.target.closest('[data-crm-catalog-toggle]')){const next=crmState.workspaceTab==='catalog'?'records':'catalog';pushCrmSectionHistoryState(next);crmState.workspaceTab=next;renderCrmWorkspace();if(crmState.workspaceTab==='catalog'&&!crmState.catalog[crmState.catalog.kind].length)loadRealEstateCatalog();return;}
  const catalogTab=event.target.closest('[data-catalog-kind]');
  if(catalogTab){
    persistCrmHistoryUiState();
    crmState.catalog.kind=CRM_CATALOG_LABELS[catalogTab.dataset.catalogKind]?catalogTab.dataset.catalogKind:crmState.catalog.kind;
    crmState.catalog.selectedId=null;
    pushCrmCatalogUrlState();
    loadRealEstateCatalog(crmState.catalog.kind);return;
  }
  const catalogRecord=event.target.closest('[data-catalog-record]');if(catalogRecord){
    if(catalogRecord.dataset.catalogRecord!==crmState.catalog.selectedId){
      persistCrmHistoryUiState();
      crmState.catalog.selectedId=catalogRecord.dataset.catalogRecord;
      pushCrmCatalogUrlState();
    }
    renderCrmWorkspace();return;
  }
  const catalogPage=event.target.closest('[data-catalog-page]');
  if(catalogPage){const state=crmState.catalog,nextOffset=Math.max(0,state.offset+Number(catalogPage.dataset.catalogPage)*state.limit);loadRealEstateCatalog(state.kind,{offset:nextOffset,selectedId:null});return;}
  if(event.target.closest('[data-catalog-refresh]')){loadRealEstateCatalog();return;}
  if (event.target.closest('[data-crm-objects-toggle]')) {
    if(crmState.workspaceTab==='objects'){
      invalidateCrmWorkspaceReadRequests('records');
      crmState.workspaceTab='records';
      if(crmState.leadWorkspaceCache)restoreCrmLeadWorkspaceState(crmState.leadWorkspaceCache);
      writeCrmWorkspaceUrlState();
      renderCrmWorkspace();
    }else{
      if(crmState.workspaceTab==='records')crmState.leadWorkspaceCache=snapshotCrmLeadWorkspaceState();
      invalidateCrmWorkspaceReadRequests('objects');
      crmState.workspaceTab='objects';
      renderCrmWorkspace();
      if(!crmState.recordBrowser.items.length){
        loadCrmObjectRecords(crmState.recordBrowser.objectKey).then(()=>writeCrmObjectUrlState()).catch(error=>{crmState.recordBrowser.error=error.message;renderCrmWorkspace();});
      }else writeCrmObjectUrlState();
    }
    return;
  }
  const relatedLead = event.target.closest('[data-crm-related-lead]');
  if (relatedLead) { openCrmRelatedLead(relatedLead.dataset.crmRelatedLead); return; }
  const relatedObject = event.target.closest('[data-crm-related-object]');
  if (relatedObject) { openCrmRelatedObject(relatedObject.dataset.crmRelatedObject,relatedObject.dataset.crmRelatedId); return; }
  const objectTab = event.target.closest('[data-crm-object-tab]');
  if (objectTab) { invalidateCrmWorkspaceReadRequests('objects');crmState.workspaceTab='objects';loadCrmObjectRecords(objectTab.dataset.crmObjectTab,{pushUrl:true});return; }
  const objectRecord = event.target.closest('[data-crm-object-record]');
  if (objectRecord) { loadCrmObjectRecord(crmState.recordBrowser.objectKey,objectRecord.dataset.crmObjectRecord,{pushUrl:true}); return; }
  if (event.target.closest('[data-crm-metadata-toggle]')) {
    const next=crmState.workspaceTab==='metadata'?'records':'metadata';pushCrmSectionHistoryState(next);crmState.workspaceTab=next;
    renderCrmWorkspace();
    if (crmState.workspaceTab === 'metadata' && !crmState.metadata.loaded) loadObjectMetadata();
    return;
  }
  if (event.target.closest('[data-crm-metadata-reload]')) { loadObjectMetadata(); return; }
  const recordTab = event.target.closest('[data-crm-record-tab]');
  if (recordTab) {
    crmState.recordTab = ['actions','timeline','relations','matching'].includes(recordTab.dataset.crmRecordTab) ? recordTab.dataset.crmRecordTab : 'details';
    writeCrmWorkspaceUrlState();
    renderCrmWorkspace();
    if (crmState.recordTab === 'timeline' && crmState.timeline.leadId !== crmState.selectedLeadId) loadCrmTimeline();
    if (crmState.recordTab === 'relations' && crmState.relations.leadId !== crmState.selectedLeadId) loadCrmRelations();
    if (crmState.recordTab === 'matching' && crmState.buyerMatching.leadId !== crmState.selectedLeadId) loadBuyerMatching();
    return;
  }
  if (event.target.closest('[data-crm-edit-details]')) {
    crmState.editingLeadDetails = !crmState.editingLeadDetails;
    renderCrmWorkspace();
    return;
  }
  const loadMore = event.target.closest('[data-calendar-load-more]');
  if (loadMore) { loadCrmCalendar({ append: true }); return; }
  const calendarDate = event.target.closest('[data-crm-calendar-date]');
  if (calendarDate) {
    const state = crmState.calendar;
    state.selectedDate = calendarDate.dataset.crmCalendarDate;
    state.month = state.selectedDate.slice(0,7) + '-01';
    state.view = 'day';
    loadCrmCalendar(); return;
  }
  const calendarNav = event.target.closest('[data-crm-calendar-nav]');
  if (calendarNav) {
    const state = crmState.calendar;
    if (calendarNav.dataset.crmCalendarNav === 'today') { state.selectedDate = crmCalendarDateKey(new Date()); if(state.view==='month')state.month=state.selectedDate.slice(0,7)+'-01'; }
    else if (state.view === 'month') {
      const current = state.month.split('-').map(Number);
      const next = new Date(current[0], current[1] - 1 + (calendarNav.dataset.crmCalendarNav === 'next' ? 1 : -1), 1);
      state.month = next.getFullYear() + '-' + String(next.getMonth() + 1).padStart(2, '0') + '-01';
      state.selectedDate = state.month.slice(0,7) + '-01';
    } else {
      const [y,m,d] = state.selectedDate.split('-').map(Number), next = new Date(y,m-1,d + (calendarNav.dataset.crmCalendarNav === 'next' ? (state.view === 'week' ? 7 : 1) : (state.view === 'week' ? -7 : -1)));
      state.selectedDate = crmCalendarDateKey(next);
      state.month = state.selectedDate.slice(0,7) + '-01';
    }
    loadCrmCalendar(); return;
  }
  const viewButton = event.target.closest('[data-crm-view]');
  if (viewButton) { crmState.leadView = viewButton.dataset.crmView; if (crmState.leadView !== 'calendar') { crmState.calendar.requestSequence += 1; crmState.calendar.loading = false; } renderCrmWorkspace(); if (crmState.leadView === 'calendar') loadCrmCalendar(); return; }
  if (event.target.closest('[data-crm-save-view]')) { saveCurrentLeadView(); return; }
  const leadDefaultButton = event.target.closest('[data-crm-lead-default]');
  if (leadDefaultButton) {
    const selected = crmState.savedLeadViews.find(item => item.id === crmState.selectedSavedViewId);
    const scope = leadDefaultButton.dataset.crmLeadDefault;
    if (!selected) { toast('Сначала выберите сохранённое представление.', 'error'); return; }
    if (scope === 'team' && (crmState.user?.role !== 'manager' || selected.visibility !== 'shared')) { toast('Командный default может назначить менеджер для общего представления.', 'error'); return; }
    const currentId = scope === 'personal' ? crmState.leadViewDefaults.personalViewId : crmState.leadViewDefaults.teamViewId;
    const viewId = currentId === selected.id ? null : selected.id;
    leadDefaultButton.disabled = true;
    try {
      crmState.leadViewDefaults = await crmRequest('/api/crm/saved-views?defaults=1&objectKey=leads', { method: 'PUT', body: { scope, viewId } });
      toast(viewId ? 'Представление назначено по умолчанию.' : 'Настройка default снята.');
      renderCrmWorkspace();
    } catch (error) { toast(error.message, 'error'); leadDefaultButton.disabled = false; }
    return;
  }
  if (event.target.closest('[data-crm-load-more]')) { loadCrmLeads(crmState.selectedSavedViewId, { append: true }).catch(error => toast(error.message, 'error')); return; }
  if (event.target.closest('[data-crm-delete-view]')) { const selectedView = document.getElementById('crmSavedLeadViews')?.value; if (selectedView) removeSavedLeadView(selectedView); else toast('Сначала выберите представление.', 'error'); return; }
  if (event.target.closest('[data-crm-timeline-more]')) { loadCrmTimeline({ append: true }); return; }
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
  const calendarTask = event.target.closest('[data-crm-calendar-task]');
  if (calendarTask) { openCrmRelatedObject('tasks', calendarTask.dataset.crmCalendarTask); return; }
  const open = event.target.closest('[data-crm-open]');
  if (open) { crmState.selectedLeadId = open.dataset.crmOpen; crmState.recordTab = 'details'; writeCrmWorkspaceUrlState(); crmState.editingLeadDetails = false; crmState.timeline = { leadId: null, items: [], loading: false, error: '', nextCursor: null, hasMore: false }; crmState.relations = { leadId: null, item: null, loading: false, error: '' }; if (crmState.metadata.loaded) crmState.metadata.values = crmState.metadata.recordValues.filter(item => item.recordId === crmState.selectedLeadId); renderCrmWorkspace(); }
  if (event.target.closest('[data-crm-refresh]')) { if(crmState.workspaceTab==='analytics'){if(crmState.analyticsTab==='marketing')loadCrmMarketingAnalytics();else loadCrmSalesAnalytics();} else if (crmState.leadView === 'calendar') loadCrmCalendar(); else loadCrmWorkspace(); }
  if (event.target.closest('[data-crm-create-toggle]')) { const form = document.getElementById('crmCreateLeadForm'); if (form) { form.hidden = false; form.querySelector('input[name="name"]')?.focus(); } }
  if (event.target.closest('[data-crm-create-close]')) { const form = document.getElementById('crmCreateLeadForm'); if (form) form.hidden = true; }
});
document.addEventListener('input', event => {
  if (event.target.id === 'crmGlobalSearchInput') { scheduleCrmGlobalSearch(event.target.value); return; }
  if (event.target.id !== 'crmLeadSearch') return;
  crmState.leadQuery = event.target.value;
  const query = crmState.leadQuery.toLocaleLowerCase('ru').trim();
  document.querySelectorAll('.crm-lead-entry, .crm-kanban-card, .crm-data-table tbody tr').forEach(row => { row.hidden = !row.textContent.toLocaleLowerCase('ru').includes(query); });
});
document.addEventListener('change', event => {
  const expenseForm = event.target.closest('[data-finance-expense-form]');
  if (expenseForm && ['costClass','status'].includes(event.target.name)) {
    const direct = expenseForm.querySelector('[data-finance-expense-class]').value === 'direct_deal_cost';
    const deal = expenseForm.querySelector('[data-finance-expense-deal]');
    deal.required = direct;
    if (!direct) deal.value = '';
    const planned = expenseForm.querySelector('[data-finance-planned-date]');
    const incurred = expenseForm.querySelector('[data-finance-incurred-date]');
    planned.required = expenseForm.querySelector('[name="status"]').value === 'planned';
    incurred.required = expenseForm.querySelector('[name="status"]').value === 'accrued';
  }
  if (event.target.id === 'crmLeadGroup') { crmState.leadGroupBy = event.target.value; resetSavedLeadViewContext(); renderCrmWorkspace(); }
  if (event.target.matches('[data-crm-column]')) {
    const key = event.target.dataset.crmColumn;
    const next = event.target.checked ? [...crmState.leadColumns, key] : crmState.leadColumns.filter(item => item !== key);
    if (!next.length) { event.target.checked = true; toast('Нужна хотя бы одна колонка.', 'error'); return; }
    crmState.leadColumns = next; crmState.leadPinnedColumns = crmState.leadPinnedColumns.filter(item => next.includes(item)); renderCrmWorkspace();
  }
  if (event.target.id === 'crmFilterLogic') { crmState.leadFilterLogic = event.target.value; resetSavedLeadViewContext(); renderCrmWorkspace(); }
  if (event.target.id === 'crmLeadStatusFilter') { crmState.leadStatus = event.target.value; resetSavedLeadViewContext(); renderCrmWorkspace(); }
  if (event.target.id === 'crmLeadSort') { crmState.leadSort = event.target.value; crmState.leadSorts = [{ field: event.target.value.startsWith('name_') ? 'contact_name' : 'received', direction: event.target.value.endsWith('_asc') ? 'asc' : 'desc' }]; resetSavedLeadViewContext(); renderCrmWorkspace(); }
  if (event.target.id === 'crmCalendarAssignee') { crmState.calendar.assigneeId = event.target.value; loadCrmCalendar(); }
  if (event.target.id === 'crmCalendarViewMode') { const state=crmState.calendar; state.view=['month','week','day'].includes(event.target.value)?event.target.value:'month'; if(state.view==='month')state.month=state.selectedDate.slice(0,7)+'-01'; loadCrmCalendar(); }
  if (event.target.matches('[data-crm-calendar-type]')) { const state=crmState.calendar, type=event.target.dataset.crmCalendarType; state.eventTypes=event.target.checked?[...new Set([...state.eventTypes,type])]:state.eventTypes.filter(item=>item!==type); if(!state.eventTypes.length){event.target.checked=true;state.eventTypes=['task','interaction','deal'];toast('Нужно оставить хотя бы один тип событий.');} renderCrmWorkspace(); }
  if (event.target.id === 'crmSavedLeadViews') {
    crmState.selectedSavedViewId = event.target.value;
    crmState.defaultLeadViewActive = false;
    applySavedLeadView(event.target.value);
    writeCrmWorkspaceUrlState();
  }
});
document.addEventListener('click', async event => {
  const responseButton = event.target.closest('[data-calendar-response]');
  if (responseButton) {
    const eventId = responseButton.dataset.eventId, response = responseButton.dataset.calendarResponse;
    if (!eventId || !['accepted','declined'].includes(response)) return;
    responseButton.disabled = true;
    try {
      const command={response};
      await crmRequest('/api/crm/calendar/events/' + encodeURIComponent(eventId) + '/response', {
        method: 'POST', body: { ...command, requestId: await crmCommandRequestId(responseButton,command,'calendar-response:'+eventId) }
      });
      crmClearCommandRequestId(responseButton);
      toast(response === 'accepted' ? 'Участие подтверждено.' : 'Отказ от встречи сохранён.');
      await loadCrmCalendar();
    } catch(error) { toast(error.message,'error'); responseButton.disabled = false; }
    return;
  }
  const feedbackOpen=event.target.closest('[data-calendar-feedback-open]');
  if(feedbackOpen){
    const state=crmState.calendar,eventId=feedbackOpen.dataset.calendarFeedbackOpen;
    state.feedbackEventId=eventId;state.feedbackRequestId=crypto.randomUUID();state.feedbackOccurredAt=new Date().toISOString();state.feedbackProperties=[];state.feedbackPropertyRequestIds={};state.feedbackPropertiesLoading=true;state.feedbackPropertiesError='';renderCrmWorkspace();
    try{
      const result=await crmRequest('/api/crm/calendar/events/'+encodeURIComponent(eventId)+'/property-feedback');
      if(state.feedbackEventId!==eventId)return;
      state.feedbackProperties=Array.isArray(result.items)?result.items:[];
      if(result.hasEventSummary&&!state.feedbackRecordedEventIds.includes(eventId))state.feedbackRecordedEventIds.push(eventId);
      for(const item of state.feedbackProperties)state.feedbackPropertyRequestIds[item.property_id]=crypto.randomUUID();
    }catch(error){state.feedbackPropertiesError=error.message;}
    finally{state.feedbackPropertiesLoading=false;renderCrmWorkspace();}
    return;
  }
  const feedbackClose=event.target.closest('[data-calendar-feedback-close]');
  if(feedbackClose){crmState.calendar.feedbackEventId=null;crmState.calendar.feedbackRequestId=null;crmState.calendar.feedbackProperties=[];crmState.calendar.feedbackPropertyRequestIds={};renderCrmWorkspace();return;}
  const completeShowingButton=event.target.closest('[data-calendar-complete-showing]');
  if(completeShowingButton){
    const eventId=completeShowingButton.dataset.calendarCompleteShowing;
    const item=crmState.calendar.items.find(row=>row.id===eventId);
    if(!item||item.event_purpose!=='showing'||item.status!=='scheduled')return;
    if(new Date(item.ends_at).getTime()>Date.now()){toast('Завершить показ можно только после планового окончания.','error');return;}
    completeShowingButton.disabled=true;
    try{
      const command={status:'completed',expectedVersion:item.version};
      await crmRequest('/api/crm/calendar/events/'+encodeURIComponent(eventId),{method:'PATCH',body:{...command,requestId:await crmCommandRequestId(completeShowingButton,command,'calendar-update:'+eventId)}});
      crmClearCommandRequestId(completeShowingButton);
      toast('Показ завершён. Теперь можно зафиксировать результат и реакции по квартирам.');
      await loadCrmCalendar();
    }catch(error){toast(error.message,'error');completeShowingButton.disabled=false;}
    return;
  }
  const attendanceButton=event.target.closest('[data-calendar-attendance]');
  if(attendanceButton){
    const eventId=attendanceButton.dataset.calendarAttendance,item=crmState.calendar.items.find(row=>row.id===eventId);
    if(!item)return;
    const choice=window.prompt('Результат показа:\n1 — клиент пришёл\n2 — клиент не пришёл\n3 — показ не состоялся по другой причине','1');
    if(choice===null)return;
    const attendanceResult=({'1':'held','2':'buyer_no_show','3':'other_not_held','клиент пришёл':'held','неявка':'buyer_no_show','другая причина':'other_not_held'})[choice.trim().toLocaleLowerCase('ru')];
    if(!attendanceResult){toast('Выберите 1, 2 или 3.','error');return;}
    const correction=Boolean(item.attendance_result&&item.attendance_result!==attendanceResult);
    let correctionReason;
    if(correction){
      if(crmState.user?.role!=='manager'){toast('Исправить результат может только менеджер.','error');return;}
      correctionReason=window.prompt('Причина исправления результата (обязательно):','');
      if(correctionReason===null)return;
      if(!correctionReason.trim()){toast('Для исправления укажите причину.','error');return;}
    }
    attendanceButton.disabled=true;
    try{
      const command={expectedVersion:item.version,attendanceResult,...(correction?{correctionReason:correctionReason.trim()}: {})};
      await crmRequest('/api/crm/calendar/events/'+encodeURIComponent(eventId)+'/attendance',{method:'POST',body:{...command,requestId:await crmCommandRequestId(attendanceButton,command,'calendar-attendance:'+eventId)}});
      crmClearCommandRequestId(attendanceButton);
      toast(correction?'Результат показа исправлен с указанием причины.':attendanceResult==='held'?'Показ отмечен состоявшимся.':attendanceResult==='buyer_no_show'?'Неявка клиента зафиксирована.':'Зафиксировано, что показ не состоялся.');
      await loadCrmCalendar();await loadCrmNotifications();
    }catch(error){toast(error.message,'error');attendanceButton.disabled=false;}
    return;
  }
  const calendarRecontact=event.target.closest('[data-calendar-recontact]');
  if(calendarRecontact){await createBuyerNoShowRecontactTask(calendarRecontact.dataset.calendarRecontact,calendarRecontact);return;}
  const editCalendarEvent = event.target.closest('[data-crm-calendar-edit]');
  if (editCalendarEvent) {
    const item = crmState.calendar.items.find(row => row.id === editCalendarEvent.dataset.crmCalendarEdit);
    if (!item) return;
    if(item.event_purpose==='showing'){
      if(item.status!=='scheduled'||new Date(item.starts_at)<=new Date()){toast('Этот показ уже нельзя редактировать: расписание и список квартир зафиксированы.','error');return;}
      await openShowingEditModal(item);return;
    }
    const title = window.prompt('Название встречи', item.title || ''); if (title === null) return;
    const starts = window.prompt('Начало (YYYY-MM-DDTHH:mm)', localDateTimeValue(item.starts_at)); if (starts === null) return;
    const ends = window.prompt('Окончание (YYYY-MM-DDTHH:mm)', localDateTimeValue(item.ends_at)); if (ends === null) return;
    const status = window.prompt('Статус: scheduled, completed или cancelled', item.status || 'scheduled'); if (status === null) return;
    try {
      const command={title:title.trim(),startsAt:new Date(starts).toISOString(),endsAt:new Date(ends).toISOString(),status,expectedVersion:item.version};
      await crmRequest('/api/crm/calendar/events/' + encodeURIComponent(item.id), { method:'PATCH', body:{...command,requestId:await crmCommandRequestId(editCalendarEvent,command,'calendar-update:'+item.id)} });
      crmClearCommandRequestId(editCalendarEvent);
      toast('Встреча обновлена.'); await loadCrmCalendar();
    } catch(error) { toast(error.message,'error'); }
    return;
  }
document.addEventListener('click', event => {
  const pickerSelect=event.target.closest('[data-property-picker-select]');
  if(pickerSelect){selectPropertyPickerItem(pickerSelect.dataset.propertyPickerSelect,pickerSelect.dataset.propertyId);return;}
  const pickerRemove=event.target.closest('[data-property-picker-remove]');
  if(pickerRemove){const key=pickerRemove.dataset.propertyPickerRemove,picker=crmState.propertyPickers[key];if(picker){picker.selected=picker.selected.filter(item=>item.id!==pickerRemove.dataset.propertyId);syncPropertyPickerDom(key);}return;}
  const pickerMore=event.target.closest('[data-property-picker-more]');
  if(pickerMore){loadPropertyPicker(pickerMore.dataset.propertyPickerMore,{append:true});return;}
  const pinButton = event.target.closest('[data-crm-pin-column]');
  if (pinButton) {
    const key = pinButton.dataset.crmPinColumn;
    if (crmState.leadPinnedColumns.includes(key)) crmState.leadPinnedColumns = crmState.leadPinnedColumns.filter(item => item !== key);
    else {
      if (crmState.leadPinnedColumns.length >= 3) { toast('Можно закрепить не более трёх колонок.', 'error'); return; }
      crmState.leadPinnedColumns = [key, ...crmState.leadPinnedColumns];
    }
    crmState.leadColumns = [...crmState.leadPinnedColumns, ...crmState.leadColumns.filter(item => !crmState.leadPinnedColumns.includes(item))];
    resetSavedLeadViewContext(); renderCrmWorkspace(); return;
  }
  if (event.target.closest('[data-crm-edit-view]')) { editSavedLeadView(); return; }
  if (event.target.closest('[data-crm-duplicate-view]')) { duplicateSavedLeadView(); return; }
  if (event.target.closest('[data-crm-sort-add]')) { if (crmState.leadSorts.length >= 3) return; const field = document.getElementById('crmSortField')?.value; const direction = document.getElementById('crmSortDirection')?.value; if (!field || crmState.leadSorts.some(item => item.field === field)) { toast('Выбери ещё не использованное поле.', 'error'); return; } crmState.leadSorts.push({ field, direction: direction === 'asc' ? 'asc' : 'desc' }); resetSavedLeadViewContext(); renderCrmWorkspace(); return; }
  const removeSort = event.target.closest('[data-crm-sort-remove]'); if (removeSort) { crmState.leadSorts.splice(Number(removeSort.dataset.crmSortRemove), 1); resetSavedLeadViewContext(); renderCrmWorkspace(); return; }
  if (event.target.closest('[data-crm-filter-add]')) {
    if (crmState.leadFilters.length >= 8) return;
    const field = document.getElementById('crmFilterField')?.value;
    const op = document.getElementById('crmFilterOp')?.value;
    const value = document.getElementById('crmFilterValue')?.value || '';
    if (!['empty','not_empty'].includes(op) && !value.trim()) { toast('Укажи значение фильтра.', 'error'); return; }
    crmState.leadFilters.push({ field, op, value: ['empty','not_empty'].includes(op) ? '' : value.trim() });
    resetSavedLeadViewContext();
    renderCrmWorkspace(); return;
  }
  const removeFilter = event.target.closest('[data-crm-filter-remove]');
  if (removeFilter) { crmState.leadFilters.splice(Number(removeFilter.dataset.crmFilterRemove),1); resetSavedLeadViewContext(); renderCrmWorkspace(); return; }
});
document.addEventListener('change', async event => {
  if(event.target.matches('[data-catalog-status]')){crmState.catalog.status=event.target.value;loadRealEstateCatalog(crmState.catalog.kind,{offset:0,selectedId:null});return;}
  if(event.target.matches('[data-catalog-search]')){crmState.catalog.query=event.target.value;loadRealEstateCatalog(crmState.catalog.kind,{offset:0,selectedId:null});return;}
  if(event.target.matches('[data-catalog-project]')){crmState.catalog.projectId=event.target.value;loadRealEstateCatalog('properties',{offset:0,selectedId:null});return;}
  const reassignSelect = event.target.closest('[data-crm-reassign]');
  if (reassignSelect) {
    const leadId = reassignSelect.dataset.crmReassign;
    const targetAgentId = reassignSelect.value;
    const currentAgentId = reassignSelect.dataset.currentAgent;
    const resetSelection = () => {
      reassignSelect.value = currentAgentId;
      reassignSelect.disabled = false;
    };
    if (!targetAgentId || targetAgentId === currentAgentId) { resetSelection(); return; }
    reassignSelect.disabled = true;
    try {
      const preview = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/assignment');
      if (preview.item.currentAssigneeId !== currentAgentId) {
        throw new Error('Ответственный уже изменился. Обновите список лидов.');
      }
      const reason = window.prompt('Укажи причину переназначения лида:');
      if (reason === null) { resetSelection(); return; }
      if (!reason.trim()) throw new Error('Для переназначения необходимо указать причину.');
      const tasks = Array.isArray(preview.item.tasks) ? preview.item.tasks : [];
      const eligibleAgents = Array.isArray(crmState.agents) ? crmState.agents : [];
      if (tasks.length && !eligibleAgents.length) throw new Error('Не удалось загрузить список активных агентов для передачи задач.');
      const taskHandoffs = [];
      for (const [index, task] of tasks.entries()) {
        const choices = eligibleAgents.map((agent, agentIndex) =>
          (agentIndex + 1) + '. ' + (agent.display_name || agent.email) +
          (agent.id === task.assignedTo ? ' (текущий исполнитель)' : '') +
          (agent.id === targetAgentId ? ' (новый ответственный по лиду)' : '')
        );
        const currentIndex = Math.max(0, eligibleAgents.findIndex(agent => agent.id === task.assignedTo));
        const answer = window.prompt(
          'Выбери исполнителя задачи ' + (index + 1) + ' из ' + tasks.length +
          ': ' + (task.title || task.description || task.taskId) +
          '\nТекущий исполнитель: ' + (eligibleAgents.find(agent => agent.id === task.assignedTo)?.display_name || 'неизвестен') +
          '\n' + choices.join('\n') +
          '\nВведи номер нового исполнителя. Можно оставить текущего.',
          String(currentIndex + 1)
        );
        if (answer === null) { resetSelection(); return; }
        const choiceIndex = Number(answer) - 1;
        if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex >= eligibleAgents.length) {
          throw new Error('Для каждой задачи необходимо выбрать одного активного агента из списка.');
        }
        taskHandoffs.push({
          taskId: task.taskId,
          expectedAssigneeId: task.assignedTo,
          expectedVersion: task.taskVersion,
          newAssigneeId: eligibleAgents[choiceIndex].id
        });
      }
      if (!window.confirm('Переназначить лид? Исполнитель каждой открытой задачи выбран отдельно.')) { resetSelection(); return; }
      await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/assignment', {
        method: 'POST',
        body: {
          targetAgentId,
          expectedCurrentAssigneeId: currentAgentId,
          expectedLeadVersion: preview.item.leadVersion,
          requestId: crypto.randomUUID(),
          reason: reason.trim(),
          taskHandoffs
        }
      });
      toast('Лид переназначен. Исполнители открытых задач сохранены или изменены согласно выбору.');
      await loadCrmWorkspace();
    } catch (error) {
      toast(error.message, 'error');
      resetSelection();
    }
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
document.addEventListener('input', async event => {
  const pickerSearch=event.target.closest('[data-property-picker-search]');
  if(pickerSearch){const key=pickerSearch.dataset.propertyPickerSearch;loadPropertyPicker(key,{query:pickerSearch.value});return;}
  if (event.target.id !== 'crmContactSearch') return;
  const query = event.target.value.trim();
  const results = document.getElementById('crmContactResults');
  if (!results) return;
  if (query.length < 2) { results.innerHTML = ''; return; }
  results.textContent = 'Поиск…';
  try {
    const response = await crmRequest('/api/crm/contacts?q=' + encodeURIComponent(query) + '&limit=20');
    if (!document.getElementById('crmContactResults')) return;
    results.innerHTML = response.items.map(contact =>
      '<button type="button" class="crm-contact-option" role="option" data-crm-contact-pick="' + esc(contact.id) +
      '" data-name="' + esc(contact.name || '') + '" data-phone="' + esc(contact.phone || '') +
      '" data-email="' + esc(contact.email || '') + '"><strong>' + esc(contact.name || 'Без имени') +
      '</strong><span>' + esc([contact.phone, contact.email].filter(Boolean).join(' · ')) + '</span></button>'
    ).join('') || '<p class="crm-hint">Совпадений не найдено.</p>';
  } catch (error) {
    results.textContent = error.message;
  }
});
document.addEventListener('click', event => {
  const option = event.target.closest('[data-crm-contact-pick]');
  const clear = event.target.closest('[data-crm-contact-clear]');
  const form = document.getElementById('crmCreateLeadForm');
  if (!form) return;
  if (option) {
    form.querySelector('[name="contactId"]').value = option.dataset.crmContactPick;
    for (const field of ['name', 'phone', 'email']) {
      const input = form.querySelector('[name="' + field + '"]');
      input.value = option.dataset[field] || '';
      input.readOnly = true;
      if (field === 'name') input.required = false;
    }
    const selected = document.getElementById('crmSelectedContact');
    selected.hidden = false;
    selected.textContent = 'Выбран контакт: ' + (option.dataset.name || '') + ' · ';
    selected.innerHTML = esc(selected.textContent) + '<button type="button" class="text-button" data-crm-contact-clear>Изменить</button>';
    document.getElementById('crmContactResults').innerHTML = '';
    document.getElementById('crmContactSearch').value = '';
  }
  if (clear) {
    form.querySelector('[name="contactId"]').value = '';
    for (const field of ['name', 'phone', 'email']) {
      const input = form.querySelector('[name="' + field + '"]');
      input.readOnly = false;
      input.required = field === 'name';
      input.value = '';
    }
    document.getElementById('crmSelectedContact').hidden = true;
    document.getElementById('crmContactSearch').focus();
  }
});
document.addEventListener('change',event=>{const monthInput=event.target.closest('[data-kpi-month]');if(monthInput&&/^\d{4}-\d{2}$/.test(monthInput.value)){crmState.kpi.periodMonth=monthInput.value+'-01';loadCrmKpi();}});
document.addEventListener('submit', async event => {
 const feedbackForm=event.target.closest('form[data-showing-feedback]');
 if(feedbackForm){
  event.preventDefault();
  const data=new FormData(feedbackForm),button=feedbackForm.querySelector('button[type="submit"]'),errorNode=feedbackForm.querySelector('[data-showing-feedback-error]');
  const calendar=crmState.calendar,eventId=feedbackForm.dataset.eventId,leadId=feedbackForm.dataset.leadId;
  const hasEventSummary=calendar.feedbackRecordedEventIds.includes(eventId);
  const dueAt=hasEventSummary?null:new Date(data.get('dueAt'));
  if(!hasEventSummary&&Number.isNaN(dueAt.getTime())){errorNode.textContent='Укажите корректный срок следующего действия.';return;}
  button.disabled=true;errorNode.textContent='';
  try{
   if(!hasEventSummary){
    await crmRequest('/api/crm/leads/'+encodeURIComponent(leadId)+'/interactions',{method:'POST',body:{idempotencyKey:feedbackForm.dataset.requestId||(feedbackForm.dataset.requestId=crypto.randomUUID()),calendarEventId:eventId,channel:'meeting',direction:String(data.get('direction')||'internal'),occurredAt:feedbackForm.dataset.occurredAt||(feedbackForm.dataset.occurredAt=new Date().toISOString()),outcome:String(data.get('outcome')||''),notes:String(data.get('notes')||''),nextTask:{title:String(data.get('taskTitle')||'').trim(),dueAt:dueAt.toISOString(),priority:'normal'}}});
    calendar.feedbackRecordedEventIds=[...new Set([...calendar.feedbackRecordedEventIds,eventId])];
   }
   const rows=[...feedbackForm.querySelectorAll('[data-property-feedback]')];
   for(const row of rows){
    const propertyId=row.dataset.propertyId,reaction=String(row.querySelector('[name="propertyReaction"]')?.value||''),notes=String(row.querySelector('[name="propertyNotes"]')?.value||''),correctionReason=String(row.querySelector('[name="correctionReason"]')?.value||'').trim();
    if(row.dataset.initialReaction&&reaction===row.dataset.initialReaction&&notes===row.dataset.initialNotes&&!correctionReason)continue;
    if(row.dataset.initialReaction&&!correctionReason)throw new Error('Для исправления реакции по объекту укажите причину.');
    const requestId=row.dataset.requestId||(row.dataset.requestId=crypto.randomUUID());
    await crmRequest('/api/crm/leads/'+encodeURIComponent(leadId)+'/calendar-events/'+encodeURIComponent(eventId)+'/properties/'+encodeURIComponent(propertyId)+'/feedback',{method:'POST',body:{idempotencyKey:requestId,reaction,notes,...(row.querySelector('[name="correctionReason"]')?{correctionReason}:{})}});
   }
   calendar.feedbackEventId=null;calendar.feedbackRequestId=null;calendar.feedbackOccurredAt=null;calendar.feedbackProperties=[];calendar.feedbackPropertyRequestIds={};
   toast('Реакции по объектам сохранены.');await loadCrmCalendar();
  }catch(error){errorNode.textContent=error.message;button.disabled=false;}
  return;
 }
 const calendarForm=event.target.closest('form[data-crm-calendar-create]');
 if(calendarForm){
  event.preventDefault();const d=new FormData(calendarForm);
  const startsRaw=String(d.get('startsAt')||''),endsRaw=String(d.get('endsAt')||'');
  const startsDate=new Date(startsRaw),endsDate=new Date(endsRaw);
  if(Number.isNaN(startsDate.getTime())||Number.isNaN(endsDate.getTime())||endsDate<=startsDate){toast('Проверьте время начала и окончания.','error');return;}
  const startsAt=startsDate.toISOString(),endsAt=endsDate.toISOString();
  const attendeeIds=[...calendarForm.querySelector('[name="attendeeIds"]').selectedOptions].map(option=>option.value);
  const eventPurpose=String(d.get('eventPurpose')||'meeting');
  const propertyIds=[...new Set(new FormData(calendarForm).getAll('propertyIds').filter(Boolean))];
  if(eventPurpose==='showing'&&!propertyIds.length){toast('Для показа выберите хотя бы одну конкретную квартиру или лот. Рекомендуем добавить альтернативы из нескольких ЖК.','error');calendarForm.querySelector('[data-property-picker-search="calendar"]')?.focus();return;}
  const button=calendarForm.querySelector('button[type="submit"]');if(button)button.disabled=true;
  try{
   const command={leadId:String(d.get('leadId')||''),title:String(d.get('title')||'').trim(),description:String(d.get('description')||''),location:String(d.get('location')||''),startsAt,endsAt,attendeeIds,propertyIds:eventPurpose==='showing'?propertyIds:[],eventPurpose,...(String(d.get('responsibleAgentId')||'').trim()?{responsibleAgentId:String(d.get('responsibleAgentId')).trim()}: {})};
   await crmRequest('/api/crm/calendar/events',{method:'POST',body:{...command,requestId:await crmCommandRequestId(calendarForm,command,'calendar-create')}});
   crmClearCommandRequestId(calendarForm);
   toast('Встреча добавлена в календарь.');crmState.propertyPickers.calendar.selected=[];crmState.propertyPickers.calendar.query='';crmState.propertyPickers.calendar.items=[];crmState.propertyPickers.calendar.offset=0;crmState.propertyPickers.calendar.total=0;calendarForm.reset();await loadCrmCalendar();
  }catch(error){toast(error.message,'error');}
  finally{if(button)button.disabled=false;}
  return;
 }

 const engineForm=event.target.closest('form[data-workflow-engine-create]');
 if(engineForm){
  event.preventDefault();const d=new FormData(engineForm),s=crmState.workflowAutomation;s.saving=true;s.error='';
  const button=engineForm.querySelector('button[type="submit"]');if(button)button.disabled=true;
  try{
   await crmRequest('/api/crm/automation/workflows',{method:'POST',body:{name:String(d.get('name')||'').trim(),triggerEventType:d.get('triggerEventType'),actionType:d.get('actionType'),notificationTitle:String(d.get('notificationTitle')||'').trim(),notificationMessage:String(d.get('notificationMessage')||'').trim(),enabled:d.get('enabled')==='on',conditions:{...(String(d.get('conditionSource')||'').trim()?{source:String(d.get('conditionSource')).trim()}:{}),...(String(d.get('conditionChannel')||'').trim()?{channel:String(d.get('conditionChannel')).trim()}:{}),...(String(d.get('conditionStatus')||'').trim()?{status:String(d.get('conditionStatus')).trim()}:{}),...(String(d.get('conditionAge')||'').trim()?{minEventAgeMinutes:Number(d.get('conditionAge'))}:{})},requestId:engineForm.dataset.idempotencyKey||(engineForm.dataset.idempotencyKey=crypto.randomUUID())}});
   toast('Сценарий создан');await loadCrmWorkflowAutomation();
  }catch(e){s.error=e.message;s.saving=false;if(button)button.disabled=false;toast(e.message,'error');}return;
 }
 const workflowForm=event.target.closest('form[data-workflow-policy]');
 if(workflowForm){
  event.preventDefault();const d=new FormData(workflowForm),s=crmState.workflowAutomation;
  s.saving=true;s.error='';const submit=workflowForm.querySelector('button[type="submit"]');if(submit)submit.disabled=true;
  try{
   await crmRequest('/api/crm/automation/policies',{method:'PUT',body:{policyKey:workflowForm.dataset.workflowPolicy,enabled:d.get('enabled')==='on',thresholdMinutes:Number(d.get('thresholdMinutes')),requestId:crypto.randomUUID()}});
   toast('Правило SLA сохранено');await loadCrmWorkflowAutomation();
  }catch(e){s.error=e.message;s.saving=false;if(submit)submit.disabled=false;renderCrmWorkspace();toast(e.message,'error');}
  return;
 }
 const kpiForm=event.target.closest('#crmKpiPlanForm');
 if(kpiForm){event.preventDefault();const d=new FormData(kpiForm),s=crmState.kpi;const targets=['leads_received','first_responses','average_first_response_hours','meetings_logged','bookings','completed_deals','completed_tasks'].map(metric=>({metric,target:d.get('target_'+metric)})).filter(item=>item.target!==null&&String(item.target).trim()!=='').map(item=>({metric:item.metric,target:Number(item.target)}));if(!targets.length){s.error='Укажите хотя бы одну цель.';renderCrmWorkspace();return;}s.idempotencyKey=s.idempotencyKey||crypto.randomUUID();s.saving=true;const submitButton=kpiForm.querySelector('button[type="submit"]');if(submitButton)submitButton.disabled=true;try{await crmRequest('/api/crm/kpi/plans',{method:'POST',body:{agentId:d.get('agentId'),periodMonth:s.periodMonth,targets,idempotencyKey:s.idempotencyKey}});s.idempotencyKey=null;toast('План сохранён. Создана новая версия.');await loadCrmKpi();}catch(e){s.error=e.message;s.saving=false;if(submitButton)submitButton.disabled=false;toast(e.message,'error');}return;}

  const accountForm=event.target.closest('[data-finance-account-form]');
  if(accountForm){
    event.preventDefault();const data=Object.fromEntries(new FormData(accountForm).entries());
    data.idempotencyKey=accountForm.dataset.idempotencyKey||(accountForm.dataset.idempotencyKey=crypto.randomUUID());
    if(!beginCrmFinanceWrite(accountForm))return;
    try{await crmRequest('/api/crm/finance/accounts',{method:'POST',body:data});delete accountForm.dataset.idempotencyKey;toast('Счёт открыт. Начальный остаток зафиксирован.');await refreshCrmFinanceAfterMutation();}
    catch(error){toast(error.message,'error');}finally{endCrmFinanceWrite(accountForm);}return;
  }
  const transferForm=event.target.closest('[data-finance-transfer-form]');
  if(transferForm){
    event.preventDefault();const data=Object.fromEntries(new FormData(transferForm).entries());
    if(data.sourceAccountRef===data.destinationAccountRef){toast('Выберите два разных счёта.','error');return;}
    data.idempotencyKey=transferForm.dataset.idempotencyKey||(transferForm.dataset.idempotencyKey=crypto.randomUUID());
    if(!beginCrmFinanceWrite(transferForm))return;
    try{await crmRequest('/api/crm/finance/transfers',{method:'POST',body:data});delete transferForm.dataset.idempotencyKey;toast('Перевод зарегистрирован двумя связанными движениями.');await refreshCrmFinanceAfterMutation();}
    catch(error){toast(error.message,'error');}finally{endCrmFinanceWrite(transferForm);}return;
  }
  const commissionForm=event.target.closest('[data-finance-commission-form]');
  if(commissionForm){
    event.preventDefault();const data=Object.fromEntries(new FormData(commissionForm).entries());
    data.expectedCommission=String(data.expectedCommission);data.expectedCommissionConfirmed=commissionForm.querySelector('[name="expectedCommissionConfirmed"]').checked;
    data.evidenceRefs=data.evidenceRef?[data.evidenceRef]:[];delete data.evidenceRef;
    for(const key of ['partnerRef','partnerTermsVersionRef','dduDate','actDate'])if(!data[key])data[key]=null;
    data.idempotencyKey=commissionForm.dataset.idempotencyKey||(commissionForm.dataset.idempotencyKey=crypto.randomUUID());const button=commissionForm.querySelector('button[type="submit"]');if(!beginCrmFinanceWrite(commissionForm))return;
    try{await crmRequest('/api/crm/finance/commission-bases',{method:'POST',body:data});toast('Основание комиссии записано.');await refreshCrmFinanceAfterMutation();}
    catch(error){toast(error.message,'error');}finally{endCrmFinanceWrite(commissionForm);}return;
  }
  const receiptForm=event.target.closest('[data-finance-receipt-form]');
  if(receiptForm){
    event.preventDefault();const data=Object.fromEntries(new FormData(receiptForm).entries());data.idempotencyKey=receiptForm.dataset.idempotencyKey||(receiptForm.dataset.idempotencyKey=crypto.randomUUID());
    const button=receiptForm.querySelector('button[type="submit"]');if(!beginCrmFinanceWrite(receiptForm))return;
    try{await crmRequest('/api/crm/finance/movements',{method:'POST',body:data});toast('Поступление записано как несверенное.');await refreshCrmFinanceAfterMutation();}
    catch(error){toast(error.message,'error');}finally{endCrmFinanceWrite(receiptForm);}return;
  }

  const reconcileForm=event.target.closest('[data-finance-reconcile-form]');
  if(reconcileForm){
    event.preventDefault();const data=Object.fromEntries(new FormData(reconcileForm).entries());
    data.movementId=reconcileForm.dataset.movementId;
    data.requestId=reconcileForm.dataset.requestId||(reconcileForm.dataset.requestId=crypto.randomUUID());
    const button=reconcileForm.querySelector('button[type="submit"]');if(!beginCrmFinanceWrite(reconcileForm))return;
    try{await crmRequest('/api/crm/finance/movements/reconcile',{method:'POST',body:data});toast('Операция сверена.');await refreshCrmFinanceAfterMutation();}
    catch(error){toast(error.message,'error');}finally{endCrmFinanceWrite(reconcileForm);}return;
  }
  const allocationForm=event.target.closest('[data-finance-agent-allocation-form]');
  if(allocationForm){
    event.preventDefault();const data=Object.fromEntries(new FormData(allocationForm).entries());
    data.idempotencyKey=allocationForm.dataset.idempotencyKey||(allocationForm.dataset.idempotencyKey=crypto.randomUUID());
    const button=allocationForm.querySelector('button[type="submit"]');if(!beginCrmFinanceWrite(allocationForm))return;
    try{await crmRequest('/api/crm/finance/agent-compensation/allocations',{method:'POST',body:data});toast('Доля агента зафиксирована.');await refreshCrmFinanceAfterMutation();}
    catch(error){toast(error.message,'error');}finally{endCrmFinanceWrite(allocationForm);}return;
  }
  const payoutForm=event.target.closest('[data-finance-agent-payout-form]');
  if(payoutForm){
    event.preventDefault();const data=Object.fromEntries(new FormData(payoutForm).entries());
    data.dealId=payoutForm.dataset.dealId;data.agentId=payoutForm.dataset.agentId;data.currency=payoutForm.dataset.currency;
    data.compensationMonth=data.compensationMonth.slice(0,7)+'-01';
    for(const key of ['counterpartyRef','purpose'])if(!data[key])data[key]=null;
    data.idempotencyKey=payoutForm.dataset.idempotencyKey||(payoutForm.dataset.idempotencyKey=crypto.randomUUID());
    const button=payoutForm.querySelector('button[type="submit"]');if(!beginCrmFinanceWrite(payoutForm))return;
    try{await crmRequest('/api/crm/finance/agent-compensation/payouts',{method:'POST',body:data});toast('Выплата агенту записана как несверенная.');await refreshCrmFinanceAfterMutation();}
    catch(error){toast(error.message,'error');}finally{endCrmFinanceWrite(payoutForm);}return;
  }
  const evidenceAddForm=event.target.closest('[data-finance-evidence-add-form]');
  if(evidenceAddForm){
    event.preventDefault();
    if(crmState.user?.role!=='manager'){toast('Действие доступно только руководителю.','error');return;}
    const data=Object.fromEntries(new FormData(evidenceAddForm).entries());
    const dealId=crmState.finance.selectedDealFinanceId;
    data.commissionBasisId=evidenceAddForm.dataset.basisId;
    data.idempotencyKey=evidenceAddForm.dataset.idempotencyKey||(evidenceAddForm.dataset.idempotencyKey=crypto.randomUUID());
    data.requestId=evidenceAddForm.dataset.requestId||(evidenceAddForm.dataset.requestId=crypto.randomUUID());
    const button=evidenceAddForm.querySelector('button[type="submit"]');if(!beginCrmFinanceWrite(evidenceAddForm))return;
    try{
      await crmRequest('/api/crm/finance/commission-basis-evidence/add',{method:'POST',body:data});
      toast('Новое доказательство добавлено. Предыдущая история сохранена.');
      await refreshCrmFinanceAfterMutation({dealId});
    }catch(error){toast(error.message,'error');}
    finally{endCrmFinanceWrite(evidenceAddForm);}return;
  }
  const evidenceRevokeForm=event.target.closest('[data-finance-evidence-revoke-form]');
  if(evidenceRevokeForm){
    event.preventDefault();
    if(crmState.user?.role!=='manager'){toast('Действие доступно только руководителю.','error');return;}
    const data=Object.fromEntries(new FormData(evidenceRevokeForm).entries());
    const dealId=crmState.finance.selectedDealFinanceId;
    data.commissionBasisId=evidenceRevokeForm.dataset.basisId;data.attachmentId=evidenceRevokeForm.dataset.attachmentId;
    data.idempotencyKey=evidenceRevokeForm.dataset.idempotencyKey||(evidenceRevokeForm.dataset.idempotencyKey=crypto.randomUUID());
    data.requestId=evidenceRevokeForm.dataset.requestId||(evidenceRevokeForm.dataset.requestId=crypto.randomUUID());
    const button=evidenceRevokeForm.querySelector('button[type="submit"]');if(!beginCrmFinanceWrite(evidenceRevokeForm))return;
    try{
      await crmRequest('/api/crm/finance/commission-basis-evidence/revoke',{method:'POST',body:data});
      toast('Отзыв доказательства зафиксирован. История сохранена.');
      await refreshCrmFinanceAfterMutation({dealId});
    }catch(error){toast(error.message,'error');}
    finally{endCrmFinanceWrite(evidenceRevokeForm);}return;
  }
  const expenseForm=event.target.closest('[data-finance-expense-form]');
  if(expenseForm){
    event.preventDefault();const data=Object.fromEntries(new FormData(expenseForm).entries());
    for(const key of ['dealId','plannedDate','incurredDate','dueDate','counterpartyRef','description','evidenceRef'])if(!data[key])data[key]=null;
    data.idempotencyKey=expenseForm.dataset.idempotencyKey||(expenseForm.dataset.idempotencyKey=crypto.randomUUID());
    const button=expenseForm.querySelector('button[type="submit"]');if(!beginCrmFinanceWrite(expenseForm))return;
    try{await crmRequest('/api/crm/finance/expenses',{method:'POST',body:data});toast('Расход сохранён.');await refreshCrmFinanceAfterMutation();}
    catch(error){toast(error.message,'error');}finally{endCrmFinanceWrite(expenseForm);}return;
  }
  const expensePaymentForm=event.target.closest('[data-finance-expense-payment-form]');
  if(expensePaymentForm){
    event.preventDefault();const data=Object.fromEntries(new FormData(expensePaymentForm).entries());
    data.currency=expensePaymentForm.dataset.currency;
    for(const key of ['counterpartyRef','accountRef','purpose'])if(!data[key])data[key]=null;
    data.idempotencyKey=expensePaymentForm.dataset.idempotencyKey||(expensePaymentForm.dataset.idempotencyKey=crypto.randomUUID());
    const button=expensePaymentForm.querySelector('button[type="submit"]');if(!beginCrmFinanceWrite(expensePaymentForm))return;
    try{await crmRequest('/api/crm/finance/expenses/'+encodeURIComponent(expensePaymentForm.dataset.expenseId)+'/payments',{method:'POST',body:data});toast('Оплата расхода записана как несверенная.');await refreshCrmFinanceAfterMutation();}
    catch(error){toast(error.message,'error');}finally{endCrmFinanceWrite(expensePaymentForm);}return;
  }
  const campaignForm=event.target.closest('[data-marketing-campaign-form]');
  if(campaignForm){
    event.preventDefault();
    const data=Object.fromEntries(new FormData(campaignForm).entries());
    data.idempotencyKey=crypto.randomUUID();
    const button=campaignForm.querySelector('button[type="submit"]');
    const state=crmState.marketingAnalytics;state.saving=true;button.disabled=true;
    try{
      await crmRequest('/api/crm/marketing/campaigns',{method:'POST',body:data});
      toast('Кампания создана.');campaignForm.reset();await loadCrmMarketingAnalytics();
    }catch(error){toast(error.message,'error');}
    finally{state.saving=false;if(button.isConnected)button.disabled=false;renderCrmWorkspace();}
    return;
  }
  const utmMappingForm=event.target.closest('[data-marketing-utm-mapping-form]');
  if(utmMappingForm){
    event.preventDefault();
    const data=Object.fromEntries(new FormData(utmMappingForm).entries());
    data.idempotencyKey=crypto.randomUUID();
    const button=utmMappingForm.querySelector('button[type="submit"]');
    const state=crmState.marketingAnalytics;state.saving=true;button.disabled=true;
    try{
      await crmRequest('/api/crm/marketing/campaigns/utm-mappings',{method:'POST',body:data});
      toast('UTM-связка подтверждена.');utmMappingForm.reset();await loadCrmMarketingAnalytics();
    }catch(error){toast(error.message,'error');}
    finally{state.saving=false;if(button.isConnected)button.disabled=false;renderCrmWorkspace();}
    return;
  }
  const spendForm=event.target.closest('[data-marketing-spend-form]');
  if(spendForm){
    event.preventDefault();const data=Object.fromEntries(new FormData(spendForm).entries());data.amount=Number(data.amount);
    const button=spendForm.querySelector('button[type="submit"]');button.disabled=true;
    try{await crmRequest('/api/crm/marketing/spend',{method:'POST',body:data});toast('Рекламный расход записан.');spendForm.reset();await loadCrmMarketingSpend();}
    catch(error){toast(error.message,'error');}
    finally{if(button.isConnected)button.disabled=false;}return;
  }
  const requirementForm=event.target.closest('[data-buyer-requirement-save]');
  if(requirementForm){
    event.preventDefault();const leadId=requirementForm.dataset.leadId,data=Object.fromEntries(new FormData(requirementForm).entries());
    for(const key of ['budgetMin','budgetMax','roomsMin','roomsMax','areaMinSqm','areaMaxSqm'])data[key]=data[key]===''?null:Number(data[key]);
    data.districts=data.districts?data.districts.split(',').map(x=>x.trim()).filter(Boolean):[];
    data.paymentMethods=data.paymentMethods?data.paymentMethods.split(',').map(x=>x.trim()).filter(Boolean):[];
    data.mortgagePreferred=data.mortgagePreferred===''?null:data.mortgagePreferred==='true';
    data.propertyTypeExplicit=data.propertyTypeExplicit==='true';
    data.criterionImportance={};
    for(const key of ['city','districts','budget','rooms','area','propertyType','paymentMethods','mortgagePreferred','desiredMoveIn']){const field='importance.'+key;if(data[field])data.criterionImportance[key]=data[field];delete data[field];}
    const button=requirementForm.querySelector('button[type="submit"]');button.disabled=true;
    try{await crmRequest('/api/crm/leads/'+encodeURIComponent(leadId)+'/buyer-matching',{method:'PUT',body:{...data,requestId:crypto.randomUUID()}});toast('Потребность покупателя сохранена.');crmState.buyerMatching.leadId=null;await loadBuyerMatching();}
    catch(error){toast(error.message,'error');button.disabled=false;}return;
  }
  const addShortlistForm=event.target.closest('[data-shortlist-add]');
  if(addShortlistForm){
    event.preventDefault();const leadId=addShortlistForm.dataset.leadId,data=Object.fromEntries(new FormData(addShortlistForm).entries());
    if(!data.propertyId){toast('Сначала найдите и выберите объект.','error');return;}
    try{await crmRequest('/api/crm/leads/'+encodeURIComponent(leadId)+'/shortlist',{method:'POST',body:{...data,requestId:crypto.randomUUID()}});toast('Объект добавлен в подборку.');crmState.buyerMatching.leadId=null;await loadBuyerMatching();}
    catch(error){toast(error.message,'error');}return;
  }
  const updateShortlistForm=event.target.closest('[data-shortlist-update]');
  if(updateShortlistForm){
    event.preventDefault();const leadId=updateShortlistForm.dataset.leadId,itemId=updateShortlistForm.dataset.itemId,data=Object.fromEntries(new FormData(updateShortlistForm).entries());
    try{await crmRequest('/api/crm/leads/'+encodeURIComponent(leadId)+'/shortlist/'+encodeURIComponent(itemId),{method:'PATCH',body:{...data,requestId:crypto.randomUUID()}});toast('Подборка обновлена.');crmState.buyerMatching.leadId=null;await loadBuyerMatching();}
    catch(error){toast(error.message,'error');}return;
  }
  const catalogUpdateForm=event.target.closest('[data-catalog-update]');
  if(catalogUpdateForm){
    event.preventDefault();
    const kind=catalogUpdateForm.dataset.catalogUpdate,id=catalogUpdateForm.dataset.recordId,data=Object.fromEntries(new FormData(catalogUpdateForm).entries());
    for(const key of ['rooms','areaSqm','floor','floorsTotal','price'])if(key in data)data[key]=data[key]===''?null:Number(data[key]);
    const button=catalogUpdateForm.querySelector('button[type="submit"]');button.disabled=true;
    try{
      await crmRequest('/api/crm/catalog/'+encodeURIComponent(kind)+'/'+encodeURIComponent(id),{method:'PATCH',body:{...data,requestId:crypto.randomUUID()}});
      toast('Изменения сохранены.');
      await loadRealEstateCatalog(kind);
    }catch(error){toast(error.message,'error');button.disabled=false;}
    return;
  }
  const catalogForm=event.target.closest('[data-catalog-create]');
  if(catalogForm){
    event.preventDefault();
    const kind=catalogForm.dataset.catalogCreate,data=Object.fromEntries(new FormData(catalogForm).entries());
    for(const key of ['rooms','areaSqm','floor','floorsTotal','price'])if(key in data)data[key]=data[key]===''?null:Number(data[key]);
    const button=catalogForm.querySelector('button[type="submit"]');button.disabled=true;
    try{
      await crmRequest('/api/crm/catalog/'+encodeURIComponent(kind),{method:'POST',body:{...data,requestId:crypto.randomUUID()}});
      toast(kind==='developers'?'Застройщик добавлен.':kind==='projects'?'Жилой комплекс добавлен.':'Объект добавлен.');
      await loadRealEstateCatalog(kind);
    }catch(error){toast(error.message,'error');button.disabled=false;}
    return;
  }
  const standardForm = event.target.closest('[data-record-standard-save]');
  if (standardForm) {
    event.preventDefault();
    const key = standardForm.dataset.recordStandardSave, id = standardForm.dataset.recordId;
    const body = Object.fromEntries(new FormData(standardForm).entries());
    if (key === 'tasks') { body.dueAt = body.dueAt ? new Date(body.dueAt).toISOString() : null; }
    try {
      await crmRequest('/api/crm/records/' + key + '/' + encodeURIComponent(id) + '/details',{method:'PATCH',body});
      toast('Изменения сохранены.');
      await loadCrmObjectRecord(key,id);
    } catch(error) { toast(error.message,'error'); }
    return;
  }
  const interactionForm = event.target.closest('[data-record-create-interaction]');
  if (interactionForm) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(interactionForm).entries());
    const leadId = data.leadId;
    const body = {
      idempotencyKey: interactionForm.dataset.idempotencyKey || (interactionForm.dataset.idempotencyKey = crypto.randomUUID()),
      channel: data.channel,
      direction: data.direction,
      occurredAt: new Date(data.occurredAt).toISOString(),
      outcome: data.outcome,
      notes: data.notes,
      nextTask: {
        title: data.taskTitle,
        description: data.taskDescription,
        dueAt: new Date(data.dueAt).toISOString(),
        priority: data.priority
      }
    };
    try {
      await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/interactions',{method:'POST',body});
      toast('Взаимодействие и следующая задача сохранены.');
      delete interactionForm.dataset.idempotencyKey;
      await loadCrmObjectRecords('interactions');
    } catch(error) { toast(error.message,'error'); }
    return;
  }
  const attachmentUploadForm = event.target.closest('[data-deal-attachment-upload]');
  if(attachmentUploadForm){
    event.preventDefault();
    const file=attachmentUploadForm.querySelector('input[type="file"]')?.files?.[0];
    if(!file){toast('Выберите файл для загрузки','error');return;}
    if(file.size<1||file.size>50*1024*1024){toast('Размер файла должен быть не более 50 МБ','error');return;}
    const extension=(file.name.split('.').pop()||'').toLowerCase();
    const mediaTypes={pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',txt:'text/plain'};
    const mediaType=mediaTypes[extension];
    if(!mediaType){toast('Формат файла не поддерживается','error');return;}
    const attachmentState=crmState.recordAttachments;
    const targetDealId=attachmentUploadForm.dataset.dealId;
    let createdAttachmentId=null;
    attachmentState.uploading=true;attachmentState.error='';renderCrmWorkspace();
    const button=attachmentUploadForm.querySelector('button[type="submit"]');
    if(button)button.disabled=true;
    try{
      const intent=await crmRequest('/api/crm/attachments/upload-intents',{method:'POST',body:{
        parentType:'deal',parentId:targetDealId,filename:file.name,mediaType,byteSize:file.size,
        idempotencyKey:attachmentUploadForm.dataset.idempotencyKey||(attachmentUploadForm.dataset.idempotencyKey=crypto.randomUUID())
      }});
      const uploadUrl=intent.upload?.url;
      const attachmentId=intent.attachment?.id;
      createdAttachmentId=attachmentId;
      if(!uploadUrl||!attachmentId)throw new Error('upload_intent_incomplete');
      const uploadResponse=await fetch(uploadUrl,{method:'PUT',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',headers:{'content-type':mediaType},body:file});
      if(!uploadResponse.ok)throw new Error('object_storage_upload_failed');
      const completed=await crmRequest('/api/crm/attachments/'+encodeURIComponent(attachmentId)+'/complete',{method:'POST',body:{}});
      delete attachmentUploadForm.dataset.idempotencyKey;
      await loadCrmRecordAttachments(targetDealId,{render:false});
      toast(completed.item?.state==='available'?'Файл проверен и отправлен руководителю':completed.item?.state==='rejected'?'Файл отклонён проверкой':'Файл загружен и ожидает проверки');
    }catch(error){
      attachmentState.error=error.message;
      if(createdAttachmentId)await loadCrmRecordAttachments(targetDealId,{render:false});
      toast('Не удалось загрузить документ: '+error.message,'error');
    }finally{
      attachmentState.uploading=false;
      renderCrmWorkspace();
    }
    return;
  }
  const lifecycleForm = event.target.closest('[data-deal-lifecycle-form]');
  if (lifecycleForm) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(lifecycleForm).entries());
    const body = {
      idempotencyKey: lifecycleForm.dataset.idempotencyKey || (lifecycleForm.dataset.idempotencyKey = crypto.randomUUID()),
      toStatus: data.toStatus,
      note: data.note,
      ...(data.toStatus==='contract_signed'?{...(data.evidenceAttachmentId?{evidenceAttachmentId:data.evidenceAttachmentId}:{}),signedAt:new Date(data.signedAt).toISOString()}:{})
    };
    const button = lifecycleForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await crmRequest('/api/crm/deals/' + encodeURIComponent(lifecycleForm.dataset.dealId) + '/lifecycle',{method:'POST',body});
      toast('Этап сделки обновлён.');
      await loadCrmObjectRecord('deals',lifecycleForm.dataset.dealId,{forceWidgetSources:['lifecycle']});
    } catch(error) { toast(error.message,'error'); button.disabled=false; }
    return;
  }
  const dealForm = event.target.closest('[data-record-create-deal]');
  if (dealForm) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(dealForm).entries());
    const selectedLead = dealForm.querySelector('[name="leadId"] option:checked');
    if(data.propertyId&&!crmState.propertyPickers.booking.selected.some(item=>item.id===data.propertyId)){toast('Выбранный объект не найден в актуальном списке. Повторите поиск.','error');return;}
    const body = {
      idempotencyKey: dealForm.dataset.idempotencyKey || (dealForm.dataset.idempotencyKey = crypto.randomUUID()),
      bookingAgentId: selectedLead?.dataset.bookingAgent,
      bookedAt: new Date(data.bookedAt).toISOString(),
      projectRef: data.projectRef,
      propertyRef: data.propertyRef,
      propertyId: data.propertyId || null,
      projectId: crmState.propertyPickers.booking.selected[0]?.project_id || null
    };
    try {
      await crmRequest('/api/crm/leads/' + encodeURIComponent(data.leadId) + '/deals',{method:'POST',body});
      crmState.propertyPickers.booking.selected=[];
      toast('Подтверждение застройщика сохранено.');
      delete dealForm.dataset.idempotencyKey;
      await loadCrmObjectRecords('deals');
    } catch(error) { toast(error.message,'error'); }
    return;
  }
  const recordCustomForm = event.target.closest('[data-record-custom-save]');
  if (recordCustomForm) {
    event.preventDefault();
    const button = recordCustomForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const objectKey = recordCustomForm.dataset.recordCustomSave;
      const object = crmState.metadata.objects.find(item => item.key === objectKey);
      const data = new FormData(recordCustomForm), values = {};
      for (const field of (object?.fields || []).filter(item => !item.system && item.settings?.managerVisible !== false)) {
        const raw = data.get(field.key);
        if (raw === null || raw === '') values[field.key] = null;
        else if (['number','currency'].includes(field.type)) values[field.key] = Number(raw);
        else if (field.type === 'boolean') values[field.key] = raw === 'true' ? true : raw === 'false' ? false : null;
        else if (['json','multi_select'].includes(field.type)) values[field.key] = JSON.parse(raw);
        else values[field.key] = raw;
      }
      await crmRequest('/api/crm/metadata/objects/' + encodeURIComponent(objectKey) + '/records/' + encodeURIComponent(recordCustomForm.dataset.recordId) + '/values',{method:'PATCH',body:{values}});
      toast('Пользовательские поля сохранены.');
      await loadCrmObjectRecord(objectKey,recordCustomForm.dataset.recordId);
    } catch(error) { toast(error.message,'error'); }
    finally { if (button.isConnected) button.disabled = false; }
    return;
  }
  const presentationForm = event.target.closest('[data-field-presentation]');
  if (presentationForm) {
    event.preventDefault();
    const data = new FormData(presentationForm), button = presentationForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await crmRequest('/api/crm/metadata/objects/' + encodeURIComponent(presentationForm.dataset.fieldPresentation) + '/fields/' + encodeURIComponent(presentationForm.dataset.fieldKey), {
        method: 'PATCH',
        body: { position: Number(data.get('position')), settings: {
          section: String(data.get('section') || ''),
          required: data.get('required') === 'on',
          agentVisible: data.get('agentVisible') === 'on',
          managerVisible: true
        } }
      });
      toast('Настройки поля сохранены.');
      await loadObjectMetadata();
    } catch(error) { toast(error.message,'error'); }
    finally { if (button.isConnected) button.disabled = false; }
    return;
  }
  const fieldForm = event.target.closest('[data-custom-field-add]');
  if (fieldForm) {
    event.preventDefault();
    const data = new FormData(fieldForm), button = fieldForm.querySelector('button[type="submit"]'), errorNode = fieldForm.querySelector('[data-form-error]');
    button.disabled = true; errorNode.textContent = '';
    try {
      const type = String(data.get('type')), raw = String(data.get('options') || '').trim();
      const options = ['select','multi_select'].includes(type) ? JSON.parse(raw || '[]') : [];
      await crmRequest('/api/crm/metadata/objects/' + encodeURIComponent(fieldForm.dataset.customFieldAdd) + '/fields', {
        method: 'POST', body: { key: data.get('key'), label: data.get('label'), type, nullable: data.get('nullable') === 'on', options }
      });
      toast('Пользовательское поле создано.');
      await loadObjectMetadata();
    } catch(error) { errorNode.textContent = error.message; }
    finally { if (button.isConnected) button.disabled = false; }
    return;
  }
  const objectLoadForm = event.target.closest('[data-custom-object-load]');
  if (objectLoadForm) {
    event.preventDefault();
    const data = new FormData(objectLoadForm);
    await loadCustomObjectRecord(String(data.get('objectKey')),String(data.get('recordId')).trim());
    return;
  }
  const objectSaveForm = event.target.closest('[data-custom-object-save]');
  if (objectSaveForm) {
    event.preventDefault();
    const button = objectSaveForm.querySelector('button[type="submit"]'); button.disabled = true;
    try {
      const objectKey = objectSaveForm.dataset.customObjectSave;
      const object = crmState.metadata.objects.find(item => item.key === objectKey);
      const data = new FormData(objectSaveForm), values = {};
      for (const field of (object?.fields || []).filter(item => !item.system)) {
        const raw = data.get(field.key);
        if (raw === null || raw === '') values[field.key] = null;
        else if (['number','currency'].includes(field.type)) values[field.key] = Number(raw);
        else if (field.type === 'boolean') values[field.key] = raw === 'true' ? true : raw === 'false' ? false : null;
        else if (['json','multi_select'].includes(field.type)) values[field.key] = JSON.parse(raw);
        else values[field.key] = raw;
      }
      await crmRequest('/api/crm/metadata/objects/' + encodeURIComponent(objectKey) + '/records/' + encodeURIComponent(objectSaveForm.dataset.recordId) + '/values',{method:'PATCH',body:{values}});
      toast('Пользовательские поля сохранены.');
      await loadCustomObjectRecord(objectKey,objectSaveForm.dataset.recordId);
    } catch(error) { toast(error.message,'error'); }
    finally { if (button.isConnected) button.disabled = false; }
    return;
  }
  const valuesForm = event.target.closest('[data-custom-values-save]');
  if (valuesForm) {
    event.preventDefault();
    const button = valuesForm.querySelector('button[type="submit"]'); button.disabled = true;
    try {
      const object = crmState.metadata.objects.find(item => item.key === 'leads'), data = new FormData(valuesForm), values = {};
      for (const field of (object?.fields || []).filter(item => !item.system)) {
        const raw = data.get(field.key);
        if (raw === null || raw === '') values[field.key] = null;
        else if (['number','currency'].includes(field.type)) values[field.key] = Number(raw);
        else if (field.type === 'boolean') values[field.key] = raw === 'true' ? true : raw === 'false' ? false : null;
        else if (['json','multi_select'].includes(field.type)) values[field.key] = JSON.parse(raw);
        else values[field.key] = raw;
      }
      await crmRequest('/api/crm/metadata/objects/leads/records/' + encodeURIComponent(valuesForm.dataset.customValuesSave) + '/values', { method: 'PATCH', body: { values } });
      toast('Дополнительные поля сохранены.');
      await loadCustomLeadValues(); renderCrmWorkspace();
    } catch(error) { toast(error.message, 'error'); }
    finally { if (button.isConnected) button.disabled = false; }
    return;
  }
});
document.addEventListener('submit', async event => {
  const detailsForm = event.target;
  if (detailsForm.id !== 'crmLeadDetailsForm') return;
  event.preventDefault();
  const data = new FormData(detailsForm);
  const button = detailsForm.querySelector('button[type="submit"]');
  const errorNode = document.getElementById('crmLeadDetailsError');
  button.disabled = true;
  errorNode.textContent = '';
  try {
    const requestId = detailsForm.dataset.requestId || (detailsForm.dataset.requestId = crypto.randomUUID());
    await crmRequest('/api/crm/leads/' + encodeURIComponent(detailsForm.dataset.leadId) + '/details', {
      method: 'PATCH',
      body: {
        requestId,
        expectedVersion: Number(data.get('expectedVersion')),
        changes: {
          source: data.get('source'),
          channel: data.get('channel'),
          property: data.get('property'),
          interestType: data.get('interestType'),
          interest: data.get('interest'),
          nextAction: data.get('nextAction')
        }
      }
    });
    delete detailsForm.dataset.requestId;
    crmState.editingLeadDetails = false;
    toast('Данные лида обновлены.');
    await loadCrmWorkspace();
  } catch (error) {
    errorNode.textContent = error.message.includes('stale_lead_version')
      ? 'Карточка уже изменилась. Обновите данные и повторите.'
      : error.message;
  } finally { if (button.isConnected) button.disabled = false; }
});
document.addEventListener('submit', async event => {
  const createForm = event.target;
  if (createForm.id !== 'crmCreateLeadForm') return;
  event.preventDefault();
  const data = new FormData(createForm), button = createForm.querySelector('button[type="submit"]');
  const errorNode = document.getElementById('crmCreateLeadError');
  if (!String(data.get('contactId') || '').trim() &&
      !String(data.get('phone') || '').trim() && !String(data.get('email') || '').trim()) {
    errorNode.textContent = 'Выберите существующий контакт или укажите телефон/email нового контакта.';
    return;
  }
  button.disabled = true; errorNode.textContent = '';
  try {
    const requestId = createForm.dataset.requestId || (createForm.dataset.requestId = crypto.randomUUID());
    const result = await crmRequest('/api/crm/leads', { method: 'POST', body: {
      requestId,
      ...(String(data.get('contactId') || '').trim()
        ? { contactId: data.get('contactId') }
        : { contact: { name: data.get('name'), phone: data.get('phone'), email: data.get('email') } }),
      source: data.get('source'), channel: data.get('channel'), property: data.get('property'),
      interestType: data.get('interestType'), interest: data.get('interest'), status: 'new',
      attribution: Object.fromEntries(['utm_source','utm_medium','utm_campaign','utm_content','utm_term','landing_page','referrer'].map(key=>[key,data.get(key)]).filter(([,value])=>String(value||'').trim()))
    }});
    createForm.reset();
    delete createForm.dataset.requestId;
    createForm.querySelector('[name="contactId"]').value = '';
    for (const field of ['name', 'phone', 'email']) {
      const input = createForm.querySelector('[name="' + field + '"]');
      input.readOnly = false;
      input.required = field === 'name';
    }
    document.getElementById('crmSelectedContact').hidden = true;
    document.getElementById('crmContactResults').innerHTML = '';
    createForm.hidden = true;
    toast(result.item?.duplicate ? 'Запрос уже был обработан.' : 'Лид создан.');
    await loadCrmWorkspace();
  } catch (error) {
    errorNode.textContent = error.message === 'Ошибка CRM: contact_identity_conflict'
      ? 'Телефон или email уже есть в CRM. Создание остановлено: автоматическое объединение запрещено.'
      : error.message;
  } finally { if (button.isConnected) button.disabled = false; }
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'crmInteractionForm') return;
  event.preventDefault();
  const data = new FormData(form), dueAt = new Date(data.get('dueAt'));
  const errorNode = document.getElementById('crmInteractionError'), button = form.querySelector('button[type="submit"]');
  if (Number.isNaN(dueAt.getTime())) { errorNode.textContent = 'Укажите корректный срок следующей задачи.'; return; }
  button.disabled = true; errorNode.textContent = '';
  try {
    const idempotencyKey = form.dataset.idempotencyKey || (form.dataset.idempotencyKey = crypto.randomUUID());
    const occurredAt = form.dataset.occurredAt || (form.dataset.occurredAt = new Date().toISOString());
    await crmRequest('/api/crm/leads/' + encodeURIComponent(form.dataset.leadId) + '/interactions', {
      method: 'POST',
      body: { idempotencyKey, channel: data.get('channel'), direction: data.get('direction'),
        occurredAt, outcome: data.get('outcome'), notes: data.get('notes'),
        nextTask: { title: data.get('taskTitle'), dueAt: dueAt.toISOString(), priority: 'normal' } }
    });
    delete form.dataset.idempotencyKey;
    delete form.dataset.occurredAt;
    toast('Взаимодействие и следующая задача сохранены атомарно.');
    await loadCrmWorkspace();
  } catch (error) { errorNode.textContent = error.message; }
  finally { if (button.isConnected) button.disabled = false; }
});


let crmDraggedObjectColumn='';
document.addEventListener('dragstart',event=>{const header=event.target.closest('[data-crm-object-column-drag]');if(!header)return;crmDraggedObjectColumn=header.dataset.crmObjectColumnDrag;if(event.dataTransfer){event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',crmDraggedObjectColumn);}});
document.addEventListener('dragover',event=>{if(crmDraggedObjectColumn&&event.target.closest('[data-crm-object-column-drag]'))event.preventDefault();});
document.addEventListener('drop',event=>{const target=event.target.closest('[data-crm-object-column-drag]');if(!target||!crmDraggedObjectColumn)return;event.preventDefault();const state=crmState.recordBrowser;if(!CRM_OBJECT_VIEW_FIELDS[state.objectKey]){crmDraggedObjectColumn='';return;}const columns=[...state.columns],from=columns.indexOf(crmDraggedObjectColumn),to=columns.indexOf(target.dataset.crmObjectColumnDrag);crmDraggedObjectColumn='';if(from<0||to<0||from===to)return;columns.splice(to,0,columns.splice(from,1)[0]);state.pinnedColumns=columns.filter(column=>state.pinnedColumns.includes(column));state.columns=[...state.pinnedColumns,...columns.filter(column=>!state.pinnedColumns.includes(column))];clearCrmObjectViewSelection();renderCrmWorkspace();});
document.addEventListener('dragend',()=>{crmDraggedObjectColumn='';});
let crmDraggedTaskCard='';
document.addEventListener('dragstart',event=>{const card=event.target.closest('[data-task-kanban-drag]');if(!card||crmState.user?.role!=='agent')return;crmDraggedTaskCard=card.dataset.taskKanbanDrag;if(event.dataTransfer){event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',crmDraggedTaskCard);}});
document.addEventListener('dragover',event=>{const lane=event.target.closest('[data-task-kanban-drop]');if(crmDraggedTaskCard&&lane&&lane.dataset.taskKanbanDrop!=='open'){event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='move';}});
document.addEventListener('drop',event=>{const lane=event.target.closest('[data-task-kanban-drop]');if(!lane||!crmDraggedTaskCard)return;event.preventDefault();const taskId=crmDraggedTaskCard,status=lane.dataset.taskKanbanDrop;crmDraggedTaskCard='';if(!['completed','cancelled'].includes(status))return;crmRequest('/api/crm/tasks/'+encodeURIComponent(taskId)+'/status',{method:'PATCH',body:{status}}).then(()=>{toast(status==='completed'?'Задача выполнена.':'Задача отменена.');loadCrmObjectRecords('tasks',{preserveView:true});}).catch(error=>toast(error.message,'error'));});
document.addEventListener('dragend',()=>{crmDraggedTaskCard='';});
// Shared saved-view controls for contacts, tasks, and deals.
document.addEventListener('change', event => {
  const state=crmState.recordBrowser, key=state.objectKey, config=CRM_OBJECT_VIEW_FIELDS[key];
  if(!config)return;
  if(event.target.id==='crmObjectSavedViews'){if(event.target.value){applySavedCrmObjectView(event.target.value);writeCrmObjectUrlState();}else{state.selectedViewId='';writeCrmObjectUrlState();loadCrmObjectRecords(key);}}
  if(event.target.matches('[data-crm-object-column]')){
    const column=event.target.dataset.crmObjectColumn;
    const next=event.target.checked?[...state.columns,column]:state.columns.filter(item=>item!==column);
    if(!next.length){event.target.checked=true;toast('Нужна хотя бы одна колонка.','error');return;}
    state.columns=next;state.pinnedColumns=state.pinnedColumns.filter(item=>next.includes(item));state.columns=[...state.pinnedColumns,...state.columns.filter(item=>!state.pinnedColumns.includes(item))];clearCrmObjectViewSelection();renderCrmWorkspace();
  }
  const updateFilterOperators=(fieldId,opId)=>{const field=document.getElementById(fieldId)?.value,descriptor=state.columnCatalog.find(column=>column.key===field);const isRelationPredicate=/^relation:[a-z][a-z0-9_]{1,62}$/.test(field||'');const operators=isRelationPredicate?['has_related','not_related']:(Array.isArray(descriptor?.filterOperators)?descriptor.filterOperators:['contains','eq','empty','not_empty']);const labels={contains:'Содержит',eq:'Равно',empty:'Пусто',not_empty:'Не пусто',has_related:'Есть связанная запись',not_related:'Нет связанной записи'};const select=document.getElementById(opId);if(select){const current=operators.includes(select.value)?select.value:operators[0];select.innerHTML=operators.map(op=>'<option value="'+op+'">'+labels[op]+'</option>').join('');select.value=current;}};
  if(event.target.id==='crmObjectFilterField')updateFilterOperators('crmObjectFilterField','crmObjectFilterOp');
  if(event.target.id==='crmObjectFilterLogic'){state.filterLogic=event.target.value==='or'?'or':'and';clearCrmObjectViewSelection();loadCrmObjectRecords(key,{preserveView:true});}
  if(event.target.id==='crmObjectGroupBy'){state.groupBy=event.target.value||'none';state.collapsedGroups={};clearCrmObjectViewSelection();loadCrmObjectRecords(key,{preserveView:true});}
  if(event.target.id==='crmObjectViewMode'&&key==='tasks'){state.viewMode=['table','kanban','calendar'].includes(event.target.value)?event.target.value:'table';clearCrmObjectViewSelection();loadCrmObjectRecords(key,{preserveView:true});}
});
document.addEventListener('click', event => {
  const state=crmState.recordBrowser, key=state.objectKey, config=CRM_OBJECT_VIEW_FIELDS[key];
  if(!config)return;
  if(event.target.closest('[data-crm-object-save-view]')){saveCrmObjectView(false);return;}
  const boardStatus=event.target.closest('[data-task-board-status]');
  if(boardStatus){const taskId=boardStatus.dataset.taskId,status=boardStatus.dataset.taskBoardStatus;if(!taskId||!['completed','cancelled'].includes(status))return;boardStatus.disabled=true;crmRequest('/api/crm/tasks/'+encodeURIComponent(taskId)+'/status',{method:'PATCH',body:{status}}).then(()=>{toast(status==='completed'?'Задача выполнена.':'Задача отменена.');loadCrmObjectRecords('tasks',{preserveView:true});}).catch(error=>{toast(error.message,'error');boardStatus.disabled=false;});return;}
  const calendarNav=event.target.closest('[data-task-calendar-nav]');
  if(calendarNav){const current=state.calendarMonth||new Date().toISOString().slice(0,7),[year,month]=current.split('-').map(Number),date=calendarNav.dataset.taskCalendarNav==='today'?new Date():new Date(year,month-1+(calendarNav.dataset.taskCalendarNav==='next'?1:-1),1);state.calendarMonth=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');renderCrmWorkspace();return;}
  const groupToggle=event.target.closest('[data-crm-object-group-toggle]');
  if(groupToggle){const groupKey=groupToggle.dataset.crmObjectGroupToggle,collapseKey=key+':'+groupKey;state.collapsedGroups[collapseKey]=!state.collapsedGroups[collapseKey];renderCrmWorkspace();return;}
  const defaultButton=event.target.closest('[data-crm-object-default]');
  if(defaultButton){
    const selected=state.views.find(item=>item.id===state.selectedViewId),scope=defaultButton.dataset.crmObjectDefault;
    if(!selected){toast('Сначала выберите сохранённое представление.','error');return;}
    if(scope==='team'&&(crmState.user?.role!=='manager'||selected.visibility!=='shared')){toast('Командный default может назначить менеджер для общего представления.','error');return;}
    const currentId=scope==='personal'?state.viewDefaults.personalViewId:state.viewDefaults.teamViewId;
    const viewId=currentId===selected.id?null:selected.id;
    defaultButton.disabled=true;
    crmRequest('/api/crm/saved-views?defaults=1&objectKey='+encodeURIComponent(key),{method:'PUT',body:{scope,viewId}})
      .then(defaults=>{state.viewDefaults=defaults;toast(viewId?'Представление назначено по умолчанию.':'Настройка default снята.');renderCrmWorkspace();})
      .catch(error=>toast(error.message,'error'));
    return;
  }
  if(event.target.closest('[data-crm-object-update-view]')){saveCrmObjectView(true);return;}
  if(event.target.closest('[data-crm-object-delete-view]')){
    const selected=state.views.find(item=>item.id===state.selectedViewId);
    const canDelete=!!selected&&(selected.visibility==='personal'?selected.ownerUserId===crmState.user?.id:crmState.user?.role==='manager');
    if(!canDelete){toast('Нет прав на удаление этого представления.','error');return;}
    if(!window.confirm('Удалить представление «'+selected.name+'»? Это действие нельзя отменить.'))return;
    crmRequest('/api/crm/saved-views?id='+encodeURIComponent(selected.id),{method:'DELETE'}).then(()=>{
      state.views=state.views.filter(item=>item.id!==selected.id);
      state.selectedViewId='';state.defaultViewActive=false;
      writeCrmObjectUrlState({replace:true});
      toast('Представление удалено.');
      loadCrmObjectRecords(key);
    }).catch(error=>toast(error.message,'error'));
    return;
  }
  const pinButton=event.target.closest('[data-crm-object-pin-column]');
  if(pinButton){const column=pinButton.dataset.crmObjectPinColumn;if(!state.columns.includes(column))return;if(state.pinnedColumns.includes(column))state.pinnedColumns=state.pinnedColumns.filter(item=>item!==column);else{if(state.pinnedColumns.length>=3){toast('Можно закрепить не более трёх колонок.','error');return;}state.pinnedColumns=[...state.pinnedColumns,column];}state.columns=[...state.pinnedColumns,...state.columns.filter(item=>!state.pinnedColumns.includes(item))];clearCrmObjectViewSelection();renderCrmWorkspace();return;}
  const getFilterGroupAtPath=(path)=>{
    if(!path)return null;
    const parts=path.split('.'),rootIndex=Number(parts.shift());
    if(!Number.isInteger(rootIndex)||rootIndex<0)return null;
    return parts.reduce((group,index)=>group?.groups?.[Number(index)]||null,state.nestedFilterGroups[rootIndex]||null);
  };
  const filterGroupRemove=event.target.closest('[data-crm-filter-group-remove-path]');
  if(filterGroupRemove){
    const path=filterGroupRemove.dataset.crmFilterGroupRemovePath||'';
    const parts=path.split('.'),index=Number(parts.pop());
    if(!parts.length)state.nestedFilterGroups.splice(index,1);
    else{const parent=getFilterGroupAtPath(parts.join('.'));if(parent?.groups)parent.groups.splice(index,1);}
    clearCrmObjectViewSelection();loadCrmObjectRecords(key,{preserveView:true});return;
  }
  if(event.target.closest('[data-crm-object-filter-group-add]')){if(countFilterTrees(state.nestedFilterGroups).groups>=15)return;state.nestedFilterGroups.push({operator:'and',filters:[],groups:[]});clearCrmObjectViewSelection();renderCrmWorkspace();return;}
  const addChildGroup=event.target.closest('[data-crm-filter-group-child-add]');
  if(addChildGroup){
    const path=addChildGroup.dataset.crmFilterGroupChildAdd||'',parent=getFilterGroupAtPath(path),counts=countFilterTrees(state.nestedFilterGroups);
    if(parent&&counts.groups<15&&(path?path.split('.').length:0)<3){parent.groups=Array.isArray(parent.groups)?parent.groups:[];parent.groups.push({operator:'and',filters:[],groups:[]});clearCrmObjectViewSelection();renderCrmWorkspace();}
    return;
  }
  const addGroupFilter=event.target.closest('[data-crm-filter-group-filter-add]');
  if(addGroupFilter){
    const path=addGroupFilter.dataset.crmFilterGroupFilterAdd||'',group=getFilterGroupAtPath(path),counts=countFilterTrees(state.nestedFilterGroups),container=addGroupFilter.closest('[data-crm-filter-group-path]');
    if(!group||counts.filters+state.filters.length>=32)return;
    const field=container?.querySelector('[data-crm-filter-group-field]')?.value,op=container?.querySelector('[data-crm-filter-group-op]')?.value,value=container?.querySelector('[data-crm-filter-group-value]')?.value||'',noValue=['empty','not_empty','has_related','not_related'].includes(op);
    if(!field||!op||(!noValue&&!value.trim())){toast('Укажи значение фильтра.','error');return;}
    group.filters=Array.isArray(group.filters)?group.filters:[];group.filters.push({field,op,...(noValue?{}:{value:value.trim()})});clearCrmObjectViewSelection();loadCrmObjectRecords(key,{preserveView:true});return;
  }
  const moveGroup=event.target.closest('[data-crm-filter-group-move]');
  if(moveGroup){
    const path=moveGroup.dataset.crmFilterGroupMove||'',parts=path.split('.'),index=Number(parts.pop()),siblings=parts.length?getFilterGroupAtPath(parts.join('.'))?.groups:state.nestedFilterGroups,next=index+Number(moveGroup.dataset.direction);
    if(siblings&&next>=0&&next<siblings.length){[siblings[index],siblings[next]]=[siblings[next],siblings[index]];clearCrmObjectViewSelection();renderCrmWorkspace();}
    return;
  }
  const moveGroupFilter=event.target.closest('[data-crm-filter-group-filter-move]');
  if(moveGroupFilter){
    const group=getFilterGroupAtPath(moveGroupFilter.dataset.crmFilterGroupFilterMove||''),index=Number(moveGroupFilter.dataset.filterIndex),next=index+Number(moveGroupFilter.dataset.direction);
    if(group?.filters&&next>=0&&next<group.filters.length){[group.filters[index],group.filters[next]]=[group.filters[next],group.filters[index]];clearCrmObjectViewSelection();renderCrmWorkspace();}
    return;
  }
  const removeGroupFilter=event.target.closest('[data-crm-filter-group-filter-remove]');
  if(removeGroupFilter){
    const group=getFilterGroupAtPath(removeGroupFilter.dataset.crmFilterGroupFilterRemove||'');
    if(group){group.filters.splice(Number(removeGroupFilter.dataset.filterIndex),1);clearCrmObjectViewSelection();loadCrmObjectRecords(key,{preserveView:true});}
    return;
  }
  if(event.target.closest('[data-crm-object-filter-add]')){
    if(state.filters.length>=8)return;
    const field=document.getElementById('crmObjectFilterField')?.value,op=document.getElementById('crmObjectFilterOp')?.value,value=document.getElementById('crmObjectFilterValue')?.value||'';
    const noValue=['empty','not_empty','has_related','not_related'].includes(op);
    if(!field||!op||(!noValue&&!value.trim())){toast('Укажи значение фильтра.','error');return;}
    state.filters.push({field,op,...(noValue?{}:{value:value.trim()})});clearCrmObjectViewSelection();loadCrmObjectRecords(key,{preserveView:true});return;
  }
  const removeFilter=event.target.closest('[data-crm-object-filter-remove]');
  if(removeFilter){state.filters.splice(Number(removeFilter.dataset.crmObjectFilterRemove),1);clearCrmObjectViewSelection();loadCrmObjectRecords(key,{preserveView:true});return;}
  if(event.target.closest('[data-crm-object-sort-add]')){
    if(state.sorts.length>=3)return;
    const field=document.getElementById('crmObjectSortField')?.value,direction=document.getElementById('crmObjectSortDirection')?.value||'desc';
    if(!field||state.sorts.some(item=>item.field===field)){toast('Это поле уже участвует в сортировке.','error');return;}
    state.sorts.push({field,direction});clearCrmObjectViewSelection();loadCrmObjectRecords(key,{preserveView:true});return;
  }
  const removeSort=event.target.closest('[data-crm-object-sort-remove]');
  if(removeSort){state.sorts.splice(Number(removeSort.dataset.crmObjectSortRemove),1);if(!state.sorts.length)state.sorts=[{field:config.sorts[0],direction:'desc'}];clearCrmObjectViewSelection();loadCrmObjectRecords(key,{preserveView:true});return;}
});

document.addEventListener('change',event=>{
  const movementFilter=event.target.closest('[data-finance-movement-filter]');
  if(movementFilter){const state=crmState.finance,key=movementFilter.dataset.financeMovementFilter;if(['type','direction','currency','status'].includes(key)){const value=key==='currency'?movementFilter.value.trim().toUpperCase():movementFilter.value;if(key==='currency'&&value&&!/^[A-Z]{3}$/.test(value)){movementFilter.value=state.movementFilters.currency;toast('Укажите код валюты из трёх заглавных букв.','error');return;}state.movementFilters[key]=value;loadCrmFinanceOverview(state.rangeDays);}return;}
  const groupField=event.target.closest('[data-crm-filter-group-field]');
  if(groupField){
    const container=groupField.closest('[data-crm-filter-group-path]'),field=groupField.value,descriptor=crmState.recordBrowser.columnCatalog.find(column=>column.key===field);
    const relationPredicate=/^relation:[a-z][a-z0-9_]{1,62}$/.test(field||'');
    const operators=relationPredicate?['has_related','not_related']:(Array.isArray(descriptor?.filterOperators)?descriptor.filterOperators:['contains','eq','empty','not_empty']);
    const labels={contains:'Содержит',eq:'Равно',empty:'Пусто',not_empty:'Не пусто',has_related:'Есть связанная запись',not_related:'Нет связанной записи'};
    const select=container?.querySelector('[data-crm-filter-group-op]');
    if(select){const current=operators.includes(select.value)?select.value:operators[0];select.innerHTML=operators.map(op=>'<option value="'+op+'">'+labels[op]+'</option>').join('');select.value=current;}
    return;
  }
  const logic=event.target.closest('[data-crm-filter-group-logic]');
  if(!logic)return;
  const state=crmState.recordBrowser;
  const path=logic.dataset.crmFilterGroupLogic||'';
  const parts=path.split('.'),rootIndex=Number(parts.shift());
  const group=Number.isInteger(rootIndex)?parts.reduce((current,index)=>current?.groups?.[Number(index)]||null,state.nestedFilterGroups[rootIndex]||null):null;
  if(!group)return;
  group.operator=logic.value==='or'?'or':'and';
  clearCrmObjectViewSelection();
  loadCrmObjectRecords(state.objectKey,{preserveView:true});
});

document.addEventListener('input',event=>{
 const createForm=event.target.closest('form[data-deal-document-create]');
 if(createForm)delete createForm.dataset.idempotencyKey;
});
function beginCrmFinanceWrite(form) {
 const state=crmState.finance;
 if(state.activeWrites>0||form.dataset.financeSubmitting==='true')return false;
 form.dataset.financeSubmitting='true';state.activeWrites=1;state.saving=true;
 document.querySelectorAll('[data-finance-commission-form],[data-finance-receipt-form],[data-finance-reconcile-form],[data-finance-agent-allocation-form],[data-finance-agent-payout-form],[data-finance-evidence-add-form],[data-finance-evidence-revoke-form],[data-finance-expense-form],[data-finance-expense-payment-form]').forEach(item=>{const submit=item.querySelector('button[type="submit"]');if(submit)submit.disabled=true;});
 document.querySelectorAll('[data-finance-range],[data-finance-refresh]').forEach(button=>{button.disabled=true;});
 document.querySelectorAll('[data-finance-evidence-deal],[data-finance-evidence-load]').forEach(control=>{control.disabled=true;});
 return true;
}
function endCrmFinanceWrite(form) {
 const state=crmState.finance;
 if(form)delete form.dataset.financeSubmitting;
 state.activeWrites=Math.max(0,(state.activeWrites||0)-1);state.saving=state.activeWrites>0;
 if(state.saving)return;
 document.querySelectorAll('[data-finance-commission-form],[data-finance-receipt-form],[data-finance-reconcile-form],[data-finance-agent-allocation-form],[data-finance-agent-payout-form],[data-finance-evidence-add-form],[data-finance-evidence-revoke-form],[data-finance-expense-form],[data-finance-expense-payment-form]').forEach(item=>{const submit=item.querySelector('button[type="submit"]');if(submit)submit.disabled=false;});
 document.querySelectorAll('[data-finance-range],[data-finance-refresh]').forEach(button=>{button.disabled=state.loading;});
 document.querySelectorAll('[data-finance-evidence-deal],[data-finance-evidence-load]').forEach(control=>{control.disabled=control.matches('[data-finance-evidence-load]')&&state.dealFinanceLoading;});
}
document.addEventListener('submit',async event=>{
 const createForm=event.target.closest('form[data-deal-document-create]');
 if(createForm){
  event.preventDefault();const data=Object.fromEntries(new FormData(createForm).entries()),button=createForm.querySelector('button[type="submit"]');
  button.disabled=true;
  try{
   const dueAt=data.dueAt?new Date(data.dueAt+'T12:00:00.000Z').toISOString():null;
   await crmRequest('/api/crm/deals/'+encodeURIComponent(createForm.dataset.dealId)+'/document-items',{method:'POST',body:{title:data.title,isRequired:data.isRequired==='true',dueAt,idempotencyKey:createForm.dataset.idempotencyKey||(createForm.dataset.idempotencyKey=crypto.randomUUID())}});
   toast('Требование добавлено в чек-лист.');
   await loadCrmDealDocumentItems(createForm.dataset.dealId);renderCrmWorkspace();
  }catch(error){toast(error.message,'error');button.disabled=false;}
  return;
 }
 const linkForm=event.target.closest('form[data-deal-document-link]');
 if(linkForm){
  event.preventDefault();const data=new FormData(linkForm),attachmentId=String(data.get('attachmentId')||''),button=linkForm.querySelector('button[type="submit"]');
  if(!attachmentId){toast('Выберите файл для привязки.','error');return;}
  button.disabled=true;
  try{
   const idempotencyKey=linkForm.dataset.idempotencyKey||(linkForm.dataset.idempotencyKey=crypto.randomUUID());
   await crmRequest('/api/crm/deals/'+encodeURIComponent(linkForm.dataset.dealId)+'/document-items/'+encodeURIComponent(linkForm.dataset.itemId)+'/attachments',{method:'POST',body:{attachmentId,idempotencyKey}});
   delete linkForm.dataset.idempotencyKey;
   toast('Файл привязан к требованию.');await Promise.all([loadCrmDealDocumentItems(linkForm.dataset.dealId),loadCrmRecordAttachments(linkForm.dataset.dealId,{render:false})]);renderCrmWorkspace();
  }catch(error){toast(error.message,'error');button.disabled=false;}
 }
});
document.addEventListener('click',async event=>{
 const historyButton=event.target.closest('[data-deal-document-history]');
 if(historyButton){const dealId=crmState.recordBrowser.selectedId;await loadCrmDealDocumentItemDetail(dealId,historyButton.dataset.dealDocumentHistory);return;}
 const action=event.target.closest('[data-deal-document-transition]');
 if(!action)return;
 const dealId=crmState.recordBrowser.selectedId,itemId=action.dataset.dealDocumentTransition,toStatus=action.dataset.toStatus;
 action.disabled=true;
 try{
  const idempotencyKey=action.dataset.idempotencyKey||(action.dataset.idempotencyKey=crypto.randomUUID());
  await crmRequest('/api/crm/deals/'+encodeURIComponent(dealId)+'/document-items/'+encodeURIComponent(itemId)+'/transitions',{method:'POST',body:{toStatus,expectedVersion:Number(action.dataset.version),idempotencyKey}});
  delete action.dataset.idempotencyKey;
  toast('Статус документа обновлён.');await loadCrmDealDocumentItems(dealId);renderCrmWorkspace();
 }catch(error){toast(error.message,'error');action.disabled=false;}
});

let crmDealFinanceEvidenceRequestSequence=0;
async function loadCrmDealFinanceEvidence(dealId,{select=false}={}) {
 const state=crmState.finance,requestSequence=++crmDealFinanceEvidenceRequestSequence;
 if(select){state.selectedDealFinanceId=dealId;state.dealFinance=null;}
 const isCurrentLoad=()=>requestSequence===crmDealFinanceEvidenceRequestSequence&&state.selectedDealFinanceId===dealId&&crmState.workspaceTab==='finance';
 state.dealFinanceLoading=true;state.dealFinanceError='';renderCrmWorkspace();
 try{const response=await crmRequest('/api/crm/finance/deals/'+encodeURIComponent(dealId));if(!isCurrentLoad())return false;state.dealFinance=response.item||null;return true;}
 catch(error){if(isCurrentLoad())state.dealFinanceError=error.message||'Не удалось загрузить доказательства';return false;}
 finally{if(isCurrentLoad()){state.dealFinanceLoading=false;renderCrmWorkspace();}}
}
document.addEventListener('submit', async event => {
  const form = event.target.closest('form[data-employee-provision]');
  if (!form) return;
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  if (!button || button.disabled) return;
  const values = Object.fromEntries(new FormData(form).entries());
  const payload = {
    displayName: String(values.displayName || '').trim(),
    email: String(values.email || '').trim(),
    username: String(values.username || '').trim(),
    role: 'agent'
  };
  if (!payload.displayName || !payload.email || !payload.username) {
    toast('Заполните имя, email и логин сотрудника.', 'error');
    return;
  }
  button.disabled = true;
  try {
    payload.idempotencyKey = await crmCommandRequestId(form, payload, 'employee-provision');
    const result = await crmRequest('/api/auth/employees', { method: 'POST', body: payload });
    crmClearCommandRequestId(form);
    form.reset();
    toast(result.invitationSent ? 'Сотрудник создан, приглашение отправлено.' : 'Сотрудник создан.');
    try {
      const directory = await crmRequest('/api/crm/agents?limit=100');
      crmState.agents = Array.isArray(directory.items) ? directory.items : [];
      renderCrmWorkspace();
    } catch {
      button.disabled = false;
      toast('Приглашение отправлено. Список сотрудников не обновился — обновите раздел вручную.', 'error');
    }
  } catch (error) {
    toast('Не удалось подтвердить создание и отправку: ' + error.message, 'error');
    button.disabled = false;
  }
}, true);

document.addEventListener('click',async event=>{
 const loadEvidence=event.target.closest('[data-finance-evidence-load]');
 if(!loadEvidence)return;
 if(crmState.finance.saving)return;
 const panel=loadEvidence.closest('.crm-panel'),select=panel?.querySelector('[data-finance-evidence-deal]'),dealId=select?.value;
 if(!dealId){toast('Выберите сделку.','error');return;}
 await loadCrmDealFinanceEvidence(dealId,{select:true});
});
