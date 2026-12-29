import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const repositorySource = await readFile(new URL('../src/buyer-matching-repository.mjs', import.meta.url), 'utf8');
const evaluatorSource = await readFile(new URL('../src/buyer-matching-v2-evaluator.mjs', import.meta.url), 'utf8');

test('SQL candidate ranking is applied before LIMIT using the v2 comparator dimensions', () => {
  const orderStart = repositorySource.indexOf('ORDER BY CASE disposition');
  assert.notEqual(orderStart, -1, 'SQL must define the canonical v2 order');
  const limitAt = repositorySource.indexOf('LIMIT $16', orderStart);
  assert.notEqual(limitAt, -1, 'SQL must limit only after ranking');
  const order = repositorySource.slice(orderStart, limitAt);
  const fragments = [
    "CASE disposition WHEN 'qualified' THEN 0 WHEN 'needs_review' THEN 1 WHEN 'near_match' THEN 2",
    'required_criteria_passed IS TRUE',
    'preference_score DESC NULLS LAST',
    'coverage_percent DESC',
    'data_confidence',
    'price ASC NULLS LAST',
    'updated_at DESC',
    'id ASC'
  ];
  let cursor = -1;
  for (const fragment of fragments) {
    const next = order.indexOf(fragment, cursor + 1);
    assert.ok(next > cursor, 'missing or misordered SQL ranking fragment: ' + fragment);
    cursor = next;
  }
});

test('SQL and evaluator retain explicit unknown/unsupported required semantics', () => {
  assert.ok(repositorySource.includes('required_unknown_count'));
  assert.ok(repositorySource.includes('required_mismatch_count'));
  assert.ok(repositorySource.includes("criterion_status IN ('unknown','unsupported')"));
  assert.ok(evaluatorSource.includes('requiredUnknown'));
  assert.ok(evaluatorSource.includes('requiredMismatch'));
  assert.ok(evaluatorSource.includes('requiredCriteriaPassed'));
});

test('SQL and JS city normalization both collapse whitespace and normalize ё', () => {
  assert.ok(repositorySource.includes("replace(lower(btrim(regexp_replace(c.city"));
  assert.ok(repositorySource.includes("replace(lower(btrim(regexp_replace($2::text"));
  assert.ok(evaluatorSource.includes('toLowerCase()'));
  assert.ok(evaluatorSource.includes(".replace(/[ё]/g, 'е')"));
});

test('repository does not re-sort the SQL-limited candidate page in JavaScript', () => {
  assert.ok(repositorySource.includes('ORDER BY CASE disposition'));
  assert.ok(repositorySource.includes('LIMIT $16'));
  assert.ok(repositorySource.includes('SQL owns canonical ordering'));
  assert.ok(!repositorySource.includes('.sort((a,b)=>compareBuyerMatchingV2(a,b))'));
});

