import { createHash } from 'node:crypto';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:422});
const conflict=code=>Object.assign(new Error(code),{status:409});
const PROPERTY_AVAILABILITY=['available','unavailable','unknown'];
const SOURCE_KINDS=['manual','nmarket_pro','developer','partner','other'];
const SINGULAR=Object.freeze({developers:'developer',projects:'project',properties:'property'});
const COLUMNS=Object.freeze({
  legalName:'legal_name',developerId:'developer_id',unitNumber:'unit_number',
  areaSqm:'area_sqm',floorsTotal:'floors_total',layoutUrl:'layout_url',
  projectId:'project_id',externalAvailability:'external_availability',
  sourceKind:'source_kind',sourceLabel:'source_label',sourceNote:'source_note',
  availabilityCheckedAt:'availability_checked_at',priceCheckedAt:'price_checked_at'
});
const SPECS=Object.freeze({
  developers:{table:'key_developers',fields:['name','legalName','website','phone','email','description','status'],readSelect:'id,name,legal_name,website,phone,email,description,status,created_at,updated_at,version',select:'id,name,legal_name,website,phone,email,description,status,created_by,updated_by,created_at,updated_at,version',order:'name ASC'},
  projects:{table:'key_projects',fields:['developerId','name','city','address','description','website','status'],readSelect:'id,developer_id,name,city,address,description,website,status,created_at,updated_at,version',select:'id,developer_id,name,city,address,description,website,status,created_by,updated_by,created_at,updated_at,version',order:'name ASC'},
  properties:{table:'key_properties',fields:['projectId','building','section','unitNumber','rooms','areaSqm','floor','floorsTotal','price','currency','finishing','layoutUrl','description','externalAvailability','sourceKind','sourceLabel','sourceNote','availabilityCheckedAt','priceCheckedAt'],readSelect:'id,project_id,building,section,unit_number,rooms,area_sqm,floor,floors_total,price,currency,finishing,layout_url,description,external_availability,source_kind,source_label,source_note,availability_checked_at,price_checked_at,created_at,updated_at,version',select:'id,project_id,building,section,unit_number,rooms,area_sqm,floor,floors_total,price,currency,finishing,layout_url,description,external_availability,source_kind,source_label,source_note,availability_checked_at,price_checked_at,created_by,updated_by,created_at,updated_at,version',order:'updated_at DESC'}
});

