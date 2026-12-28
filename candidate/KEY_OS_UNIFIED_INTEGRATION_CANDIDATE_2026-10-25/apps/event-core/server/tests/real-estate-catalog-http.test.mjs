import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmHttpHandler } from '../src/crm-http.mjs';

const AGENT={userId:'11111111-1111-4111-8111-111111111111',role:'agent',active:true};
const MANAGER={userId:'22222222-2222-4222-8222-222222222222',role:'manager',active:true};
function makeHandler({principal=AGENT,items=[],created=null,updated=null,allowed=true}={}){
  const calls=[];
  const repository={
    listPage:async(p,kind,filters)=>{calls.push(['listPage',p.role,kind,filters]);return {items,total:items.length};},
    create:async(p,kind,body)=>{calls.push(['create',p.role,kind,body]);return created||{id:'33333333-3333-4333-8333-333333333333'};},
    update:async(p,kind,id,body)=>{calls.push(['update',p.role,kind,id,body]);return updated||{id};}
  };
  const handler=createCrmHttpHandler({
    resolvePrincipal:async()=>principal,
    leadRepository:{},taskRepository:{},
    realEstateCatalogRepository:repository,
    authorizeAction:async(_p,action)=>allowed&&(action==='catalog.read'||(action==='catalog.manage'&&principal.role==='manager')),
    verifyMutationRequest:async()=>true
  });
  return {handler,calls};
}
test('catalogue list is available to an authorized agent and passes only supported filters',async()=>{
  const {handler,calls}=makeHandler({items:[{id:'x'}]});
  const result=await handler({method:'GET',url:'/api/crm/catalog/properties?limit=20&externalAvailability=available'});
  assert.equal(result.status,200);
  assert.deepEqual(result.body,{items:[{id:'x'}],total:1,limit:20,offset:0});
  assert.equal(calls[0][0],'listPage');
  assert.equal(calls[0][2],'properties');
  assert.equal(calls[0][3].limit,20);
  assert.equal(calls[0][3].offset,0);
  assert.equal(calls[0][3].externalAvailability,'available');
});
test('catalogue create requires manager action permission and verified mutation request',async()=>{
  const {handler,calls}=makeHandler({principal:MANAGER});
  const result=await handler({method:'POST',url:'/api/crm/catalog/developers',body:{requestId:'req-1',name:'Застройщик'}});
  assert.equal(result.status,201);
  assert.equal(calls[0][0],'create');
});
test('agent cannot create or update catalogue records',async()=>{
  const {handler,calls}=makeHandler({principal:AGENT});
  const result=await handler({method:'POST',url:'/api/crm/catalog/developers',body:{requestId:'req-1',name:'Застройщик'}});
  assert.equal(result.status,403);
  assert.equal(calls.length,0);
});
test('catalogue rejects unknown query parameters and duplicate query keys',async()=>{
  const {handler}=makeHandler();
  const unknown=await handler({method:'GET',url:'/api/crm/catalog/projects?unexpected=1'});
  const duplicate=await handler({method:'GET',url:'/api/crm/catalog/projects?limit=10&limit=20'});
  assert.equal(unknown.status,400);
  assert.equal(duplicate.status,400);
});
test('catalogue mutations fail closed when CSRF verification is unavailable',async()=>{
  const handler=createCrmHttpHandler({
    resolvePrincipal:async()=>MANAGER,leadRepository:{},taskRepository:{},
    realEstateCatalogRepository:{create:async()=>({id:'x'})},
    authorizeAction:async()=>true
  });
  const result=await handler({method:'POST',url:'/api/crm/catalog/developers',body:{requestId:'req-1',name:'Застройщик'}});
  assert.equal(result.status,403);
  assert.equal(result.body.error,'mutation_protection_not_configured');
});

test('manager can update a catalogue record with an optimistic version token',async()=>{
  const id='33333333-3333-4333-8333-333333333333';
  const {handler,calls}=makeHandler({principal:MANAGER,updated:{id,version:2}});
  const result=await handler({
    method:'PATCH',
    url:'/api/crm/catalog/properties/'+id,
    body:{requestId:'req-update-1',expectedVersion:1,unitNumber:'42'}
  });
  assert.equal(result.status,200);
  assert.equal(result.body.item.id,id);
  assert.equal(calls[0][0],'update');
  assert.equal(calls[0][3],id);
  assert.equal(calls[0][4].expectedVersion,1);
});
test('agent cannot update catalogue records and delete is never exposed',async()=>{
  const id='33333333-3333-4333-8333-333333333333';
  const {handler,calls}=makeHandler({principal:AGENT});
  const update=await handler({
    method:'PATCH',
    url:'/api/crm/catalog/properties/'+id,
    body:{requestId:'req-agent-update',expectedVersion:1,unitNumber:'42'}
  });
  const remove=await handler({method:'DELETE',url:'/api/crm/catalog/properties'});
  assert.equal(update.status,403);
  assert.equal(remove.status,405);
  assert.equal(calls.length,0);
});
