import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRecordRelationRepository } from '../src/record-relation-repository.mjs';

export async function assertRecordRelations(client,pool){
 const managerResult=await client.query(`INSERT INTO key_users(email,display_name,role)
  VALUES($1,'Relation Manager','manager') RETURNING id`,[`relation-manager-${randomUUID()}@example.test`]);
 const agentResult=await client.query(`INSERT INTO key_users(email,display_name,role)
  VALUES($1,'Relation Agent','agent') RETURNING id`,[`relation-agent-${randomUUID()}@example.test`]);
 const manager={userId:managerResult.rows[0].id,role:'manager',active:true};
 const agent={userId:agentResult.rows[0].id,role:'agent',active:true};
 await client.query(await (await import('node:fs/promises')).readFile(new URL('../sql/020_object_field_metadata.sql',import.meta.url),'utf8'));
 await client.query(await (await import('node:fs/promises')).readFile(new URL('../sql/021_custom_field_values.sql',import.meta.url),'utf8'));
 await client.query(await (await import('node:fs/promises')).readFile(new URL('../sql/022_object_relation_metadata.sql',import.meta.url),'utf8'));
 await client.query(await (await import('node:fs/promises')).readFile(new URL('../sql/023_record_relations.sql',import.meta.url),'utf8'));
 const relationMetadata=await client.query(`INSERT INTO key_relation_metadata
  (relation_key,source_object_metadata_id,target_object_metadata_id,source_field_metadata_id,relation_type,label)
  SELECT 'primary_contact',s.id,t.id,f.id,'many_to_one','Primary contact'
  FROM key_object_metadata s,key_object_metadata t,key_field_metadata f
  WHERE s.object_key='leads' AND t.object_key='contacts'
    AND f.object_metadata_id=s.id AND f.field_key='status'
  RETURNING id`);
 const relationId=relationMetadata.rows[0].id;
 const sourceId=randomUUID(),targetId=randomUUID(),secondTargetId=randomUUID();
 const contact=await client.query(`INSERT INTO key_contacts(id,name,phone,email)
  VALUES($1,'Relation Contact','+79991112233',$2) RETURNING id`,[targetId,`relation-contact-${randomUUID()}@example.test`]);
 const secondContact=await client.query(`INSERT INTO key_contacts(id,name,phone,email)
  VALUES($1,'Second Relation Contact','+79991112234',$2) RETURNING id`,[secondTargetId,`relation-contact2-${randomUUID()}@example.test`]);
 await client.query(`INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at,responsible_user_id)
  VALUES($1,$2,'relation-test',$3,now(),$4)`,[sourceId,contact.rows[0].id,`relation-${randomUUID()}`,manager.userId]);
 const repository=createRecordRelationRepository(pool);
 const created=await repository.add(manager,relationId,sourceId,targetId);
 assert.equal(created.sourceRecordId,sourceId);
 assert.equal(created.targetRecordId,targetId);
 const listed=await repository.list(manager,relationId,sourceId);
 assert.equal(listed.length,1);
 assert.equal(listed[0].id,created.id);
 const idempotent=await repository.add(manager,relationId,sourceId,targetId);
 assert.equal(idempotent.id,created.id,'duplicate pair is idempotent');
 await assert.rejects(repository.add(manager,relationId,sourceId,secondTargetId),error=>error?.code==='relation_cardinality_conflict');
 await assert.rejects(repository.list(agent,relationId,sourceId),error=>error?.status===403,'agent without lead ownership cannot traverse relation');
 assert.equal(await repository.remove(manager,relationId,sourceId,targetId),true);
 assert.equal(await repository.remove(manager,relationId,sourceId,targetId),false);
 assert.equal((await repository.list(manager,relationId,sourceId)).length,0);
 console.log('PASS: record relation persistence, idempotency, cardinality, scoped access and removal');
}
