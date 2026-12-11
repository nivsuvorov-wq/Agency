const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:422});
const text=(v,key,max,{required=false}={})=>{
  if(v==null&&!required)return '';
  if(typeof v!=='string'||v.trim().length>max||(required&&!v.trim()))throw invalid('invalid_'+key);
  return v.trim();
};
const number=(v,key,{integer=false,min=0}={})=>{
  if(v==null||v==='')return null;
  const n=Number(v);
  if(!Number.isFinite(n)||n<min||(integer&&!Number.isInteger(n)))throw invalid('invalid_'+key);
  return n;
};
export const REAL_ESTATE_CATALOG_LIST_LIMITS = Object.freeze({ maxPageSize: 100, maxOffset: 10000, maxSearchLength: 120 });
const SPECS=Object.freeze({
  developers:{table:'key_developers',fields:['name','legalName','website','phone','email','description','status'],select:'id,name,legal_name,website,phone,email,description,status,created_at,updated_at',order:'name',searchColumns:['name'],projectIdColumn:'id'},
  projects:{table:'key_projects',fields:['developerId','name','city','address','description','website','status'],select:'id,developer_id,name,city,address,description,website,status,created_at,updated_at',order:'name',searchColumns:['name','city'],projectIdColumn:'id'},
  properties:{table:'key_properties',fields:['projectId','building','section','unitNumber','rooms','areaSqm','floor','floorsTotal','price','currency','finishing','layoutUrl','status','description'],select:'id,project_id,building,section,unit_number,rooms,area_sqm,floor,floors_total,price,currency,finishing,layout_url,status,description,created_at,updated_at',order:'updated_at',searchColumns:['unit_number','building','section'],projectIdColumn:'project_id'}
});
export const REAL_ESTATE_CATALOG_LIST_CAPABILITIES = Object.freeze(Object.fromEntries(
  Object.entries(SPECS).map(([objectKey, spec]) => [objectKey, Object.freeze({
    kind: 'catalogue_list',
    columns: Object.freeze([...spec.select.split(',').map(value => value.trim()), ...(objectKey === 'properties' ? ['project_name'] : [])]),
    searchFields: Object.freeze([...spec.searchColumns]),
    filterParams: Object.freeze(['status', 'projectId']),
    projectIdColumn: spec.projectIdColumn,
    fixedSort: Object.freeze({ field: spec.order, direction: 'desc' }),
    limits: REAL_ESTATE_CATALOG_LIST_LIMITS
  })])
));
const SINGULAR=Object.freeze({developers:'developer',projects:'project',properties:'property'});
const COLUMNS=Object.freeze({legalName:'legal_name',developerId:'developer_id',unitNumber:'unit_number',areaSqm:'area_sqm',floorsTotal:'floors_total',layoutUrl:'layout_url',projectId:'project_id'});
function validate(principal){if(!principal||principal.active!==true||!['agent','manager'].includes(principal.role)||!UUID.test(principal.userId||''))throw denied();}
function normalize(kind,input){
 const spec=SPECS[kind];if(!spec||!input||typeof input!=='object'||Array.isArray(input))throw invalid('invalid_catalog_payload');
 const keys=Object.keys(input).filter(k=>k!=='requestId');if(!keys.length||keys.some(k=>!spec.fields.includes(k)))throw invalid('invalid_catalog_fields');
 const out={};
 for(const k of spec.fields){
  if(!(k in input))continue;
  if(['rooms','areaSqm','floor','floorsTotal','price'].includes(k)){
   out[COLUMNS[k]||k]=number(input[k],k,{integer:['floor','floorsTotal'].includes(k),min:k==='price'?0:k==='floor'||k==='floorsTotal'?1:0});
  }else if(['projectId','developerId'].includes(k)){
   if(!UUID.test(input[k]||''))throw invalid('invalid_'+k);out[COLUMNS[k]]=input[k];
  }else{
   const max=k==='description'?3000:k==='website'||k==='layoutUrl'?500:k==='email'?160:k==='phone'?40:160;
   out[COLUMNS[k]||k]=text(input[k],k,max,{required:['name','unitNumber'].includes(k)});
  }
 }
 if(out.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))throw invalid('invalid_email');
 if(out.website&&!/^https?:\/\//i.test(out.website))throw invalid('invalid_website');
 if(out.layout_url&&!/^https?:\/\//i.test(out.layout_url))throw invalid('invalid_layoutUrl');
 if(out.status){
  const allowed=kind==='developers'?['active','inactive']:kind==='projects'?['active','completed','paused','archived']:['available','reserved','sold','off_market'];
  if(!allowed.includes(out.status))throw invalid('invalid_status');
 }
 if(out.currency&&!/^[A-Z]{3}$/.test(out.currency))throw invalid('invalid_currency');
 return out;
}
export function createRealEstateCatalogRepository(pool){
 if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
 return Object.freeze({
  async list(principal,kind,{limit=50,offset=0,query='',projectId=null,status=null}={}){
   validate(principal);const s=SPECS[kind];
   if(!s||!Number.isInteger(limit)||limit<1||limit>REAL_ESTATE_CATALOG_LIST_LIMITS.maxPageSize||!Number.isInteger(offset)||offset<0||offset>REAL_ESTATE_CATALOG_LIST_LIMITS.maxOffset)throw invalid('invalid_catalog_query');
   if(typeof query!=='string'||query.length>REAL_ESTATE_CATALOG_LIST_LIMITS.maxSearchLength)throw invalid('invalid_catalog_query');
   if(status!==null&&typeof status!=='string')throw invalid('invalid_catalog_query');
   const values=[];const where=[];
   if(query.trim()){values.push('%'+query.trim()+'%');const param='
   if(projectId){if(!UUID.test(projectId))throw invalid('invalid_project_id');values.push(projectId);where.push(s.projectIdColumn+'=}
   if(status){values.push(status);where.push('status=$'+values.length);}
   values.push(limit,offset);
   const select=kind==='properties'?s.select+', (SELECT name FROM key_projects WHERE id=project_id) AS project_name':s.select;
   const result=await pool.query('SELECT '+select+' FROM '+s.table+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY '+s.order+' DESC NULLS LAST LIMIT 
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+(values.length-1)+' OFFSET 
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+values.length,values);
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+values.length;where.push('('+s.searchColumns.map(column=>column+' ILIKE '+param).join(' OR ')+')');}
   if(projectId){if(!UUID.test(projectId))throw invalid('invalid_project_id');values.push(projectId);where.push((kind==='properties'?'project_id':'id')+'=$'+values.length+'::uuid');}
   if(status){values.push(status);where.push('status=$'+values.length);}
   values.push(limit,offset);
   const select=kind==='properties'?s.select+', (SELECT name FROM key_projects WHERE id=project_id) AS project_name':s.select;
   const result=await pool.query('SELECT '+select+' FROM '+s.table+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY '+s.order+' DESC NULLS LAST LIMIT 
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+(values.length-1)+' OFFSET 
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+values.length,values);
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+values.length+'::uuid');}
   if(status){values.push(status);where.push('status=$'+values.length);}
   values.push(limit,offset);
   const select=kind==='properties'?s.select+', (SELECT name FROM key_projects WHERE id=project_id) AS project_name':s.select;
   const result=await pool.query('SELECT '+select+' FROM '+s.table+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY '+s.order+' DESC NULLS LAST LIMIT 
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+(values.length-1)+' OFFSET 
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+values.length,values);
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+values.length;where.push('('+s.searchColumns.map(column=>column+' ILIKE '+param).join(' OR ')+')');}
   if(projectId){if(!UUID.test(projectId))throw invalid('invalid_project_id');values.push(projectId);where.push((kind==='properties'?'project_id':'id')+'=$'+values.length+'::uuid');}
   if(status){values.push(status);where.push('status=$'+values.length);}
   values.push(limit,offset);
   const select=kind==='properties'?s.select+', (SELECT name FROM key_projects WHERE id=project_id) AS project_name':s.select;
   const result=await pool.query('SELECT '+select+' FROM '+s.table+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY '+s.order+' DESC NULLS LAST LIMIT 
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+(values.length-1)+' OFFSET 
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
+values.length,values);
   return result.rows;
  },
  async create(principal,kind,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    if(data.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const cols=Object.keys(data);const vals=cols.map(k=>data[k]);const placeholders=vals.map((_,i)=>'$'+(i+1));
    cols.push('created_by');vals.push(principal.userId);placeholders.push('$'+vals.length+'::uuid');
    const inserted=await client.query('INSERT INTO '+spec.table+' ('+cols.join(',')+') VALUES ('+placeholders.join(',')+') RETURNING '+spec.select,vals);
    if(kind==='properties'){
     const p=inserted.rows[0];
     await client.query("INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'created','{}'::jsonb,$3::jsonb)",[p.id,principal.userId,JSON.stringify({status:p.status,price:p.price,projectId:p.project_id})]);
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,'{}'::jsonb,$5::jsonb,$6,now())",
      [principal.userId,SINGULAR[kind]+'.created',SINGULAR[kind],inserted.rows[0].id,JSON.stringify({fields:cols.filter(c=>c!=='created_by')}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return inserted.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async update(principal,kind,id,input){
   validate(principal);if(principal.role!=='manager')throw denied();
   if(!UUID.test(id||''))throw invalid('invalid_catalog_id');
   const data=normalize(kind,input),spec=SPECS[kind];if(!spec)throw invalid('invalid_catalog_object');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const currentResult=await client.query('SELECT '+spec.select+' FROM '+spec.table+' WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!currentResult.rowCount){await client.query('ROLLBACK');return null;}
    const before=currentResult.rows[0];
    if(data.developer_id&&data.developer_id!==before.developer_id){
     const r=await client.query("SELECT id FROM key_developers WHERE id=$1::uuid AND status='active' FOR SHARE",[data.developer_id]);
     if(!r.rowCount)throw invalid('developer_not_found_or_inactive');
    }
    if(data.project_id&&data.project_id!==before.project_id){
     const r=await client.query("SELECT id FROM key_projects WHERE id=$1::uuid AND status IN ('active','completed') FOR SHARE",[data.project_id]);
     if(!r.rowCount)throw invalid('project_not_found_or_unavailable');
    }
    const keys=Object.keys(data);
    if(!keys.length)throw invalid('empty_catalog_update');
    const values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(id);
    const updated=await client.query('UPDATE '+spec.table+' SET '+sets.join(',')+',updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING '+spec.select,values);
    const after=updated.rows[0];
    if(kind==='properties'){
     const changed=(a,b)=>String(a??'')!==String(b??'');
     const historyTypes=[];
     if(changed(before.price,after.price))historyTypes.push('price_changed');
     if(changed(before.status,after.status))historyTypes.push('status_changed');
     if(!historyTypes.length)historyTypes.push('details_changed');
     for(const historyType of historyTypes){
      await client.query('INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,$3,$4::jsonb,$5::jsonb)',
       [id,principal.userId,historyType,JSON.stringify(before),JSON.stringify(after)]);
     }
    }
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())",
     [principal.userId,SINGULAR[kind]+'.updated',SINGULAR[kind],id,JSON.stringify(before),JSON.stringify(after),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
