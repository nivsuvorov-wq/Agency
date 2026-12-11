import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../../../local-admin/public/app.js', import.meta.url), 'utf8');

test('object workspace restores the complete saved root filter-group array', () => {
  assert.match(source, /state\.nestedFilterGroups=Array\.isArray\(definition\.filterGroups\?\.groups\)\?JSON\.parse\(JSON\.stringify\(definition\.filterGroups\.groups\)\):\[\];/);
  assert.doesNotMatch(source, /definition\.filterGroups\.groups\[0\]/);
});

test('object workspace saves and requests every root filter group', () => {
  assert.match(source, /groups:JSON\.parse\(JSON\.stringify\(state\.nestedFilterGroups\)\)/);
  assert.match(source, /groups:state\.nestedFilterGroups\}\)\)/);
  assert.doesNotMatch(source, /groups:hasNestedGroup\?\[state\.nestedFilterGroup\]:\[\]/);
});

test('workspace snapshots preserve all groups and restore legacy single-group snapshots', () => {
  assert.match(source, /nestedFilterGroups:JSON\.parse\(JSON\.stringify\(state\.nestedFilterGroups\|\|\[\]\)\)/);
  assert.match(source, /Array\.isArray\(snapshot\.nestedFilterGroups\).*snapshot\.nestedFilterGroup/);
});

test('filter editor resolves and reorders top-level siblings through the root array', () => {
  assert.match(source, /state\.nestedFilterGroups\[rootIndex\]/);
  assert.match(source, /siblings=parts\.length\?getFilterGroupAtPath\(parts\.join\('\.'\)\)\?\.groups:state\.nestedFilterGroups/);
  assert.match(source, /state\.nestedFilterGroups\.map\(\(group,index\)=>renderNestedFilterGroup\(group,String\(index\)\)\)/);
});
