import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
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
  const developerInput={requestId:developerRequest,name:'A1 Developer '+randomUUID().slice(0,8),legalName:'A1 Legal',phone:'+7 900 000-00-00',email:'private-developer@example.test',description:'PRIVATE DEVELOPER DESCRIPTION'};
  const developer=await repository.create(manager,'developers',developerInput);
  const developerReplay=await repository.create(manager,'developers',developerInput);
  assert.equal(developerReplay.id,developer.id,'same request ID must replay the original create result');
  await assert.rejects(
    repository.create(manager,'developers',{requestId:developerRequest,name:'Different payload'}),
    error=>error?.status===409&&error.message==='catalog_idempotency_key_reused'
  );

  const failedCreateRequest='catalog-failed-parent-'+randomUUID();
  const missingDeveloperId=randomUUID();
  await assert.rejects(
    repository.create(manager,'projects',{
      requestId:failedCreateRequest,
      developerId:missingDeveloperId,
      name:'Must roll back '+randomUUID()
    }),
    error=>error?.status===422&&error.message==='developer_not_found_or_inactive'
  );
  const failedCreateReceipt=await client.query(
    'SELECT 1 FROM key_catalog_commands WHERE actor_id=$1::uuid AND request_id=$2',
    [manager.userId,failedCreateRequest]
  );
  assert.equal(failedCreateReceipt.rowCount,0,'failed create must roll back its idempotency receipt');
  const retryAfterCreateRollback=await repository.create(manager,'projects',{
    requestId:failedCreateRequest,
    developerId:developer.id,
    name:'Retry after rolled-back create '+randomUUID().slice(0,8),
    city:'Voronezh',
    status:'active'
  });
  assert.ok(retryAfterCreateRollback.id,'same request ID may be retried after the failed transaction rolled back');

  const expiredRequest='catalog-expired-'+randomUUID();
  const expiredName='Expired replay fixture '+randomUUID();
  const expiredInput={requestId:expiredRequest,name:expiredName};
  const expiredHash=createHash('sha256').update(JSON.stringify({
    commandType:'developers.create',kind:'developers',id:null,data:{name:expiredName},expectedVersion:null
  })).digest('hex');
  const expiredEntityId=randomUUID();
  await client.query(
    `INSERT INTO key_catalog_commands(actor_id,request_id,command_type,payload_hash,entity_id,response_snapshot,completed_at,response_snapshot_expires_at,tombstone_expires_at)
     VALUES($1::uuid,$2,'developers.create',$3,$4::uuid,$5::jsonb,now()-interval '25 hours',now()-interval '1 hour',now()+interval '89 days')`,
    [manager.userId,expiredRequest,expiredHash,expiredEntityId,JSON.stringify({id:expiredEntityId,name:expiredName})]
  );
  await assert.rejects(
    repository.create(manager,'developers',expiredInput),
    error=>error?.status===409&&error.message==='catalog_idempotency_window_expired'
  );
  await client.query('SELECT * FROM key_catalog_command_prune()');
  const expiredSnapshot=await client.query(
    'SELECT response_snapshot FROM key_catalog_commands WHERE actor_id=$1::uuid AND request_id=$2',
    [manager.userId,expiredRequest]
  );
  assert.equal(expiredSnapshot.rows[0].response_snapshot,null,'expired response payload must be redacted while the tombstone remains');
  const expiredReplayEntity=await client.query('SELECT id FROM key_developers WHERE name=$1',[expiredName]);
  assert.equal(expiredReplayEntity.rowCount,0,'expired replay must not execute the original command again');

  const tombstoneRequest='catalog-tombstone-expired-'+randomUUID();
  const tombstoneEntity=randomUUID();
  await client.query(
    `INSERT INTO key_catalog_commands(actor_id,request_id,command_type,payload_hash,entity_id,response_snapshot,completed_at,response_snapshot_expires_at,tombstone_expires_at)
     VALUES($1::uuid,$2,'developers.create',$3,$4::uuid,NULL,now()-interval '92 days',now()-interval '91 days',now()-interval '1 day')`,
    [manager.userId,tombstoneRequest,'b'.repeat(64),tombstoneEntity]
  );

  const scheduledPruneRequest='catalog-scheduled-prune-'+randomUUID();
  const scheduledPruneEntity=randomUUID();
  await client.query(
    `INSERT INTO key_catalog_commands(actor_id,request_id,command_type,payload_hash,entity_id,response_snapshot,completed_at,response_snapshot_expires_at,tombstone_expires_at)
     VALUES($1::uuid,$2,'developers.create',$3,$4::uuid,$5::jsonb,now()-interval '25 hours',now()-interval '1 hour',now()+interval '89 days')`,
    [manager.userId,scheduledPruneRequest,'c'.repeat(64),scheduledPruneEntity,JSON.stringify({id:scheduledPruneEntity,name:'private replay payload'})]
  );
  const pruneResult=await client.query('SELECT * FROM key_catalog_command_prune()');
  assert.ok(Number(pruneResult.rows[0].redacted_count)>=1,'scheduled retention must redact snapshots after 24 hours');
  assert.ok(Number(pruneResult.rows[0].deleted_count)>=1,'scheduled retention must delete tombstones after 90 additional days');
  const scheduledSnapshot=await client.query(
    'SELECT response_snapshot FROM key_catalog_commands WHERE actor_id=$1::uuid AND request_id=$2',
    [manager.userId,scheduledPruneRequest]
  );
  assert.equal(scheduledSnapshot.rows[0].response_snapshot,null,'periodic retention must remove the full replay payload');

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
    description:'PRIVATE PROPERTY DESCRIPTION',
    sourceNote:'PRIVATE SOURCE NOTE',
    availabilityCheckedAt:firstCheck,
    priceCheckedAt:firstCheck
  });
  const exactPrice=await client.query('SELECT price::text AS price,external_availability,availability_checked_at,price_checked_at FROM key_properties WHERE id=$1::uuid',[property.id]);
  assert.equal(exactPrice.rows[0].price,'1234567.89','numeric money must retain exact decimal precision');
  assert.equal(exactPrice.rows[0].external_availability,'available');

  const failedUpdateRequest='catalog-failed-update-parent-'+randomUUID();
  const historyCountBeforeFailedUpdate=await client.query(
    'SELECT count(*)::int AS count FROM key_property_history WHERE property_id=$1::uuid',[property.id]
  );
  const auditCountBeforeFailedUpdate=await client.query(
    "SELECT count(*)::int AS count FROM key_audit_events WHERE actor_id=$1::uuid AND entity_type='property' AND entity_id=$2::uuid",
    [manager.userId,property.id]
  );
  await assert.rejects(
    repository.update(manager,'properties',property.id,{
      requestId:failedUpdateRequest,
      expectedVersion:Number(property.version),
      projectId:randomUUID(),
      description:'Must not persist'
    }),
    error=>error?.status===422&&error.message==='project_not_found_or_unavailable'
  );
  const unchangedAfterFailedUpdate=await client.query(
    'SELECT project_id,version,description FROM key_properties WHERE id=$1::uuid',[property.id]
  );
  assert.equal(unchangedAfterFailedUpdate.rows[0].project_id,project.id,'failed parent validation must not change the property relation');
  assert.equal(Number(unchangedAfterFailedUpdate.rows[0].version),Number(property.version),'failed update must not increment the record version');
  assert.notEqual(unchangedAfterFailedUpdate.rows[0].description,'Must not persist','failed update payload must not persist');
  const historyCountAfterFailedUpdate=await client.query(
    'SELECT count(*)::int AS count FROM key_property_history WHERE property_id=$1::uuid',[property.id]
  );
  const auditCountAfterFailedUpdate=await client.query(
    "SELECT count(*)::int AS count FROM key_audit_events WHERE actor_id=$1::uuid AND entity_type='property' AND entity_id=$2::uuid",
    [manager.userId,property.id]
  );
  assert.equal(historyCountAfterFailedUpdate.rows[0].count,historyCountBeforeFailedUpdate.rows[0].count,'failed update must not append property history');
  assert.equal(auditCountAfterFailedUpdate.rows[0].count,auditCountBeforeFailedUpdate.rows[0].count,'failed update must not append audit');
  const failedUpdateReceipt=await client.query(
    'SELECT 1 FROM key_catalog_commands WHERE actor_id=$1::uuid AND request_id=$2',
    [manager.userId,failedUpdateRequest]
  );
  assert.equal(failedUpdateReceipt.rowCount,0,'failed update must roll back its idempotency receipt');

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

  const history=await client.query('SELECT event_type,before_state,after_state FROM key_property_history WHERE property_id=$1::uuid ORDER BY occurred_at,id',[property.id]);
  assert.ok(history.rows.some(row=>row.event_type==='created'));
  assert.ok(history.rows.some(row=>row.event_type==='price_changed'));
  assert.ok(history.rows.some(row=>row.event_type==='availability_changed'));
  const historyAllowed=new Set(['price','currency','external_availability','source_kind','availability_checked_at','price_checked_at','version']);
  for(const row of history.rows)for(const state of [row.before_state,row.after_state]){
    assert.ok(Object.keys(state).every(key=>historyAllowed.has(key)),'property history must contain only approved fields');
  }
  assert.ok(history.rows.some(row=>row.after_state.source_kind==='manual'));
  const priceHistory=history.rows.find(row=>row.event_type==='price_changed');
  assert.ok(priceHistory,'price changes must remain represented in property history');
  assert.equal(Number(priceHistory.after_state.price),1234568,'numeric price must remain in the minimized property history');
  assert.ok(history.rows.every(row=>!Object.hasOwn(row.after_state,'source_label')),'free-text source labels must not enter property history');
  const auditPayloads=await client.query(
    `SELECT event_type,entity_type,before_state,after_state FROM key_audit_events
     WHERE actor_id=$1::uuid AND entity_type IN ('developer','project','property')`,
    [manager.userId]
  );
  const propertyAuditAllowed=new Set(['price','currency','external_availability','source_kind','availability_checked_at','price_checked_at','version']);
  for(const row of auditPayloads.rows)for(const state of [row.before_state,row.after_state]){
    const allowed=row.entity_type==='property'?propertyAuditAllowed:new Set(['status','version']);
    assert.ok(Object.keys(state).every(key=>allowed.has(key)),'catalogue audit JSON must be allowlisted');
  }
  assert.ok(auditPayloads.rows.filter(row=>row.entity_type==='property').every(row=>!Object.hasOwn(row.after_state,'source_label')),'free-text source labels must not enter audit history');
  assert.equal(Number(auditPayloads.rows.find(row=>row.entity_type==='property'&&row.event_type==='property.updated'&&row.after_state.price)?.after_state.price),1234568,'numeric price must remain in the minimized audit state');
  const sensitiveText=JSON.stringify({history:history.rows,audit:auditPayloads.rows});
  assert.doesNotMatch(sensitiveText,/PRIVATE DEVELOPER DESCRIPTION|PRIVATE PROPERTY DESCRIPTION|PRIVATE SOURCE NOTE|private-developer@example\.test|\+7 900 000-00-00/);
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

  await repository.create(manager,'developers',{requestId:'catalog-prune-trigger-'+randomUUID(),name:'Prune trigger '+randomUUID()});
  const prunedTombstone=await client.query(
    'SELECT 1 FROM key_catalog_commands WHERE actor_id=$1::uuid AND request_id=$2',
    [manager.userId,tombstoneRequest]
  );
  assert.equal(prunedTombstone.rowCount,0,'tombstones older than 90 days must be pruned');
  const audit=await client.query(
    "SELECT count(*)::int AS count FROM key_audit_events WHERE actor_id=$1::uuid AND entity_type IN ('developer','project','property')",
    [manager.userId]
  );
  assert.ok(audit.rows[0].count>=5,'catalogue writes must append audit events');
}
