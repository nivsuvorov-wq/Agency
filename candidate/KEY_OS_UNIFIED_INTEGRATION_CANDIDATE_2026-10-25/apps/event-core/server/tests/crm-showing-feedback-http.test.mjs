import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmHttpHandler } from '../src/crm-http.mjs';

const agentId='a8b0d1e2-1234-4234-9234-123456789abc';
const leadId='b8b0d1e2-1234-4234-9234-123456789abc';
const eventId='c8b0d1e2-1234-4234-9234-123456789abc';
const propertyId='d8b0d1e2-1234-4234-9234-123456789abc';
const principal={userId:agentId,role:'agent',active:true};

function makeHandler({authorized=true,verified=true}={}){
 const calls=[];
 const showingFeedbackRepository={
  async list(p,id){calls.push(['list',p.userId,id]);return {eventId:id,items:[{property_id:propertyId,version:1,reaction:'interested'}]};},
  async record(p,l,e,property,input){calls.push(['record',p.userId,l,e,property,input]);return {eventId:e,propertyId:property,version:1,reaction:input.reaction,duplicate:false};}
 };
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;},async listAllLeadsForManager(){return[];},async getLeadForManager(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;},async updateAssignedTaskStatus(){return null;}},
  showingFeedbackRepository,
  authorizeAction:async(_p,action)=>action==='interaction.record_and_followup'&&authorized,
  verifyMutationRequest:async()=>verified
 });
 return {handler,calls};
}

test('showing feedback GET is scoped through the feedback repository',async()=>{
 const {handler,calls}=makeHandler();
 const response=await handler({method:'GET',url:'/api/crm/calendar/events/'+eventId+'/property-feedback'});
 assert.equal(response.status,200);
 assert.equal(response.body.items[0].reaction,'interested');
 assert.deepEqual(calls[0],['list',agentId,eventId]);
 assert.equal((await handler({method:'GET',url:'/api/crm/calendar/events/'+eventId+'/property-feedback?role=manager'})).status,400);
});

test('showing feedback POST requires CSRF verification and the existing interaction capability',async()=>{
 const {handler,calls}=makeHandler();
 const body={reaction:'considering',notes:'Подходит после уточнения',idempotencyKey:'feedback-001'};
 const url='/api/crm/leads/'+leadId+'/calendar-events/'+eventId+'/properties/'+propertyId+'/feedback';
 const response=await handler({method:'POST',url,body});
 assert.equal(response.status,201);
 assert.equal(calls[0][0],'record');
 assert.deepEqual(calls[0].slice(1,5),[agentId,leadId,eventId,propertyId]);
 assert.equal((await handler({method:'POST',url:url+'?x=1',body})).status,400);
});

test('showing feedback POST fails closed when mutation verification or capability is absent',async()=>{
 const body={reaction:'interested',idempotencyKey:'feedback-002'};
 const url='/api/crm/leads/'+leadId+'/calendar-events/'+eventId+'/properties/'+propertyId+'/feedback';
 assert.equal((await makeHandler({verified:false}).handler({method:'POST',url,body})).status,403);
 assert.equal((await makeHandler({authorized:false}).handler({method:'POST',url,body})).status,403);
});

test('runtime composition and Local Admin source expose only the dedicated feedback routes',async()=>{
 const {readFile}=await import('node:fs/promises');
 const runtime=await readFile(new URL('../src/first-slice-crm-runtime.mjs',import.meta.url),'utf8');
 const proxy=await readFile(new URL('../../../local-admin/src/event-core-auth-proxy.mjs',import.meta.url),'utf8');
 const ui=await readFile(new URL('../../../local-admin/public/app.js',import.meta.url),'utf8');
 assert.match(runtime,/createCrmShowingFeedbackRepository/);
 assert.match(runtime,/showingFeedbackRepository/);
 assert.match(proxy,/calendar\/events\/\(' \+ CRM_UUID \+ '\)\/property-feedback/);
 assert.match(proxy,/calendar-events\/\(' \+ CRM_UUID \+ '\)\/properties\/\(' \+ CRM_UUID \+ '\)\/feedback/);
 assert.match(ui,/data-cal-feedback-open/);
 assert.match(ui,/data-property-feedback-form/);
 assert.match(ui,/idempotencyKey:requestId/);
});
