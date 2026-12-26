const crmRoot = document.querySelector('#crmWorkspace');
const crmState = { user: null, view: 'leads', leads: [], tasks: [], selectedLead: null, agents: [], leadBefore: null, taskBefore: null, busy: false };

const crmEscape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const crmDate = value => value ? new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
const crmShortId = value => typeof value === 'string' ? value.slice(0, 8) : '—';

async function crmRequest(path, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const headers = { ...(options.body ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) };
  if (method !== 'GET') {
    const csrf = window.KEYOS_AUTH?.getCsrfToken?.();
    if (typeof csrf !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(csrf)) throw new Error('Сессия истекла. Войдите повторно.');
    headers['x-csrf-token'] = csrf;
  }
  const response = await fetch(path, { ...options, method, headers, cache: 'no-store', credentials: 'same-origin' });
  let body = {};
  try { body = await response.json(); } catch {}
  if (!response.ok) {
    const messages = {
      unauthorized: 'Сессия завершена. Войдите повторно.',
      forbidden: 'Недостаточно прав для этого действия.',
      not_found: 'Запись недоступна или больше не существует.',
      mutation_request_rejected: 'Запрос не прошёл проверку безопасности. Обновите страницу.',
      crm_temporarily_unavailable: 'CRM временно недоступна. Попробуйте позже.',
      invalid_assignment_payload: 'Данные назначения изменились. Обновите карточку лида.',
      invalid_interaction_payload: 'Проверьте заполнение взаимодействия и следующей задачи.'
    };
    throw new Error(messages[body.error] || 'Не удалось выполнить запрос (' + response.status + ').');
  }
  return body;
}

function crmShell() {
  const manager = crmState.user?.role === 'manager';
  crmRoot.innerHTML = `
    <header class="crm-topbar">
      <div class="crm-brand"><span class="crm-brand-mark">K</span><div><strong>KEY OS</strong><small>РАБОЧЕЕ ПРОСТРАНСТВО</small></div></div>
      <div class="crm-user"><span>${crmEscape(crmState.user?.role === 'manager' ? 'Менеджер' : 'Агент')}</span><button type="button" class="crm-quiet-button" data-auth-logout>Выйти</button></div>
    </header>
    <div class="crm-layout">
      <aside class="crm-sidebar">
        <p class="crm-nav-caption">РАБОТА</p>
        <button type="button" class="crm-nav-item ${crmState.view === 'leads' ? 'active' : ''}" data-crm-view="leads">Лиды</button>
        ${manager ? '' : `<button type="button" class="crm-nav-item ${crmState.view === 'tasks' ? 'active' : ''}" data-crm-view="tasks">Мои задачи</button>`}
        <div class="crm-sidebar-note">Данные загружаются из Event Core. Доступ к записям ограничен ролью и назначением.</div>
      </aside>
      <main class="crm-main" id="crmMain"><div class="crm-loading">Загружаем рабочее пространство…</div></main>
    </div>`;
}

function crmError(message) {
  const main = document.querySelector('#crmMain');
  if (main) main.innerHTML = `<section class="crm-panel"><h2>Не удалось загрузить данные</h2><p class="crm-error">${crmEscape(message)}</p><button class="crm-button" data-crm-retry>Повторить</button></section>`;
}

function crmLeadLabel(lead) {
  return lead.contact_name || lead.property || lead.interest || ('Лид ' + crmShortId(lead.lead_id));
}

function crmRenderLeads() {
  const main = document.querySelector('#crmMain');
  const manager = crmState.user?.role === 'manager';
  main.innerHTML = `
    <div class="crm-heading"><div><p class="crm-eyebrow">РАБОЧАЯ ВОРОНКА</p><h1>Лиды</h1><p>Записи, доступные вашей роли.</p></div><button class="crm-button crm-secondary" data-crm-reload>Обновить</button></div>
    ${crmState.leads.length ? `<div class="crm-lead-list">${crmState.leads.map(lead => `
      <button type="button" class="crm-lead-row" data-crm-lead="${crmEscape(lead.lead_id)}">
        <span class="crm-lead-main"><strong>${crmEscape(crmLeadLabel(lead))}</strong><small>${crmEscape(lead.source || 'Источник не указан')} · ${crmEscape(lead.channel || 'Канал не указан')}</small></span>
        <span class="crm-lead-meta"><strong>${crmEscape(lead.status || 'Без статуса')}</strong><small>${crmEscape(crmDate(lead.received_at))}</small></span>
        <span class="crm-row-arrow">›</span>
      </button>`).join('')}</div>` : '<section class="crm-panel"><p>Доступных лидов пока нет.</p></section>'}
    ${crmState.leadBefore ? '<button type="button" class="crm-button crm-secondary" data-crm-more-leads>Загрузить ещё</button>' : ''}
    <p class="crm-footnote">${manager ? 'Менеджер видит лиды агентства. Контактные данные открываются только в разрешённом контексте.' : 'Агент видит только назначенные ему лиды.'}</p>`;
}