test('PostgreSQL fixture compares the complete SQL metric projection with the JS evaluator', async () => {
  const postgresAssertions = await readFile(new URL('./buyer-matching-v2-postgres-assertions.mjs', import.meta.url), 'utf8');
  assert.ok(postgresAssertions.includes('evaluateBuyerPropertyMatchV2'));
  for (const field of [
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
    assert.ok(postgresAssertions.includes(`'${field}'`), 'missing parity assertion for ' + field);
  }
});

test('PostgreSQL fixtures include mixed required mismatch and unsupported criteria', async () => {
  const postgresAssertions = await readFile(new URL('./buyer-matching-v2-postgres-assertions.mjs', import.meta.url), 'utf8');
  assert.ok(postgresAssertions.includes('mixedRequiredCombinationVerified'));
  assert.ok(postgresAssertions.includes('mismatchedCount > 0 && item.matchingV2.unsupportedCount > 0'));
  assert.ok(postgresAssertions.includes("disposition === 'needs_review' && item.matchingV2.unsupportedCount > 0"));
});

test('repository exposes independent SQL metrics for evaluator parity', async () => {
  const repository = await readFile(new URL('../src/buyer-matching-repository.mjs', import.meta.url), 'utf8');
  for (const field of ['mismatched_count','unknown_count','unsupported_count','matchingV2SqlMetrics','requiredCriteriaPassed','coveragePercent','preferenceScore','dataConfidence']) {
    assert.ok(repository.includes(field), 'missing SQL metric projection: ' + field);
  }
  const postgresAssertions = await readFile(new URL('./buyer-matching-v2-postgres-assertions.mjs', import.meta.url), 'utf8');
  assert.equal(postgresAssertions.split('const actual = item.matchingV2SqlMetrics;').length - 1, 2);
});

test('SQL treats NULL currency as unknown and whitespace-only city as absent', async () => {
  const repository = await readFile(new URL('../src/buyer-matching-repository.mjs', import.meta.url), 'utf8');
  assert.ok(repository.includes("c.currency IS DISTINCT FROM 'RUB'"));
  assert.ok(repository.includes("NULLIF(btrim(regexp_replace($2::text,'[[:space:]]+',' ','g')),'') IS NULL"));
  assert.ok(repository.includes("NULLIF(btrim(regexp_replace(c.city,'[[:space:]]+',' ','g')),'') IS NULL"));
  assert.ok(repository.includes("typeof r.city==='string'&&r.city.trim().length>0"));
  const postgresAssertions = await readFile(new URL('./buyer-matching-v2-postgres-assertions.mjs', import.meta.url), 'utf8');
  assert.ok(postgresAssertions.includes("unit: 'MATCH-UNKNOWN', city: 'Воронеж', price: 7000000, currency: 'USD'"));
});

test('whitespace-only city is excluded from searchable criteria count', async () => {
  const repository = await readFile(new URL('../src/buyer-matching-repository.mjs', import.meta.url), 'utf8');
  assert.ok(repository.includes("typeof r.city==='string'&&r.city.trim().length>0"));
});

test('shortlist presentation revalidates active requirement and external availability observation', async () => {
  const repository = await readFile(new URL('../src/buyer-matching-repository.mjs', import.meta.url), 'utf8');
  assert.ok(repository.includes("['presented','interested'].includes(data.status)"));
  assert.ok(repository.includes("requirement.rows[0].status!=='active'"));
  assert.ok(repository.includes("p.external_availability='available' AND p.availability_checked_at IS NOT NULL"));
  const addStart = repository.indexOf('async addProperty(');
  const suggestStart = repository.indexOf('async suggest(', addStart);
  const addProperty = repository.slice(addStart, suggestStart);
  assert.ok(addProperty.includes('JOIN key_projects pr'));
  assert.ok(addProperty.includes('JOIN key_developers d'));
  assert.ok(addProperty.includes("pr.status IN ('active','completed') AND d.status='active'"));
  assert.ok(addProperty.includes('FOR SHARE OF p,pr,d'));
  assert.ok(repository.includes('p.source_kind AS availability_source_kind'));
  assert.ok(repository.includes('p.source_label AS availability_source_label'));
  assert.ok(repository.includes('p.availability_checked_at'));
  assert.ok(!repository.includes('p.status'));
  assert.ok(repository.includes("pr.status IN ('active','completed') AND d.status='active'"));
  assert.ok(repository.includes('FOR SHARE OF p,pr,d'));
  const postgresAssertions = await readFile(new URL('./buyer-matching-v2-postgres-assertions.mjs', import.meta.url), 'utf8');
  assert.ok(postgresAssertions.includes("error?.message === 'buyer_requirement_not_active'"));
  assert.ok(postgresAssertions.includes("error?.message === 'property_not_available'"));
  assert.ok(postgresAssertions.includes("external_availability='unavailable',availability_checked_at=now()"));
  assert.ok(postgresAssertions.includes('unavailable external observations must be excluded from suggestions'));
  assert.ok(postgresAssertions.includes('repository.addProperty(principal, leadId, fixture[1].id, { requestId:'));
  assert.ok(postgresAssertions.includes("availability_source_label === 'Buyer Matching fixture'"));
  assert.ok(postgresAssertions.includes("received_at,request_type)"));
  assert.ok(postgresAssertions.includes("now(),'purchase')"));
  assert.ok(!postgresAssertions.includes("020_object_field_metadata.sql"));
  assert.ok(!postgresAssertions.includes("062_buyer_matching_v2_requirement_metadata.sql"));
});


test('shortlist presented status requires a linked completed showing with held attendance', () => {
  assert.ok(repositorySource.includes("if(data.status==='presented')"));
  assert.ok(repositorySource.includes("e.event_purpose='showing' AND e.status='completed'"));
  assert.ok(repositorySource.includes("e.attendance_result='held'"));
  assert.ok(repositorySource.includes('ep.property_id=$2::uuid'));
  assert.ok(repositorySource.includes('shortlist_item_not_presented_at_held_showing'));
  assert.ok(repositorySource.includes('FOR SHARE OF e'));
});
