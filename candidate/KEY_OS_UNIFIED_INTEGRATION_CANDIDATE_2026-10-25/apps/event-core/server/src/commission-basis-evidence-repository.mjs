const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KEY=/^[A-Za-z0-9._:-]{8,128}$/;
const REQUEST=/^[A-Za-z0-9._:-]{1,200}$/;
const fail=(code,status)=>Object.assign(new Error(code),{code,status});
const denied=()=>fail('forbidden',403);
const invalid=code=>fail(code,422);
const notFound=()=>fail('not_found',404);
const conflict=code=>fail(code,409);

function manager(principal){
 if(!principal||principal.active!==true||principal.role!=='manager'||!UUID.test(principal.userId||''))throw denied();
 return principal.userId;
}
function uuid(value,name){
 if(typeof value!=='string'||!UUID.test(value))throw invalid('invalid_'+name);
 return value;
}
function key(value,name){
 if(typeof value!=='string'||!KEY.test(value))throw invalid('invalid_'+name);
 return value;
}
function request(value){
 if(typeof value!=='string'||!REQUEST.test(value))throw invalid('invalid_request_id');
 return value;
}
async function withTransaction(pool,work){
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  const result=await work(client);
  await client.query('COMMIT');
  return result;
 }catch(error){
  await client.query('ROLLBACK').catch(()=>{});
  throw error;
 }finally{client.release?.();}
}

const ACTIVE_EVIDENCE_SQL=`
 SELECT e.attachment_id
 FROM key_finance_commission_basis_evidence e
 JOIN key_finance_commission_bases b ON b.id=e.commission_basis_id
 JOIN key_crm_attachments a ON a.id=e.attachment_id
 LEFT JOIN key_finance_commission_basis_evidence_revocations r
   ON r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id
 WHERE e.commission_basis_id=$1
   AND b.deal_id=$2
   AND a.parent_type='deal'
   AND a.parent_id=b.deal_id
   AND a.state='available'
   AND a.scan_result='clean'
   AND a.sha256_hex IS NOT NULL
   AND a.scanned_at IS NOT NULL
   AND a.review_status='approved'
   AND a.reviewed_by IS NOT NULL
   AND a.reviewed_at IS NOT NULL
   AND r.attachment_id IS NULL
 ORDER BY e.created_at DESC,e.attachment_id
`;