function validatePrincipal(principal){
  if(!principal||principal.active!==true||!['agent','manager'].includes(principal.role)||!UUID.test(principal.userId||''))throw denied();
}
function cleanText(value,key,max,{required=false}={}){
  if(value==null&&!required)return '';
  if(typeof value!=='string'||value.trim().length>max||(required&&!value.trim()))throw invalid('invalid_'+key);
  return value.trim();
}
function numeric(value,key,{integer=false,min=0,max=2147483647,maxDecimals=2}={}){
  if(value==null||value==='')return null;
  const raw=typeof value==='number'?String(value):typeof value==='string'?value.trim():'';
  if(!/^[0-9]+(?:\.[0-9]+)?$/.test(raw))throw invalid('invalid_'+key);
  const decimals=raw.includes('.')?raw.split('.')[1].length:0;
  const n=Number(raw);
  if(!Number.isFinite(n)||n<min||n>max||decimals>maxDecimals||(integer&&!Number.isInteger(n)))throw invalid('invalid_'+key);
  return n;
}
export function normalizeCatalogMoney(value){
  if(value==null||value==='')return null;
  if(typeof value!=='string')throw invalid('invalid_price_decimal_string_required');
  const match=/^(0|[1-9][0-9]{0,15})(?:\.([0-9]{1,2}))?$/.exec(value.trim());
  if(!match)throw invalid('invalid_price');
  return match[1]+'.'+(match[2]||'').padEnd(2,'0');
}
function isoTimestamp(value,key){
  if(value==null||value==='')return null;
  if(typeof value!=='string')throw invalid('invalid_'+key);
  const date=new Date(value);
  if(Number.isNaN(date.getTime()))throw invalid('invalid_'+key);
  return date.toISOString();
}
function requestIdOf(input){
  if(typeof input?.requestId!=='string'||!input.requestId.trim()||input.requestId.trim().length>200)throw invalid('request_id_required');
  return input.requestId.trim();
}
export function normalizeCatalogInput(kind,input){
  const spec=SPECS[kind];
  if(!spec||!input||typeof input!=='object'||Array.isArray(input))throw invalid('invalid_catalog_payload');
  const keys=Object.keys(input).filter(key=>key!=='requestId'&&key!=='expectedVersion');
  if(!keys.length||keys.some(key=>!spec.fields.includes(key)))throw invalid('invalid_catalog_fields');
  const out={};
  for(const key of spec.fields){
    if(!(key in input))continue;
    if(key==='price'){out.price=normalizeCatalogMoney(input.price);continue;}
    if(['rooms','areaSqm','floor','floorsTotal'].includes(key)){
      out[COLUMNS[key]||key]=numeric(input[key],key,{integer:['floor','floorsTotal'].includes(key),min:key==='floor'||key==='floorsTotal'?1:key==='areaSqm'?0.01:0,max:key==='rooms'?99.9:key==='areaSqm'?99999999.99:2147483647,maxDecimals:key==='rooms'?1:key==='areaSqm'?2:0});
      continue;
    }
    if(['projectId','developerId'].includes(key)){
      if(!UUID.test(input[key]||''))throw invalid('invalid_'+key);
      out[COLUMNS[key]]=input[key].toLowerCase();
      continue;
    }
    if(['availabilityCheckedAt','priceCheckedAt'].includes(key)){
      out[COLUMNS[key]]=isoTimestamp(input[key],key);
      continue;
    }
    const max=key==='description'?3000:key==='sourceNote'?1000:key==='website'||key==='layoutUrl'?500:key==='email'||key==='sourceLabel'?160:key==='phone'?40:160;
    out[COLUMNS[key]||key]=cleanText(input[key],key,max,{required:['name','unitNumber'].includes(key)});
  }
  if(out.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))throw invalid('invalid_email');
  if(out.website&&!/^https?:\/\//i.test(out.website))throw invalid('invalid_website');
  if(out.layout_url&&!/^https?:\/\//i.test(out.layout_url))throw invalid('invalid_layoutUrl');
  if(out.currency!==undefined&&!/^[A-Z]{3}$/.test(out.currency))throw invalid('invalid_currency');
  if(out.status!==undefined){
    const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
    if(!allowed.includes(out.status))throw invalid('invalid_status');
  }
  if(out.external_availability!==undefined&&!PROPERTY_AVAILABILITY.includes(out.external_availability))throw invalid('invalid_externalAvailability');
  if(out.source_kind!==undefined&&!SOURCE_KINDS.includes(out.source_kind))throw invalid('invalid_sourceKind');
  if(kind==='properties'){
    if(out.price===null&&out.price_checked_at===undefined)out.price_checked_at=null;
    if(out.external_availability==='unknown'&&out.availability_checked_at===undefined)out.availability_checked_at=null;
    if(out.price!==undefined&&out.price!==null&&!out.price_checked_at)throw invalid('price_check_timestamp_required');
    if(out.external_availability&&out.external_availability!=='unknown'&&!out.availability_checked_at)throw invalid('availability_check_timestamp_required');
  }
  return out;
}
function payloadHash(commandType,kind,id,data,expectedVersion=null){
  return createHash('sha256').update(JSON.stringify({commandType,kind,id:id||null,data,expectedVersion})).digest('hex');
}
function expectedVersionOf(input){
  if(!Number.isSafeInteger(input?.expectedVersion)||input.expectedVersion<1)throw invalid('expected_version_required');
  return input.expectedVersion;
}
async function beginCommand(client,actorId,requestId,commandType,hash){
  const inserted=await client.query(
    'INSERT INTO key_catalog_commands(actor_id,request_id,command_type,payload_hash) VALUES($1::uuid,$2,$3,$4) ON CONFLICT(actor_id,request_id) DO NOTHING RETURNING actor_id',
    [actorId,requestId,commandType,hash]
  );
  if(inserted.rowCount)return {replay:false};
  const existing=await client.query(
    'SELECT command_type,payload_hash,entity_id,response_snapshot,completed_at FROM key_catalog_commands WHERE actor_id=$1::uuid AND request_id=$2 FOR UPDATE',
    [actorId,requestId]
  );
  const row=existing.rows[0];
  if(!row||row.command_type!==commandType||row.payload_hash!==hash)throw conflict('catalog_idempotency_key_reused');
  if(!row.completed_at||!row.response_snapshot)throw conflict('catalog_command_incomplete');
  return {replay:true,snapshot:row.response_snapshot};
}
async function completeCommand(client,actorId,requestId,entityId,snapshot){
  const result=await client.query(
    'UPDATE key_catalog_commands SET entity_id=$3::uuid,response_snapshot=$4::jsonb,completed_at=now() WHERE actor_id=$1::uuid AND request_id=$2 AND completed_at IS NULL',
    [actorId,requestId,entityId,JSON.stringify(snapshot)]
  );
  if(result.rowCount!==1)throw conflict('catalog_command_completion_conflict');
}
async function appendAudit(client,principal,eventType,entityType,entityId,beforeState,afterState,requestId){
  await client.query(
    'INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())',
    [principal.userId,eventType,entityType,entityId,JSON.stringify(beforeState||{}),JSON.stringify(afterState||{}),requestId]
  );
}

function catalogReadOptions(kind,options={}){
  const {limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}=options;
  const spec=SPECS[kind];
  if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
  if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
  const values=[],where=[];
  if(query.trim()){
    values.push('%'+query.trim()+'%');
    const p='
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,options={}){
      validatePrincipal(principal);
      const {spec,values,whereSql,limit,offset}=catalogReadOptions(kind,options);
      const pageValues=[...values,limit,offset];
      const result=await pool.query(
        'SELECT '+spec.readSelect+' FROM '+spec.table+whereSql+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT 
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length;
    where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+' OR EXISTS (SELECT 1 FROM key_projects kp WHERE kp.id=key_properties.project_id AND kp.name ILIKE '+p+'))');
  }
  if(projectId!==null){
    if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
    values.push(projectId);where.push('project_id=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length+'::uuid');
  }
  if(developerId!==null){
    if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
    values.push(developerId);where.push('developer_id=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length+'::uuid');
  }
  if(status!==null){
    const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
    if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
    values.push(status);where.push('status=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length);
  }
  if(externalAvailability!==null){
    if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
    values.push(externalAvailability);where.push('external_availability=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length);
  }
  return {spec,values,whereSql:where.length?' WHERE '+where.join(' AND '):'',limit,offset};
}

export function createRealEstateCatalogRepository(pool){
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+(pageValues.length-1)+' OFFSET 
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length;
    where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
  }
  if(projectId!==null){
    if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
    values.push(projectId);where.push('project_id=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length+'::uuid');
  }
  if(developerId!==null){
    if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
    values.push(developerId);where.push('developer_id=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length+'::uuid');
  }
  if(status!==null){
    const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
    if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
    values.push(status);where.push('status=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length);
  }
  if(externalAvailability!==null){
    if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
    values.push(externalAvailability);where.push('external_availability=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length);
  }
  return {spec,values,whereSql:where.length?' WHERE '+where.join(' AND '):'',limit,offset};
}

export function createRealEstateCatalogRepository(pool){
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+pageValues.length,
        pageValues
      );
      return result.rows;
    },
    async count(principal,kind,options={}){
      validatePrincipal(principal);
      const {spec,values,whereSql}=catalogReadOptions(kind,options);
      const result=await pool.query('SELECT COUNT(*) AS total FROM '+spec.table+whereSql,values);
      return Number(result.rows[0]?.total||0);
    },
    async listPage(principal,kind,options={}){
      validatePrincipal(principal);
      const {spec,values,whereSql,limit,offset}=catalogReadOptions(kind,options);
      const client=await pool.connect();
      try{
        await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
        const pageValues=[...values,limit,offset];
        const items=await client.query(
          'SELECT '+spec.readSelect+' FROM '+spec.table+whereSql+
          ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT 
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length;
    where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
  }
  if(projectId!==null){
    if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
    values.push(projectId);where.push('project_id=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length+'::uuid');
  }
  if(developerId!==null){
    if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
    values.push(developerId);where.push('developer_id=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length+'::uuid');
  }
  if(status!==null){
    const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
    if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
    values.push(status);where.push('status=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length);
  }
  if(externalAvailability!==null){
    if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
    values.push(externalAvailability);where.push('external_availability=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length);
  }
  return {spec,values,whereSql:where.length?' WHERE '+where.join(' AND '):'',limit,offset};
}

export function createRealEstateCatalogRepository(pool){
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+(pageValues.length-1)+' OFFSET 
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length;
    where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
  }
  if(projectId!==null){
    if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
    values.push(projectId);where.push('project_id=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length+'::uuid');
  }
  if(developerId!==null){
    if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
    values.push(developerId);where.push('developer_id=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length+'::uuid');
  }
  if(status!==null){
    const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
    if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
    values.push(status);where.push('status=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length);
  }
  if(externalAvailability!==null){
    if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
    values.push(externalAvailability);where.push('external_availability=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length);
  }
  return {spec,values,whereSql:where.length?' WHERE '+where.join(' AND '):'',limit,offset};
}

export function createRealEstateCatalogRepository(pool){
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+pageValues.length,
          pageValues
        );
        const total=await client.query('SELECT COUNT(*) AS total FROM '+spec.table+whereSql,values);
        await client.query('COMMIT');
        return {items:items.rows,total:Number(total.rows[0]?.total||0)};
      }catch(error){
        await client.query('ROLLBACK').catch(()=>{});
        throw error;
      }finally{
        client.release();
      }
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length;
    where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
  }
  if(projectId!==null){
    if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
    values.push(projectId);where.push('project_id=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length+'::uuid');
  }
  if(developerId!==null){
    if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
    values.push(developerId);where.push('developer_id=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length+'::uuid');
  }
  if(status!==null){
    const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
    if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
    values.push(status);where.push('status=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length);
  }
  if(externalAvailability!==null){
    if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
    values.push(externalAvailability);where.push('external_availability=
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
+values.length);
  }
  return {spec,values,whereSql:where.length?' WHERE '+where.join(' AND '):'',limit,offset};
}

export function createRealEstateCatalogRepository(pool){
  if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async list(principal,kind,{limit=50,offset=0,query='',projectId=null,developerId=null,status=null,externalAvailability=null}={}){
      validatePrincipal(principal);
      const spec=SPECS[kind];
      if(!spec||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw invalid('invalid_catalog_query');
      if(typeof query!=='string'||query.length>120)throw invalid('invalid_catalog_query');
      const values=[],where=[];
      if(query.trim()){
        values.push('%'+query.trim()+'%');
        const p='$'+values.length;
        where.push(kind==='developers'?'name ILIKE '+p:kind==='projects'?'(name ILIKE '+p+' OR city ILIKE '+p+')':'(unit_number ILIKE '+p+' OR building ILIKE '+p+' OR section ILIKE '+p+')');
      }
      if(projectId!==null){
        if(kind!=='properties'||!UUID.test(projectId))throw invalid('invalid_project_id');
        values.push(projectId);where.push('project_id=$'+values.length+'::uuid');
      }
      if(developerId!==null){
        if(kind!=='projects'||!UUID.test(developerId))throw invalid('invalid_developer_id');
        values.push(developerId);where.push('developer_id=$'+values.length+'::uuid');
      }
      if(status!==null){
        const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:[];
        if(!allowed.includes(status))throw invalid('invalid_catalog_status_filter');
        values.push(status);where.push('status=$'+values.length);
      }
      if(externalAvailability!==null){
        if(kind!=='properties'||!PROPERTY_AVAILABILITY.includes(externalAvailability))throw invalid('invalid_availability_filter');
        values.push(externalAvailability);where.push('external_availability=$'+values.length);
      }
      values.push(limit,offset);
      const result=await pool.query(
        'SELECT '+spec.select+' FROM '+spec.table+(where.length?' WHERE '+where.join(' AND '):'')+
        ' ORDER BY '+spec.order+',id DESC NULLS LAST LIMIT $'+(values.length-1)+' OFFSET $'+values.length,
        values
      );
      return result.rows;
    },
    async create(principal,kind,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      if((kind==='developers'&&!data.name)||(kind==='projects'&&(!data.name||!data.developer_id))||(kind==='properties'&&(!data.project_id||!data.unit_number)))throw invalid('catalog_required_fields_missing');
      if('expectedVersion' in input)throw invalid('unexpected_expected_version');
      const commandType=kind+'.create',hash=payloadHash(commandType,kind,null,data);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        if(data.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const columns=Object.keys(data),values=columns.map(key=>data[key]);
        columns.push('created_by','updated_by');values.push(principal.userId,principal.userId);
        const placeholders=values.map((_,index)=>'$'+(index+1));
        placeholders[placeholders.length-2]+='::uuid';
        placeholders[placeholders.length-1]+='::uuid';
        const inserted=await client.query(
          'INSERT INTO '+spec.table+' ('+columns.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,
          values
        );
        const item=inserted.rows[0];
        if(kind==='properties'){
          await client.query(
            "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",
            [item.id,principal.userId,JSON.stringify(item)]
          );
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.created',SINGULAR[kind],item.id,{}, {fields:columns.filter(c=>!['created_by','updated_by'].includes(c))},requestId);
        await completeCommand(client,principal.userId,requestId,item.id,item);
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    },
    async update(principal,kind,id,input){
      validatePrincipal(principal);
      if(principal.role!=='manager')throw denied();
      if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
      const requestId=requestIdOf(input),data=normalizeCatalogInput(kind,input),spec=SPECS[kind];
      if(!spec)throw invalid('invalid_catalog_object');
      const expectedVersion=expectedVersionOf(input);
      const commandType=kind+'.update',hash=payloadHash(commandType,kind,id.toLowerCase(),data,expectedVersion);
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const command=await beginCommand(client,principal.userId,requestId,commandType,hash);
        if(command.replay){await client.query('COMMIT');return command.snapshot;}
        const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
        if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
        const before=currentResult.rows[0];
        if(Number(before.version)!==expectedVersion)throw conflict('catalog_record_version_conflict');
        if(kind==='properties'){
          if(data.price===null)data.price_checked_at=null;
          if(data.external_availability==='unknown')data.availability_checked_at=null;
          if(data.price!==undefined&&String(data.price??'')!==String(before.price??'')&&data.price!==null){
            if(!data.price_checked_at||(before.price_checked_at&&Date.parse(data.price_checked_at)<=Date.parse(before.price_checked_at)))throw invalid('price_check_timestamp_must_be_refreshed');
          }
          if(data.external_availability&&data.external_availability!==before.external_availability&&data.external_availability!=='unknown'){
            if(!data.availability_checked_at||(before.availability_checked_at&&Date.parse(data.availability_checked_at)<=Date.parse(before.availability_checked_at)))throw invalid('availability_check_timestamp_must_be_refreshed');
          }
        }
        if(data.developer_id&&data.developer_id!==before.developer_id){
          const parent=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
          if(!parent.rowCount)throw invalid('developer_not_found_or_inactive');
        }
        if(data.project_id&&data.project_id!==before.project_id){
          const parent=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
          if(!parent.rowCount)throw invalid('project_not_found_or_unavailable');
        }
        const keys=Object.keys(data);
        if(!keys.length)throw invalid('empty_catalog_update');
        const values=keys.map(key=>data[key]),sets=keys.map((key,index)=>key+'=$'+(index+1));
        values.push(principal.userId,id,expectedVersion);
        sets.push('updated_by=$'+(values.length-2)+'::uuid','updated_at=now()','version=version+1');
        const updated=await client.query(
          'UPDATE '+spec.table+' SET '+sets.join(',')+' WHERE id=$'+(values.length-1)+'::uuid AND version=$'+values.length+' RETURNING '+spec.select,
          values
        );
        if(!updated.rowCount)throw conflict('catalog_record_version_conflict');
        const after=updated.rows[0];
        if(kind==='properties'){
          const changed=(a,b)=>String(a??'')!==String(b??'');
          const events=[];
          if(changed(before.price,after.price))events.push('price_changed');
          if(changed(before.external_availability,after.external_availability))events.push('availability_changed');
          if(['source_kind','source_label','source_note','availability_checked_at','price_checked_at'].some(key=>changed(before[key],after[key])))events.push('source_changed');
          if(!events.length)events.push('details_changed');
          for(const eventType of events){
            await client.query(
              'INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
              [id,principal.userId,eventType,JSON.stringify(before),JSON.stringify(after)]
            );
          }
        }
        await appendAudit(client,principal,SINGULAR[kind]+'.updated',SINGULAR[kind],id,before,after,requestId);
        await completeCommand(client,principal.userId,requestId,id,after);
        await client.query('COMMIT');
        return after;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
    }
  });
}
