const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=field=>Object.assign(new Error('invalid_'+field),{status:400});
const conflict=field=>Object.assign(new Error(field),{status:409});
const parseDate=(value,field)=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw invalid(field);
 const parsed=new Date(value+'T00:00:00.000Z');
 if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==value)throw invalid(field);
 return value;
};
const clean=(value,field,max,{required=false}={})=>{
 if(value==null&&!required)return '';
 if(typeof value!=='string'||value.trim().length>max||(required&&!value.trim()))throw invalid(field);
 return value.trim();
};
function authorize(principal){
 if(!principal||principal.active!==true||principal.role!=='manager'||!UUID.test(principal.userId||''))throw denied();
}
export function createCrmMarketingCampaignRepository(pool){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function')throw new TypeError('transaction_capable_pool_required');
 return Object.freeze({
  async list(principal){
   authorize(principal);
   const result=await pool.query(`
    SELECT c.id,c.display_name,c.description,c.created_at,
      COALESCE(x.external_ids,'[]'::json) AS external_ids,
      COALESCE(s.spend_entries,0)::int AS spend_entries
    FROM key_marketing_campaigns c
    LEFT JOIN LATERAL (
      SELECT json_agg(json_build_object('provider',provider,'providerAccountKey',provider_account_key,
        'externalCampaignId',external_campaign_id) ORDER BY provider,provider_account_key,external_campaign_id) AS external_ids
      FROM key_marketing_campaign_external_ids WHERE campaign_id=c.id
    ) x ON TRUE
    LEFT JOIN LATERAL (
      SELECT count(*)::int AS spend_entries FROM key_marketing_spend_entries WHERE campaign_id=c.id
    ) s ON TRUE
    ORDER BY c.created_at DESC,c.id
    LIMIT 500
   `);
   return result.rows;
  },
  async listObservedUtm(principal,{from,to}={}){
   authorize(principal);
   const fromDate=parseDate(from,'from_date'),toDate=parseDate(to,'to_date');
   if(fromDate>toDate)throw invalid('date_range');
   const span=(Date.parse(toDate+'T00:00:00Z')-Date.parse(fromDate+'T00:00:00Z'))/86400000;
   if(span>365)throw invalid('date_range_too_large');
   const result=await pool.query(`
    WITH observed AS (
      SELECT COALESCE(NULLIF(btrim(l.raw_metadata->>'utm_source'),''),NULLIF(btrim(l.raw_metadata#>>'{utm,source}'),'')) AS utm_source,
        COALESCE(NULLIF(btrim(l.raw_metadata->>'utm_medium'),''),NULLIF(btrim(l.raw_metadata#>>'{utm,medium}'),'')) AS utm_medium,
        COALESCE(NULLIF(btrim(l.raw_metadata->>'utm_campaign'),''),NULLIF(btrim(l.raw_metadata#>>'{utm,campaign}'),'')) AS utm_campaign,
        count(*)::int AS lead_count,min(l.received_at) AS first_seen_at,max(l.received_at) AS last_seen_at
      FROM key_leads l
      WHERE l.received_at >= ($1::date::timestamp AT TIME ZONE 'UTC')
        AND l.received_at < (($2::date + 1)::timestamp AT TIME ZONE 'UTC')
      GROUP BY 1,2,3
    )
    SELECT o.utm_source,o.utm_medium,o.utm_campaign,o.lead_count,o.first_seen_at,o.last_seen_at,
      CASE
        WHEN m.id IS NULL THEN 'needs_review'
        WHEN (o.first_seen_at AT TIME ZONE 'UTC')::date >= m.effective_from THEN 'already_mapped'
        WHEN (o.last_seen_at AT TIME ZONE 'UTC')::date < m.effective_from THEN 'mapping_effective_after_observed_period'
        ELSE 'mapping_effective_within_observed_period'
      END AS review_status,
      m.campaign_id,m.effective_from
    FROM observed o
    LEFT JOIN key_marketing_campaign_utm_mappings m
      ON m.utm_source=o.utm_source AND m.utm_medium=o.utm_medium AND m.utm_campaign=o.utm_campaign
    WHERE NULLIF(o.utm_source,'') IS NOT NULL AND NULLIF(o.utm_medium,'') IS NOT NULL
      AND NULLIF(o.utm_campaign,'') IS NOT NULL
    ORDER BY (m.id IS NOT NULL),o.lead_count DESC,o.utm_campaign
    LIMIT 501
   `,[fromDate,toDate]);
   return {items:result.rows.slice(0,500),hasMore:result.rows.length>500};
  },
  async listUtmMappings(principal){
   authorize(principal);
   const result=await pool.query(`
    SELECT m.id,m.campaign_id,c.display_name AS campaign_name,m.utm_source,m.utm_medium,
      m.utm_campaign,m.effective_from,m.created_by,m.created_at
    FROM key_marketing_campaign_utm_mappings m
    JOIN key_marketing_campaigns c ON c.id=m.campaign_id
    ORDER BY m.created_at DESC,m.id
    LIMIT 500
   `);
   return result.rows;
  },
  async createUtmMapping(principal,input={}){
   authorize(principal);
   const campaignIdRaw=clean(input.campaignId,'campaign_id',36,{required:true});
   if(!UUID.test(campaignIdRaw))throw invalid('campaign_id');
   const campaignId=campaignIdRaw.toLowerCase();
   const utmSource=clean(input.utmSource,'utm_source',200,{required:true});
   const utmMedium=clean(input.utmMedium,'utm_medium',200,{required:true});
   const utmCampaign=clean(input.utmCampaign,'utm_campaign',200,{required:true});
   const effectiveFrom=parseDate(input.effectiveFrom,'effective_from');
   const idempotencyKey=clean(input.idempotencyKey,'idempotency_key',200,{required:true});
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const actor=await client.query('SELECT id,role,active FROM key_users WHERE id=$1::uuid FOR SHARE',[principal.userId]);
    if(!actor.rowCount||actor.rows[0].role!=='manager'||actor.rows[0].active!==true)throw denied();
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['marketing:utm-mapping:'+principal.userId+':'+idempotencyKey]);
    const prior=await client.query(`
      SELECT id,campaign_id,utm_source,utm_medium,utm_campaign,effective_from
      FROM key_marketing_campaign_utm_mappings
      WHERE created_by=$1::uuid AND idempotency_key=$2
      FOR SHARE
    `,[principal.userId,idempotencyKey]);
    if(prior.rowCount){
      const row=prior.rows[0];
      if(row.campaign_id!==campaignId||row.utm_source!==utmSource||row.utm_medium!==utmMedium||
        row.utm_campaign!==utmCampaign||String(row.effective_from).slice(0,10)!==effectiveFrom)
        throw conflict('idempotency_key_reused_with_different_payload');
      await client.query('COMMIT');
      return {duplicate:true,item:row};
    }
    const campaign=await client.query('SELECT id,display_name FROM key_marketing_campaigns WHERE id=$1::uuid FOR SHARE',[campaignId]);
    if(!campaign.rowCount)throw invalid('campaign_not_found');
    const existing=await client.query(`
      SELECT id,campaign_id FROM key_marketing_campaign_utm_mappings
      WHERE utm_source=$1 AND utm_medium=$2 AND utm_campaign=$3
      FOR SHARE
    `,[utmSource,utmMedium,utmCampaign]);
    if(existing.rowCount)throw conflict('utm_tuple_already_mapped');
    const inserted=await client.query(`
      INSERT INTO key_marketing_campaign_utm_mappings
       (campaign_id,utm_source,utm_medium,utm_campaign,effective_from,created_by,idempotency_key)
      VALUES($1::uuid,$2,$3,$4,$5::date,$6::uuid,$7)
      RETURNING id,campaign_id,utm_source,utm_medium,utm_campaign,effective_from,created_by,created_at
    `,[campaignId,utmSource,utmMedium,utmCampaign,effectiveFrom,principal.userId,idempotencyKey]);
    const item={...inserted.rows[0],campaign_name:campaign.rows[0].display_name};
    await client.query(`
      INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
      VALUES($1::uuid,'marketing.campaign.utm_mapping_created','marketing_campaign_utm_mapping',$2::uuid,
        '{}'::jsonb,$3::jsonb,$4,now())
    `,[principal.userId,item.id,JSON.stringify({campaignId,utmSource,utmMedium,utmCampaign,effectiveFrom}), 'marketing-utm-mapping:'+item.id]);
    await client.query('COMMIT');
    return {duplicate:false,item};
   }catch(error){
    await client.query('ROLLBACK').catch(()=>{});
    if(error?.code==='23505')throw conflict('utm_mapping_conflict');
    throw error;
   }finally{client.release();}
  },
  async create(principal,input={}){
   authorize(principal);
   const displayName=clean(input.displayName,'display_name',160,{required:true});
   const description=clean(input.description,'description',1000);
   const idempotencyKey=clean(input.idempotencyKey,'idempotency_key',200,{required:true});
   const provider=clean(input.provider,'provider',80);
   const providerAccountKey=clean(input.providerAccountKey,'provider_account_key',160);
   const externalCampaignId=clean(input.externalCampaignId,'external_campaign_id',200);
   const externalParts=[provider,providerAccountKey,externalCampaignId];
   if(externalParts.some(Boolean)&&!externalParts.every(Boolean))throw invalid('external_campaign_identity');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const actor=await client.query('SELECT id,role,active FROM key_users WHERE id=$1::uuid FOR SHARE',[principal.userId]);
    if(!actor.rowCount||actor.rows[0].role!=='manager'||actor.rows[0].active!==true)throw denied();
    const prior=await client.query(`
     SELECT c.id,c.display_name,c.description,x.provider,x.provider_account_key,x.external_campaign_id
     FROM key_marketing_campaigns c
     LEFT JOIN key_marketing_campaign_external_ids x ON x.campaign_id=c.id
     WHERE c.created_by=$1::uuid AND c.idempotency_key=$2
     FOR SHARE OF c
    `,[principal.userId,idempotencyKey]);
    if(prior.rowCount){
     const row=prior.rows[0];
     if(row.display_name!==displayName||row.description!==description||
       (row.provider||'')!==provider||(row.provider_account_key||'')!==providerAccountKey||
       (row.external_campaign_id||'')!==externalCampaignId)
       throw Object.assign(new Error('idempotency_key_reused_with_different_payload'),{status:409});
     await client.query('COMMIT');
     return {duplicate:true,item:{id:row.id,display_name:row.display_name,description:row.description}};
    }
    const inserted=await client.query(`
     INSERT INTO key_marketing_campaigns(display_name,description,created_by,idempotency_key)
     VALUES($1,$2,$3::uuid,$4)
     RETURNING id,display_name,description,created_by,created_at
    `,[displayName,description,principal.userId,idempotencyKey]);
    const item=inserted.rows[0];
    let externalId=null;
    if(provider){
     const external=await client.query(`
      INSERT INTO key_marketing_campaign_external_ids
       (campaign_id,provider,provider_account_key,external_campaign_id,created_by)
      VALUES($1::uuid,$2,$3,$4,$5::uuid)
      RETURNING id,provider,provider_account_key,external_campaign_id
     `,[item.id,provider,providerAccountKey,externalCampaignId,principal.userId]);
     externalId=external.rows[0];
    }
    await client.query(`
     INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
     VALUES($1::uuid,'marketing.campaign.created','marketing_campaign',$2::uuid,'{}'::jsonb,$3::jsonb,$4,now())
    `,[principal.userId,item.id,JSON.stringify({displayName,description,externalId}), 'marketing-campaign:'+item.id]);
    await client.query('COMMIT');
    return {duplicate:false,item:{...item,externalId}};
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
   finally{client.release();}
  }
 });
}
