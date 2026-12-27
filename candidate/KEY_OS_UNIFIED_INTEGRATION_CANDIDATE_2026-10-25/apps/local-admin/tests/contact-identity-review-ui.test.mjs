import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

function sourceBetween(start, end) {
  const from = app.indexOf(start);
  assert.notEqual(from, -1, 'missing source marker: ' + start);
  const to = app.indexOf(end, from);
  assert.notEqual(to, -1, 'missing end marker: ' + end);
  return app.slice(from, to);
}

test('manager review loader requests protected open cases and active merges with stale-response guards', () => {
  const loader = sourceBetween('async function loadContactIdentityReviews()', 'function renderContactIdentityReviewWorkspace()');
  assert.match(loader, /crmState\.view !== 'contactReviews'/);
  assert.match(loader, /crmState\.user\?\.role !== 'manager'/);
  assert.match(loader, /requestSequence/);
  assert.match(loader, /contact-identity\/reviews\?limit=50/);
  assert.match(loader, /contact-identity\/merge-events\?limit=50/);
  assert.match(loader, /if \(!isCurrent\(\)\) return/);
  assert.match(loader, /if \(isCurrent\(\)\) state\.error/);
});

test('manager review workspace exposes only case participants and active merge history', () => {
  const renderer = sourceBetween('function renderContactIdentityReviewWorkspace()', 'function renderCrmWorkspace()');
  assert.match(renderer, /crmState\.user\?\.role === 'manager'/);
  assert.match(renderer, /participant\.phone/);
  assert.match(renderer, /participant\.email/);
  assert.match(renderer, /data-identity-survivor/);
  assert.match(renderer, /data-identity-merge/);
  assert.match(renderer, /data-identity-unmerge/);
  assert.match(renderer, /Отменить объединение/);
  assert.match(renderer, /Аудит и история не содержат PII/);
});

test('manager merge and unmerge actions use opaque idempotency keys and explicit confirmation', () => {
  const handler = sourceBetween("document.addEventListener('click', async event => {\n  const identityRefresh", "  if (event.target.closest('[data-crm-load-more-leads]'))");
  assert.match(handler, /window\.confirm/);
  assert.match(handler, /state\.pendingRequests\[caseId\] \|\| \(state\.pendingRequests\[caseId\] = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /contact-identity\/reviews\/' \+ encodeURIComponent\(caseId\) \+ '\/merge/);
  assert.match(handler, /state\.pendingRequests\[key\] \|\| \(state\.pendingRequests\[key\] = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /contact-identity\/merge-events\/' \+ encodeURIComponent\(mergeEventId\) \+ '\/unmerge/);
  assert.match(handler, /delete state\.pendingRequests\[caseId\]/);
  assert.match(handler, /delete state\.pendingRequests\[key\]/);
});

test('contact review workspace is exposed only in manager navigation and is invalidated on view changes', () => {
  assert.match(app, /manager \? '<button type="button" data-crm-view="contactReviews">Конфликты контактов/);
  assert.match(app, /crmState\.contactIdentityReview\.requestSequence \+= 1/);
  assert.match(app, /requestedView\)\?requestedView:'leads'/);
  assert.match(app, /nextView === 'contactReviews' && crmState\.user\?\.role !== 'manager'/);
});


test('protected review PII is cleared on logout and before a new authenticated session', () => {
  const loader = sourceBetween('async function loadCrmWorkspace()', "window.addEventListener('keyos:authenticated'");
  assert.match(loader, /reviewState\.cases = \[\]/);
  assert.match(loader, /reviewState\.merges = \[\]/);
  assert.match(loader, /reviewState\.pendingRequests = \{\}/);
  assert.match(loader, /crmState\.user\?\.role !== 'manager'/);
  assert.match(loader, /crmState\.view === 'contactReviews' && crmState\.user\?\.role === 'manager'/);
  const handler = sourceBetween("document.addEventListener('click', async event => {\n  if (event.target.closest('[data-auth-logout]'))", "  const identityRefresh");
  assert.match(handler, /state\.cases = \[\]/);
  assert.match(handler, /state\.merges = \[\]/);
  assert.match(handler, /state\.pendingRequests = \{\}/);
});
