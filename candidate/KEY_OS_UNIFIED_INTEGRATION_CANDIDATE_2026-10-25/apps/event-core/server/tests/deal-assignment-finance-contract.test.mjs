import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('booking snapshots the current responsible agent as immutable booking history', () => {
  const dealRepository = read('../src/deal-repository.mjs');
  const runtime = read('../src/first-slice-crm-runtime.mjs');
  const schema = read('../sql/011_crm_deals.sql');

  assert.match(dealRepository, /SELECT lead_id, contact_id, responsible_user_id[\s\S]*?FROM key_leads[\s\S]*?FOR UPDATE/);
  assert.match(dealRepository, /responsibleUserId: lead\.responsible_user_id/);
  assert.match(dealRepository, /bookingAgentId: bookingAgent\.id/);
  assert.match(dealRepository, /INSERT INTO key_deals[\s\S]*?booking_agent_id/);
  assert.match(runtime, /lead\.responsibleUserId === bookingAgent\.id/);
  assert.match(schema, /COMMENT ON COLUMN key_deals\.booking_agent_id IS[\s\S]*?immutable agent who completed the booking/i);
  assert.match(schema, /CREATE TRIGGER key_deals_no_row_mutation[\s\S]*?BEFORE UPDATE OR DELETE ON key_deals/);
});

test('lead reassignment changes current responsibility and audit history, not booking ownership', () => {
  const assignment = read('../src/lead-assignment-repository.mjs');
  const assignmentSchema = read('../sql/017_lead_assignment.sql');
  const assignmentCommand = assignment.slice(
    assignment.indexOf('async assignLead'),
    assignment.indexOf('export function createLeadAssignmentRuntime')
  );

  assert.match(assignmentCommand, /UPDATE key_leads[\s\S]*?SET responsible_user_id = \$2::uuid/);
  assert.match(assignmentCommand, /INSERT INTO key_lead_assignments/);
  assert.match(assignmentCommand, /lead\.reassigned/);
  assert.doesNotMatch(assignmentCommand, /booking_agent_id/);
  assert.match(assignmentSchema, /CREATE TABLE IF NOT EXISTS key_lead_assignments/);
  assert.match(assignmentSchema, /key_lead_assignments_no_update_delete/);
});

test('commission allocation and payout remain bound to the booking agent after reassignment', () => {
  const finance = read('../src/finance-repository.mjs');
  const allocationSchema = read('../sql/028_agent_commission_allocations.sql');
  const dealScope = read('../src/deal-scope-repository.mjs');
  const readModel = read('../src/finance-read-model.mjs');

  const allocationStart = finance.indexOf('async recordAgentCommissionAllocation');
  const allocationEnd = finance.indexOf('async recordExpense', allocationStart);
  const allocation = finance.slice(allocationStart, allocationEnd);
  const movementStart = finance.indexOf('async recordMovement');
  const movementEnd = finance.indexOf('async recordAgentPayoutReversal', movementStart);
  const movement = finance.slice(movementStart, movementEnd);

  assert.match(allocation, /SELECT d\.id, d\.booking_agent_id/);
  assert.match(allocation, /\[deal\.booking_agent_id\]/);
  assert.match(allocation, /row\.agent_id !== deal\.booking_agent_id/);
  assert.match(allocation, /\[dealId, deal\.booking_agent_id, ratePercent/);
  assert.match(allocationSchema, /deal_agent IS DISTINCT FROM NEW\.agent_id/);
  assert.match(allocationSchema, /BEFORE INSERT ON key_finance_agent_commission_allocations/);
  assert.match(movement, /agentAllocation\.agent_id !== agentId/);
  assert.match(dealScope, /l\.responsible_user_id = \$2::uuid/);
  assert.match(readModel, /d\.booking_agent_id/);
});

test('HTTP, BFF and manager UI expose reassignment without exposing booking-agent mutation', () => {
  const http = read('../../../../apps/event-core/server/src/crm-http.mjs');
  const proxy = read('../../../../apps/local-admin/src/event-core-auth-proxy.mjs');
  const ui = read('../../../../apps/local-admin/public/app.js');

  const routeStart = http.indexOf('const assignmentMatch');
  const routeEnd = http.indexOf('const timelineMatch', routeStart);
  const route = http.slice(routeStart, routeEnd);
  assert.match(route, /verifyMutationRequest/);
  assert.match(route, /allowedKeys = \['targetAgentId', 'expectedCurrentAssigneeId', 'expectedLeadVersion', 'requestId', 'reason', 'taskHandoffs'\]/);
  assert.doesNotMatch(route, /bookingAgentId|booking_agent_id/);
  assert.match(proxy, /\/assignment\$'\), methods: new Set\(\['GET','POST'\]\)/);

  const uiStart = ui.indexOf("const reassignSelect = event.target.closest('[data-crm-reassign]')");
  const uiEnd = ui.indexOf("const select = event.target.closest('[data-crm-assign]')", uiStart);
  const reassignmentUi = ui.slice(uiStart, uiEnd);
  assert.match(reassignmentUi, /expectedCurrentAssigneeId: currentAgentId/);
  assert.match(reassignmentUi, /taskHandoffs:/);
  assert.doesNotMatch(reassignmentUi, /bookingAgentId|booking_agent_id/);
});
