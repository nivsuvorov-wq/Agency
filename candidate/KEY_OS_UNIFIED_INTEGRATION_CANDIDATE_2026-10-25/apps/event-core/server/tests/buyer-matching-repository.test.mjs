import test from 'node:test';
import assert from 'node:assert/strict';
import { createBuyerMatchingRepository } from '../src/buyer-matching-repository.mjs';

const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const principal = { userId: agentId, role: 'agent', active: true };
const requirement = {
  id: 'c8b0d1e2-1234-4234-9234-123456789abc',
  lead_id: leadId,
  city: 'Воронеж',
  districts: [],
  budget_min: 5000000,
  budget_max: 8000000,
  rooms_min: null,
  rooms_max: null,
  area_min_sqm: null,
  area_max_sqm: null,
  property_type: 'apartment',
  property_type_explicit: false,
  criterion_importance: { city: 'required', budget: 'preferred' },
  payment_methods: [],
  mortgage_preferred: null,
  desired_move_in: null,
  status: 'active'
};

function poolFor({ buyerRequirement = requirement, candidates = [] } = {}) {
  const calls = [];
  return {
    calls,
    async query() { throw new Error('pool_query_not_expected'); },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
          if (sql.includes('SELECT l.lead_id FROM key_leads l')) {
            return { rowCount: 1, rows: [{ lead_id: leadId }] };
          }
          if (sql.includes('SELECT * FROM key_buyer_requirements WHERE lead_id=$1::uuid FOR SHARE')) {
            return buyerRequirement ? { rowCount: 1, rows: [buyerRequirement] } : { rowCount: 0, rows: [] };
          }
          if (sql.includes('WITH candidates AS')) return { rowCount: candidates.length, rows: candidates };
          throw new Error('unexpected_query: ' + sql.slice(0, 100));
        },
        release() {}
      };
    }
  };
}

test('suggestions are enriched and ordered by Buyer Matching V2, not legacy SQL score', async () => {
  const pool = poolFor({ candidates: [
    { id: 'property-lipetsk', city: 'Липецк', address: 'Липецк', price: '6000000', currency: 'RUB', updated_at: '2026-12-10T00:00:00.000Z', match_score: 100 },
    { id: 'property-over-budget', city: 'Воронеж', address: 'Воронеж', price: '9000000', currency: 'RUB', updated_at: '2026-12-09T00:00:00.000Z', match_score: 0 },
    { id: 'property-unknown-price', city: 'Воронеж', address: 'Воронеж', price: null, currency: 'RUB', updated_at: '2026-12-08T00:00:00.000Z', match_score: 0 }
  ] });
  const repository = createBuyerMatchingRepository(pool);
  const result = await repository.suggest(principal, leadId, { limit: 3 });

  assert.deepEqual(result.items.map(item => item.id), [
    'property-over-budget',
    'property-unknown-price',
    'property-lipetsk'
  ]);
  assert.equal(result.items[0].matchingV2.contractVersion, 'buyer-matching-v2');
  assert.equal(result.items[0].matchingV2.requiredCriteriaPassed, true);
  assert.equal(result.items[0].matchingV2.criteria.find(item => item.key === 'budget').status, 'mismatch');
  assert.equal(result.items[1].matchingV2.criteria.find(item => item.key === 'budget').status, 'unknown');
  assert.equal(result.items[2].matchingV2.disposition, 'near_match');
  const candidateQuery = pool.calls.find(call => call.sql.includes('WITH candidates AS'));
  assert.equal(candidateQuery.values.at(-1), 50, 'V2 ranking receives a bounded candidate window before final limit');
});

test('unsupported explicit buyer criteria still produce disclosed needs-review candidates', async () => {
  const buyerRequirement = {
    ...requirement,
    city: '',
    budget_min: null,
    budget_max: null,
    property_type_explicit: true,
    criterion_importance: { propertyType: 'required' }
  };
  const pool = poolFor({
    buyerRequirement,
    candidates: [{ id: 'property-1', city: 'Воронеж', address: '', price: '7000000', currency: 'RUB', updated_at: '2026-12-10T00:00:00.000Z', match_score: 0 }]
  });
  const result = await createBuyerMatchingRepository(pool).suggest(principal, leadId, { limit: 10 });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].matchingV2.disposition, 'needs_review');
  assert.equal(result.items[0].matchingV2.criteria[0].status, 'unsupported');
  assert.equal(result.items[0].matchingV2.requiredCriteriaPassed, false);
});
