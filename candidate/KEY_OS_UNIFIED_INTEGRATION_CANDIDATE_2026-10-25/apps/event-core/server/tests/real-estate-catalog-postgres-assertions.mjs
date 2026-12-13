import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRealEstateCatalogRepository } from '../src/real-estate-catalog-repository.mjs';

export async function assertRealEstateCatalog(client,pool){
  const managerRow=await client.query(
    "INSERT INTO key_users(email,display_name,role) VALUES($1,'Catalogue Manager','manager') RETURNING id",
    ['catalog-manager-'+randomUUID()+'@example.test']
  );
  const agentRow=await client.query(
    "INSERT INTO key_users(email,display_name,role) VALUES($1,'Catalogue Agent','agent') RETURNING id",
    ['catalog-agent-'+randomUUID()+'@example.test']
  );
  const manager={userId:managerRow.rows[0].id,role:'manager',active:true};
  const agent={userId:agentRow.rows[0].id,role:'agent',active:true};
  const repository=createRealEstateCatalogRepository(pool);

  const developerRequest='catalog-developer-'+randomUUID();
  const developerInput={requestId:developerRequest,name:'A1 Developer '+randomUUID().slice(0,8),legalName:'A1 Legal'};
  const developer=await repository.create(manager,'developers',developerInput);
  const developerReplay=await repository.create(manager,'developers',developerInput);
  assert.equal(developerReplay.id,developer.id,'same request ID must replay the original create result');
  await assert.rejects(
    repository.create(manager,'developers',{requestId:developerRequest,name:'Different payload'}),
    error=>error?.status===409&&error.message==='catalog_idempotency_key_reused'
  );

  const project=await repository.create(manager,'projects',{
    requestId:'catalog-project-'+randomUUID(),
    developerId:developer.id,
    name:'A1 Residential Project '+randomUUID().slice(0,8),
    city:'Voronezh',
    status:'active'
  });

  const firstCheck='2026-01-10T10:00:00.000Z';
  const property=await repository.create(manager,'properties',{
    requestId:'catalog-property-'+randomUUID(),
    projectId:project.id,
    unitNumber:'42',
    rooms:2,
    areaSqm:58.75,
    floor:7,
    floorsTotal:17,
    price:'1234567.89',
    currency:'RUB',
    externalAvailability:'available',
    sourceKind:'manual',
    sourceLabel:'Ручная проверка',
    availabilityCheckedAt:firstCheck,
    priceCheckedAt:firstCheck
  });
  const exactPrice=await client.query('SELECT price::text AS price,external_availability,availability_checked_at,price_checked_at FROM key_properties WHERE id=$1::uuid',[property.id]);
  assert.equal(exactPrice.rows[0].price,'1234567.89','numeric money must retain exact decimal precision');
  assert.equal(exactPrice.rows[0].external_availability,'available');

  const updateRequest='catalog-update-'+randomUUID();
  const updateInput={
    requestId:updateRequest,
    expectedVersion:Number(property.version),
    price:'1234568.00',
    priceCheckedAt:'2026-02-10T10:00:00.000Z',
    externalAvailability:'unavailable',
    availabilityCheckedAt:'2026-02-10T10:00:00.000Z',
    sourceKind:'nmarket_pro',
    sourceLabel:'Нмаркет.ПРО'
  };
  const updated=await repository.update(manager,'properties',property.id,updateInput);
  assert.equal(Number(updated.version),2);
  assert.equal(updated.price,'1234568.00');
  const updateReplay=await repository.update(manager,'properties',property.id,updateInput);
  assert.equal(updateReplay.version,updated.version,'same request ID must replay the original update result');

  await assert.rejects(
    repository.update(manager,'properties',property.id,{
      requestId:'catalog-stale-version-'+randomUUID(),
      expectedVersion:1,
      description:'stale form'
    }),
    error=>error?.status===409&&error.message==='catalog_record_version_conflict'
  );
  await assert.rejects(
    repository.update(manager,'properties',property.id,{
      requestId:'catalog-stale-price-'+randomUUID(),
      expectedVersion:2,
      price:'1234569.00',
      priceCheckedAt:'2026-02-10T10:00:00.000Z'
    }),
    error=>error?.status===422&&error.message==='price_check_timestamp_must_be_refreshed'
  );

  const unknown=await repository.update(manager,'properties',property.id,{
    requestId:'catalog-unknown-'+randomUUID(),
    expectedVersion:2,
    externalAvailability:'unknown'
  });
  assert.equal(unknown.external_availability,'unknown');
  assert.equal(unknown.availability_checked_at,null,'unknown availability must not retain stale verification time');

  const agentItems=await repository.list(agent,'properties',{limit:10,projectId:project.id});
  assert.equal(agentItems.length,1,'active agents can read the shared catalogue');
  await assert.rejects(
    repository.create(agent,'developers',{requestId:'agent-catalog-write-'+randomUUID(),name:'Forbidden'}),
    error=>error?.status===403
  );

  await assert.rejects(
    repository.create(manager,'properties',{
      requestId:'catalog-number-money-'+randomUUID(),
      projectId:project.id,
      unitNumber:'43',
      price:1234567.89
    }),
    error=>error?.status===422&&error.message==='invalid_price_decimal_string_required'
  );
  await assert.rejects(
    repository.create(manager,'properties',{
      requestId:'catalog-internal-status-'+randomUUID(),
      projectId:project.id,
      unitNumber:'44',
      externalAvailability:'reserved'
    }),
    error=>error?.status===422&&error.message==='invalid_externalAvailability'
  );

  const history=await client.query('SELECT event_type FROM key_property_history WHERE property_id=$1::uuid ORDER BY occurred_at,id',[property.id]);
  assert.ok(history.rows.some(row=>row.event_type==='created'));
  assert.ok(history.rows.some(row=>row.event_type==='price_changed'));
  assert.ok(history.rows.some(row=>row.event_type==='availability_changed'));
  await assert.rejects(
    client.query("UPDATE key_property_history SET event_type='tampered' WHERE property_id=$1::uuid",[property.id]),
    error=>error?.code==='55000'
  );
  await assert.rejects(
    client.query('DELETE FROM key_catalog_commands WHERE actor_id=$1::uuid AND request_id=$2',[manager.userId,developerRequest]),
    error=>error?.code==='55000'
  );

  const concurrentName='Concurrent Catalogue '+randomUUID().slice(0,8);
  const concurrentRequest='catalog-concurrent-create-'+randomUUID();
  const [concurrentA,concurrentB]=await Promise.all([
    repository.create(manager,'developers',{requestId:concurrentRequest,name:concurrentName}),
    repository.create(manager,'developers',{requestId:concurrentRequest,name:concurrentName})
  ]);
  assert.equal(concurrentA.id,concurrentB.id,'concurrent identical commands must create one row');

  const raceInput={requestId:'catalog-version-race-'+randomUUID(),expectedVersion:Number(unknown.version),description:'race A'};
  const raceInputB={...raceInput,requestId:'catalog-version-race-b-'+randomUUID(),description:'race B'};
  const race=await Promise.allSettled([
    repository.update(manager,'properties',property.id,raceInput),
    repository.update(manager,'properties',property.id,raceInputB)
  ]);
  assert.equal(race.filter(result=>result.status==='fulfilled').length,1,'only one stale-version writer may win');
  assert.equal(race.filter(result=>result.status==='rejected'&&result.reason?.status===409).length,1,'losing stale-version writer must receive conflict');

  const audit=await client.query(
    "SELECT count(*)::int AS count FROM key_audit_events WHERE actor_id=$1::uuid AND entity_type IN ('developer','project','property')",
    [manager.userId]
  );
  assert.ok(audit.rows[0].count>=5,'catalogue writes must append audit events');
}
