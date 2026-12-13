import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRecordRelationRepository } from '../src/record-relation-repository.mjs';
import { createObjectRelationMetadataRepository } from '../src/object-relation-metadata-repository.mjs';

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
 const metadataRepository=createObjectRelationMetadataRepository(pool);
 const relationMetadata=await metadataRepository.create(manager,'leads',{
  key:'main_contact',label:'Main contact',targetObjectKey:'contacts',type:'many_to_one',inverseKey:'main_contact_leads',inverseLabel:'Related leads'
 });
 const relationId=relationMetadata.id;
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
 const workspaceSections=await repository.listForRecord(manager,'leads',sourceId);
 assert.equal(workspaceSections.length,1);
 assert.equal(workspaceSections[0].relatedObject,'contacts');
 assert.equal(workspaceSections[0].items[0].name,'Relation Contact');
 await assert.rejects(repository.listForRecord(agent,'leads',sourceId),error=>error?.status===403,
  'record workspace must not reveal sections for an inaccessible anchor record');
 const reverse=await repository.list(manager,relationId,targetId,'reverse');
 assert.equal(reverse.length,1,'inverse traversal returns the linked source record');
 assert.equal(reverse[0].sourceRecordId,sourceId);
 const idempotent=await repository.add(manager,relationId,sourceId,targetId);
 assert.equal(idempotent.id,created.id,'duplicate pair is idempotent');
 await assert.rejects(repository.add(manager,relationId,sourceId,secondTargetId),error=>error?.code==='relation_cardinality_conflict');
 await assert.rejects(repository.list(agent,relationId,sourceId),error=>error?.status===403,'agent without lead ownership cannot traverse relation');
 assert.equal(await repository.remove(manager,relationId,sourceId,targetId),true);
 assert.equal(await repository.remove(manager,relationId,sourceId,targetId),false);
 assert.equal((await repository.list(manager,relationId,sourceId)).length,0);

 const oneToMany=await metadataRepository.create(manager,'contacts',{
  key:'lead_history',label:'Lead history',targetObjectKey:'leads',type:'one_to_many'
 });
 const oneToManyLink=await repository.add(manager,oneToMany.id,targetId,sourceId);
 assert.equal(oneToManyLink.sourceRecordId,targetId);
 await assert.rejects(repository.add(manager,oneToMany.id,secondTargetId,sourceId),
  error=>error?.code==='relation_cardinality_conflict','one_to_many must not attach one target to multiple source records');

 const manyToMany=await metadataRepository.create(manager,'leads',{
  key:'related_contacts',label:'Related contacts',targetObjectKey:'contacts',type:'many_to_many',inverseKey:'many_related_leads',inverseLabel:'Related leads'
 });
 const firstMany=await repository.add(manager,manyToMany.id,sourceId,targetId);
 const secondMany=await repository.add(manager,manyToMany.id,sourceId,secondTargetId);
 assert.ok(firstMany&&secondMany,'many_to_many permits multiple targets for one source');
 assert.equal((await repository.list(manager,manyToMany.id,sourceId)).length,2);
 console.log('PASS: record relation persistence, inverse traversal, all cardinalities, idempotency, scoped access and removal');
}
