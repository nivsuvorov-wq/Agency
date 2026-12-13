import test from 'node:test';
import assert from 'node:assert/strict';
import { compareBuyerMatchingV2, evaluateBuyerPropertyMatchV2 } from '../src/buyer-matching-v2-evaluator.mjs';

const baseRequirement = Object.freeze({
  city: 'Воронеж',
  budget_min: 5_000_000,
  budget_max: 8_000_000,
  rooms_min: 2,
  rooms_max: 3,
  area_min_sqm: 55,
  area_max_sqm: 90
});
const baseProperty = Object.freeze({
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  city: 'Воронеж',
  price: 7_000_000,
  currency: 'RUB',
  rooms: 2,
  area_sqm: 70,
  updated_at: '2026-12-11T10:00:00.000Z'
});

test('v2 separates preferred score from completeness and data confidence', () => {
  const result = evaluateBuyerPropertyMatchV2(baseRequirement, baseProperty);
  assert.equal(result.contractVersion, 'buyer-matching-v2');
  assert.equal(result.scoreVersion, 'buyer-fit-v2');
  assert.equal(result.preferenceScore, 100);
  assert.equal(result.coveragePercent, 100);
  assert.equal(result.dataConfidence, 'high');
  assert.equal(result.disposition, 'qualified');
  assert.equal(result.requiredCriteriaPassed, null);
});

test('required mismatch prevents qualification and is classified as near match', () => {
  const result = evaluateBuyerPropertyMatchV2({
    ...baseRequirement,
    criterion_importance: { budget: 'required' }
  }, { ...baseProperty, price: 9_000_000 });
  assert.equal(result.disposition, 'near_match');
  assert.equal(result.requiredCriteriaPassed, false);
  assert.equal(result.preferenceScore, 100);
});

test('unknown required evidence requires review and never passes', () => {
  const result = evaluateBuyerPropertyMatchV2({
    ...baseRequirement,
    criterion_importance: { budget: 'required' }
  }, { ...baseProperty, price: null });
  assert.equal(result.disposition, 'needs_review');
  assert.equal(result.requiredCriteriaPassed, false);
  assert.equal(result.unknownCount, 1);
});

test('legacy default property type is not interpreted as explicit buyer intent', () => {
  const result = evaluateBuyerPropertyMatchV2({
    ...baseRequirement,
    property_type: 'apartment',
    property_type_explicit: false
  }, baseProperty);
  assert.equal(result.criteria.some(item => item.key === 'propertyType'), false);
});

test('explicit property type is disclosed as unsupported rather than treated as a match', () => {
  const result = evaluateBuyerPropertyMatchV2({
    ...baseRequirement,
    property_type: 'apartment',
    property_type_explicit: true,
    criterion_importance: { propertyType: 'required' }
  }, baseProperty);
  const criterion = result.criteria.find(item => item.key === 'propertyType');
  assert.equal(criterion.status, 'unsupported');
  assert.equal(result.disposition, 'needs_review');
  assert.equal(result.requiredCriteriaPassed, false);
});

test('district text is only a hint and never a confirmed match', () => {
  const result = evaluateBuyerPropertyMatchV2({
    districts: ['Центральный']
  }, { address: 'г. Воронеж, Центральный район' });
  const criterion = result.criteria.find(item => item.key === 'districts');
  assert.equal(criterion.status, 'unknown');
  assert.equal(criterion.evidence.quality, 'text_hint');
  assert.equal(criterion.reasonCode, 'district_text_hint_found');
});

test('unsupported criteria are informational by default and do not inflate preference score', () => {
  const result = evaluateBuyerPropertyMatchV2({
    ...baseRequirement,
    payment_methods: ['cash'],
    mortgage_preferred: true,
    desired_move_in: '2027-06-01'
  }, baseProperty);
  assert.equal(result.unsupportedCount, 3);
  assert.equal(result.preferenceScore, 100);
  assert.equal(result.coveragePercent < 100, true);
});

test('non-RUB price is unknown, not a budget mismatch', () => {
  const result = evaluateBuyerPropertyMatchV2(baseRequirement, {
    ...baseProperty, price: 100_000, currency: 'USD'
  });
  const budget = result.criteria.find(item => item.key === 'budget');
  assert.equal(budget.status, 'unknown');
  assert.equal(budget.reasonCode, 'unsupported_currency');
});

