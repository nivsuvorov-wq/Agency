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