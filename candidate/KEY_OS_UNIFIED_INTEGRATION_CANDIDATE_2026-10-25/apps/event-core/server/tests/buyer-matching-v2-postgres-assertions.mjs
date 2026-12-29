import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createBuyerMatchingRepository } from '../src/buyer-matching-repository.mjs';
import { evaluateBuyerPropertyMatchV2 } from '../src/buyer-matching-v2-evaluator.mjs';

const sql = relativePath => readFile(new URL(relativePath, import.meta.url), 'utf8');

export async function assertBuyerMatchingV2Migration(client) {
  await client.query(await sql('../sql/001_init.sql'));
  await client.query(await sql('../sql/003_crm_interactions_tasks.sql'));
  await client.query(await sql('../sql/005_crm_audit_events.sql'));
  await client.query(await sql('../sql/023_real_estate_catalog.sql'));
  await client.query(await sql('../sql/024_buyer_matching.sql'));

  const actorId = randomUUID();
  const agentActorId = randomUUID();
  const replacementAgentId = randomUUID();
  const contactId = (await client.query(
    `INSERT INTO key_contacts(name,phone,email)
     VALUES('Buyer Matching Migration','+7 999 111-22-33',$1) RETURNING id`,
    [`buyer-matching-${randomUUID()}@example.test`]
  )).rows[0].id;
  const leadId = randomUUID();
  await client.query(
    `INSERT INTO key_users(id,email,display_name,role)
     VALUES($1,$2,'Buyer Matching Actor','manager')`,
    [actorId, `buyer-matching-actor-${randomUUID()}@example.test`]
  );
  await client.query(
    `INSERT INTO key_users(id,email,display_name,role)
     VALUES($1,$2,'Buyer Matching Agent','agent'),($3,$4,'Replacement Buyer Matching Agent','agent')`,
    [agentActorId, `buyer-matching-agent-${randomUUID()}@example.test`, replacementAgentId, `buyer-matching-replacement-${randomUUID()}@example.test`]
  );
  await client.query(
    `INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at,request_type)
     VALUES($1,$2,'buyer-matching-migration',$3,now(),'purchase')`,
    [leadId, contactId, randomUUID()]
  );
  const requirementId = (await client.query(
    `INSERT INTO key_buyer_requirements(lead_id,created_by,updated_by)
     VALUES($1,$2,$2) RETURNING id`,
    [leadId, actorId]
  )).rows[0].id;

  await client.query(await sql('../sql/025_buyer_matching_v2_requirement_metadata.sql'));
  await client.query(await sql('../sql/032_buyer_matching_command_idempotency.sql'));

  await assert.rejects(
    client.query(
      `INSERT INTO key_buyer_command_idempotency(actor_id,lead_id,request_id,command_type,payload_hash)
       VALUES($1,$2,'invalid' || chr(10) || 'request','buyer_requirement.save',repeat('a',64))`,
      [actorId,leadId]
    ),
    error => error?.code === '23514'
  );

  const legacy = await client.query(
    `SELECT property_type,property_type_explicit,criterion_importance
     FROM key_buyer_requirements WHERE id=$1`,
    [requirementId]
  );
  assert.equal(legacy.rows[0].property_type, 'apartment');
  assert.equal(legacy.rows[0].property_type_explicit, false, 'legacy default must not be interpreted as explicit intent');
  assert.deepEqual(legacy.rows[0].criterion_importance, {});

  await client.query(
    `UPDATE key_buyer_requirements
     SET property_type_explicit=true,
         criterion_importance=$2::jsonb
     WHERE id=$1`,
    [requirementId, JSON.stringify({ city: 'required', budget: 'preferred' })]
  );
  const updated = await client.query(
    'SELECT property_type_explicit,criterion_importance FROM key_buyer_requirements WHERE id=$1',
    [requirementId]
  );
  assert.equal(updated.rows[0].property_type_explicit, true);
  assert.deepEqual(updated.rows[0].criterion_importance, { city: 'required', budget: 'preferred' });

  await client.query('BEGIN');
  await client.query('SAVEPOINT invalid_importance_shape');
  await assert.rejects(
    client.query('UPDATE key_buyer_requirements SET criterion_importance=$2::jsonb WHERE id=$1', [requirementId, '[]']),
    error => error?.code === '23514'
  );
  await client.query('ROLLBACK TO SAVEPOINT invalid_importance_shape');
  await client.query('RELEASE SAVEPOINT invalid_importance_shape');
  await client.query('SAVEPOINT invalid_importance_value');
  await assert.rejects(
    client.query(
      'UPDATE key_buyer_requirements SET criterion_importance=$2::jsonb WHERE id=$1',
      [requirementId, JSON.stringify({ city: 'mandatory' })]
    ),
    error => error?.code === '23514'
  );
  await client.query('ROLLBACK TO SAVEPOINT invalid_importance_value');
  await client.query('RELEASE SAVEPOINT invalid_importance_value');
  await client.query('COMMIT');

  // Exercise the real repository SQL against deterministic catalogue fixtures.
  await client.query(
    `UPDATE key_buyer_requirements
     SET city='Воронеж',budget_min=5000000,budget_max=8000000,
         criterion_importance=$2::jsonb,updated_at=now()
     WHERE id=$1`,
    [requirementId, JSON.stringify({ city: 'required', budget: 'preferred' })]
  );
  const developerId = randomUUID();
  const projectId = randomUUID();
  await client.query(
    `INSERT INTO key_developers(id,name,created_by,updated_by) VALUES($1,'Buyer Matching Parity Developer',$2,$2)`,
    [developerId, actorId]
  );
  await client.query(
    `INSERT INTO key_projects(id,developer_id,name,city,created_by,updated_by)
     VALUES($1,$2,'Buyer Matching Parity Project','Воронеж',$3,$3)`,
    [projectId, developerId, actorId]
  );
  const nearMatchProjectId = randomUUID();
  await client.query(
    `INSERT INTO key_projects(id,developer_id,name,city,created_by,updated_by)
     VALUES($1,$2,'Buyer Matching Near Match Project','Липецк',$3,$3)`,
    [nearMatchProjectId, developerId, actorId]
  );
  const fixture = [
    { id: randomUUID(), unit: 'MATCH-100', city: 'Воронеж', price: 7000000 },
    { id: randomUUID(), unit: 'MATCH-0', city: 'Воронеж', price: 9000000 },
    { id: randomUUID(), unit: 'MATCH-UNKNOWN', city: 'Воронеж', price: 7000000, currency: 'USD' },
    { id: randomUUID(), unit: 'MATCH-NEAR', city: 'Липецк', price: 6000000 }
  ];
  for (const item of fixture) {
    await client.query(
      `INSERT INTO key_properties(id,project_id,unit_number,rooms,area_sqm,price,currency,external_availability,source_kind,source_label,availability_checked_at,price_checked_at,created_by,updated_by)
       VALUES($1,$2,$3,2,70,$4,$5,'available','developer','Buyer Matching fixture',now(),now(),$6,$6)`,
      [item.id, item.city === 'Липецк' ? nearMatchProjectId : projectId, item.unit, item.price, item.currency ?? 'RUB', actorId]
    );
  }
  const repositoryClient = {
    query: client.query.bind(client),
    release() {}
  };
  const repository = createBuyerMatchingRepository({
    query: client.query.bind(client),
    async connect() { return repositoryClient; }
  });
  const principal = { active: true, role: 'manager', userId: actorId };
  const saveRequestId=randomUUID();
  const savePayload={city:'Воронеж',budgetMin:5000000,budgetMax:8000000,requestId:saveRequestId};
  const saved=await repository.save(principal,leadId,savePayload);
  const saveAuditBefore=await client.query('SELECT count(*)::integer AS count FROM key_audit_events WHERE actor_id=$1 AND request_id=$2',[actorId,saveRequestId]);
  const replayedSave=await repository.save(principal,leadId,savePayload);
  assert.deepEqual(JSON.parse(JSON.stringify(replayedSave)),JSON.parse(JSON.stringify(saved)),'same actor/key/type/payload must replay the original requirement wire response');
  const saveAuditAfter=await client.query('SELECT count(*)::integer AS count FROM key_audit_events WHERE actor_id=$1 AND request_id=$2',[actorId,saveRequestId]);
  assert.equal(saveAuditAfter.rows[0].count,saveAuditBefore.rows[0].count,'save replay must not append another audit event');
  await assert.rejects(
    repository.save(principal,leadId,{...savePayload,city:'Липецк'}),
    error=>error?.status===409&&error?.code==='KEY_BUYER_MATCHING_IDEMPOTENCY_CONFLICT'
  );

  // A replay must not disclose a stored response after the lead is reassigned away from the actor.
  await client.query('UPDATE key_leads SET responsible_user_id=$2 WHERE lead_id=$1',[leadId,agentActorId]);
  const agentPrincipal={active:true,role:'agent',userId:agentActorId};
  const agentSavePayload={city:'Воронеж',requestId:randomUUID()};
  const agentSaved=await repository.save(agentPrincipal,leadId,agentSavePayload);
  const agentReplay=await repository.save(agentPrincipal,leadId,agentSavePayload);
  assert.deepEqual(JSON.parse(JSON.stringify(agentReplay)),JSON.parse(JSON.stringify(agentSaved)),'assigned agent must replay the original response');
  await client.query('UPDATE key_leads SET responsible_user_id=$2 WHERE lead_id=$1',[leadId,replacementAgentId]);
  assert.equal(await repository.save(agentPrincipal,leadId,agentSavePayload),null,
    'replay must be hidden after the lead is reassigned away from the original actor');
  await client.query('UPDATE key_leads SET responsible_user_id=NULL WHERE lead_id=$1',[leadId]);

  const result = await repository.suggest(principal, leadId, { limit: 10 });
  assert.ok(result.items.every(item => item.property_status === 'available'));
  assert.ok(result.items.every(item => item.availability_source_kind === 'developer'));
  assert.ok(result.items.every(item => item.availability_source_label === 'Buyer Matching fixture'));
  assert.ok(result.items.every(item => item.availability_checked_at), 'available observations must expose their check timestamp');
  assert.deepEqual(
    result.items.map(item => item.id),
    [fixture[0].id, fixture[1].id, fixture[2].id, fixture[3].id],
    'repository must preserve SQL canonical order: qualified score 100, qualified score 0, qualified unknown, near match'
  );
  assert.deepEqual(
    result.items.map(item => item.matchingV2.disposition),
    ['qualified', 'qualified', 'qualified', 'near_match']
  );
  assert.deepEqual(
    result.items.map(item => item.matchingV2.preferenceScore),
    [100, 0, null, 100]
  );

  // Compare every SQL-derived ranking metric with an independent JS evaluation.
  for (const item of result.items) {
    const expected = evaluateBuyerPropertyMatchV2(result.requirement, item);
    const actual = item.matchingV2SqlMetrics;
    for (const key of [
      'disposition',
      'requiredCriteriaPassed',
      'matchedCount',
      'mismatchedCount',
      'unknownCount',
      'unsupportedCount',
      'evaluatedCount',
      'applicableCount',
      'coveragePercent',
      'preferenceScore',
      'dataConfidence'
    ]) {
      assert.equal(actual[key], expected[key], `SQL/JS parity mismatch for ${item.unit_number}.${key}`);
    }
  }

  // A second requirement exercises mixed required mismatch + unknown + unsupported.
  const secondLeadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at,request_type)
     VALUES($1,$2,'buyer-matching-parity',$3,now(),'purchase')`,
    [secondLeadId, contactId, randomUUID()]
  );
  const secondRequirementId = (await client.query(
    `INSERT INTO key_buyer_requirements(
       lead_id,city,budget_min,payment_methods,criterion_importance,created_by,updated_by
     ) VALUES($1,'Воронеж',5000000,ARRAY['cash']::text[],
       $2::jsonb,$3,$3) RETURNING id`,
    [secondLeadId, JSON.stringify({
      city: 'required',
      budget: 'required',
      paymentMethods: 'required'
    }), actorId]
  )).rows[0].id;
  await assert.rejects(
    repository.save(principal,secondLeadId,savePayload),
    error=>error?.status===409&&error?.code==='KEY_BUYER_MATCHING_IDEMPOTENCY_CONFLICT'
  );
  const mixed = await repository.suggest(principal, secondLeadId, { limit: 10 });
  assert.equal(mixed.items.length, fixture.length);
  for (const item of mixed.items) {
    const expected = evaluateBuyerPropertyMatchV2(mixed.requirement, item);
    const actual = item.matchingV2SqlMetrics;
    for (const key of [
      'disposition','requiredCriteriaPassed','matchedCount','mismatchedCount',
      'unknownCount','unsupportedCount','evaluatedCount','applicableCount',
      'coveragePercent','preferenceScore','dataConfidence'
    ]) {
      assert.equal(actual[key], expected[key], `mixed SQL/JS parity mismatch for ${item.unit_number}.${key}`);
    }
  }
  const mismatchAndUnknown = mixed.items.find(item =>
    item.matchingV2.mismatchedCount > 0 && item.matchingV2.unsupportedCount > 0
  );
  assert.ok(mismatchAndUnknown, 'fixture must contain required mismatch plus unsupported required evidence');
  assert.equal(mismatchAndUnknown.matchingV2.disposition, 'near_match');
  assert.equal(mismatchAndUnknown.matchingV2.requiredCriteriaPassed, false);
  assert.ok(mixed.items.some(item =>
    item.matchingV2.disposition === 'needs_review' && item.matchingV2.unsupportedCount > 0
  ));

  // Shortlist presentation must be revalidated against the live requirement and inventory.
  // Reusing the same actor/request ID under another command type is a distinct key.
  const firstShortlist = await repository.addProperty(principal, leadId, fixture[0].id, { requestId: saveRequestId });
  const addAuditBefore=await client.query('SELECT count(*)::integer AS count FROM key_audit_events WHERE actor_id=$1 AND request_id=$2',[actorId,saveRequestId]);
  const replayedAdd=await repository.addProperty(principal, leadId, fixture[0].id, { requestId: saveRequestId });
  assert.deepEqual(JSON.parse(JSON.stringify(replayedAdd)),JSON.parse(JSON.stringify(firstShortlist)),'shortlist add replay must preserve the original wire response, not return duplicate=true');
  const addAuditAfter=await client.query('SELECT count(*)::integer AS count FROM key_audit_events WHERE actor_id=$1 AND request_id=$2',[actorId,saveRequestId]);
  assert.equal(addAuditAfter.rows[0].count,addAuditBefore.rows[0].count,'shortlist add replay must not append another audit event');
  const shortlistRead = await repository.get(principal, leadId);
  assert.equal(shortlistRead.items[0].availability_source_label, 'Buyer Matching fixture');
  assert.ok(shortlistRead.items[0].availability_checked_at, 'shortlist read must retain the availability observation timestamp');
  // This fixture intentionally does not install calendar-event migrations.
  // A positive "presented" case belongs to the calendar/CRM integration acceptance suite.
  const updateRequestId=randomUUID();
  const updatePayload={status:'interested',requestId:updateRequestId};
  const updatedItem=await repository.updateItem(principal,leadId,firstShortlist.item.id,updatePayload);
  const replayedUpdate=await repository.updateItem(principal,leadId,firstShortlist.item.id,updatePayload);
  assert.deepEqual(JSON.parse(JSON.stringify(replayedUpdate)),JSON.parse(JSON.stringify(updatedItem)),'shortlist update replay must return the original row wire snapshot');
  await assert.rejects(
    repository.updateItem(principal,leadId,firstShortlist.item.id,{status:'rejected',requestId:updateRequestId}),
    error=>error?.status===409&&error?.code==='KEY_BUYER_MATCHING_IDEMPOTENCY_CONFLICT'
  );
    await client.query("UPDATE key_buyer_requirements SET status='paused' WHERE id=$1", [requirementId]);
  await assert.rejects(
    repository.updateItem(principal, leadId, firstShortlist.item.id, { status: 'interested', requestId: randomUUID() }),
    error => error?.message === 'buyer_requirement_not_active'
  );
  await client.query("UPDATE key_buyer_requirements SET status='active' WHERE id=$1", [requirementId]);

  const secondShortlist = await repository.addProperty(principal, leadId, fixture[1].id, { requestId: randomUUID() });

  // Manual shortlist insertion must enforce the same project/developer eligibility as suggestions.
  await client.query("UPDATE key_projects SET status='paused' WHERE id=$1", [projectId]);
  await assert.rejects(
    repository.addProperty(principal, leadId, fixture[2].id, { requestId: randomUUID() }),
    error => error?.message === 'property_not_available'
  );
  await client.query("UPDATE key_projects SET status='active' WHERE id=$1", [projectId]);
  await client.query("UPDATE key_developers SET status='inactive' WHERE id=$1", [developerId]);
  await assert.rejects(
    repository.addProperty(principal, leadId, fixture[3].id, { requestId: randomUUID() }),
    error => error?.message === 'property_not_available'
  );
  await client.query("UPDATE key_developers SET status='active' WHERE id=$1", [developerId]);

  await client.query("UPDATE key_properties SET external_availability='unavailable',availability_checked_at=now() WHERE id=$1", [fixture[1].id]);
  const unavailableSuggestions = await repository.suggest(principal, leadId, { limit: 10 });
  assert.ok(!unavailableSuggestions.items.some(item => item.id === fixture[1].id),
    'unavailable external observations must be excluded from suggestions');
  await assert.rejects(
    repository.addProperty(principal, leadId, fixture[1].id, { requestId: randomUUID() }),
    error => error?.message === 'property_not_available'
  );
  await assert.rejects(
    repository.updateItem(principal, leadId, secondShortlist.item.id, { status: 'presented', requestId: randomUUID() }),
    error => error?.message === 'property_not_available'
  );
  await client.query("UPDATE key_properties SET external_availability='available',availability_checked_at=now() WHERE id=$1", [fixture[1].id]);

  const expiredRequestId=randomUUID(),expiredHash='a'.repeat(64);
  await client.query(
    `INSERT INTO key_buyer_command_idempotency(actor_id,lead_id,request_id,command_type,payload_hash,completed_at,response_snapshot_expires_at,tombstone_expires_at)
     VALUES($1,$2,$3,'buyer_requirement.save',$4,now()-interval '25 hours',now()-interval '1 hour',now()+interval '90 days')`,
    [actorId,leadId,expiredRequestId,expiredHash]
  );
  const expired=await client.query(
    'SELECT outcome FROM key_buyer_command_begin($1::uuid,$2::uuid,$3::text,$4::text,$5::text)',
    [actorId,leadId,expiredRequestId,'buyer_requirement.save',expiredHash]
  );
  assert.equal(expired.rows[0].outcome,'expired','expired response snapshot must remain a non-replayable technical tombstone');

  const obsoleteRequestId=randomUUID();
  await client.query(
    `INSERT INTO key_buyer_command_idempotency(actor_id,lead_id,request_id,command_type,payload_hash,completed_at,response_snapshot_expires_at,tombstone_expires_at)
     VALUES($1,$2,$3,'buyer_requirement.save',$4,now()-interval '92 days',now()-interval '91 days',now()-interval '1 day')`,
    [actorId,leadId,obsoleteRequestId,expiredHash]
  );
  await client.query('SELECT * FROM key_buyer_command_prune()');
  const obsolete=await client.query('SELECT 1 FROM key_buyer_command_idempotency WHERE actor_id=$1 AND request_id=$2',[actorId,obsoleteRequestId]);
  assert.equal(obsolete.rowCount,0,'tombstones older than 90 additional days must be pruned');

  return {
    requirementId,
    mixedRequirementId: secondRequirementId,
    mixedRequiredCombinationVerified: true,
    legacyDefaultPreserved: true,
    explicitIntentWritable: true,
    importanceObjectConstrained: true,
    importanceValuesConstrained: true,
    sqlRepositoryOrderingVerified: true,
    sqlVsEvaluatorFixtureIds: result.items.map(item => item.id)
  };
}


// Verify Buyer Matching tables plus the approved external-availability observation contract.
export async function assertBuyerMatchingSchema(client) {
  await client.query(await sql('../sql/024_buyer_matching.sql'));
  await client.query(await sql('../sql/025_buyer_matching_v2_requirement_metadata.sql'));

  const columns = await client.query(
    `SELECT table_name,column_name,data_type
     FROM information_schema.columns
     WHERE table_schema=current_schema()
       AND table_name IN ('key_buyer_requirements','key_buyer_shortlist_items','key_properties','key_buyer_command_idempotency')`
  );
  const actual = new Set(columns.rows.map(row => row.table_name + '.' + row.column_name));
  const required = [
    'key_buyer_requirements.id',
    'key_buyer_requirements.lead_id',
    'key_buyer_requirements.property_type',
    'key_buyer_requirements.status',
    'key_buyer_requirements.property_type_explicit',
    'key_buyer_requirements.criterion_importance',
    'key_buyer_shortlist_items.id',
    'key_buyer_shortlist_items.requirement_id',
    'key_buyer_shortlist_items.property_id',
    'key_buyer_shortlist_items.status',
    'key_buyer_shortlist_items.position',
    'key_properties.external_availability',
    'key_properties.source_kind',
    'key_properties.source_label',
    'key_properties.availability_checked_at',
    'key_properties.price_checked_at',
    'key_buyer_command_idempotency.actor_id',
    'key_buyer_command_idempotency.lead_id',
    'key_buyer_command_idempotency.request_id',
    'key_buyer_command_idempotency.command_type',
    'key_buyer_command_idempotency.payload_hash',
    'key_buyer_command_idempotency.response_snapshot',
    'key_buyer_command_idempotency.response_snapshot_expires_at',
    'key_buyer_command_idempotency.tombstone_expires_at'
  ];
  for (const column of required) {
    assert.ok(actual.has(column), 'missing Buyer Matching schema column: ' + column);
  }

  const types = new Map(columns.rows.map(row => [row.table_name + '.' + row.column_name, row.data_type]));
  assert.equal(types.get('key_buyer_requirements.property_type_explicit'), 'boolean');
  assert.equal(types.get('key_buyer_requirements.criterion_importance'), 'jsonb');
  assert.equal(types.get('key_properties.external_availability'), 'text');
  assert.equal(types.get('key_properties.source_kind'), 'text');
  assert.equal(types.get('key_properties.source_label'), 'text');
  assert.equal(types.get('key_properties.availability_checked_at'), 'timestamp with time zone');
  assert.equal(types.get('key_properties.price_checked_at'), 'timestamp with time zone');
  assert.equal(types.get('key_buyer_command_idempotency.response_snapshot'), 'jsonb');

  const constraints = await client.query(
    `SELECT conname,contype,pg_get_constraintdef(oid) AS definition
     FROM pg_constraint
     WHERE conrelid IN (
       'key_buyer_requirements'::regclass,
       'key_buyer_shortlist_items'::regclass,
       'key_properties'::regclass,
       'key_buyer_command_idempotency'::regclass
     )`
  );
  const byName = new Map(constraints.rows.map(row => [row.conname, row]));
  for (const name of [
    'key_buyer_requirements_lead_id_key',
    'key_buyer_shortlist_items_requirement_id_property_id_key',
    'key_buyer_requirements_criterion_importance_object_chk',
    'key_buyer_requirements_criterion_importance_values_chk',
    'key_buyer_command_idempotency_pkey'
  ]) {
    assert.ok(byName.has(name), 'missing Buyer Matching constraint: ' + name);
  }
  assert.equal(byName.get('key_buyer_requirements_criterion_importance_object_chk').contype, 'c');
  assert.equal(byName.get('key_buyer_requirements_criterion_importance_values_chk').contype, 'c');
  assert.match(byName.get('key_buyer_requirements_lead_id_key').definition, /UNIQUE/);
  assert.match(byName.get('key_buyer_shortlist_items_requirement_id_property_id_key').definition, /UNIQUE/);
  assert.ok(constraints.rows.some(row => row.contype === 'c' && row.definition.includes("external_availability = 'unknown'") && row.definition.includes('availability_checked_at IS NOT NULL')),
    'available/unavailable observations must require a check timestamp');
  assert.ok(constraints.rows.some(row => row.contype === 'c' && row.definition.includes('price IS NULL') && row.definition.includes('price_checked_at IS NOT NULL')),
    'non-null prices must require a price check timestamp');

  return {
    requirementsTable: true,
    shortlistTable: true,
    v2MetadataColumns: true,
    uniquenessConstraints: true,
    importanceConstraints: true,
    migrationsIdempotent: true
  };
}
