(() => {
const crmRoot = document.querySelector('#crmWorkspace');
const crmState = { user: null, bootstrapRequestSequence: 0, view: 'leads', leads: [], tasks: [], selectedLead: null, interactionItems: [], interactionBefore: null, agents: [], workloadSummary: null, leadBefore: null, taskBefore: null, busy: false, leadRequestSequence: 0, interactionRequestSequence: 0, selectedLeadRequestSequence: 0, taskRequestSequence: 0, workloadRequestSequence: 0, assignmentRequestSequence: 0, createLeadOpen: false, createLeadNotice: '', buyerMatchingRequestSequence: 0, buyerMatching: { leadId: '', loading: false, error: '', requirement: null, shortlist: [], suggestions: [] } };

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
      invalid_interaction_payload: 'Проверьте заполнение взаимодействия и следующей задачи.',
      invalid_lead_payload: 'Проверьте имя контакта и укажите телефон или email.',
      contact_identity_conflict: 'Контакт с таким телефоном или email уже существует. Проверьте существующие лиды; автоматическое объединение запрещено.',
      idempotency_conflict: 'Этот ключ запроса уже использован с другими данными. Проверьте список лидов и обновите форму.',
      KEY_CRM_STALE_LIFECYCLE_VERSION: 'Статус лида уже изменился. Обновите карточку и повторите действие.',
      KEY_CRM_OPEN_TASKS_BLOCK_CLOSE: 'Нельзя закрыть лид: сначала завершите или отмените все открытые задачи.',
      KEY_CRM_INVALID_STATUS_TRANSITION: 'Этот переход статуса недоступен. Обновите карточку лида.',
      KEY_CRM_IDEMPOTENCY_CONFLICT: 'Запрос статуса уже использован с другими данными. Обновите карточку лида.'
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
        ${manager ? `<button type="button" class="crm-nav-item ${crmState.view === 'workload' ? 'active' : ''}" data-crm-view="workload">Нагрузка по лидам</button>` : ''}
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
  const mayViewContact = crmState.user?.role !== 'manager';
  return (mayViewContact ? lead.contact_name : null) || lead.property || lead.interest || ('Лид ' + crmShortId(lead.lead_id));
}

function crmRenderLeads() {
  const main = document.querySelector('#crmMain');
  const manager = crmState.user?.role === 'manager';
  main.innerHTML = `
    <div class="crm-heading"><div><p class="crm-eyebrow">РАБОЧАЯ ВОРОНКА</p><h1>Лиды</h1><p>Записи, доступные вашей роли.</p></div><div class="crm-heading-actions"><button class="crm-button crm-secondary" data-crm-reload>Обновить</button>${manager ? '<button type="button" class="crm-button" data-crm-create-lead>Добавить лид</button>' : ''}</div></div>
    ${crmState.leads.length ? `<div class="crm-lead-list">${crmState.leads.map(lead => `
      <button type="button" class="crm-lead-row" data-crm-lead="${crmEscape(lead.lead_id)}">
        <span class="crm-lead-main"><strong>${crmEscape(crmLeadLabel(lead))}</strong><small>${crmEscape(lead.source || 'Источник не указан')} · ${crmEscape(lead.channel || 'Канал не указан')}</small></span>
        <span class="crm-lead-meta"><strong>${crmEscape(lead.status || 'Без статуса')}</strong><small>${crmEscape(crmDate(lead.received_at))}</small></span>
        <span class="crm-row-arrow">›</span>
      </button>`).join('')}</div>` : '<section class="crm-panel"><p>Доступных лидов пока нет.</p></section>'}
    ${crmState.leadBefore ? '<button type="button" class="crm-button crm-secondary" data-crm-more-leads>Загрузить ещё</button>' : ''}
    <p class="crm-footnote">${manager ? 'Менеджер видит лиды агентства. Контактные данные открываются только в разрешённом контексте.' : 'Агент видит только назначенные ему лиды.'}</p>`;
  if (crmState.createLeadNotice) {
    const notice = document.createElement('p');
    notice.className = 'crm-success';
    notice.setAttribute('role', 'status');
    notice.textContent = crmState.createLeadNotice;
    main.querySelector('.crm-heading')?.after(notice);
  }
  if (manager && crmState.createLeadOpen) {
    const panel = document.createElement('section');
    panel.className = 'crm-panel';
    panel.innerHTML = `
      <h2>Новый лид</h2>
      <form id="crmFirstSliceCreateLeadForm" class="crm-form">
        <label>Имя контакта<input name="name" maxlength="120" autocomplete="name" required></label>
        <label>Телефон<input name="phone" type="tel" maxlength="40" autocomplete="tel"></label>
        <label>Email<input name="email" type="email" maxlength="160" autocomplete="email"></label>
        <label>Источник<input name="source" maxlength="80" value="Ручной ввод"></label>
        <label>Канал<select name="channel"><option value="phone">Телефон</option><option value="messenger">Мессенджер</option><option value="website">Сайт</option><option value="referral">Рекомендация</option><option value="other">Другое</option></select></label>
        <label>Интерес / запрос<textarea name="interest" rows="3" maxlength="500"></textarea></label>
        <p class="crm-inline-error" id="crmCreateLeadError" role="alert"></p>
        <div class="crm-form-actions"><button class="crm-button" type="submit">Создать лид</button><button class="crm-button crm-secondary" type="button" data-crm-create-lead-cancel>Отмена</button></div>
      </form>`;
    main.querySelector('.crm-heading')?.after(panel);
    const form = panel.querySelector('#crmFirstSliceCreateLeadForm');
    form.addEventListener('input', () => { delete form.dataset.requestId; });
    form.addEventListener('submit', crmSubmitLead);
  }
}

function crmRenderTasks() {
  const main = document.querySelector('#crmMain');
  main.innerHTML = `
    <div class="crm-heading"><div><p class="crm-eyebrow">МОИ ДЕЙСТВИЯ</p><h1>Задачи</h1><p>Задачи, назначенные вам или связанные с вашими текущими лидами.</p></div><button class="crm-button crm-secondary" data-crm-reload>Обновить</button></div>
    ${crmState.tasks.length ? `<div class="crm-task-list">${crmState.tasks.map(task => `
      <article class="crm-task-row"><div><strong>${crmEscape(task.title)}</strong><small>${crmEscape(task.description || 'Без описания')} · срок: ${crmEscape(crmDate(task.due_at))}</small></div>
      <div class="crm-task-actions"><span class="crm-status">${crmEscape(task.status)}</span>${task.status === 'open' && task.assigned_to === crmState.user.id ? `<button class="crm-button crm-small" data-crm-task-status="completed" data-task-id="${crmEscape(task.id)}">Завершить</button><button class="crm-button crm-small" data-crm-task-status="cancelled" data-task-id="${crmEscape(task.id)}">Отменить</button>` : ''}</div></article>`).join('')}</div>` : '<section class="crm-panel"><p>Открытых задач пока нет.</p></section>'}
    ${crmState.taskBefore ? '<button type="button" class="crm-button crm-secondary" data-crm-more-tasks>Загрузить ещё</button>' : ''}`;
}

function crmRenderWorkload() {
  const main = document.querySelector('#crmMain');
  if (crmState.user?.role !== 'manager') return crmError('Сводка нагрузки доступна только менеджеру.');
  const summary = crmState.workloadSummary || {
    totalLeads: 0, unassignedLeads: 0, inactiveOwnerLeads: 0,
    openTasksForInactiveOwners: 0, agents: []
  };
  const agents = Array.isArray(summary.agents) ? summary.agents : [];
  const maxLeads = Math.max(1, ...agents.map(item => Number(item.total) || 0));
  const rows = agents.map(item => {
    const name = item.displayName || item.email || crmShortId(item.id);
    const total = Number(item.total) || 0;
    const width = Math.max(0, Math.min(100, Math.round(total / maxLeads * 10) * 10));
    const openTasks = Number(item.openTasks) || 0;
    const overdueTasks = Number(item.overdueTasks) || 0;
    const dueTodayTasks = Number(item.dueTodayTasks) || 0;
    return '<article class="crm-workload-card"><div class="crm-workload-card-head"><strong>' + crmEscape(name) +
      '</strong><span>' + total + ' лид.</span></div><div class="crm-workload-track"><progress max="100" value="' + width + '" aria-label="Относительная нагрузка агента"></progress></div>' +
      '<div class="crm-workload-breakdown"><span>Активные: ' + (Number(item.active) || 0) + '</span><span>Квалифицированы: ' + (Number(item.qualified) || 0) +
      '</span><span>Закрыты: ' + (Number(item.closed) || 0) + '</span></div>' +
      '<div class="crm-workload-breakdown"><span>Открытые задачи: ' + openTasks + '</span><span>Просрочены: ' + overdueTasks +
      '</span><span>На сегодня: ' + dueTodayTasks + '</span></div></article>';
  }).join('');
  main.innerHTML = '<div class="crm-heading"><div><p class="crm-eyebrow">АГЕНТСТВО</p><h1>Нагрузка по лидам и задачам</h1><p>Распределение лидов и открытых задач между активными агентами.</p></div><div class="crm-heading-actions"><button class="crm-button crm-secondary" data-crm-reload>Обновить</button><button class="crm-button" data-crm-view="leads">К лидам</button></div></div>' +
    '<div class="crm-workload-summary"><article><span>Всего лидов</span><strong>' + (Number(summary.totalLeads) || 0) + '</strong></article>' +
    '<article><span>Без ответственного</span><strong>' + (Number(summary.unassignedLeads) || 0) + '</strong></article>' +
    '<article><span>У неактивных / неизвестных ответственных</span><strong>' + (Number(summary.inactiveOwnerLeads) || 0) + '</strong></article>' +
    '<article><span>Открытые задачи у неактивных / иных исполнителей</span><strong>' + (Number(summary.openTasksForInactiveOwners) || 0) + '</strong></article></div>' +
    '<section class="crm-panel"><h2>По агентам</h2>' +
    (rows || '<p class="crm-footnote">Активные агенты не найдены.</p>') +
    '</section>' +
    '<p class="crm-footnote">Сводка построена по агрегированным данным. Содержимое задач, контактов и личные заметки не загружаются. Просроченные задачи могут одновременно входить в число задач на сегодня.</p>';
}


function crmBuyerMatchingContent(lead) {
  const state = crmState.buyerMatching;
  if (state.leadId !== lead.lead_id || state.loading) return '<p class="crm-footnote" aria-live="polite">Загружаем требования, shortlist и предложения каталога…</p>';
  const req = state.requirement || {};
  const value = key => req[key] ?? '';
  const arrayValue = key => Array.isArray(req[key]) ? req[key].join(', ') : '';
  const importance = req.criterion_importance || {};
  const field = (name, label, current, type = 'text', attrs = '') =>
    '<label class="crm-bm-field"><span>' + label + '</span><input name="' + name + '" type="' + type + '" value="' + crmEscape(current) + '" ' + attrs + '></label>';
  const importanceField = (key, label, fallback = 'preferred') =>
    '<label class="crm-bm-field"><span>Важность: ' + label + '</span><select name="importance_' + key + '">' +
    [['required','Обязательно'],['preferred','Желательно'],['informational','Для информации']].map(([v,l]) =>
      '<option value="' + v + '" ' + ((importance[key] || fallback) === v ? 'selected' : '') + '>' + l + '</option>').join('') +
    '</select></label>';
  const shortlist = state.shortlist.map(item =>
    '<article class="crm-bm-item"><div><strong>' + crmEscape(item.project_name || 'ЖК') + ' · ' + crmEscape(item.unit_number || 'Объект') +
    '</strong><small>' + crmEscape(item.developer_name || 'Застройщик') + ' · ' + crmEscape(item.city || 'Город не указан') +
    ' · ' + crmEscape(item.price == null ? 'Цена не указана' : String(item.price) + ' ' + (item.currency || 'RUB')) +
    '</small></div><label class="crm-bm-status"><span>Статус</span><select data-bm-shortlist-status="' + crmEscape(item.id) + '">' +
    [['proposed','Предложен'],['presented','Показан'],['interested','Интересен'],['rejected','Отказ'],['removed','Убрать']].map(([v,l]) =>
      '<option value="' + v + '" ' + (item.status === v ? 'selected' : '') + '>' + l + '</option>').join('') +
    '</select></label></article>').join('');
  const suggestions = state.suggestions.map(item => {
    const match = item.matchingV2 || {};
    const disposition = { qualified: 'Подходит по критериям', needs_review: 'Нужна проверка', near_match: 'Есть расхождения' }[match.disposition] || 'Нет оценки';
    const criteria = (match.criteria || []).map(criterion =>
      '<li><strong>' + crmEscape(criterion.label) + ': ' +
      crmEscape(({match:'Совпадает',mismatch:'Не совпадает',unsupported:'Нет данных в каталоге',unknown:'Не проверено'})[criterion.status] || 'Не проверено') +
      '</strong><small>' + crmEscape(criterion.explanation || '') + '</small></li>').join('');
    return '<article class="crm-bm-suggestion"><div><strong>' + crmEscape(item.project_name || 'ЖК') + ' · ' + crmEscape(item.unit_number || 'Объект') +
      '</strong><small>' + crmEscape(item.developer_name || 'Застройщик') + ' · ' + crmEscape(item.city || 'Город не указан') +
      ' · ' + crmEscape(item.price == null ? 'Цена не указана' : String(item.price) + ' ' + (item.currency || 'RUB')) + '</small></div>' +
      '<p class="crm-footnote">' + crmEscape(disposition) + ' · Покрытие критериев: ' + crmEscape(match.coveragePercent ?? '—') +
      '% · Соответствие предпочтениям: ' + crmEscape(match.preferenceScore == null ? '—' : match.preferenceScore + '%') +
      ' · Качество данных: ' + crmEscape(match.dataConfidence || 'недостаточно') + '</p>' +
      '<p class="crm-footnote">Показатели описывают соответствие критериям поиска, а не платёжеспособность или вероятность покупки.</p>' +
      '<details><summary>Объяснение подбора</summary><ul>' + criteria + '</ul></details>' +
      '<button class="crm-button crm-secondary" type="button" data-bm-add="' + crmEscape(item.id) + '">Добавить в shortlist</button></article>';
  }).join('');
  return (state.error ? '<p class="crm-inline-error" role="alert">' + crmEscape(state.error) + '</p>' : '') +
    '<form id="crmBuyerRequirementForm" class="crm-form" data-lead-id="' + crmEscape(lead.lead_id) + '">' +
    '<div class="crm-bm-grid">' +
    field('city','Город',value('city')) + field('districts','Районы (через запятую)',arrayValue('districts')) +
    field('budgetMin','Бюджет от, ₽',value('budget_min'),'number','min="0" step="1"') +
    field('budgetMax','Бюджет до, ₽',value('budget_max'),'number','min="0" step="1"') +
    '<p class="crm-footnote crm-bm-wide">Диапазон фиксируется со слов покупателя и используется для поиска. Это не подтверждение платёжеспособности и не порог допуска.</p>' +
    field('roomsMin','Комнат от',value('rooms_min'),'number','min="0" step="1"') +
    field('roomsMax','Комнат до',value('rooms_max'),'number','min="0" step="1"') +
    field('areaMinSqm','Площадь от, м²',value('area_min_sqm'),'number','min="0" step="0.01"') +
    field('areaMaxSqm','Площадь до, м²',value('area_max_sqm'),'number','min="0" step="0.01"') +
    '<label class="crm-bm-field"><span>Тип недвижимости</span><select name="propertyType">' +
    [['apartment','Квартира'],['house','Дом'],['townhouse','Таунхаус'],['land','Участок'],['commercial','Коммерческая'],['other','Другое']].map(([v,l]) =>
      '<option value="' + v + '" ' + ((value('property_type') || 'apartment') === v ? 'selected' : '') + '>' + l + '</option>').join('') +
    '</select></label>' +
    '<label class="crm-bm-field"><span>Ипотека рассматривается?</span><select name="mortgagePreferred">' +
    '<option value="" ' + (value('mortgage_preferred') == null ? 'selected' : '') + '>Не указано</option>' +
    '<option value="true" ' + (value('mortgage_preferred') === true ? 'selected' : '') + '>Предпочтительно</option>' +
    '<option value="false" ' + (value('mortgage_preferred') === false ? 'selected' : '') + '>Не требуется</option>' +
    '</select><small>Предпочтение покупателя, не заявка и не одобрение банка.</small></label>' +
    field('paymentMethods','Способ финансирования (через запятую)',arrayValue('payment_methods')) +
    field('desiredMoveIn','Желаемый срок переезда',value('desired_move_in'),'date') +
    '<label class="crm-bm-field crm-bm-check"><span><input type="checkbox" name="propertyTypeExplicit" ' + (value('property_type_explicit') === true ? 'checked' : '') + '> Тип недвижимости явно подтверждён покупателем</span></label>' +
    importanceField('city','Город') + importanceField('districts','Район','informational') +
    importanceField('budget','Бюджет') + importanceField('rooms','Количество комнат') +
    importanceField('area','Площадь') + importanceField('propertyType','Тип недвижимости','informational') +
    '<label class="crm-bm-field crm-bm-wide"><span>Комментарий к требованиям</span><textarea name="notes" rows="3" maxlength="3000">' +
    crmEscape(value('notes')) + '</textarea><small>Фиксируйте только сведения, необходимые для подбора и следующего действия. Отделяйте слова клиента от подтверждённых данных. Не записывайте паспортные данные, реквизиты и банковские документы.</small></label>' +
    '</div><button class="crm-button" type="submit">Сохранить требования и пересчитать подбор</button>' +
    '<p class="crm-inline-error" id="crmBuyerRequirementError" role="alert"></p></form>' +
    '<section class="crm-bm-section"><h3>Shortlist · ' + state.shortlist.length + '</h3>' +
    (shortlist || '<p class="crm-footnote">Объекты пока не добавлены.</p>') + '</section>' +
    '<section class="crm-bm-section"><h3>Предложения каталога · ' + state.suggestions.length + '</h3>' +
    (suggestions || '<p class="crm-footnote">Нет предложений. Заполните требования или проверьте актуальность каталога.</p>') + '</section>' +
    '<p class="crm-footnote">Подбор не резервирует объект и не подтверждает его доступность. Наличие и условия необходимо повторно подтвердить у застройщика.</p>';
}
function crmBuyerMatchingPanel(lead) {
  return '<section class="crm-panel crm-buyer-matching" id="crmBuyerMatchingPanel"><div class="crm-panel-heading"><h2>Требования покупателя и подбор</h2>' +
    '<button class="crm-button crm-secondary" type="button" data-bm-refresh>Обновить</button></div>' +
    '<div id="crmBuyerMatchingContent">' + crmBuyerMatchingContent(lead) + '</div></section>';
}
function crmRenderBuyerMatchingPanel() {
  const lead = crmState.selectedLead;
  const target = document.querySelector('#crmBuyerMatchingContent');
  if (!lead || !target || lead.request_type !== 'purchase') return;
  target.innerHTML = crmBuyerMatchingContent(lead);
}
async function crmLoadBuyerMatching(leadId) {
  const requestSequence = ++crmState.buyerMatchingRequestSequence;
  crmState.buyerMatching = { leadId, loading: true, error: '', requirement: null, shortlist: [], suggestions: [] };
  crmRenderBuyerMatchingPanel();
  try {
    const data = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/buyer-matching');
    if (requestSequence !== crmState.buyerMatchingRequestSequence ||
        crmState.selectedLead?.lead_id !== leadId || crmState.view !== 'leads') return;
    crmState.buyerMatching = {
      leadId, loading: false, error: '',
      requirement: data.requirement || null,
      shortlist: Array.isArray(data.shortlist) ? data.shortlist : [],
      suggestions: Array.isArray(data.suggestions) ? data.suggestions : []
    };
  } catch (error) {
    if (requestSequence !== crmState.buyerMatchingRequestSequence ||
        crmState.selectedLead?.lead_id !== leadId || crmState.view !== 'leads') return;
    crmState.buyerMatching = { ...crmState.buyerMatching, loading: false, error: error.message };
  }
  crmRenderBuyerMatchingPanel();
}
async function crmSubmitBuyerRequirement(event) {
  event.preventDefault();
  const form = event.target;
  const leadId = form.dataset.leadId;
  const error = form.querySelector('#crmBuyerRequirementError');
  const button = form.querySelector('button[type="submit"]');
  if (!leadId || crmState.selectedLead?.lead_id !== leadId) {
    error.textContent = 'Карточка лида больше не выбрана.';
    return;
  }
  const data = new FormData(form);
  const number = key => data.get(key) === '' ? null : Number(data.get(key));
  const mortgage = data.get('mortgagePreferred');
  const body = {
    city: String(data.get('city') || '').trim(),
    districts: String(data.get('districts') || '').split(',').map(x => x.trim()).filter(Boolean),
    budgetMin: number('budgetMin'), budgetMax: number('budgetMax'),
    roomsMin: number('roomsMin'), roomsMax: number('roomsMax'),
    areaMinSqm: number('areaMinSqm'), areaMaxSqm: number('areaMaxSqm'),
    propertyType: data.get('propertyType') || 'apartment',
    propertyTypeExplicit: data.get('propertyTypeExplicit') === 'on',
    mortgagePreferred: mortgage === '' ? null : mortgage === 'true',
    paymentMethods: String(data.get('paymentMethods') || '').split(',').map(x => x.trim()).filter(Boolean),
    desiredMoveIn: data.get('desiredMoveIn') || null,
    criterionImportance: Object.fromEntries(['city','districts','budget','rooms','area','propertyType'].map(key =>
      [key, data.get('importance_' + key) || 'informational'])),
    notes: String(data.get('notes') || ''),
    requestId: crypto.randomUUID()
  };
  button.disabled = true;
  error.textContent = '';
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/buyer-requirement', {
      method: 'POST', body: JSON.stringify(body)
    });
    if (crmState.selectedLead?.lead_id === leadId) await crmLoadBuyerMatching(leadId);
  } catch (failure) {
    if (crmState.selectedLead?.lead_id === leadId && error.isConnected) error.textContent = failure.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}
