import test from 'node:test';
import assert from 'node:assert/strict';
import { explainBuyerPropertyMatch } from '../src/buyer-matching-explainer.mjs';

const baseRequirement = {
  property_type: 'apartment', city: 'Воронеж', districts: [],
  budget_min: 5_000_000, budget_max: 8_000_000,
  rooms_min: 2, rooms_max: 2, area_min_sqm: 50, area_max_sqm: 70,
  payment_methods: [], mortgage_preferred: null, desired_move_in: null
};
const baseProperty = {
  city: 'Воронеж', address: 'Центральный район', price: 6_500_000,
  currency: 'RUB', rooms: 2, area_sqm: 60
};

test('explains each supported criterion with compared values', () => {
  const result = explainBuyerPropertyMatch(baseRequirement, baseProperty);
  assert.deepEqual(result.criteria.filter(item => item.status === 'match').map(item => item.key), ['city','budget','rooms','area']);
  assert.equal(result.score, 100);
  assert.equal(result.scoreVersion, 'buyer-fit-v1');
  assert.equal(result.evaluatedCount, 4);
});

test('missing catalogue values are unknown and excluded from fit score denominator', () => {
  const result = explainBuyerPropertyMatch(baseRequirement, { city: '', address: '', price: null, rooms: null, area_sqm: null });
  assert.equal(result.matchedCount, 0);
  assert.equal(result.mismatchedCount, 0);
  assert.equal(result.unknownCount, 4);
  assert.equal(result.evaluatedCount, 0);
  assert.equal(result.score, null);
  assert.equal(result.coveragePercent, 0);
});

test('actual out-of-range values are mismatches, not unknown', () => {
  const result = explainBuyerPropertyMatch(baseRequirement, { ...baseProperty, price: 9_000_000 });
  assert.equal(result.criteria.find(item => item.key === 'budget').status, 'mismatch');
  assert.equal(result.mismatchedCount, 1);
});

test('unsupported buyer fields are disclosed but excluded from evaluated score', () => {
  const result = explainBuyerPropertyMatch({
    ...baseRequirement, payment_methods: ['cash'], mortgage_preferred: true, desired_move_in: '2027-06-01'
  }, baseProperty);
  assert.equal(result.unsupportedCount, 4); // property type + payment + mortgage + move-in
  assert.equal(result.evaluatedCount, 4);
  assert.equal(result.score, 100);
});

test('district text matching normalizes ё and whitespace', () => {
  const result = explainBuyerPropertyMatch({ ...baseRequirement, districts: ['Северный'] }, {
    ...baseProperty, address: 'г. Воронеж, СЕВЕРНЫЙ   район'
  });
  assert.equal(result.criteria.find(item => item.key === 'districts').status, 'match');
});
