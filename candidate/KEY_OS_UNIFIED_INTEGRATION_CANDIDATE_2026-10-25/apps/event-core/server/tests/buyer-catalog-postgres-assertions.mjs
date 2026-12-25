import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRealEstateCatalogRepository } from '../src/real-estate-catalog-repository.mjs';
import { createBuyerMatchingRepository } from '../src/buyer-matching-repository.mjs';

export async function assertBuyerCatalogPostgresAcceptance({ pool, agent, manager, leadId, suffix }) {
  if (!pool || !agent?.userId || !manager?.userId || !leadId || !suffix) {
    throw new TypeError('buyer_catalog_acceptance_context_required');
  }

  await pool.query("UPDATE key_leads SET request_type='purchase' WHERE lead_id=$1::uuid", [leadId]);

  const developerId = randomUUID();
  const projectId = randomUUID();
  const projectName = 'MVP Acceptance Residential Complex ' + suffix.slice(0, 8);
  await pool.query(
    `INSERT INTO key_developers (id,name,created_by,updated_by)
     VALUES ($1,$2,$3::uuid,$3::uuid)`,
    [developerId, 'MVP Acceptance Developer ' + suffix.slice(0, 8), manager.userId]
  );
  await pool.query(
    `INSERT INTO key_projects (id,developer_id,name,city,created_by,updated_by)
     VALUES ($1::uuid,$2::uuid,$3,'Voronezh',$4::uuid,$4::uuid)`,
    [projectId, developerId, projectName, manager.userId]
  );

  const availablePropertyId = randomUUID();
  const unknownPropertyId = randomUUID();
  await pool.query(
    `INSERT INTO key_properties
       (id,project_id,unit_number,external_availability,availability_checked_at,created_by,updated_by)
     VALUES
       ($1::uuid,$3::uuid,'A-101','available',now(),$4::uuid,$4::uuid),
       ($2::uuid,$3::uuid,'A-102','unknown',NULL,$4::uuid,$4::uuid)`,
    [availablePropertyId, unknownPropertyId, projectId, manager.userId]
  );

  const catalog = createRealEstateCatalogRepository(pool);
  const page = await catalog.listPage(agent, 'properties', {
    query: projectName, limit: 10, offset: 0
  });
  assert.equal(page.total, 2, 'project-name search must find both canonical properties');
  assert.equal(page.items.length, 2);
  assert.deepEqual(
    new Set(page.items.map(item => item.external_availability)),
    new Set(['available', 'unknown']),
    'unknown external availability remains visible as an observation, not an inventory gate'
  );
  assert.equal(await catalog.count(agent, 'properties', {
    query: projectName, externalAvailability: 'available'
  }), 1, 'an explicit availability filter may narrow the catalogue');

  const buyerMatching = createBuyerMatchingRepository(pool);
  const saved = await buyerMatching.save(agent, leadId, {
    city: 'Voronezh',
    budgetMin: 5000000,
    budgetMax: 20000000,
    criterionImportance: { city: 'required', budget: 'preferred' },
    requestId: 'buyer-requirement-' + suffix
  });
  assert.equal(saved.requirement.lead_id, leadId);
  const suggestions = await buyerMatching.suggest(agent, leadId, { limit: 10 });
  assert.equal(suggestions.items.length, 2, 'matching must not silently filter on a nonexistent property status or external availability');
  assert.deepEqual(
    new Set(suggestions.items.map(item => item.external_availability)),
    new Set(['available', 'unknown'])
  );

  const added = await buyerMatching.addProperty(agent, leadId, unknownPropertyId, {
    position: 1,
    note: 'External availability has not been confirmed',
    requestId: 'buyer-shortlist-' + suffix
  });
  assert.equal(added.item.property_id, unknownPropertyId);
  const interested = await buyerMatching.updateItem(agent, leadId, added.item.id, {
    status: 'interested',
    requestId: 'buyer-interested-' + suffix
  });
  assert.equal(interested.status, 'interested');

  await assert.rejects(
    buyerMatching.updateItem(agent, leadId, added.item.id, {
      status: 'presented',
      requestId: 'buyer-presented-' + suffix
    }),
    /showing_evidence_unavailable/,
    'presented remains blocked until the separately gated calendar evidence schema is installed'
  );
  const unchanged = await buyerMatching.get(agent, leadId);
  assert.equal(unchanged.items[0].status, 'interested', 'failed presentation must not mutate shortlist state');
  assert.equal(unchanged.items[0].external_availability, 'unknown');

  console.log('PASS: PostgreSQL catalog search/pagination and buyer matching against active schema; unknown external availability is observational; showing presentation remains gated');
}
