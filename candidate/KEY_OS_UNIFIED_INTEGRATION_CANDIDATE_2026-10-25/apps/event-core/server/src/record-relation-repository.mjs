const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code||'invalid_relation'),{status:422});
const OBJECTS=Object.freeze({
  contacts:{table:'key_contacts',id:'id',scope:"EXISTS(SELECT 1 FROM key_leads l WHERE l.contact_id=r.id AND l.responsible_user_id=$1::uuid)"},
  leads:{table:'key_leads',id:'lead_id',scope:'r.responsible_user_id=$1::uuid'},
  tasks:{table:'key_tasks',id:'id',scope:"(r.assigned_to=$1::uuid OR EXISTS(SELECT 1 FROM key_leads l WHERE l.lead_id=r.lead_id AND l.responsible_user_id=$1::uuid))"},
  interactions:{table:'key_interactions',id:'id',scope:"EXISTS(SELECT 1 FROM key_leads l WHERE l.lead_id=r.lead_id AND l.responsible_user_id=$1::uuid)"},
  deals:{table:'key_deals',id:'id',scope:"EXISTS(SELECT 1 FROM key_leads l WHERE l.lead_id=r.lead_id AND l.responsible_user_id=$1::uuid)"}
});
function validatePrincipal(p){if(!p||p.active!==true||!['agent','manager'].includes(p.role)||!UUID.test(p.userId||''))throw denied();}
function validateIds(sourceId,targetId){if(!UUID.test(sourceId||'')||!UUID.test(targetId||''))throw invalid('invalid_record_reference');if(sourceId===targetId)throw invalid('self_relation_not_allowed');}
async function assertVisible(db,principal,objectKey,recordId){
 const spec=OBJECTS[objectKey];if(!spec)throw invalid('unsupported_relation_object');
 const sql=`SELECT r.${spec.id} AS id FROM ${spec.table} r WHERE r.${spec.id}=$2::uuid AND ${principal.role==='manager'?"EXISTS(SELECT 1 FROM key_users u WHERE u.id=$1::uuid AND u.role='manager' AND u.active=true)":spec.scope} LIMIT 1`;
 const result=await db.query(sql,[principal.userId,recordId]);if(!result.rowCount)throw denied();
}
function mapRelation(row){return {id:row.id,relationId:row.relation_metadata_id,sourceRecordId:row.source_record_id,targetRecordId:row.target_record_id,createdBy:row.created_by,createdAt:row.created_at};}
export function createRecordRelationRepository(pool){
 if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
 return Object.freeze({
  async list(principal,relationId,recordId,direction='forward'){
   validatePrincipal(principal);if(!UUID.test(relationId||'')||!UUID.test(recordId||'')||!['forward','reverse'].includes(direction))throw invalid('invalid_relation_reference');
   const relationResult=await pool.query(`SELECT r.id,so.object_key AS source_object,to2.object_key AS target_object
    FROM key_relation_metadata r JOIN key_object_metadata so ON so.id=r.source_object_metadata_id
    JOIN key_object_metadata to2 ON to2.id=r.target_object_metadata_id
    WHERE r.id=$1::uuid AND r.is_active=true`,[relationId]);
   const relation=relationResult.rows[0];if(!relation) return [];
   const lookupObject=direction==='forward'?relation.source_object:relation.target_object;
   const relatedObject=direction==='forward'?relation.target_object:relation.source_object;
   const lookupColumn=direction==='forward'?'source_record_id':'target_record_id';
   const relatedColumn=direction==='forward'?'target_record_id':'source_record_id';
   await assertVisible(pool,principal,lookupObject,recordId);
   const related=OBJECTS[relatedObject];if(!related)throw invalid('unsupported_relation_object');
   const access=principal.role==='manager'?"EXISTS(SELECT 1 FROM key_users u WHERE u.id=$1::uuid AND u.role='manager' AND u.active=true)":related.scope;
   const result=await pool.query(`SELECT rr.id,rr.relation_metadata_id,rr.source_record_id,rr.target_record_id,rr.created_by,rr.created_at
    FROM key_record_relations rr JOIN ${related.table} r ON r.${related.id}=rr.${relatedColumn}
    WHERE rr.relation_metadata_id=$2::uuid AND rr.${lookupColumn}=$3::uuid AND ${access}
    ORDER BY rr.created_at DESC,rr.id DESC LIMIT 100`,[principal.userId,relationId,recordId]);
   return result.rows.map(mapRelation);
  },
  async add(principal,relationId,sourceRecordId,targetRecordId){
   validatePrincipal(principal);validateIds(sourceRecordId,targetRecordId);if(!UUID.test(relationId||''))throw invalid('invalid_relation_id');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const selected=await client.query(`SELECT r.id,r.relation_type,so.object_key AS source_object,to2.object_key AS target_object
      FROM key_relation_metadata r JOIN key_object_metadata so ON so.id=r.source_object_metadata_id
      JOIN key_object_metadata to2 ON to2.id=r.target_object_metadata_id
      WHERE r.id=$1::uuid AND r.is_active=true FOR UPDATE OF r`,[relationId]);
    const relation=selected.rows[0];if(!relation){await client.query('ROLLBACK');return null;}
    await assertVisible(client,principal,relation.source_object,sourceRecordId);
    await assertVisible(client,principal,relation.target_object,targetRecordId);
    const inserted=await client.query(`INSERT INTO key_record_relations
      (relation_metadata_id,relation_type,source_record_id,target_record_id,created_by)
      VALUES($1::uuid,$2,$3::uuid,$4::uuid,$5::uuid)
      ON CONFLICT(relation_metadata_id,source_record_id,target_record_id) DO NOTHING
      RETURNING id,relation_metadata_id,source_record_id,target_record_id,created_by,created_at`,
      [relationId,relation.relation_type,sourceRecordId,targetRecordId,principal.userId]);
    if(!inserted.rowCount){
      const existing=await client.query(`SELECT id,relation_metadata_id,source_record_id,target_record_id,created_by,created_at
        FROM key_record_relations WHERE relation_metadata_id=$1::uuid AND source_record_id=$2::uuid AND target_record_id=$3::uuid`,
        [relationId,sourceRecordId,targetRecordId]);
      await client.query('COMMIT');return existing.rows[0]?mapRelation(existing.rows[0]):null;
    }
    await client.query('COMMIT');return mapRelation(inserted.rows[0]);
   }catch(error){await client.query('ROLLBACK');if(error?.code==='23505')throw invalid('relation_cardinality_conflict');throw error;}
   finally{client.release();}
  },
  async remove(principal,relationId,sourceRecordId,targetRecordId){
   validatePrincipal(principal);validateIds(sourceRecordId,targetRecordId);if(!UUID.test(relationId||''))throw invalid('invalid_relation_id');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const selected=await client.query(`SELECT r.id,so.object_key AS source_object,to2.object_key AS target_object
      FROM key_relation_metadata r JOIN key_object_metadata so ON so.id=r.source_object_metadata_id
      JOIN key_object_metadata to2 ON to2.id=r.target_object_metadata_id
      WHERE r.id=$1::uuid AND r.is_active=true FOR UPDATE OF r`,[relationId]);
    const relation=selected.rows[0];if(!relation){await client.query('COMMIT');return false;}
    await assertVisible(client,principal,relation.source_object,sourceRecordId);
    await assertVisible(client,principal,relation.target_object,targetRecordId);
    const deleted=await client.query(`DELETE FROM key_record_relations WHERE relation_metadata_id=$1::uuid
      AND source_record_id=$2::uuid AND target_record_id=$3::uuid RETURNING id`,[relationId,sourceRecordId,targetRecordId]);
    await client.query('COMMIT');return deleted.rowCount>0;
   }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  }
 });
}