function crmRenderTasks() {
  const main = document.querySelector('#crmMain');
  main.innerHTML = `
    <div class="crm-heading"><div><p class="crm-eyebrow">МОИ ДЕЙСТВИЯ</p><h1>Задачи</h1><p>Задачи, назначенные вам или связанные с вашими текущими лидами.</p></div><button class="crm-button crm-secondary" data-crm-reload>Обновить</button></div>
    ${crmState.tasks.length ? `<div class="crm-task-list">${crmState.tasks.map(task => `
      <article class="crm-task-row"><div><strong>${crmEscape(task.title)}</strong><small>${crmEscape(task.description || 'Без описания')} · срок: ${crmEscape(crmDate(task.due_at))}</small></div>
      <div class="crm-task-actions"><span class="crm-status">${crmEscape(task.status)}</span>${task.status === 'open' && task.assigned_to === crmState.user.id ? `<button class="crm-button crm-small" data-crm-task-complete="${crmEscape(task.id)}">Завершить</button>` : ''}</div></article>`).join('')}</div>` : '<section class="crm-panel"><p>Открытых задач пока нет.</p></section>'}
    ${crmState.taskBefore ? '<button type="button" class="crm-button crm-secondary" data-crm-more-tasks>Загрузить ещё</button>' : ''}`;
}

function crmRenderLeadDetail(lead, contact = null) {
  const main = document.querySelector('#crmMain');
  const manager = crmState.user?.role === 'manager';
  main.innerHTML = `
    <div class="crm-heading"><div><p class="crm-eyebrow">КАРТОЧКА ЛИДА</p><h1>${crmEscape(crmLeadLabel({ ...lead, contact_name: contact?.name }))}</h1><p>Поступил ${crmEscape(crmDate(lead.received_at))}</p></div><button class="crm-button crm-secondary" data-crm-back>К списку</button></div>
    <section class="crm-panel crm-detail-grid">
      <div><span>Статус</span><strong>${crmEscape(lead.status || '—')}</strong></div>
      <div><span>Квалификация</span><strong>${crmEscape(lead.qualification_status || '—')}</strong></div>
      <div><span>Источник</span><strong>${crmEscape(lead.source || '—')}</strong></div>
      <div><span>Интерес</span><strong>${crmEscape(lead.interest || lead.property || '—')}</strong></div>
      <div><span>Следующее действие</span><strong>${crmEscape(lead.next_action || '—')}</strong></div>
      <div><span>Ответственный</span><strong>${crmEscape(lead.responsible_user_id || 'Не назначен')}</strong></div>
      ${manager ? '' : `<div><span>Контакт</span><strong>${crmEscape(contact?.name || '—')}</strong></div><div><span>Телефон</span><strong>${crmEscape(contact?.phone || '—')}</strong></div><div><span>Email</span><strong>${crmEscape(contact?.email || '—')}</strong></div>`}
    </section>
    ${manager ? '<section class="crm-panel"><h2>Назначение</h2><p>Назначение лида доступно через защищённый серверный процесс. Управление передачей открытых задач будет добавлено отдельным шагом; текущий экран не меняет ответственного автоматически.</p><button class="crm-button" data-crm-assignment-preview>Проверить возможность назначения</button><div id="crmAssignment"></div></section>' : `
      <section class="crm-panel"><h2>Зафиксировать взаимодействие</h2><form id="crmInteractionForm" class="crm-form">
        <label>Канал<select name="channel"><option value="phone">Телефон</option><option value="messenger">Мессенджер</option><option value="email">Email</option><option value="meeting">Встреча</option><option value="other">Другое</option></select></label>
        <label>Направление<select name="direction"><option value="outbound">Исходящее</option><option value="inbound">Входящее</option><option value="internal">Внутреннее</option></select></label>
        <label>Результат<input name="outcome" maxlength="200" placeholder="Например: договорились о звонке"></label>
        <label>Заметка<textarea name="notes" rows="3" maxlength="5000"></textarea></label>
        <label>Следующая задача<input name="taskTitle" required maxlength="200" value="Связаться с клиентом"></label>
        <label>Срок следующей задачи<input name="dueAt" type="datetime-local" required></label>
        <label>Приоритет<select name="priority"><option value="normal">Обычный</option><option value="low">Низкий</option><option value="high">Высокий</option><option value="urgent">Срочный</option></select></label>
        <button class="crm-button" type="submit">Сохранить взаимодействие и задачу</button><p class="crm-inline-error" id="crmInteractionError" role="alert"></p>
      </form></section>`}
    <p class="crm-footnote">Доступ к контакту и действиям повторно проверяется Event Core при каждом запросе.</p>`;
  if (!manager) {
    const due = new Date(Date.now() + 24 * 60 * 60 * 1000);
    due.setMinutes(due.getMinutes() - due.getTimezoneOffset());
    const input = main.querySelector('[name="dueAt"]');
    input.value = due.toISOString().slice(0, 16);
    main.querySelector('#crmInteractionForm').addEventListener('submit', crmSubmitInteraction);
  }
}

