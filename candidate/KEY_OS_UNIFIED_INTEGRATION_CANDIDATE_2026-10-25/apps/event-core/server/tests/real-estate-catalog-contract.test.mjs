import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCatalogInput, normalizeCatalogMoney } from '../src/real-estate-catalog-repository.mjs';

const UUID='11111111-1111-4111-8111-111111111111';

test('catalogue money stays decimal text and is normalized to kopecks',()=>{
  assert.equal(normalizeCatalogMoney('1500000'),'1500000.00');
  assert.equal(normalizeCatalogMoney('1500000.5'),'1500000.50');
  assert.equal(normalizeCatalogMoney('0'),'0.00');
  assert.equal(normalizeCatalogMoney(null),null);
});

test('catalogue money rejects JS numbers and unsafe numeric notation',()=>{
  for(const value of [1500000,'1e6','01','-1','1.234','  ','10000000000000000']){
    assert.throws(()=>normalizeCatalogMoney(value));
  }
});

test('property payload preserves exact price and requires explicit source-check timestamps',()=>{
  const normalized=normalizeCatalogInput('properties',{
    projectId:UUID,
    unitNumber:'42',
    price:'1234567.89',
    priceCheckedAt:'2026-12-13T10:00:00.000Z',
    externalAvailability:'available',
    availabilityCheckedAt:'2026-12-13T10:00:00.000Z',
    sourceKind:'nmarket_pro',
    sourceLabel:'Нмаркет.ПРО'
  });
  assert.equal(normalized.price,'1234567.89');
  assert.equal(normalized.project_id,UUID);
  assert.equal(normalized.external_availability,'available');
  assert.equal(normalized.source_kind,'nmarket_pro');
  assert.equal(normalized.price_checked_at,'2026-12-13T10:00:00.000Z');
});

test('property payload rejects a numeric price and unverified available status',()=>{
  assert.throws(()=>normalizeCatalogInput('properties',{
    projectId:UUID,unitNumber:'42',price:1234567.89
  }),/invalid_price_decimal_string_required/);
  assert.throws(()=>normalizeCatalogInput('properties',{
    projectId:UUID,unitNumber:'42',externalAvailability:'available'
  }),/availability_check_timestamp_required/);
});

test('catalogue never accepts internal deal states as external availability',()=>{
  assert.throws(()=>normalizeCatalogInput('properties',{
    projectId:UUID,unitNumber:'42',externalAvailability:'reserved',
    availabilityCheckedAt:'2026-12-13T10:00:00.000Z'
  }),/invalid_externalAvailability/);
});

test('developer and project payloads validate canonical parent identifiers',()=>{
  assert.deepEqual(normalizeCatalogInput('developers',{name:'Застройщик'}),{name:'Застройщик'});
  assert.throws(()=>normalizeCatalogInput('projects',{name:'ЖК',developerId:'not-a-uuid'}),/invalid_developerId/);
});

test('unknown availability and absent price clear stale verification timestamps',()=>{
  const normalized=normalizeCatalogInput('properties',{
    externalAvailability:'unknown',
    price:null
  });
  assert.equal(normalized.external_availability,'unknown');
  assert.equal(normalized.availability_checked_at,null);
  assert.equal(normalized.price,null);
  assert.equal(normalized.price_checked_at,null);
});

test('property area must satisfy the positive PostgreSQL numeric constraint',()=>{
  assert.throws(()=>normalizeCatalogInput('properties',{
    projectId:UUID,unitNumber:'42',areaSqm:0
  }),/invalid_areaSqm/);
});

test('non-money numeric fields respect PostgreSQL precision bounds',()=>{
  assert.throws(()=>normalizeCatalogInput('properties',{projectId:UUID,unitNumber:'42',rooms:1.25}),/invalid_rooms/);
  assert.throws(()=>normalizeCatalogInput('properties',{projectId:UUID,unitNumber:'42',areaSqm:100000000}),/invalid_areaSqm/);
  assert.throws(()=>normalizeCatalogInput('properties',{projectId:UUID,unitNumber:'42',floor:1.5}),/invalid_floor/);
});
