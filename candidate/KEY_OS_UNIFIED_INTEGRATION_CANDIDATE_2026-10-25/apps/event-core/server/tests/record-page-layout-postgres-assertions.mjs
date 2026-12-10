import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRecordPageLayoutRepository } from '../src/record-page-layout-repository.mjs';

export async function assertRecordPageLayouts(client,pool){
  await client.query(await readFile(new URL('../sql/037_object_page_layouts.sql',import.meta.url),'utf8'));
  const user=await client.query(`INSERT INTO key_users(email,display_name,role)
    VALUES($1,'Page Layout Manager','manager') RETURNING id`,[`page-layout-${randomUUID()}@example.test`]);
  const manager={userId:user.rows[0].id,role:'manager',active:true};
  const agent={...manager,role:'agent'};
  const repository=createRecordPageLayoutRepository(pool);
  const layout={sections:[{key:'overview',label:'Обзор',widgets:[{key:'summary',roles:['manager','agent']},{key:'custom_fields',roles:['manager']}]}]};
  const saved=await repository.upsert(manager,'contacts',layout);
  assert.equal(saved.version,1);
  assert.deepEqual(saved.layout,layout);
  const loaded=await repository.get(agent,'contacts');
  assert.deepEqual(loaded.layout,layout);
  assert.equal(loaded.version,1);
  const updated=await repository.upsert(manager,'contacts',{sections:[{key:'main',label:'Основное',widgets:[{key:'summary',roles:['manager','agent']}]}]});
  assert.equal(updated.version,2);
  assert.equal(updated.layout.sections[0].key,'main');
  await assert.rejects(repository.upsert(agent,'contacts',layout),error=>error?.status===403);
  const count=await client.query('SELECT count(*)::int AS count FROM key_object_page_layouts');
  assert.equal(count.rows[0].count,1);
}
