import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createObjectRelationMetadataRepository } from '../src/object-relation-metadata-repository.mjs';

export async function assertObjectRelationMetadata(client, pool) {
  const managerRow = await client.query(`INSERT INTO key_users(email,display_name,role)
    VALUES($1,'Metadata Manager','manager') RETURNING id`,[`metadata-manager-${randomUUID()}@example.test`]);
  const agentRow = await client.query(`INSERT INTO key_users(email,display_name,role)
    VALUES($1,'Metadata Agent','agent') RETURNING id`,[`metadata-agent-${randomUUID()}@example.test`]);
  const manager={userId:managerRow.rows[0].id,role:'manager',active:true};
  const agent={userId:agentRow.rows[0].id,role:'agent',active:true};
  const repository=createObjectRelationMetadataRepository(pool);

  await client.query(await (await import('node:fs/promises')).readFile(new URL('../sql/020_object_field_metadata.sql',import.meta.url),'utf8'));
  await client.query(await (await import('node:fs/promises')).readFile(new URL('../sql/021_custom_field_values.sql',import.meta.url),'utf8'));
  await client.query(await (await import('node:fs/promises')).readFile(new URL('../sql/022_object_relation_metadata.sql',import.meta.url),'utf8'));

  const relation=await repository.create(manager,'leads',{
    key:'primary_contact',label:'Контакт',targetObjectKey:'contacts',type:'many_to_one',
    inverseKey:'related_leads',inverseLabel:'Связанные лиды'
  });
  assert.equal(relation.sourceObject,'leads');
  assert.equal(relation.targetObject,'contacts');
  assert.equal(relation.type,'many_to_one');
  assert.equal(relation.sourceField,'primary_contact');
  assert.equal(relation.inverseField,'related_leads');

  const listed=await repository.list(manager,'contacts');
  assert.ok(listed.some(item=>item.id===relation.id),'reverse object filter returns relation');
  await assert.rejects(repository.list(agent),error=>error?.status===403);
  await assert.rejects(repository.create(agent,'leads',{
    key:'blocked_relation',label:'Blocked',targetObjectKey:'contacts',type:'many_to_one'
  }),error=>error?.status===403);

  const fields=await client.query(`SELECT field_key,is_active FROM key_field_metadata
    WHERE field_key IN ('primary_contact','related_leads') ORDER BY field_key`);
  assert.equal(fields.rowCount,2,'source and inverse relation fields are registered');

  assert.equal(await repository.deactivate(manager,relation.id),true);
  assert.equal(await repository.deactivate(manager,relation.id),false);
  const inactive=await client.query(`SELECT count(*)::int AS n FROM key_field_metadata
    WHERE field_key IN ('primary_contact','related_leads') AND is_active=false`);
  assert.equal(inactive.rows[0].n,2,'deactivating relation also deactivates both metadata fields');

  console.log('PASS: object relation metadata, inverse field registration, manager-only administration and atomic deactivation');
}
