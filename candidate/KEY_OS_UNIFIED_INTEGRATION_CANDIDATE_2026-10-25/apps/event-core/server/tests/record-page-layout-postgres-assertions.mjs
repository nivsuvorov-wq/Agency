import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRecordPageLayoutRepository } from '../src/record-page-layout-repository.mjs';
import { createRecordPageWidgetConfigRepository } from '../src/record-page-widget-config-repository.mjs';

export async function assertRecordPageLayouts(client,pool){
  await client.query(await readFile(new URL('../sql/037_object_page_layouts.sql',import.meta.url),'utf8'));
  await client.query(await readFile(new URL('../sql/038_object_page_widget_configs.sql',import.meta.url),'utf8'));
  await client.query(await readFile(new URL('../sql/039_widget_instance_ids.sql',import.meta.url),'utf8'));
  const user=await client.query(`INSERT INTO key_users(email,display_name,role)
    VALUES($1,'Page Layout Manager','manager') RETURNING id`,[`page-layout-${randomUUID()}@example.test`]);
  const manager={userId:user.rows[0].id,role:'manager',active:true};
  const agent={...manager,role:'agent'};
  const repository=createRecordPageLayoutRepository(pool);
  const layout={sections:[{key:'overview',label:'Обзор',widgets:[{key:'summary',instanceId:'summary',roles:['manager','agent']},{key:'custom_fields',instanceId:'custom_fields',roles:['manager']}]}]};
  const saved=await repository.upsert(manager,'contacts',layout);
  assert.equal(saved.version,1);
  assert.deepEqual(saved.layout,layout);
  const loaded=await repository.get(agent,'contacts');
  assert.deepEqual(loaded.layout,layout);
  assert.equal(loaded.version,1);
  const updated=await repository.upsert(manager,'contacts',{sections:[{key:'main',label:'Основное',widgets:[{key:'summary',instanceId:'summary',roles:['manager','agent']}]}]});
  assert.equal(updated.version,2);
  assert.equal(updated.layout.sections[0].key,'main');
  await assert.rejects(repository.upsert(agent,'contacts',layout),error=>error?.status===403);
  const count=await client.query('SELECT count(*)::int AS count FROM key_object_page_layouts');
  assert.equal(count.rows[0].count,1);
  const configs=createRecordPageWidgetConfigRepository(pool);
  const defaults=await configs.get(agent,'deals','lifecycle');
  assert.equal(defaults.version,0);
  assert.equal(defaults.config.periodDays,30);
  const savedConfig=await configs.upsert(manager,'deals','lifecycle',{periodDays:90,metrics:['conversion']},'lifecycle_90d');
  assert.equal(savedConfig.version,1);
  assert.deepEqual(savedConfig.config,{periodDays:90,metrics:['conversion']});
  const loadedConfig=await configs.get(agent,'deals','lifecycle','lifecycle_90d');
  assert.equal(loadedConfig.version,1);
  assert.deepEqual(loadedConfig.config,{periodDays:90,metrics:['conversion']});
  const secondConfig=await configs.upsert(manager,'deals','lifecycle',{periodDays:7,metrics:['stage_changes']},'lifecycle_7d');
  assert.equal(secondConfig.version,1);
  assert.deepEqual((await configs.get(agent,'deals','lifecycle','lifecycle_7d')).config,{periodDays:7,metrics:['stage_changes']});
  await assert.rejects(configs.upsert(agent,'deals','lifecycle',{periodDays:30}),error=>error?.status===403);
  const configCount=await client.query('SELECT count(*)::int AS count FROM key_object_page_widget_configs');
  assert.equal(configCount.rows[0].count,1);
}
