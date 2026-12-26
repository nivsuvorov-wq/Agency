const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=field=>Object.assign(new Error('invalid_'+field),{status:400});
function authorize(principal){
 if(!principal||principal.active!==true||principal.role!=='manager'||!UUID.test(principal.userId||''))throw denied();
}
function clean(value,field,max,{required=false}={}){
 if(value==null&&!required)return '';
 if(typeof value!=='string'||value.trim().length>max||(required&&!value.trim()))throw invalid(field);
 return value.trim();
}
function parseDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw invalid('spend_date');
 const d=new Date(value+'T00:00:00.000Z');
 if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==value)throw invalid('spend_date');
 return value;
}
function amount(value){
 const raw=typeof value==='number'&&Number.isFinite(value)?String(value):value;
 if(typeof raw!=='string'&&typeof raw!=='number')throw invalid('amount');
 const decimal=String(raw);
 if(!/^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$/.test(decimal))throw invalid('amount');
 const [whole,fraction='']=decimal.split('.');
 const normalized=whole+'.'+fraction.padEnd(2,'0');
 const n=Number(normalized);
 if(!Number.isFinite(n)||n<=0||n>1e12)throw invalid('amount');
 return normalized;
}
const LIST_SQL=`
SELECT id,spend_date,source,channel,campaign,amount::text AS amount,currency,note,created_by,created_at
FROM key_marketing_spend_entries
WHERE spend_date >= $1::date AND spend_date < ($2::date + 1)
ORDER BY spend_date DESC,created_at DESC
LIMIT 1000
`;
export function createCrmMarketingSpendRepository(pool){
 if(!pool||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
 return Object.freeze({
  async list(principal,{from,to}={}){
   authorize(principal);const start=parseDate(from),end=parseDate(to);
   if(start>end||(Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000>365)throw invalid('date_range');
   const r=await pool.query(LIST_SQL,[start,end]);
   const totals=await pool.query(`
    SELECT currency,sum(amount)::numeric(18,2)::text AS total,count(*)::int AS entries
    FROM key_marketing_spend_entries
    WHERE spend_date >= $1::date AND spend_date < ($2::date + 1)
    GROUP BY currency ORDER BY currency
   `,[start,end]);
   return {from:start,to:end,items:r.rows,totals:totals.rows};
  },
  async create(principal,input={}){
   authorize(principal);
   const spendDate=parseDate(input.spendDate);
   const source=clean(input.source,'source',80,{required:true});
   const channel=clean(input.channel,'channel',40);
   const campaign=clean(input.campaign,'campaign',160);
   const campaignId=input.campaignId==null||input.campaignId===''?null:clean(input.campaignId,'campaign_id',36,{required:true});
   if(campaignId!==null&&!UUID.test(campaignId))throw invalid('campaign_id');
   const value=amount(input.amount);
   const currency=clean(input.currency||'RUB','currency',3,{required:true}).toUpperCase();
   if(!/^[A-Z]{3}$/.test(currency))throw invalid('currency');
   const note=clean(input.note,'note',1000);
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const actor=await client.query("SELECT id,role,active FROM key_users WHERE id=$1::uuid FOR SHARE",[principal.userId]);
    if(!actor.rowCount||actor.rows[0].role!=='manager'||actor.rows[0].active!==true)throw denied();
    const inserted=await client.query(`
      INSERT INTO key_marketing_spend_entries(spend_date,source,channel,campaign,campaign_id,amount,currency,note,created_by)
      VALUES($1::date,$2,$3,$4,$5::uuid,$6::numeric,$7,$8,$9::uuid)
      RETURNING id,spend_date,source,channel,campaign,campaign_id,amount::text AS amount,currency,note,created_by,created_at
    `,[spendDate,source,channel,campaign,campaignId,value,currency,note,principal.userId]);
    const item=inserted.rows[0];
    await client.query(`
      INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
      VALUES($1::uuid,'marketing.spend.created','marketing_spend',$2::uuid,'{}'::jsonb,$3::jsonb,$4,now())
    `,[principal.userId,item.id,JSON.stringify({spendDate,source,channel,campaign,campaignId,amount:value,currency}), 'marketing-spend:'+item.id]);
    await client.query('COMMIT');
    return item;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
   finally{client.release();}
  }
 });
}
