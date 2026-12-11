(() => {
  const root = document.querySelector('.app-shell');
  if (!root) return;
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const pick = (item, keys, fallback = '—') => {
    for (const key of keys) {
      const value = item?.[key];
      if (value !== undefined && value !== null && value !== '') return value;
    }
    return fallback;
  };
  const date = (value) => {
    if (!value) return '—';
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleString('ru-RU');
  };
  const state = { user: null, leads: [], tasks: [], current: 'leads', selectedLead: null, error: null };
  let workspace;

  async function api(path) {
    const response = await fetch(path, {
      method: 'GET', cache: 'no-store', credentials: 'same-origin',
      headers: { accept: 'application/json' }
    });
    let body = {};
    try { body = await response.json(); } catch {}
    if (!response.ok) {
      if (response.status === 401) throw new Error('Сессия истекла. Войдите в систему повторно.');
      throw new Error(body.error || 'Не удалось загрузить данные CRM.');
    }
    return body;
  }

  function mount() {
    root.hidden = true;
    workspace = document.createElement('section');
    workspace.id = 'keyosCrmWorkspace';
    workspace.className = 'crm-workspace';
    workspace.innerHTML = `
      <aside class="crm-sidebar">
        <div class="crm-brand"><span class="crm-brand-mark">K</span><span><b>KEY OS</b><small>AGENCY WORKSPACE</small></span></div>
        <div class="crm-workspace-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <nav class="crm-nav" aria-label="CRM">
          <button type="button" data-section="leads" class="active">Лиды</button>
          <button type="button" data-section="tasks">Мои задачи</button>
        </nav>
        <div class="crm-sidebar-foot"><span>Event Core</span><span class="crm-live-dot"></span></div>
      </aside>
      <main class="crm-main">
        <header class="crm-topbar"><div><span class="crm-kicker">KEY OS / CRM</span><h1 id="crmPageTitle">Лиды</h1></div><div class="crm-user"><span id="crmUserRole">Сотрудник</span><b id="crmUserId"></b></div></header>
        <div class="crm-content">
          <div id="crmNotice" class="crm-notice" role="status" aria-live="polite">Подключаем рабочее пространство…</div>
          <section id="crmListView">
            <div class="crm-section-head"><div><h2 id="crmListTitle">Входящие и мои лиды</h2><p id="crmListDescription">Данные загружаются из Event Core с учётом прав текущего сотрудника.</p></div><button id="crmRefresh" class="crm-button" type="button">Обновить</button></div>
            <div id="crmRecords" class="crm-record-list"></div>
          </section>
          <section id="crmDetailView" hidden>
            <button id="crmBack" type="button" class="crm-back">← К списку</button>
            <div id="crmDetail" class="crm-detail"></div>
          </section>
          <footer class="crm-footer">Рабочие данные Event Core · доступ ограничивается серверными правами и областью видимости</footer>
        </div>
      </main>`;
    document.body.append(workspace);
    workspace.querySelectorAll('[data-section]').forEach((button) => {
      button.addEventListener('click', () => {
        state.current = button.dataset.section;
        state.selectedLead = null;
        workspace.querySelectorAll('[data-section]').forEach((node) => node.classList.toggle('active', node === button));
        workspace.querySelector('#crmDetailView').hidden = true;
        workspace.querySelector('#crmListView').hidden = false;
        loadCurrent();
      });
    });
    workspace.querySelector('#crmRefresh').addEventListener('click', loadCurrent);
    workspace.querySelector('#crmBack').addEventListener('click', () => {
      workspace.querySelector('#crmDetailView').hidden = true;
      workspace.querySelector('#crmListView').hidden = false;
    });
  }

  function setNotice(message, kind = 'info') {
    const notice = workspace.querySelector('#crmNotice');
    notice.textContent = message;
    notice.dataset.kind = kind;
    notice.hidden = !message;
  }

  function renderList() {
    const isLeads = state.current === 'leads';
    const items = isLeads ? state.leads : state.tasks;
    workspace.querySelector('#crmPageTitle').textContent = isLeads ? 'Лиды' : 'Мои задачи';
    workspace.querySelector('#crmListTitle').textContent = isLeads ? 'Входящие и мои лиды' : 'Задачи, назначенные мне';
    workspace.querySelector('#crmListDescription').textContent = isLeads
      ? 'Список сформирован сервером в пределах области видимости сотрудника.'
      : 'Задачи загружаются из Event Core в пределах прав текущего сотрудника.';
    const list = workspace.querySelector('#crmRecords');
    if (!items.length) {
      list.innerHTML = '<div class="crm-empty"><b>Пока нет записей</b><span>Когда в системе появятся доступные записи, они отобразятся здесь.</span></div>';
      return;
    }
    list.innerHTML = items.map((item, index) => {
      const id = isLeads ? pick(item, ['lead_id','leadId','id'], '') : pick(item, ['task_id','taskId','id'], '');
      const title = isLeads
        ? pick(item, ['full_name','name','display_name','lead_name','title'], 'Лид без имени')
        : pick(item, ['title','subject','name'], 'Задача без названия');
      const subtitle = isLeads
        ? [pick(item, ['phone','phone_number'], ''), pick(item, ['email'], '')].filter(Boolean).join(' · ')
        : [pick(item, ['status'], ''), date(pick(item, ['due_at','dueAt'], null))].filter(Boolean).join(' · ');
      const meta = isLeads
        ? [pick(item, ['status'], 'Статус не указан'), pick(item, ['source','source_name'], 'Источник не указан'), date(pick(item, ['received_at','created_at','createdAt'], null))].join(' · ')
        : [pick(item, ['priority'], ''), pick(item, ['lead_name','related_lead_name'], '')].filter(Boolean).join(' · ');
      return `<button type="button" class="crm-record" data-record-id="${escapeHtml(id)}" data-index="${index}">
        <span class="crm-record-main"><b>${escapeHtml(title)}</b><small>${escapeHtml(subtitle || 'Дополнительные сведения не указаны')}</small></span>
        <span class="crm-record-meta">${escapeHtml(meta)}</span><span class="crm-record-arrow">›</span>
      </button>`;
    }).join('');
    list.querySelectorAll('[data-record-id]').forEach((button) => {
      button.addEventListener('click', () => isLeads ? openLead(button.dataset.recordId) : openTask(button.dataset.recordId));
    });
  }

  async function loadCurrent() {
    setNotice('Загружаем данные из Event Core…');
    workspace.querySelector('#crmRecords').innerHTML = '<div class="crm-empty">Загрузка…</div>';
    try {
      if (state.current === 'leads') {
        const result = await api('/api/crm/leads?limit=50');
        state.leads = Array.isArray(result.items) ? result.items : [];
      } else {
        const result = await api('/api/crm/tasks?limit=50');
        state.tasks = Array.isArray(result.items) ? result.items : [];
      }
      setNotice('');
      renderList();
    } catch (error) {
      setNotice(error.message, 'error');
      workspace.querySelector('#crmRecords').innerHTML = '<div class="crm-empty"><b>Не удалось загрузить раздел</b><span>Проверьте сессию и доступность Event Core. Демонстрационные данные не подставляются.</span></div>';
    }
  }

  async function openLead(id) {
    if (!id) return;
    setNotice('Загружаем карточку лида…');
    try {
      const result = await api('/api/crm/leads/' + encodeURIComponent(id));
      const item = result.item || result.lead || result;
      const fields = [
        ['Статус', pick(item, ['status'])], ['Источник', pick(item, ['source','source_name'])],
        ['Телефон', pick(item, ['phone','phone_number'])], ['Email', pick(item, ['email'])],
        ['Ответственный', pick(item, ['responsible_name','owner_name','agent_name'])],
        ['Получен', date(pick(item, ['received_at','created_at'], null))]
      ];
      workspace.querySelector('#crmDetail').innerHTML = `
        <article class="crm-detail-card"><p class="crm-kicker">КАРТОЧКА ЛИДА</p><h2>${escapeHtml(pick(item,['full_name','name','display_name','lead_name','title'],'Лид'))}</h2>
        <div class="crm-detail-grid">${fields.map(([label,value]) => `<div><small>${escapeHtml(label)}</small><b>${escapeHtml(value)}</b></div>`).join('')}</div>
        <p class="crm-detail-note">Карточка открыта из защищённого Event Core API. Редактирование и действия будут подключаться отдельными командами с серверной проверкой прав.</p></article>`;
      workspace.querySelector('#crmListView').hidden = true;
      workspace.querySelector('#crmDetailView').hidden = false;
      setNotice('');
    } catch (error) { setNotice(error.message, 'error'); }
  }

  async function openTask(id) {
    if (!id) return;
    setNotice('Загружаем задачу…');
    try {
      const result = await api('/api/crm/tasks/' + encodeURIComponent(id));
      const item = result.item || result;
      workspace.querySelector('#crmDetail').innerHTML = `
        <article class="crm-detail-card"><p class="crm-kicker">КАРТОЧКА ЗАДАЧИ</p><h2>${escapeHtml(pick(item,['title','subject'],'Задача'))}</h2>
        <div class="crm-detail-grid">
          <div><small>Статус</small><b>${escapeHtml(pick(item,['status']))}</b></div>
          <div><small>Приоритет</small><b>${escapeHtml(pick(item,['priority']))}</b></div>
          <div><small>Срок</small><b>${escapeHtml(date(pick(item,['due_at','dueAt'],null)))}</b></div>
          <div><small>Описание</small><b>${escapeHtml(pick(item,['description']))}</b></div>
        </div><p class="crm-detail-note">Просмотр задачи доступен через защищённый Event Core API. Изменение статуса пока не подключено в интерфейсе.</p></article>`;
      workspace.querySelector('#crmListView').hidden = true;
      workspace.querySelector('#crmDetailView').hidden = false;
      setNotice('');
    } catch (error) { setNotice(error.message, 'error'); }
  }

  async function start() {
    if (!workspace) mount();
    try {
      const result = await api('/api/crm/me');
      state.user = result.user || {};
      workspace.querySelector('#crmUserRole').textContent = state.user.role === 'manager' ? 'Руководитель' : 'Агент';
      workspace.querySelector('#crmUserId').textContent = state.user.id ? 'ID ' + state.user.id.slice(0, 8) : '';
      await loadCurrent();
    } catch (error) {
      setNotice(error.message, 'error');
      workspace.querySelector('#crmRecords').innerHTML = '<div class="crm-empty"><b>Нет подтверждённой CRM-сессии</b><span>Повторно войдите в систему. Доступ к данным не будет заменён демо-хранилищем.</span></div>';
    }
  }

  window.addEventListener('keyos:authenticated', start);
  window.addEventListener('keyos:logout', () => { workspace?.remove(); workspace = null; });
})();