export function createCommissionBasisEvidenceRepository(pool){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function')throw new TypeError('transaction_capable_pool_required');
 return Object.freeze({
  async link(principal,{dealId,basisId,attachmentId,idempotencyKey,requestId:requestIdValue}={}){
   const actorId=manager(principal);
   dealId=uuid(dealId,'deal_id');basisId=uuid(basisId,'commission_basis_id');attachmentId=uuid(attachmentId,'attachment_id');
   idempotencyKey=key(idempotencyKey,'idempotency_key');const requestId=request(requestIdValue);
   return withTransaction(pool,async client=>{
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[actorId+':commission-evidence:'+idempotencyKey]);
    const basis=await client.query(
     'SELECT id,deal_id,expected_commission_confirmed,version FROM key_finance_commission_bases WHERE id=$1 AND deal_id=$2 FOR UPDATE',
     [basisId,dealId]
    );
    if(!basis.rowCount)throw notFound();
    const prior=await client.query(
     'SELECT commission_basis_id,attachment_id,link_request_id FROM key_finance_commission_basis_evidence WHERE linked_by=$1 AND idempotency_key=$2',
     [actorId,idempotencyKey]
    );
    if(prior.rowCount){
     const row=prior.rows[0];
     if(row.commission_basis_id!==basisId||row.attachment_id!==attachmentId)throw conflict('commission_evidence_idempotency_conflict');
     return {commissionBasisId:basisId,attachmentId,duplicate:true};
    }
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[basisId+':'+attachmentId]);
    const existing=await client.query(
     'SELECT e.linked_by,r.attachment_id AS revoked FROM key_finance_commission_basis_evidence e LEFT JOIN key_finance_commission_basis_evidence_revocations r ON r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id WHERE e.commission_basis_id=$1 AND e.attachment_id=$2',
     [basisId,attachmentId]
    );
    if(existing.rowCount){
     if(existing.rows[0].revoked)throw conflict('commission_evidence_already_revoked');
     return {commissionBasisId:basisId,attachmentId,duplicate:true};
    }
    await client.query(
     'INSERT INTO key_finance_commission_basis_evidence (commission_basis_id,attachment_id,linked_by,link_request_id,idempotency_key) VALUES ($1,$2,$3,$4,$5)',
     [basisId,attachmentId,actorId,requestId,idempotencyKey]
    );
    return {commissionBasisId:basisId,attachmentId,duplicate:false};
   });
  },
  async list(principal,{dealId,basisId,limit=50}={}){
   manager(principal);dealId=uuid(dealId,'deal_id');basisId=uuid(basisId,'commission_basis_id');
   if(!Number.isInteger(limit)||limit<1||limit>100)throw invalid('invalid_limit');
   const result=await pool.query(
    `SELECT e.attachment_id,e.linked_by,e.created_at,
       a.original_filename,a.byte_size,a.sha256_hex,a.scan_result,a.scanned_at,
       a.review_status,a.reviewed_by,a.reviewed_at,
       (r.attachment_id IS NOT NULL) AS revoked
     FROM key_finance_commission_basis_evidence e
     JOIN key_finance_commission_bases b ON b.id=e.commission_basis_id
     JOIN key_crm_attachments a ON a.id=e.attachment_id
     LEFT JOIN key_finance_commission_basis_evidence_revocations r
       ON r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id
     WHERE e.commission_basis_id=$1 AND b.deal_id=$2
     ORDER BY e.created_at DESC,e.attachment_id LIMIT $3`,
    [basisId,dealId,limit]
   );
   return result.rows;
  },
  async confirm(principal,{dealId,basisId,requestId:requestIdValue}={}){
   const actorId=manager(principal);
   dealId=uuid(dealId,'deal_id');basisId=uuid(basisId,'commission_basis_id');const requestId=request(requestIdValue);
   return withTransaction(pool,async client=>{
    const basis=await client.query(
     'SELECT id,deal_id,expected_commission_confirmed,version,last_request_id FROM key_finance_commission_bases WHERE id=$1 AND deal_id=$2 FOR UPDATE',
     [basisId,dealId]
    );
    if(!basis.rowCount)throw notFound();
    const evidence=await client.query(ACTIVE_EVIDENCE_SQL,[basisId,dealId]);
    if(!evidence.rowCount)throw conflict('commission_basis_evidence_attachment_required');
    const attachmentIds=evidence.rows.map(row=>row.attachment_id);
    if(basis.rows[0].expected_commission_confirmed===true){
     return {commissionBasisId:basisId,dealId,confirmed:true,attachmentIds,duplicate:true};
    }
    const refs=attachmentIds.map(id=>'attachment:'+id);
    await client.query(
     `UPDATE key_finance_commission_bases
      SET expected_commission_confirmed=true,evidence_refs=$2::text[],updated_by=$3,
          version=version+1,last_change_reason='commission_evidence_manager_confirmed',last_request_id=$4
      WHERE id=$1`,
     [basisId,refs,actorId,requestId]
    );
    return {commissionBasisId:basisId,dealId,confirmed:true,attachmentIds,duplicate:false};
   });
  },
  async revoke(principal,{dealId,basisId,attachmentId,reason,idempotencyKey,requestId:requestIdValue}={}){
   const actorId=manager(principal);
   dealId=uuid(dealId,'deal_id');basisId=uuid(basisId,'commission_basis_id');attachmentId=uuid(attachmentId,'attachment_id');
   idempotencyKey=key(idempotencyKey,'idempotency_key');const requestId=request(requestIdValue);
   if(typeof reason!=='string'||reason.trim().length<10||reason.trim().length>2000)throw invalid('invalid_revocation_reason');
   return withTransaction(pool,async client=>{
    const basis=await client.query('SELECT id FROM key_finance_commission_bases WHERE id=$1 AND deal_id=$2 FOR UPDATE',[basisId,dealId]);
    if(!basis.rowCount)throw notFound();
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[actorId+':commission-evidence-revoke:'+idempotencyKey]);
    const prior=await client.query(
     'SELECT commission_basis_id,attachment_id FROM key_finance_commission_basis_evidence_revocations WHERE revoked_by=$1 AND idempotency_key=$2',
     [actorId,idempotencyKey]
    );
    if(prior.rowCount){
     const row=prior.rows[0];
     if(row.commission_basis_id!==basisId||row.attachment_id!==attachmentId)throw conflict('commission_evidence_revocation_idempotency_conflict');
     return {commissionBasisId:basisId,attachmentId,revoked:true,duplicate:true};
    }
    const linked=await client.query(
     'SELECT 1 FROM key_finance_commission_basis_evidence WHERE commission_basis_id=$1 AND attachment_id=$2',
     [basisId,attachmentId]
    );
    if(!linked.rowCount)throw notFound();
    const already=await client.query(
     'SELECT 1 FROM key_finance_commission_basis_evidence_revocations WHERE commission_basis_id=$1 AND attachment_id=$2',
     [basisId,attachmentId]
    );
    if(already.rowCount)return {commissionBasisId:basisId,attachmentId,revoked:true,duplicate:true};
    await client.query(
     'INSERT INTO key_finance_commission_basis_evidence_revocations (commission_basis_id,attachment_id,revoked_by,reason,idempotency_key,request_id) VALUES ($1,$2,$3,$4,$5,$6)',
     [basisId,attachmentId,actorId,reason.trim(),idempotencyKey,requestId]
    );
    return {commissionBasisId:basisId,attachmentId,revoked:true,duplicate:false};
   });
  }
 });
}

export async function verifyCommissionBasisEvidence({client,deal}={}){
 if(!client||typeof client.query!=='function'||!deal||!UUID.test(deal.id||''))return false;
 const result=await client.query(
  `SELECT 1
   FROM key_finance_commission_bases b
   JOIN key_finance_commission_basis_evidence e ON e.commission_basis_id=b.id
   JOIN key_crm_attachments a ON a.id=e.attachment_id
   LEFT JOIN key_finance_commission_basis_evidence_revocations r
     ON r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id
   WHERE b.deal_id=$1
     AND b.expected_commission_confirmed=true
     AND a.parent_type='deal' AND a.parent_id=b.deal_id
     AND a.state='available' AND a.scan_result='clean'
     AND a.sha256_hex IS NOT NULL AND a.scanned_at IS NOT NULL
     AND a.review_status='approved' AND a.reviewed_by IS NOT NULL AND a.reviewed_at IS NOT NULL
     AND r.attachment_id IS NULL
   LIMIT 1`,
  [deal.id]
 );
 return result.rowCount>0;
}