async function crmLoadLeads({ append = false } = {}) {
  const before = append ? crmState.leadBefore : null;
  const query = new URLSearchParams({ limit: '50' });
  if (before) query.set('before', before);
  const data = await crmRequest('/api/crm/leads?' + query.toString());
  const rows = Array.isArray(data.items) ? data.items : [];
  crmState.leads = append ? [...crmState.leads, ...rows] : rows;
  crmState.leadBefore = rows.length === 50 ? rows[rows.length - 1].received_at + '|' + rows[rows.length - 1].lead_id : null;
  crmRenderLeads();
}

async function crmLoadTasks({ append = false } = {}) {
  const before = append ? crmState.taskBefore : null;
  const query = new URLSearchParams({ limit: '50' });
  if (before) query.set('before', before);
  const data = await crmRequest('/api/crm/tasks?' + query.toString());
  const rows = Array.isArray(data.items) ? data.items : [];
  crmState.tasks = append ? [...crmState.tasks, ...rows] : rows;
  crmState.taskBefore = rows.length === 50 ? rows[rows.length - 1].created_at + '|' + rows[rows.length - 1].id : null;
  crmRenderTasks();
}

async function crmOpenLead(id) {
  const main = document.querySelector('#crmMain');
  main.innerHTML = '<div class="crm-loading">Загружаем карточку…</div>';
  const data = await crmRequest('/api/crm/leads/' + encodeURIComponent(id));
  let contact = null;
  if (crmState.user.role === 'agent') {
    const contactData = await crmRequest('/api/crm/contacts/' + encodeURIComponent(id));
    contact = contactData.item || null;
  }
  crmState.selectedLead = data.item;
  crmRenderLeadDetail(data.item, contact);
}

async function crmSubmitInteraction(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const error = form.querySelector('#crmInteractionError');
  error.textContent = '';
  button.disabled = true;
  const values = new FormData(form);
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(crmState.selectedLead.lead_id) + '/interactions', {
      method: 'POST',
      body: JSON.stringify({
        idempotencyKey: crypto.randomUUID(),
        channel: values.get('channel'),
        direction: values.get('direction'),
        occurredAt: new Date().toISOString(),
        outcome: values.get('outcome') || '',
        notes: values.get('notes') || '',
        nextTask: {
          title: values.get('taskTitle'),
          dueAt: new Date(values.get('dueAt')).toISOString(),
          priority: values.get('priority')
        }
      })
    });
    error.textContent = 'Взаимодействие и следующая задача сохранены. Задача появится в разделе «Мои задачи».';
    form.reset();
    form.querySelector('[name="taskTitle"]').value = 'Связаться с клиентом';
    const due = new Date(Date.now() + 24 * 60 * 60 * 1000);
    due.setMinutes(due.getMinutes() - due.getTimezoneOffset());
    form.querySelector('[name="dueAt"]').value = due.toISOString().slice(0, 16);
  } catch (failure) {
    error.textContent = failure.message;
  } finally { button.disabled = false; }
}

