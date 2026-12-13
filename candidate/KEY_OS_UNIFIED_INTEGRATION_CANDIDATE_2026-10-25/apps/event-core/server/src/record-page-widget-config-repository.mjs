import { getRecordPageWidgetConfigDefinition, normalizeRecordPageWidgetConfig } from './record-page-widget-registry.mjs';

const OBJECTS=new Set(['contacts','leads','tasks','interactions','deals']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=(code='invalid_widget_config')=>Object.assign(new Error(code),{status:422});
const validInstanceId=value=>typeof value==='string'&&(/^[a-z][a-z0-9_]{1,62}$/.test(value)||/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));
function validate(principal,manager=false){
 if(!principal||principal.active!==true||!['manager','agent'].includes(principal.role)||!UUID.test(principal.userId||''))throw denied();
 if(manager&&principal.role!=='manager')throw denied();
}
export function createRecordPageWidgetConfigRepository(pool){
 if(!pool||typeof pool.query!=='function')throw new TypeError('query_capable_pool_required');
 return Object.freeze({
  async get(principal,objectKey,widgetKey,instanceId=widgetKey){
   validate(principal);
   if(!OBJECTS.has(objectKey))throw invalid('invalid_object_key');
   if(!validInstanceId(instanceId))throw invalid('invalid_widget_instance_id');
   const definition=getRecordPageWidgetConfigDefinition(widgetKey,objectKey);
   if(!definition)throw invalid('unsupported_widget');
   const result=await pool.query(`SELECT c.config,c.version,c.updated_at
    FROM key_object_page_widget_configs c
    JOIN key_object_metadata o ON o.id=c.object_metadata_id
    WHERE o.object_key=$1 AND o.is_active=true AND c.widget_key=$2 AND c.instance_id=$3 LIMIT 1`,[objectKey,widgetKey,instanceId]);
   if(!result.rows[0])return {objectKey,widgetKey,instanceId,config:definition.defaults,version:0,updatedAt:null,fields:definition.fields};
   return {objectKey,widgetKey,instanceId,config:normalizeRecordPageWidgetConfig(widgetKey,objectKey,result.rows[0].config),version:result.rows[0].version,updatedAt:result.rows[0].updated_at,fields:definition.fields};
  },
  async upsert(principal,objectKey,widgetKey,config,instanceId=widgetKey,expectedVersion){
   validate(principal,true);
   if(!OBJECTS.has(objectKey))throw invalid('invalid_object_key');
   if(!validInstanceId(instanceId))throw invalid('invalid_widget_instance_id');
   if(!Number.isSafeInteger(expectedVersion)||expectedVersion<0)throw invalid('invalid_widget_config_version');
   const normalized=normalizeRecordPageWidgetConfig(widgetKey,objectKey,config);
   const result=await pool.query(`INSERT INTO key_object_page_widget_configs(object_metadata_id,widget_key,instance_id,config,updated_by)
    SELECT id,$2,$3,$4::jsonb,$5::uuid FROM key_object_metadata
    WHERE object_key=$1 AND is_active=true AND ($6::integer=0 OR EXISTS (SELECT 1 FROM key_object_page_widget_configs current WHERE current.object_metadata_id=key_object_metadata.id AND current.instance_id=$3 AND current.version=$6))
    ON CONFLICT(object_metadata_id,instance_id) DO UPDATE SET config=EXCLUDED.config,
      version=key_object_page_widget_configs.version+1,updated_by=EXCLUDED.updated_by,updated_at=now()
    WHERE key_object_page_widget_configs.version=$6
    RETURNING config,version,updated_at`,[objectKey,widgetKey,instanceId,JSON.stringify(normalized),principal.userId,expectedVersion]);
   const row=result.rows[0];
   return row?{objectKey,widgetKey,instanceId,config:row.config,version:row.version,updatedAt:row.updated_at}:null;
  }
 });
}