async function crmAddBuyerProperty(button) {
  const leadId = crmState.selectedLead?.lead_id;
  const selectionSequence = crmState.selectedLeadRequestSequence;
  const propertyId = button?.dataset.bmAdd;
  const isCurrent = () => crmState.selectedLead?.lead_id === leadId &&
    selectionSequence === crmState.selectedLeadRequestSequence && crmState.view === 'leads';
  if (!leadId || !propertyId || button.disabled) return;
  button.disabled = true;
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/shortlist', {
      method: 'POST', body: JSON.stringify({ propertyId, requestId: crypto.randomUUID() })
    });
    if (!isCurrent()) return;
    await crmLoadBuyerMatching(leadId);
  } catch (error) {
    if (isCurrent()) {
      crmState.buyerMatching.error = error.message;
      crmRenderBuyerMatchingPanel();
    }
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}
async function crmUpdateBuyerShortlistStatus(select) {
  const leadId = crmState.selectedLead?.lead_id;
  const selectionSequence = crmState.selectedLeadRequestSequence;
  const itemId = select?.dataset.bmShortlistStatus;
  const isCurrent = () => crmState.selectedLead?.lead_id === leadId &&
    selectionSequence === crmState.selectedLeadRequestSequence && crmState.view === 'leads';
  if (!leadId || !itemId || select.disabled) return;
  select.disabled = true;
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/shortlist/' + encodeURIComponent(itemId), {
      method: 'PATCH', body: JSON.stringify({ status: select.value, requestId: crypto.randomUUID() })
    });
    if (!isCurrent()) return;
    await crmLoadBuyerMatching(leadId);
  } catch (error) {
    if (isCurrent()) {
      crmState.buyerMatching.error = error.message;
      crmRenderBuyerMatchingPanel();
    }
  } finally {
    if (select.isConnected) select.disabled = false;
  }
}