async function crmAssignmentPreview() {
  const target = document.querySelector('#crmAssignment');
  target.textContent = 'Проверяем назначение…';
  try {
    const preview = await crmRequest('/api/crm/leads/' + encodeURIComponent(crmState.selectedLead.lead_id) + '/assignment');
    const tasks = preview.item?.tasks || [];
    if (tasks.length) {
      target.innerHTML = '<p class="crm-inline-error">У лида есть открытые задачи. Передача задач должна быть согласована отдельно; назначение заблокировано, чтобы не оставить их у прежнего ответственного.</p>';
      return;
    }
    const agents = await crmRequest('/api/crm/agents?limit=100');
    crmState.agents = agents.items || [];
    target.innerHTML = `
      <form id="crmAssignForm" class="crm-form">
        <label>Новый ответственный<select name="targetAgentId" required>${crmState.agents.map(agent => `<option value="${crmEscape(agent.id)}" ${agent.id === preview.item.currentAssigneeId ? 'selected' : ''}>${crmEscape(agent.display_name || agent.displayName || agent.email || crmShortId(agent.id))}</option>`).join('')}</select></label>
        <label>Причина переназначения<input name="reason" maxlength="500" placeholder="Обязательно при смене ответственного"></label>
        <button class="crm-button" type="submit">Сохранить назначение</button><p class="crm-inline-error" id="crmAssignError" role="alert"></p>
      </form>`;
    target.querySelector('#crmAssignForm').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('button');
      const error = form.querySelector('#crmAssignError');
      const targetAgentId = new FormData(form).get('targetAgentId');
      const reason = new FormData(form).get('reason') || '';
      button.disabled = true;
      try {
        await crmRequest('/api/crm/leads/' + encodeURIComponent(crmState.selectedLead.lead_id) + '/assignment', {
          method: 'POST',
          body: JSON.stringify({
            targetAgentId,
            expectedCurrentAssigneeId: preview.item.currentAssigneeId,
            expectedLeadVersion: preview.item.leadVersion,
            requestId: crypto.randomUUID(),
            reason,
            taskHandoffs: []
          })
        });
        await crmLoadLeads();
        await crmOpenLead(crmState.selectedLead.lead_id);
      } catch (failure) { error.textContent = failure.message; }
      finally { button.disabled = false; }
    });
  } catch (failure) { target.innerHTML = '<p class="crm-inline-error">' + crmEscape(failure.message) + '</p>'; }
}

async function crmSetView(view) {
  crmState.view = view;
  crmShell();
  if (view === 'tasks') await crmLoadTasks();
  else await crmLoadLeads();
}

async function crmBootstrap() {
  if (!crmRoot) return;
  crmRoot.hidden = false;
  document.querySelector('.app-shell')?.setAttribute('hidden', '');
  try {
    const data = await crmRequest('/api/crm/me');
    crmState.user = data.user;
    if (!['agent', 'manager'].includes(crmState.user?.role)) throw new Error('Для этой роли рабочее пространство первого релиза не настроено.');
    crmState.view = 'leads';
    crmShell();
    await crmLoadLeads();
  } catch (error) {
    if (/Сессия завершена/.test(error.message)) window.KEYOS_AUTH?.clear?.();
    else crmError(error.message);
  }
}

crmRoot?.addEventListener('click', async event => {
  const view = event.target.closest('[data-crm-view]');
  const lead = event.target.closest('[data-crm-lead]');
  try {
    if (view) return await crmSetView(view.dataset.crmView);
    if (lead) return await crmOpenLead(lead.dataset.crmLead);
    if (event.target.closest('[data-crm-back]')) return await crmLoadLeads();
    if (event.target.closest('[data-crm-reload]') || event.target.closest('[data-crm-retry]')) return await (crmState.view === 'tasks' ? crmLoadTasks() : crmLoadLeads());
    if (event.target.closest('[data-crm-more-leads]')) return await crmLoadLeads({ append: true });
    if (event.target.closest('[data-crm-more-tasks]')) return await crmLoadTasks({ append: true });
    if (event.target.closest('[data-crm-assignment-preview]')) return await crmAssignmentPreview();
    const complete = event.target.closest('[data-crm-task-complete]');
    if (complete) {
      complete.disabled = true;
      await crmRequest('/api/crm/tasks/' + encodeURIComponent(complete.dataset.crmTaskComplete) + '/status', { method: 'PATCH', body: JSON.stringify({ status: 'completed' }) });
      await crmLoadTasks();
    }
  } catch (error) { crmError(error.message); }
});
window.addEventListener('keyos:authenticated', crmBootstrap);
window.addEventListener('keyos:logout', () => { if (crmRoot) crmRoot.hidden = true; });
