import { isRecordPageWidgetRoleAllowed, isRecordPageWidgetSupported, listRecordPageWidgetCatalog } from './record-page-widget-registry.mjs';
const KEY = /^[a-z][a-z0-9_]{1,62}$/;
const OBJECTS = new Set(['contacts','leads','tasks','interactions','deals']);
const ROLES = new Set(['manager','agent']);
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=(code='invalid_record_page_layout')=>Object.assign(new Error(code),{status:422});

function validatePrincipal(principal, manager=false){
  if(!principal||principal.active!==true||!['manager','agent'].includes(principal.role)||!/^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(principal.userId||''))throw denied();
  if(manager&&principal.role!=='manager')throw denied();
}
function normalizeLayout(layout,objectKey){
  if(!layout||typeof layout!=='object'||Array.isArray(layout)||Object.keys(layout).some(k=>k!=='sections')||!Array.isArray(layout.sections)||layout.sections.length<1||layout.sections.length>20)throw invalid();
  const sectionKeys=new Set();
  const instanceIds=new Set();
  const sections=layout.sections.map(section=>{
    if(!section||typeof section!=='object'||Array.isArray(section)||Object.keys(section).some(k=>!['key','label','widgets'].includes(k))||
      !KEY.test(section.key||'')||sectionKeys.has(section.key)||typeof section.label!=='string'||!section.label.trim()||section.label.trim().length>80||
      !Array.isArray(section.widgets)||section.widgets.length>20)throw invalid();
    sectionKeys.add(section.key);
    const widgets=section.widgets.map(widget=>{
      if(!widget||typeof widget!=='object'||Array.isArray(widget)||Object.keys(widget).some(k=>!['key','roles','instanceId'].includes(k))||
        !isRecordPageWidgetSupported(widget.key,objectKey)||!Array.isArray(widget.roles)||widget.roles.length<1||
        widget.roles.some(role=>!ROLES.has(role)||!isRecordPageWidgetRoleAllowed(widget.key,objectKey,role))||new Set(widget.roles).size!==widget.roles.length)throw invalid();
      const instanceId=widget.instanceId===undefined?widget.key:widget.instanceId;
      if(typeof instanceId!=='string'||!(/^[a-z][a-z0-9_]{1,62}$/.test(instanceId)||/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(instanceId))||instanceIds.has(instanceId))throw invalid();
      instanceIds.add(instanceId);
      return {key:widget.key,instanceId,roles:[...widget.roles]};
    });
    return {key:section.key,label:section.label.trim(),widgets};
  });
  return {sections};
}
export function createRecordPageLayoutRepository(pool){
  if(!pool||typeof pool.query!=='function')throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    listWidgets(principal,objectKey){
      validatePrincipal(principal);
      if(!OBJECTS.has(objectKey))throw invalid('invalid_object_key');
      return listRecordPageWidgetCatalog(objectKey);
    },
    async get(principal,objectKey){
      validatePrincipal(principal);
      if(!OBJECTS.has(objectKey))throw invalid('invalid_object_key');
      const result=await pool.query(`SELECT l.layout,l.version,l.updated_at
        FROM key_object_page_layouts l
        JOIN key_object_metadata o ON o.id=l.object_metadata_id
        WHERE o.object_key=$1 AND o.is_active=true LIMIT 1`,[objectKey]);
      if(!result.rows[0])return null;
      return {objectKey,layout:normalizeLayout(result.rows[0].layout,objectKey),version:result.rows[0].version,updatedAt:result.rows[0].updated_at};
    },
    async upsert(principal,objectKey,layout,expectedVersion){
      validatePrincipal(principal,true);
      if(!OBJECTS.has(objectKey))throw invalid('invalid_object_key');
      if(!Number.isSafeInteger(expectedVersion)||expectedVersion<0)throw invalid('invalid_page_layout_version');
      const normalized=normalizeLayout(layout,objectKey);
      const result=await pool.query(`INSERT INTO key_object_page_layouts(object_metadata_id,layout,updated_by)
        SELECT id,$2::jsonb,$3::uuid FROM key_object_metadata
        WHERE object_key=$1 AND is_active=true AND ($4::integer=0 OR EXISTS (SELECT 1 FROM key_object_page_layouts current WHERE current.object_metadata_id=key_object_metadata.id AND current.version=$4))
        ON CONFLICT(object_metadata_id) DO UPDATE SET layout=EXCLUDED.layout,
          version=key_object_page_layouts.version+1,updated_by=EXCLUDED.updated_by,updated_at=now()
        WHERE key_object_page_layouts.version=$4
        RETURNING layout,version,updated_at`,[objectKey,JSON.stringify(normalized),principal.userId,expectedVersion]);
      return result.rows[0]?{objectKey,layout:result.rows[0].layout,version:result.rows[0].version,updatedAt:result.rows[0].updated_at}:null;
    }
  });
}