function crmRenderLeadDetail(lead) {
  const main = document.querySelector('#crmMain');
  const manager = crmState.user?.role === 'manager';
  const status = String(lead.status || '');
  const lifecycleVersion = Number(lead.lifecycle_version);
  const canChangeStatus = ['agent', 'manager'].includes(crmState.user?.role) &&
    Number.isSafeInteger(lifecycleVersion) && lifecycleVersion > 0;
  let statusControls = '<p class="crm-footnote">Операционное изменение статуса недоступно для этой записи.</p>';
  if (canChangeStatus && status === 'new') {
    statusControls = '<form id="crmLeadStatusForm" class="crm-form" data-target-status="in_progress"><p>Начните работу с лидом. Квалификация и коммерческий результат не меняются.</p><button class="crm-button" type="submit">Начать работу</button><p class="crm-inline-error" id="crmLeadStatusError" role="alert"></p></form>';
  } else if (canChangeStatus && status === 'in_progress') {
    statusControls = '<form id="crmLeadStatusForm" class="crm-form" data-target-status="closed"><label>Причина завершения работы агентства<textarea name="reason" rows="3" maxlength="500" required></textarea></label><button class="crm-button" type="submit">Закрыть работу по лиду</button><p class="crm-inline-error" id="crmLeadStatusError" role="alert"></p><p class="crm-footnote">Закрытие заблокировано, пока у лида есть открытые задачи.</p></form>';
  } else if (canChangeStatus && status === 'closed' && manager) {
    statusControls = '<form id="crmLeadStatusForm" class="crm-form" data-target-status="in_progress"><label>Причина повторного открытия<textarea name="reason" rows="3" maxlength="500" required></textarea></label><button class="crm-button" type="submit">Вернуть в работу</button><p class="crm-inline-error" id="crmLeadStatusError" role="alert"></p></form>';
  } else if (status === 'closed' && !manager) {
    statusControls = '<p class="crm-footnote">Закрытый лид может повторно открыть только менеджер.</p>';
  } else if (status === 'qualified') {
    statusControls = '<p class="crm-footnote">Это сохранённый исторический статус. Новые переходы выполняются через отдельную операционную модель.</p>';
  } else if (!canChangeStatus) {
    statusControls = '<p class="crm-footnote">Версия статуса недоступна. Обновите карточку после проверки схемы.</p>';
  }
  crmState.interactionItems = [];
  crmState.interactionBefore = null;
  main.innerHTML = `
    <div class="crm-heading"><div><p class="crm-eyebrow">КАРТОЧКА ЛИДА</p><h1>${crmEscape(crmLeadLabel(lead))}</h1><p>Поступил ${crmEscape(crmDate(lead.received_at))}</p></div><button class="crm-button crm-secondary" data-crm-back>К списку</button></div>
    <section class="crm-panel crm-detail-grid">
      <div><span>Квалификация</span><strong>${crmEscape(lead.qualification_status || 'pending')}</strong></div>
      <div><span>Причина дисквалификации</span><strong>${crmEscape(lead.disqualification_reason || '—')}</strong></div>
      <div><span>Источник</span><strong>${crmEscape(lead.source || '—')}</strong></div>
      <div><span>Интерес</span><strong>${crmEscape(lead.interest || lead.property || '—')}</strong></div>
      <div><span>Следующее действие</span><strong>${crmEscape(lead.next_action || '—')}</strong></div>
      <div><span>Ответственный</span><strong>${crmEscape(lead.responsible_user_id || 'Не назначен')}</strong></div>
      ${manager ? '' : `<div><span>Контакт</span><strong>${crmEscape(lead.contact_name || '—')}</strong></div><div><span>Телефон</span><strong>${crmEscape(lead.contact_phone || '—')}</strong></div><div><span>Email</span><strong>${crmEscape(lead.contact_email || '—')}</strong></div>`}
      
    </section>
    <section class="crm-panel">
      <h2>Операционный статус</h2>
      <p>Текущий статус: <strong>${crmEscape(status || '—')}</strong></p>
      ${statusControls}
    </section>
    <section class="crm-panel">
      <h2>Квалификация обращения</h2>
      <form id="crmQualificationForm" class="crm-form">
        <label>Результат квалификации<select name="qualificationStatus">
          <option value="pending" ${(lead.qualification_status || 'pending') === 'pending' ? 'selected' : ''}>Ожидает оценки</option>
          <option value="qualified" ${lead.qualification_status === 'qualified' ? 'selected' : ''}>Квалифицирован</option>
          <option value="disqualified" ${lead.qualification_status === 'disqualified' ? 'selected' : ''}>Дисквалифицирован</option>
        </select></label>
        <label>Причина дисквалификации (обязательна для статуса «Дисквалифицирован»)
          <textarea name="disqualificationReason" rows="3" maxlength="500">${crmEscape(lead.disqualification_reason || '')}</textarea>
        </label>
        <button class="crm-button" type="submit">Сохранить квалификацию</button>
        <p class="crm-inline-error" id="crmQualificationError" role="alert"></p>
      </form>
    </section>
    ${lead.request_type === 'purchase' ? crmBuyerMatchingPanel(lead) : ''}
    ${manager ? '<section class="crm-panel"><h2>Назначение</h2><p>Назначение лида доступно через защищённый серверный процесс. При переназначении можно передать открытые задачи новому ответственному. Для каждой задачи требуется явно выбрать исполнителя.</p><button class="crm-button" data-crm-assignment-preview>Проверить назначение и задачи</button><div id="crmAssignment"></div></section>' : status === 'closed' ? '<p class="crm-footnote">Лид закрыт. Чтобы продолжить работу и создавать новые задачи, менеджер должен повторно открыть его.</p>' : `
      <section class="crm-panel"><h2>Зафиксировать взаимодействие</h2><form id="crmInteractionForm" class="crm-form">
        <label>Канал<select name="channel"><option value="phone">Телефон</option><option value="messenger">Мессенджер</option><option value="email">Email</option><option value="meeting">Встреча</option><option value="other">Другое</option></select></label>
        <label>Направление<select name="direction"><option value="outbound">Исходящее</option><option value="inbound">Входящее</option><option value="internal">Внутреннее</option></select></label>
        <label>Результат<input name="outcome" maxlength="200" placeholder="Например: договорились о звонке"></label>
        <label class="crm-wide"><input name="hasNextTask" type="checkbox" checked> Создать следующую задачу</label>
        <label data-next-task-field>Следующая задача<input name="taskTitle" required maxlength="200" value="Связаться с клиентом"></label>
        <label data-next-task-field>Срок следующей задачи<input name="dueAt" type="datetime-local" required></label>
        <label data-next-task-field>Приоритет<select name="priority"><option value="normal">Обычный</option><option value="low">Низкий</option><option value="high">Высокий</option><option value="urgent">Срочный</option></select></label>
        <label class="crm-wide" data-no-next-action-field hidden>Почему следующий шаг не требуется?<input name="noNextActionReason" maxlength="200" placeholder="Например: клиент самостоятельно вернётся после согласования"></label>
        <label class="crm-wide">Заметка<textarea name="notes" rows="3" maxlength="5000"></textarea></label>
        <button class="crm-button" type="submit">Сохранить взаимодействие</button><p class="crm-inline-error" id="crmInteractionError" role="alert"></p>
      </form></section>
      <section class="crm-panel"><h2>История взаимодействий</h2><div id="crmInteractionTimeline" aria-live="polite">Загружаем историю…</div></section>`}
    <p class="crm-footnote">Доступ к контакту и действиям повторно проверяется Event Core при каждом запросе.</p>`;
  const qualificationForm = main.querySelector('#crmQualificationForm');
  const qualificationStatus = qualificationForm.querySelector('[name="qualificationStatus"]');
  const disqualificationReason = qualificationForm.querySelector('[name="disqualificationReason"]');
  const syncQualificationReason = () => {
    disqualificationReason.required = qualificationStatus.value === 'disqualified';
    disqualificationReason.setAttribute('aria-required', String(disqualificationReason.required));
  };
  qualificationStatus.addEventListener('change', () => {
    if (qualificationStatus.value !== 'disqualified') disqualificationReason.value = '';
    syncQualificationReason();
  });
  syncQualificationReason();
  qualificationForm.addEventListener('submit', crmSubmitQualification);
  const leadStatusForm = main.querySelector('#crmLeadStatusForm');
  if (leadStatusForm) leadStatusForm.addEventListener('submit', crmSubmitLeadStatus);
  if (!manager) {
    const interactionForm = main.querySelector('#crmInteractionForm');
    if (interactionForm) {
      const due = new Date(Date.now() + 24 * 60 * 60 * 1000);
      due.setMinutes(due.getMinutes() - due.getTimezoneOffset());
      const input = interactionForm.querySelector('[name="dueAt"]');
      input.value = due.toISOString().slice(0, 16);
      interactionForm.addEventListener('input', () => {
        delete interactionForm.dataset.idempotencyKey;
        delete interactionForm.dataset.occurredAt;
      });
      interactionForm.addEventListener('change', event => {
        delete interactionForm.dataset.idempotencyKey;
        delete interactionForm.dataset.occurredAt;
        if (event.target.name === 'hasNextTask') crmSyncInteractionFollowUp(interactionForm);
      });
      crmSyncInteractionFollowUp(interactionForm);
      interactionForm.addEventListener('submit', crmSubmitInteraction);
    }
  }
}


