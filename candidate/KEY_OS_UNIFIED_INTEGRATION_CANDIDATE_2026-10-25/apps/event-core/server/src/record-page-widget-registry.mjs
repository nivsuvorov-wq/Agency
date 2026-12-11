const ROLES = Object.freeze(['manager','agent']);
const OBJECTS = Object.freeze(['contacts','leads','tasks','interactions','deals']);

export const RECORD_PAGE_WIDGET_OBJECTS = Object.freeze([...OBJECTS]);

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

const CONFIG = Object.freeze({
  summary:{defaults:{density:'comfortable',showEmpty:false},fields:[{key:'density',type:'enum',label:'Плотность',options:['compact','comfortable']},{key:'showEmpty',type:'boolean',label:'Показывать пустые поля'}]},
  custom_fields:{defaults:{layout:'grouped',showEmpty:false},fields:[{key:'layout',type:'enum',label:'Отображение',options:['grouped','list']},{key:'showEmpty',type:'boolean',label:'Показывать пустые поля'}]},
  lifecycle:{defaults:{periodDays:30,metrics:['stage_changes','time_in_stage']},fields:[{key:'periodDays',type:'enum',label:'Период',options:[7,30,90,365]},{key:'metrics',type:'multi_enum',label:'Показатели',options:['stage_changes','time_in_stage','conversion']}]},
  relations:{defaults:{limit:20,showEmpty:false},fields:[{key:'limit',type:'enum',label:'Максимум записей',options:[5,10,20,50]},{key:'showEmpty',type:'boolean',label:'Показывать пустые связи'}]},
  contact_leads:{defaults:{limit:10,showDetails:true},fields:[{key:'limit',type:'enum',label:'Максимум лидов',options:[5,10,20,50]},{key:'showDetails',type:'boolean',label:'Показывать подробности'}]},
  linked_contact:{defaults:{showDetails:true},fields:[{key:'showDetails',type:'boolean',label:'Показывать подробности контакта'}]},
  linked_lead:{defaults:{showDetails:true},fields:[{key:'showDetails',type:'boolean',label:'Показывать подробности лида'}]}
});

export function getRecordPageWidgetConfigDefinition(widgetKey, objectKey) {
  if (!isRecordPageWidgetSupported(widgetKey,objectKey)) return null;
  const definition=CONFIG[widgetKey];
  return definition?{defaults:structuredClone(definition.defaults),fields:structuredClone(definition.fields)}:{defaults:{},fields:[]};
}

export function normalizeRecordPageWidgetConfig(widgetKey,objectKey,input) {
  const definition=getRecordPageWidgetConfigDefinition(widgetKey,objectKey);
  if(!definition||!input||typeof input!=='object'||Array.isArray(input))throw Object.assign(new Error('invalid_widget_config'),{status:422});
  const allowed=new Set(definition.fields.map(field=>field.key));
  if(Object.keys(input).some(key=>!allowed.has(key)))throw Object.assign(new Error('invalid_widget_config'),{status:422});
  const output={...definition.defaults};
  for(const field of definition.fields){
    if(!(field.key in input))continue;
    const value=input[field.key];
    if(field.type==='boolean'){
      if(typeof value!=='boolean')throw Object.assign(new Error('invalid_widget_config'),{status:422});
      output[field.key]=value;
    }else if(field.type==='enum'){
      if(!field.options.includes(value))throw Object.assign(new Error('invalid_widget_config'),{status:422});
      output[field.key]=value;
    }else if(field.type==='multi_enum'){
      if(!Array.isArray(value)||value.length>field.options.length||value.some(item=>!field.options.includes(item))||new Set(value).size!==value.length)throw Object.assign(new Error('invalid_widget_config'),{status:422});
      output[field.key]=[...value];
    }
  }
  return output;
}

export function listRecordPageWidgetCatalog(objectKey) {
  if (!OBJECTS.includes(objectKey)) return [];
  return WIDGETS.filter(widget => widget.objects.includes(objectKey)).map(widget => ({
    key:widget.key,label:widget.label,description:widget.description,category:widget.category,
    roles:[...widget.roles],objectKey,config:getRecordPageWidgetConfigDefinition(widget.key,objectKey)
  }));
}
