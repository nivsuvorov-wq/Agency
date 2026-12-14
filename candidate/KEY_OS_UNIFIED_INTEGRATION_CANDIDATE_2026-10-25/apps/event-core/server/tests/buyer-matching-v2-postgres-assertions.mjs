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
  await client.query(await sql('../sql/020_object_field_metadata.sql'));
  await client.query(await sql('../sql/023_real_estate_catalog.sql'));
  await client.query(await sql('../sql/024_buyer_matching.sql'));

  const actorId = randomUUID();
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
    `INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at)
     VALUES($1,$2,'buyer-matching-migration',$3,now())`,
    [leadId, contactId, randomUUID()]
  );
  const requirementId = (await client.query(
    `INSERT INTO key_buyer_requirements(lead_id,created_by,updated_by)
     VALUES($1,$2,$2) RETURNING id`,
    [leadId, actorId]
  )).rows[0].id;

  await client.query(await sql('../sql/025_buyer_matching_v2_requirement_metadata.sql'));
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
    `INSERT INTO key_developers(id,name,created_by) VALUES($1,'Buyer Matching Parity Developer',$2)`,
    [developerId, actorId]
  );
  await client.query(
    `INSERT INTO key_projects(id,developer_id,name,city,created_by)
     VALUES($1,$2,'Buyer Matching Parity Project','Воронеж',$3)`,
    [projectId, developerId, actorId]
  );
  const nearMatchProjectId = randomUUID();
  await client.query(
    `INSERT INTO key_projects(id,developer_id,name,city,created_by)
     VALUES($1,$2,'Buyer Matching Near Match Project','Липецк',$3)`,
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
      `INSERT INTO key_properties(id,project_id,unit_number,rooms,area_sqm,price,currency,status,created_by)
       VALUES($1,$2,$3,2,70,$4,$5,'available',$6)`,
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
  const result = await repository.suggest(principal, leadId, { limit: 10 });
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

  // A bounded page must be the prefix of the full canonical SQL ranking.
  // This catches accidental pre-ranking LIMIT or post-limit JS-only sorting.
  const topTwo = await repository.suggest(principal, leadId, { limit: 2 });
  assert.deepEqual(
    topTwo.items.map(item => item.id),
    [fixture[0].id, fixture[1].id],
    'limited suggestions must preserve the first two entries of the canonical full ranking'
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
    `INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at)
     VALUES($1,$2,'buyer-matching-parity',$3,now())`,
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
  const firstShortlist = await repository.addProperty(principal, leadId, fixture[0].id);
  // This fixture intentionally does not install calendar-event migrations.
  // A positive "presented" case belongs to the calendar/CRM integration acceptance suite.
  await client.query("UPDATE key_buyer_requirements SET status='paused' WHERE id=$1", [requirementId]);
  await assert.rejects(
    repository.updateItem(principal, leadId, firstShortlist.item.id, { status: 'interested' }),
    error => error?.message === 'buyer_requirement_not_active'
  );
  await client.query("UPDATE key_buyer_requirements SET status='active' WHERE id=$1", [requirementId]);

  const secondShortlist = await repository.addProperty(principal, leadId, fixture[1].id);
  await client.query("UPDATE key_properties SET status='reserved' WHERE id=$1", [fixture[1].id]);
  await assert.rejects(
    repository.updateItem(principal, leadId, secondShortlist.item.id, { status: 'presented' }),
    error => error?.message === 'property_not_available'
  );
  await client.query("UPDATE key_properties SET status='available' WHERE id=$1", [fixture[1].id]);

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
