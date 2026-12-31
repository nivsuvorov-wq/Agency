import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDealRepository } from '../src/deal-repository.mjs';
export async function assertCanonicalDealEntity(client, pool) {
  const contact=await client.query("INSERT INTO key_contacts(name,phone,email) VALUES('Deal Acceptance Contact',$1,'deal-contact@example.test') RETURNING id",['deal-test-'+randomUUID()]);
  const secondContact=await client.query("INSERT INTO key_contacts(name,phone,email) VALUES('Mismatched Deal Contact',$1,'deal-contact-mismatch@example.test') RETURNING id",['deal-test-'+randomUUID()]);
  const bookingAgentId=randomUUID(),actorId=randomUUID(),leadId=randomUUID();
  await client.query("INSERT INTO key_users(id,email,display_name,role) VALUES($1,'deal-agent@example.test','Booking Agent','agent'),($2,'deal-manager@example.test','Recording Manager','manager')",[bookingAgentId,actorId]);
  await client.query("INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at,responsible_id,responsible_user_id) VALUES($1,$2,'deal-acceptance','deal-acceptance-lead',now(),$3::text,$3::uuid)",[leadId,contact.rows[0].id,bookingAgentId]);
  const developer=await client.query("INSERT INTO key_developers(name,created_by,updated_by) VALUES($1,$2,$2) RETURNING id",['Synthetic deal developer '+randomUUID(),actorId]);
  const project=await client.query("INSERT INTO key_projects(developer_id,name,created_by,updated_by) VALUES($1,$2,$3,$3) RETURNING id",[developer.rows[0].id,'Synthetic deal project '+randomUUID(),actorId]);
  const properties=await client.query(`INSERT INTO key_properties(project_id,unit_number,external_availability,availability_checked_at,created_by,updated_by)
    VALUES($1,'DEAL-101','available',clock_timestamp(),$2,$2),($1,'DEAL-102','available',clock_timestamp(),$2,$2) RETURNING id,unit_number`,[project.rows[0].id,actorId]);
  const propertyOne=properties.rows.find(x=>x.unit_number==='DEAL-101').id,propertyTwo=properties.rows.find(x=>x.unit_number==='DEAL-102').id;
  const repository=createDealRepository(pool,{authorizeCreateDeal:({actor,lead,bookingAgent})=>actor.role==='manager'&&lead.id===leadId&&lead.responsibleUserId===bookingAgent.id&&bookingAgent.role==='agent'});
  const firstCommand={actorId,leadId,bookingAgentId,propertyId:propertyOne,idempotencyKey:'deal-create-acceptance-1',bookedAt:new Date().toISOString()};
  const first=await repository.createDeal(firstCommand);
  assert.equal(first.duplicate,false);assert.equal(first.leadId,leadId);assert.equal(first.contactId,contact.rows[0].id);assert.equal(first.bookingAgentId,bookingAgentId);assert.equal(first.propertyId,propertyOne);
  const audit=await client.query("SELECT actor_id,event_type,entity_type,after_state,request_id FROM key_audit_events WHERE entity_type='deal' AND entity_id=$1",[first.dealId]);
  assert.equal(audit.rowCount,1);assert.equal(audit.rows[0].actor_id,actorId);assert.equal(audit.rows[0].event_type,'deal.booked');assert.equal(audit.rows[0].entity_type,'deal');assert.equal(audit.rows[0].request_id,firstCommand.idempotencyKey);
  assert.equal(audit.rows[0].after_state.bookingAgentId,bookingAgentId);assert.equal(audit.rows[0].after_state.contactId,contact.rows[0].id);assert.equal(audit.rows[0].after_state.propertyId,propertyOne);assert.equal(audit.rows[0].after_state.projectId,project.rows[0].id);
  assert.equal(JSON.stringify(audit.rows[0].after_state).includes('Deal Acceptance Contact'),false);
  const replay=await repository.createDeal({...firstCommand,bookedAt:undefined});assert.equal(replay.duplicate,true);assert.equal(replay.dealId,first.dealId);
  await assert.rejects(repository.createDeal({...firstCommand,propertyId:propertyTwo}),e=>e?.code==='KEY_CRM_IDEMPOTENCY_CONFLICT'&&e.status===409);
  const second=await repository.createDeal({actorId,leadId,bookingAgentId,propertyId:propertyTwo,idempotencyKey:'deal-create-acceptance-2'});assert.equal(second.duplicate,false);
  const cc={actorId,leadId,bookingAgentId,propertyId:propertyTwo,idempotencyKey:'deal-create-concurrent-acceptance'};
  const concurrent=await Promise.all([repository.createDeal(cc),repository.createDeal(cc)]);
  assert.equal(concurrent.filter(x=>x.duplicate).length,1);assert.equal(concurrent[0].dealId,concurrent[1].dealId);
  const count=await client.query("SELECT count(*)::int AS n FROM key_deals WHERE lead_id=$1",[leadId]);assert.equal(count.rows[0].n,3);
  const availability=await client.query("SELECT count(*)::int AS n FROM key_properties WHERE id=ANY($1::uuid[]) AND external_availability='available'",[[propertyOne,propertyTwo]]);
  assert.equal(availability.rows[0].n,2,'deal creation must not reserve inventory or mutate external availability');
  await assert.rejects(client.query("INSERT INTO key_deals(lead_id,contact_id,booking_agent_id,booked_at,created_by,idempotency_key) VALUES($1,$2,$3,now(),$4,'deal-contact-mismatch')",[leadId,secondContact.rows[0].id,bookingAgentId,actorId]),e=>e?.code==='23503');
  await assert.rejects(client.query("UPDATE key_deals SET booked_at=now() WHERE id=$1",[first.dealId]),e=>e?.code==='55000');
  await assert.rejects(client.query("DELETE FROM key_deals WHERE id=$1",[first.dealId]),e=>e?.code==='55000');
  await assert.rejects(client.query("TRUNCATE TABLE key_deals CASCADE"),e=>e?.code==='55000');
  await client.query("CREATE FUNCTION test_reject_deal_booked_audit() RETURNS trigger LANGUAGE plpgsql AS $deal_test$ BEGIN IF NEW.event_type='deal.booked' THEN RAISE EXCEPTION 'simulated_deal_audit_insert_failure'; END IF; RETURN NEW; END; $deal_test$");
  await client.query("CREATE TRIGGER test_reject_deal_booked_audit BEFORE INSERT ON key_audit_events FOR EACH ROW EXECUTE FUNCTION test_reject_deal_booked_audit()");
  try{await assert.rejects(client.query("INSERT INTO key_deals(lead_id,contact_id,booking_agent_id,booked_at,created_by,idempotency_key) VALUES($1,$2,$3,now(),$4,'deal-audit-failure')",[leadId,contact.rows[0].id,bookingAgentId,actorId]),/simulated_deal_audit_insert_failure/);}
  finally{await client.query("DROP TRIGGER test_reject_deal_booked_audit ON key_audit_events");await client.query("DROP FUNCTION test_reject_deal_booked_audit()");}
  const after=await client.query("SELECT count(*)::int AS n FROM key_deals WHERE lead_id=$1",[leadId]);assert.equal(after.rows[0].n,3);
  return{dealId:first.dealId,actorId,bookingAgentId,leadId,propertyId:propertyOne};
}
