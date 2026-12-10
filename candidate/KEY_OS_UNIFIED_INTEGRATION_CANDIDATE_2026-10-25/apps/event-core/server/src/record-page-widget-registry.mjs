const ROLES = Object.freeze(['manager','agent']);
const OBJECTS = Object.freeze(['contacts','leads','tasks','interactions','deals']);

const WIDGETS = Object.freeze([
  {key:'summary',label:'Основная информация',description:'Ключевые поля и сводка записи.',category:'record',objects:OBJECTS,roles:ROLES},
  {key:'custom_fields',label:'Пользовательские поля',description:'Значения настраиваемых полей записи.',category:'record',objects:['contacts','leads','tasks','interactions','deals'],roles:['manager']},
  {key:'standard_edit',label:'Редактирование записи',description:'Стандартная форма изменения полей.',category:'editing',objects:['contacts','tasks'],roles:['manager']},
  {key:'custom_edit',label:'Дополнительные поля',description:'Форма изменения пользовательских полей.',category:'editing',objects:['contacts','tasks'],roles:['manager']},
  {key:'lifecycle',label:'Этапы сделки',description:'История переходов и этапов сделки.',category:'real_estate',objects:['deals'],roles:ROLES},
  {key:'relations',label:'Связанные записи',description:'Записи, связанные через metadata relations.',category:'relationships',objects:OBJECTS,roles:ROLES},
  {key:'linked_contact',label:'Связанный контакт',description:'Контакт, связанный с текущей записью.',category:'relationships',objects:['tasks','deals','interactions'],roles:ROLES},
  {key:'contact_leads',label:'Лиды контакта',description:'Лиды, связанные с карточкой контакта.',category:'relationships',objects:['contacts'],roles:ROLES},
  {key:'linked_lead',label:'Связанный лид',description:'Лид, связанный с текущей записью.',category:'relationships',objects:['tasks','deals','interactions'],roles:ROLES}
]);

export function isRecordPageWidgetSupported(widgetKey, objectKey) {
  const widget = WIDGETS.find(item => item.key === widgetKey);
  return Boolean(widget && widget.objects.includes(objectKey));
}

export function isRecordPageWidgetRoleAllowed(widgetKey, objectKey, role) {
  const widget = WIDGETS.find(item => item.key === widgetKey);
  return Boolean(widget && widget.objects.includes(objectKey) && widget.roles.includes(role));
}

export function listRecordPageWidgetCatalog(objectKey) {
  if (!OBJECTS.includes(objectKey)) return [];
  return WIDGETS.filter(widget => widget.objects.includes(objectKey)).map(widget => ({
    key:widget.key,label:widget.label,description:widget.description,category:widget.category,
    roles:[...widget.roles],objectKey
  }));
}