async function crmSubmitLeadStatus(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const error = form.querySelector('#crmLeadStatusError');
  const leadId = crmState.selectedLead?.lead_id;
  const requestSequence = crmState.selectedLeadRequestSequence;
  const targetStatus = form.dataset.targetStatus;
  const reason = String(new FormData(form).get('reason') || '').trim();
  if (!leadId || !['in_progress', 'closed'].includes(targetStatus)) {
    error.textContent = 'Карточка лида больше не выбрана.';
    return;
  }
  if ((targetStatus === 'closed' || crmState.selectedLead?.status === 'closed') && !reason) {
    error.textContent = 'Укажите причину этого действия.';
    return;
  }
  const expectedLifecycleVersion = Number(crmState.selectedLead?.lifecycle_version);
  if (!Number.isSafeInteger(expectedLifecycleVersion) || expectedLifecycleVersion < 1) {
    error.textContent = 'Не удалось определить версию статуса. Обновите карточку.';
    return;
  }
  error.textContent = '';
  button.disabled = true;
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/status', {
      method: 'PATCH',
      body: JSON.stringify({
        status: targetStatus,
        ...(reason ? { reason } : {}),
        expectedLifecycleVersion
      })
    });
    if (requestSequence !== crmState.selectedLeadRequestSequence ||
        crmState.view !== 'leads' || crmState.selectedLead?.lead_id !== leadId) return;
    await crmOpenLead(leadId);
  } catch (failure) {
    if (requestSequence === crmState.selectedLeadRequestSequence &&
        crmState.view === 'leads' && crmState.selectedLead?.lead_id === leadId &&
        error.isConnected) error.textContent = failure.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

async function crmSubmitQualification(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const error = form.querySelector('#crmQualificationError');
  const values = new FormData(form);
  const qualificationStatus = String(values.get('qualificationStatus') || '');
  const disqualificationReason = String(values.get('disqualificationReason') || '').trim();
  error.textContent = '';
  if (qualificationStatus === 'disqualified' && !disqualificationReason) {
    error.textContent = 'Укажите причину дисквалификации.';
    return;
  }
  if (qualificationStatus !== 'disqualified' && disqualificationReason) {
    error.textContent = 'Причину нужно очистить, если лид не дисквалифицирован.';
    return;
  }
  const leadId = crmState.selectedLead?.lead_id;
  const requestSequence = crmState.selectedLeadRequestSequence;
  if (!leadId) {
    error.textContent = 'Карточка лида больше не выбрана.';
    return;
  }
  button.disabled = true;
  try {
    const data = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/qualification', {
      method: 'PATCH',
      body: JSON.stringify({ qualificationStatus, disqualificationReason })
    });
    if (requestSequence !== crmState.selectedLeadRequestSequence ||
        crmState.view !== 'leads' || crmState.selectedLead?.lead_id !== leadId) return;
    crmState.selectedLead = { ...crmState.selectedLead, ...data.item };
    crmRenderLeadDetail(crmState.selectedLead);
    if (crmState.user?.role === 'agent') await crmLoadInteractions(leadId);
  } catch (failure) {
    if (requestSequence === crmState.selectedLeadRequestSequence &&
        crmState.view === 'leads' && crmState.selectedLead?.lead_id === leadId &&
        error.isConnected) error.textContent = failure.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

async function crmLoadLeads({ append = false } = {}) {
  crmState.assignmentRequestSequence += 1;
  crmState.selectedLeadRequestSequence += 1;
  crmState.interactionRequestSequence += 1;
  const requestSequence = ++crmState.leadRequestSequence;
  const before = append ? crmState.leadBefore : null;
  const query = new URLSearchParams({ limit: '50' });
  if (before) query.set('before', before);
  try {
    const data = await crmRequest('/api/crm/leads?' + query.toString());
    if (requestSequence !== crmState.leadRequestSequence) return false;
    const rows = Array.isArray(data.items) ? data.items : [];
    crmState.leads = append ? [...crmState.leads, ...rows] : rows;
    crmState.leadBefore = rows.length === 50 ? rows[rows.length - 1].received_at + '|' + rows[rows.length - 1].lead_id : null;
    if (crmState.view === 'leads') crmRenderLeads();
    return true;
  } catch (error) {
    if (requestSequence !== crmState.leadRequestSequence || !['leads', 'workload'].includes(crmState.view)) return false;
    throw error;
  }
}

async function crmSubmitLead(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const error = form.querySelector('#crmCreateLeadError');
  const button = form.querySelector('button[type="submit"]');
  const values = new FormData(form);
  const name = String(values.get('name') || '').trim();
  const phone = String(values.get('phone') || '').trim();
  const email = String(values.get('email') || '').trim();
  error.textContent = '';
  if (!name || (!phone && !email)) {
    error.textContent = 'Укажите имя контакта и телефон или email.';
    return;
  }
  const requestId = form.dataset.requestId || (form.dataset.requestId = crypto.randomUUID());
  button.disabled = true;
  try {
    await crmRequest('/api/crm/leads', {
      method: 'POST',
      body: JSON.stringify({
        requestId,
        requestType: 'purchase',
        contact: { name, phone, email },
        source: String(values.get('source') || '').trim(),
        channel: String(values.get('channel') || ''),
        interest: String(values.get('interest') || '').trim()
      })
    });
    delete form.dataset.requestId;
    crmState.createLeadOpen = false;
    crmState.createLeadNotice = 'Лид создан и добавлен в воронку.';
    await crmLoadLeads();
  } catch (failure) {
    error.textContent = failure.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

async function crmLoadTasks({ append = false } = {}) {
  const requestSequence = ++crmState.taskRequestSequence;
  const before = append ? crmState.taskBefore : null;
  const query = new URLSearchParams({ limit: '50' });
  if (before) query.set('before', before);
  try {
    const data = await crmRequest('/api/crm/tasks?' + query.toString());
    if (requestSequence !== crmState.taskRequestSequence || crmState.view !== 'tasks') return;
    const rows = Array.isArray(data.items) ? data.items : [];
    crmState.tasks = append ? [...crmState.tasks, ...rows] : rows;
    crmState.taskBefore = rows.length === 50 ? rows[rows.length - 1].created_at + '|' + rows[rows.length - 1].id : null;
    crmRenderTasks();
  } catch (error) {
    if (requestSequence === crmState.taskRequestSequence && crmState.view === 'tasks') throw error;
  }
}

async function crmOpenLead(id) {
  crmState.assignmentRequestSequence += 1;
  crmState.buyerMatchingRequestSequence += 1;
  crmState.buyerMatching = { leadId: '', loading: false, error: '', requirement: null, shortlist: [], suggestions: [] };
  const requestSequence = ++crmState.selectedLeadRequestSequence;
  crmState.interactionRequestSequence += 1;
  const main = document.querySelector('#crmMain');
  main.innerHTML = '<div class="crm-loading">Загружаем карточку…</div>';
  try {
    const data = await crmRequest('/api/crm/leads/' + encodeURIComponent(id));
    if (requestSequence !== crmState.selectedLeadRequestSequence || crmState.view !== 'leads') return;
    crmState.selectedLead = data.item;
    crmRenderLeadDetail(data.item);
    if (data.item.request_type === 'purchase') void crmLoadBuyerMatching(id);
    if (crmState.user?.role === 'agent') await crmLoadInteractions(id);
  } catch (error) {
    if (requestSequence !== crmState.selectedLeadRequestSequence || crmState.view !== 'leads') return;
    throw error;
  }
}

function crmRenderInteractions(target) {
  if (!crmState.interactionItems.length) {
    target.innerHTML = '<p class="crm-footnote">Взаимодействий пока нет.</p>';
    return;
  }
  const channels = { phone: 'Телефон', messenger: 'Мессенджер', email: 'Email', meeting: 'Встреча', other: 'Другое' };
  const directions = { inbound: 'Входящее', outbound: 'Исходящее', internal: 'Внутреннее' };
  target.innerHTML = crmState.interactionItems.map(item =>
    '<article class="crm-interaction-entry"><div class="crm-interaction-meta"><strong>' +
    crmEscape(channels[item.channel] || item.channel) + ' · ' + crmEscape(directions[item.direction] || item.direction) +
    '</strong><time>' + crmEscape(crmDate(item.occurredAt)) + '</time></div>' +
    '<p class="crm-interaction-outcome">' + crmEscape(item.outcome || 'Без указанного результата') + '</p>' +
    (item.notes ? '<p class="crm-interaction-notes">' + crmEscape(item.notes) + '</p>' : '') +
    '</article>'
  ).join('') + (crmState.interactionBefore
    ? '<button type="button" class="crm-button crm-secondary" data-crm-more-interactions>Загрузить ещё</button>'
    : '');
}

async function crmLoadInteractions(leadId, { append = false } = {}) {
  const target = document.querySelector('#crmInteractionTimeline');
  if (!target || crmState.user?.role !== 'agent') return;
  const requestSequence = ++crmState.interactionRequestSequence;
  if (!append) {
    crmState.interactionItems = [];
    crmState.interactionBefore = null;
    target.textContent = 'Загружаем историю…';
  }
  const before = append ? crmState.interactionBefore : null;
  const query = new URLSearchParams({ limit: '50' });
  if (before) query.set('before', before);
  const moreButton = target.querySelector('[data-crm-more-interactions]');
  if (moreButton) moreButton.disabled = true;
  try {
    const data = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/interactions?' + query.toString());
    if (requestSequence !== crmState.interactionRequestSequence || crmState.selectedLead?.lead_id !== leadId) return;
    const items = Array.isArray(data.items) ? data.items : [];
    crmState.interactionItems = append ? [...crmState.interactionItems, ...items] : items;
    crmState.interactionBefore = items.length === 50 ? (items[items.length - 1].cursor || null) : null;
    crmRenderInteractions(target);
  } catch (failure) {
    if (requestSequence === crmState.interactionRequestSequence && crmState.selectedLead?.lead_id === leadId) {
      if (append) {
        crmRenderInteractions(target);
        const error = document.createElement('p');
        error.className = 'crm-inline-error';
        error.textContent = failure.message;
        target.append(error);
      } else {
        target.innerHTML = '<p class="crm-inline-error">' + crmEscape(failure.message) + '</p>';
      }
    }
  }
}

function crmSyncInteractionFollowUp(form) {
  const enabled = form.querySelector('[name="hasNextTask"]').checked;
  form.querySelectorAll('[data-next-task-field]').forEach(label => {
    label.hidden = !enabled;
    const input = label.querySelector('input, select');
    input.required = enabled && input.name !== 'priority';
    input.disabled = !enabled;
  });
  const reason = form.querySelector('[name="noNextActionReason"]');
  reason.closest('[data-no-next-action-field]').hidden = enabled;
  reason.required = !enabled;
  reason.disabled = enabled;
  const outcome = form.querySelector('[name="outcome"]');
  outcome.disabled = !enabled;
  if (!enabled) outcome.value = '';
  else reason.value = '';
}

async function crmSubmitInteraction(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const error = form.querySelector('#crmInteractionError');
  const values = new FormData(form);
  const hasNextTask = values.get('hasNextTask') === 'on';
  const noNextActionReason = String(values.get('noNextActionReason') || '').trim();
  const dueAt = hasNextTask ? new Date(values.get('dueAt')) : null;
  if (hasNextTask && Number.isNaN(dueAt?.getTime())) {
    error.textContent = 'Укажите корректный срок следующей задачи.';
    return;
  }
  if (!hasNextTask && !noNextActionReason) {
    error.textContent = 'Укажите причину, почему следующий шаг не требуется.';
    return;
  }
  error.textContent = '';
  button.disabled = true;
  const idempotencyKey = form.dataset.idempotencyKey || (form.dataset.idempotencyKey = crypto.randomUUID());
  const occurredAt = form.dataset.occurredAt || (form.dataset.occurredAt = new Date().toISOString());
  try {
    await crmRequest('/api/crm/leads/' + encodeURIComponent(crmState.selectedLead.lead_id) + '/interactions', {
      method: 'POST',
      body: JSON.stringify({
        idempotencyKey,
        channel: values.get('channel'),
        direction: values.get('direction'),
        occurredAt,
        notes: values.get('notes') || '',
        ...(hasNextTask ? {
          outcome: values.get('outcome') || '',
          nextTask: {
            title: values.get('taskTitle'),
            dueAt: dueAt.toISOString(),
            priority: values.get('priority')
          }
        } : { noNextActionReason })
      })
    });
    delete form.dataset.idempotencyKey;
    delete form.dataset.occurredAt;
    error.textContent = hasNextTask
      ? 'Взаимодействие и следующая задача сохранены. Задача появится в разделе «Мои задачи».'
      : 'Взаимодействие и причина отсутствия следующего шага сохранены.';
    await crmLoadInteractions(crmState.selectedLead.lead_id);
    form.reset();
    form.querySelector('[name="taskTitle"]').value = 'Связаться с клиентом';
    const due = new Date(Date.now() + 24 * 60 * 60 * 1000);
    due.setMinutes(due.getMinutes() - due.getTimezoneOffset());
    form.querySelector('[name="dueAt"]').value = due.toISOString().slice(0, 16);
    crmSyncInteractionFollowUp(form);
  } catch (failure) {
    error.textContent = failure.message;
  } finally { button.disabled = false; }
}

async function crmAssignmentPreview() {
  const leadId = crmState.selectedLead?.lead_id;
  if (!leadId) return;
  const selectionSequence = crmState.selectedLeadRequestSequence;
  const requestSequence = ++crmState.assignmentRequestSequence;
  const isCurrent = () => requestSequence === crmState.assignmentRequestSequence &&
    selectionSequence === crmState.selectedLeadRequestSequence &&
    crmState.selectedLead?.lead_id === leadId &&
    crmState.view === 'leads' && crmState.user?.role === 'manager';
  const target = document.querySelector('#crmAssignment');
  if (!target || !isCurrent()) return;
  target.textContent = 'Проверяем назначение и открытые задачи…';
  try {
    const preview = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/assignment');
    if (!isCurrent()) return;
    const tasks = Array.isArray(preview.item?.tasks) ? preview.item.tasks : [];
    const agents = await crmRequest('/api/crm/agents?limit=100');
    if (!isCurrent()) return;
    crmState.agents = Array.isArray(agents.items) ? agents.items : [];
    const currentAssigneeId = preview.item.currentAssigneeId || null;
    const currentAgent = crmState.agents.find(agent => agent.id === currentAssigneeId);
    const targetAgents = crmState.agents.filter(agent => agent.id !== currentAssigneeId);
    const isReassignment = currentAssigneeId !== null;
    const targetOptions = targetAgents.map(agent =>
      '<option value="' + crmEscape(agent.id) + '">' +
      crmEscape(agent.display_name || agent.displayName || agent.email || crmShortId(agent.id)) + '</option>'
    ).join('');
    const taskRows = tasks.map(task => {
      const currentRecipient = crmState.agents.find(agent => agent.id === task.assignedTo);
      const recipientOptions = crmState.agents.map(agent =>
        '<option value="' + crmEscape(agent.id) + '">' +
        crmEscape(agent.display_name || agent.displayName || agent.email || crmShortId(agent.id)) + '</option>'
      ).join('');
      return '<label class="crm-wide crm-task-handoff">Открытая задача · ' + crmEscape(crmShortId(task.taskId)) +
        '<small>Текущий исполнитель: ' + crmEscape(currentRecipient?.display_name || currentRecipient?.displayName || currentRecipient?.email || 'Не найден') +
        ' · Срок: ' + crmEscape(crmDate(task.dueAt)) + ' · Приоритет: ' + crmEscape(task.priority || 'обычный') + '</small>' +
        '<select name="taskRecipient_' + crmEscape(task.taskId) + '" required><option value="">Выберите активного исполнителя…</option>' +
        recipientOptions + '</select></label>';
    }).join('');
    target.innerHTML = '<form id="crmAssignForm" class="crm-form">' +
      '<p class="crm-footnote crm-wide">Текущий ответственный: ' +
      crmEscape(currentAgent?.display_name || currentAgent?.displayName || currentAgent?.email || 'Лид ещё не назначен') +
      '. Версия лида: ' + crmEscape(preview.item.leadVersion) + '.</p>' +
      '<label>Новый ответственный<select name="targetAgentId" required><option value="">Выберите активного агента…</option>' +
      targetOptions + '</select></label>' +
      '<label>Причина переназначения<input name="reason" ' + (isReassignment ? 'required' : '') +
      ' maxlength="1000" placeholder="' + (isReassignment ? 'Обязательно при смене ответственного' : 'Необязательно для первичного назначения') + '"></label>' +
      (tasks.length ? '<div class="crm-task-handoff-list">' + taskRows + '</div>' :
        '<p class="crm-footnote crm-wide">Открытых задач нет. Назначение не требует передачи задач.</p>') +
      (targetAgents.length ? '' : '<p class="crm-inline-error crm-wide" role="alert">Нет другого активного агента, которому можно назначить лид.</p>') +
      '<p class="crm-inline-error crm-wide" id="crmAssignError" role="alert"></p>' +
      '<div class="crm-form-actions"><button class="crm-button" type="submit" ' + (targetAgents.length ? '' : 'disabled') + '>Сохранить назначение и передачу задач</button>' +
      '<button class="crm-button crm-secondary" type="button" data-crm-assignment-refresh>Обновить предпросмотр</button></div>' +
      '</form>';
    const form = target.querySelector('#crmAssignForm');
    form.addEventListener('input', () => { delete form.dataset.requestId; });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      const error = form.querySelector('#crmAssignError');
      const values = new FormData(form);
      const targetAgentId = String(values.get('targetAgentId') || '');
      const reason = String(values.get('reason') || '').trim();
      const taskHandoffs = tasks.map(task => ({
        taskId: task.taskId,
        expectedAssigneeId: task.assignedTo,
        expectedVersion: task.taskVersion,
        newAssigneeId: String(values.get('taskRecipient_' + task.taskId) || '')
      }));
      error.textContent = '';
      if (!targetAgentId || targetAgentId === currentAssigneeId) {
        error.textContent = 'Выберите другого активного агента.';
        return;
      }
      if (isReassignment && !reason) {
        error.textContent = 'Укажите причину переназначения.';
        return;
      }
      if (taskHandoffs.some(item => !item.expectedAssigneeId || !item.newAssigneeId)) {
        error.textContent = 'Выберите активного исполнителя для каждой открытой задачи.';
        return;
      }
      const requestId = form.dataset.requestId || (form.dataset.requestId = crypto.randomUUID());
      button.disabled = true;
      try {
        await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/assignment', {
          method: 'POST',
          body: JSON.stringify({
            targetAgentId,
            expectedCurrentAssigneeId: currentAssigneeId,
            expectedLeadVersion: preview.item.leadVersion,
            requestId,
            reason,
            taskHandoffs
          })
        });
        if (!isCurrent()) return;
        delete form.dataset.requestId;
        await crmLoadLeads();
        if (crmState.view === 'leads' && crmState.selectedLead?.lead_id === leadId) await crmOpenLead(leadId);
      } catch (failure) {
        if (isCurrent()) error.textContent = failure.message;
        if (/KEY_ASSIGNMENT_/.test(failure.message)) delete form.dataset.requestId;
      } finally {
        if (button.isConnected) button.disabled = false;
      }
    });
  } catch (failure) {
    if (isCurrent() && target.isConnected) target.innerHTML = '<p class="crm-inline-error">' + crmEscape(failure.message) + '</p>';
  }
}

