const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=field=>Object.assign(new Error('invalid_'+field),{status:400});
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
