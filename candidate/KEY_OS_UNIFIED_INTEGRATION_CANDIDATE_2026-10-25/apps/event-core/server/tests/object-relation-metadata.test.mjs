import test from 'node:test';
import assert from 'node:assert/strict';
import { createObjectRelationMetadataRepository } from '../src/object-relation-metadata-repository.mjs';

const manager={userId:'11111111-1111-4111-8111-111111111111',role:'manager',active:true};
const agent={...manager,role:'agent'};

test('relation metadata is manager-only', async()=>{
  const repo=createObjectRelationMetadataRepository({query:async()=>({rows:[]})});
  await assert.rejects(()=>repo.list(agent),error=>error.status===403);
  await assert.rejects(()=>repo.create(agent,'contacts',{}),error=>error.status===403);
});

test('relation metadata validates identifiers, cardinality and labels before SQL', async()=>{
  let calls=0;
  const repo=createObjectRelationMetadataRepository({query:async()=>{calls++;return {rows:[]}}});
  await assert.rejects(()=>repo.create(manager,'contacts',{key:'bad-key',label:'Связь',targetObjectKey:'leads',type:'many_to_one'}),error=>error.code==='invalid_relation_definition');
  await assert.rejects(()=>repo.create(manager,'contacts',{key:'buyer',label:'Покупатель',targetObjectKey:'leads',type:'many_to_many'}),error=>error.code==='invalid_relation_definition');
  assert.equal(calls,0);
});

test('relation metadata list maps the source and target object contract', async()=>{
  const pool={query:async(_sql,values)=>{
    assert.deepEqual(values,['properties']);
    return {rows:[{id:'r1',relation_key:'project',relation_type:'many_to_one',label:'Проект',inverse_label:'Объекты',
      is_active:true,settings:{},source_object_key:'properties',target_object_key:'projects',
      source_field_key:'project',inverse_field_key:'properties'}]};
  }};
  const repo=createObjectRelationMetadataRepository(pool);
  assert.deepEqual(await repo.list(manager,'properties'),[{
    id:'r1',key:'project',sourceObject:'properties',targetObject:'projects',
    sourceField:'project',inverseField:'properties',type:'many_to_one',
    label:'Проект',inverseLabel:'Объекты',active:true,settings:{}
  }]);
});