async function crmLoadWorkload() {
  if (crmState.user?.role !== 'manager') return;
  const requestSequence = ++crmState.workloadRequestSequence;
  const isCurrent = () => requestSequence === crmState.workloadRequestSequence && crmState.view === 'workload';
  try {
    const data = await crmRequest('/api/crm/workload');
    if (!isCurrent()) return;
    crmState.workloadSummary = data.item;
    crmRenderWorkload();
  } catch (error) {
    if (isCurrent()) crmError(error.message);
  }
}

async function crmSetView(view) {
  if (view === 'workload' && crmState.user?.role !== 'manager') view = 'leads';
  crmState.buyerMatchingRequestSequence += 1;
  crmState.assignmentRequestSequence += 1;
  crmState.taskRequestSequence += 1;
  crmState.workloadRequestSequence += 1;
  crmState.leadRequestSequence += 1;
  crmState.view = view;
  crmShell();
  if (view === 'tasks') await crmLoadTasks();
  else if (view === 'workload') await crmLoadWorkload();
  else await crmLoadLeads();
}

async function crmBootstrap() {
  if (!crmRoot) return;
  const requestSequence = ++crmState.bootstrapRequestSequence;
  crmRoot.hidden = false;
  document.querySelector('.app-shell')?.setAttribute('hidden', '');
  try {
    const data = await crmRequest('/api/crm/me');
    if (requestSequence !== crmState.bootstrapRequestSequence) return;
    crmState.user = data.user;
    if (!['agent', 'manager'].includes(crmState.user?.role)) throw new Error('Для этой роли рабочее пространство первого релиза не настроено.');
    crmState.view = 'leads';
    crmShell();
    await crmLoadLeads();
  } catch (error) {
    if (requestSequence !== crmState.bootstrapRequestSequence) return;
    if (/Сессия завершена/.test(error.message)) window.KEYOS_AUTH?.clear?.();
    else crmError(error.message);
  }
}