test('canonical comparator applies disposition, score, coverage and stable ID tie-break', () => {
  const qualifiedLow = { id: 'b', price: 7, matchingV2: { disposition: 'qualified', requiredCriteriaPassed: null, preferenceScore: 70, coveragePercent: 100, dataConfidence: 'high' } };
  const qualifiedHigh = { id: 'a', price: 7, matchingV2: { disposition: 'qualified', requiredCriteriaPassed: null, preferenceScore: 90, coveragePercent: 50, dataConfidence: 'medium' } };
  const needsReview = { id: '0', price: 1, matchingV2: { disposition: 'needs_review', requiredCriteriaPassed: false, preferenceScore: 100, coveragePercent: 100, dataConfidence: 'high' } };
  assert.deepEqual([qualifiedLow, needsReview, qualifiedHigh].sort(compareBuyerMatchingV2), [qualifiedHigh, qualifiedLow, needsReview]);
});

test('required pass ranks ahead of unconfirmed requirements before preference score', () => {
  const passed = { id: 'b', matchingV2: { disposition: 'qualified', requiredCriteriaPassed: true, preferenceScore: 60, coveragePercent: 60, dataConfidence: 'medium' } };
  const unconfirmed = { id: 'a', matchingV2: { disposition: 'qualified', requiredCriteriaPassed: null, preferenceScore: 100, coveragePercent: 100, dataConfidence: 'high' } };
  assert.deepEqual([unconfirmed, passed].sort(compareBuyerMatchingV2), [passed, unconfirmed]);
});

test('criterion evidence identifies catalogue field and discloses missing freshness metadata', () => {
  const result = evaluateBuyerPropertyMatchV2(baseRequirement, baseProperty);
  const city = result.criteria.find(item => item.key === 'city');
  assert.equal(city.evidence.entity, 'property');
  assert.equal(city.evidence.field, 'city');
  assert.equal(city.evidence.observedAt, null);
  assert.equal(result.dataConfidenceBasis, 'coverage_only_no_inventory_freshness_metadata');
});

test('city normalization collapses whitespace and treats Russian ё as е', () => {
  const result = evaluateBuyerPropertyMatchV2({ city: '  Воронеж   ', criterion_importance: { city: 'required' } }, { city: 'воронеж' });
  assert.equal(result.criteria[0].status, 'match');
  assert.equal(result.requiredCriteriaPassed, true);
  const yo = evaluateBuyerPropertyMatchV2({ city: 'Семёнов', criterion_importance: { city: 'required' } }, { city: 'Семенов' });
  assert.equal(yo.criteria[0].status, 'match');
  const upperYo = evaluateBuyerPropertyMatchV2({ city: 'Ёлкино', criterion_importance: { city: 'required' } }, { city: 'елкино' });
  assert.equal(upperYo.criteria[0].status, 'match');
});

test('mixed required mismatch and unknown remains near_match and never passes', () => {
  const result = evaluateBuyerPropertyMatchV2({
    city: 'Воронеж',
    budget_min: 5_000_000,
    criterion_importance: { city: 'required', budget: 'required' }
  }, { city: 'Липецк', price: null, currency: 'RUB' });
  assert.equal(result.mismatchedCount, 1);
  assert.equal(result.unknownCount, 1);
  assert.equal(result.requiredCriteriaPassed, false);
  assert.equal(result.disposition, 'near_match');
});

test('unsupported required criteria rank as needs_review instead of passing', () => {
  const result = evaluateBuyerPropertyMatchV2({
    property_type: 'house',
    property_type_explicit: true,
    criterion_importance: { propertyType: 'required' }
  }, baseProperty);
  assert.equal(result.unsupportedCount, 1);
  assert.equal(result.requiredCriteriaPassed, false);
  assert.equal(result.disposition, 'needs_review');
});

test('range boundaries are inclusive for budget, rooms and area', () => {
  const result = evaluateBuyerPropertyMatchV2({
    budget_min: 7_000_000,
    budget_max: 7_000_000,
    rooms_min: 2,
    rooms_max: 2,
    area_min_sqm: 70,
    area_max_sqm: 70
  }, baseProperty);
  assert.equal(result.matchedCount, 3);
  assert.equal(result.mismatchedCount, 0);
  assert.equal(result.preferenceScore, 100);
});

test('unknown and unsupported required criteria do not count as evaluated matches', () => {
  const result = evaluateBuyerPropertyMatchV2({
    city: 'Воронеж',
    payment_methods: ['cash'],
    criterion_importance: { city: 'required', paymentMethods: 'required' }
  }, { city: 'Воронеж' });
  assert.equal(result.matchedCount, 1);
  assert.equal(result.unsupportedCount, 1);
  assert.equal(result.evaluatedCount, 1);
  assert.equal(result.coveragePercent, 50);
  assert.equal(result.requiredCriteriaPassed, false);
  assert.equal(result.disposition, 'needs_review');
});

test('whitespace-only city is not an applicable matching criterion', () => {
  const result = evaluateBuyerPropertyMatchV2({ city: '\\t  \\n' }, baseProperty);
  assert.equal(result.applicableCount, 0);
  assert.equal(result.disposition, 'needs_review');
});