function crmResetAfterLogout() {
  crmState.bootstrapRequestSequence += 1;
  crmState.leadRequestSequence += 1;
  crmState.selectedLeadRequestSequence += 1;
  crmState.interactionRequestSequence += 1;
  crmState.taskRequestSequence += 1;
  crmState.workloadRequestSequence += 1;
  crmState.assignmentRequestSequence += 1;
  crmState.buyerMatchingRequestSequence += 1;
  crmState.buyerMatching = { leadId: '', loading: false, error: '', requirement: null, shortlist: [], suggestions: [] };
  crmState.user = null;
  crmState.view = 'leads';
  crmState.leads = [];
  crmState.workloadSummary = null;
  crmState.tasks = [];
  crmState.interactionItems = [];
  crmState.interactionBefore = null;
  crmState.agents = [];
  crmState.selectedLead = null;
  crmState.leadBefore = null;
  crmState.taskBefore = null;
  if (crmRoot) {
    crmRoot.hidden = true;
    crmRoot.replaceChildren();
  }
}

crmRoot?.addEventListener('click', async event => {
  const view = event.target.closest('[data-crm-view]');
  const lead = event.target.closest('[data-crm-lead]');
  try {
    if (view) return await crmSetView(view.dataset.crmView);
    if (lead) return await crmOpenLead(lead.dataset.crmLead);
    if (event.target.closest('[data-crm-back]')) return await crmLoadLeads();
    if (event.target.closest('[data-crm-reload]') || event.target.closest('[data-crm-retry]')) return await (crmState.view === 'tasks' ? crmLoadTasks() : crmState.view === 'workload' ? crmLoadWorkload() : crmLoadLeads());
    if (event.target.closest('[data-crm-create-lead]')) {
      crmState.createLeadOpen = !crmState.createLeadOpen;
      crmState.createLeadNotice = '';
      return crmRenderLeads();
    }
    if (event.target.closest('[data-crm-create-lead-cancel]')) {
      crmState.createLeadOpen = false;
      return crmRenderLeads();
    }
    if (event.target.closest('[data-crm-more-leads]')) return await crmLoadLeads({ append: true });
    if (event.target.closest('[data-crm-more-interactions]')) return await crmLoadInteractions(crmState.selectedLead.lead_id, { append: true });
    if (event.target.closest('[data-crm-more-tasks]')) return await crmLoadTasks({ append: true });
    if (event.target.closest('[data-crm-assignment-preview]')) return await crmAssignmentPreview();
    const addBuyer = event.target.closest('[data-bm-add]');
    if (addBuyer) return await crmAddBuyerProperty(addBuyer);
    if (event.target.closest('[data-bm-refresh]')) return await crmLoadBuyerMatching(crmState.selectedLead?.lead_id);
    if (event.target.closest('[data-crm-assignment-refresh]')) return await crmAssignmentPreview();
    const taskStatusAction = event.target.closest('[data-crm-task-status]');
    if (taskStatusAction) {
      const status = taskStatusAction.dataset.crmTaskStatus;
      const taskId = taskStatusAction.dataset.taskId;
      if (taskStatusAction.disabled || !taskId || !['completed', 'cancelled'].includes(status)) return;
      taskStatusAction.disabled = true;
      try {
        await crmRequest('/api/crm/tasks/' + encodeURIComponent(taskId) + '/status', {
          method: 'PATCH', body: JSON.stringify({ status })
        });
        await crmLoadTasks();
      } catch (error) {
        if (taskStatusAction.isConnected) taskStatusAction.disabled = false;
        throw error;
      }
    }
  } catch (error) { crmError(error.message); }
});
crmRoot?.addEventListener('submit', event => {
  if (event.target.matches('#crmBuyerRequirementForm')) void crmSubmitBuyerRequirement(event);
});
crmRoot?.addEventListener('change', event => {
  const select = event.target.closest('[data-bm-shortlist-status]');
  if (select) void crmUpdateBuyerShortlistStatus(select);
});
window.addEventListener('keyos:authenticated', crmBootstrap);
window.addEventListener('keyos:logout', crmResetAfterLogout);
})();
