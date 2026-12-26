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
  const allocationSchema = read('../sql/deferred/pr151/028_agent_commission_allocations.sql');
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
  assert.match(allocation, /\[dealId, deal\.booking_agent_id, deal\.currency, ratePercent/);
  assert.match(allocationSchema, /deal_agent IS DISTINCT FROM NEW\.agent_id/);
  assert.match(allocationSchema, /BEFORE INSERT ON key_finance_agent_commission_allocations/);
  assert.match(movement, /agentAllocation\.agent_id !== agentId/);
  assert.match(dealScope, /l\.responsible_user_id = \$2::uuid/);
  assert.match(readModel, /d\.booking_agent_id/);
});

test('HTTP, BFF and manager UI expose reassignment without exposing booking-agent mutation', async () => {
  const [http, proxy, ui] = await Promise.all([
    read('../../../../apps/event-core/server/src/crm-http.mjs'),
    read('../../../../apps/local-admin/src/event-core-auth-proxy.mjs'),
    read('../../../../apps/local-admin/public/app.js')
  ]);

  const routeStart = http.indexOf('const assignmentMatch');
  const routeEnd = http.indexOf('const timelineMatch', routeStart);
  const route = http.slice(routeStart, routeEnd);
  assert.match(route, /verifyMutationRequest/);
  assert.match(route, /allowedKeys = \['targetAgentId', 'expectedCurrentAssigneeId', 'expectedLeadVersion', 'requestId', 'reason', 'taskHandoffs'\]/);
  assert.doesNotMatch(route, /bookingAgentId|booking_agent_id/);
  assert.match(proxy, /\\/assignment/);
  assert.match(proxy, /methods:\\s*new Set\\(\\['GET',\\s*'POST'\\]\\)/);

  const uiStart = ui.indexOf("const reassignSelect = event.target.closest('[data-crm-reassign]')");
  const uiEnd = ui.indexOf("const select = event.target.closest('[data-crm-assign]')", uiStart);
  const reassignmentUi = ui.slice(uiStart, uiEnd);
  assert.match(reassignmentUi, /expectedCurrentAssigneeId: currentAgentId/);
  assert.match(reassignmentUi, /taskHandoffs:/);
  assert.doesNotMatch(reassignmentUi, /bookingAgentId|booking_agent_id/);
});

test('document register and lifecycle reads follow the current lead assignee for lists and details', () => {
  const documents = read('../src/deal-document-register-repository.mjs');
  const lifecycle = read('../src/deal-lifecycle-repository.mjs');
  const attachments = read('../src/crm-attachment-repository.mjs');

  assert.match(documents, /SELECT d\.id,l\.responsible_user_id FROM key_deals d JOIN key_leads l/);
  assert.match(documents, /principal\.role==='agent'&&deal\.responsible_user_id!==principal\.userId/);
  assert.match(documents, /async list\(principal,dealId\)[\s\S]*?assertDealScope\(client,principal,dealId\)/);
  assert.match(documents, /async detail\(principal,dealId,itemId\)[\s\S]*?assertItemScope\(client,principal,dealId,itemId\)/);
  assert.match(documents, /async function assertItemScope[\s\S]*?await assertDealScope\(client,principal,dealId/);

  assert.match(lifecycle, /l\.responsible_user_id/);
  assert.match(lifecycle, /async list\(principal,dealId[\s\S]*?assertDealScope\(client,principal,dealId\)/);
  assert.match(lifecycle, /async transition\(principal,dealId[\s\S]*?assertDealScope\(client,principal,dealId,\{lock:true\}\)/);

  assert.match(attachments, /parentType==='deal'[\s\S]*?l\.responsible_user_id=\$2::uuid/);
  assert.match(attachments, /async list\(principal[\s\S]*?authorizeParent\(client,principal,parentType,parentId,false\)/);
  assert.match(attachments, /async createDownload\(principal,attachmentId\)[\s\S]*?authorizeParent\(client,principal,row\.parent_type,row\.parent_id,false\)/);
});

test('reassignment cannot rewrite signed lifecycle, document event or financial evidence history', () => {
  const lifecycleSchema = read('../sql/deferred/pr151/026_deal_lifecycle.sql');
  const documentSchema = read('../sql/066_deal_document_register.sql');
  const signedRetention = read('../sql/072_signed_contract_evidence_attachment_retention.sql');
  const signedValidation = read('../sql/073_signed_contract_evidence_database_validation.sql');
  const financeEvidence = read('../sql/067_commission_basis_attachment_evidence.sql');
  const financeRetention = read('../sql/068_commission_evidence_attachment_retention.sql');

  assert.match(lifecycleSchema, /key_deal_lifecycle_no_mutation[\s\S]*?BEFORE UPDATE OR DELETE ON key_deal_lifecycle_events/);
  assert.match(lifecycleSchema, /key_deal_lifecycle_no_truncate[\s\S]*?BEFORE TRUNCATE ON key_deal_lifecycle_events/);
  assert.match(documentSchema, /key_deal_document_item_events_no_update_delete[\s\S]*?BEFORE UPDATE OR DELETE ON key_deal_document_item_events/);
  assert.match(documentSchema, /key_deal_document_item_events_no_truncate[\s\S]*?BEFORE TRUNCATE ON key_deal_document_item_events/);
  assert.match(signedRetention, /signed_contract_evidence_attachment_retention_required/);
  assert.match(signedRetention, /signed_contract_evidence_attachment_is_locked/);
  assert.match(signedValidation, /signed_contract_confirmation_manager_required/);
  assert.match(financeEvidence, /key_finance_commission_basis_evidence_no_mutation_trigger[\s\S]*?BEFORE UPDATE OR DELETE/);
  assert.match(financeRetention, /commission_basis_evidence_attachment_retention_required/);
  assert.match(financeRetention, /commission_basis_evidence_attachment_is_locked/);
});

test('document and lifecycle read routes are wired through the scoped repositories and BFF', () => {
  const http = read('../src/crm-http.mjs');
  const authz = read('../src/authz.mjs');
  const runtime = read('../src/first-slice-crm-runtime.mjs');
  const proxy = read('../../../../apps/local-admin/src/event-core-auth-proxy.mjs');

  assert.match(http, /dealDocumentCollectionMatch = path\.match\(\/\^\\\/api\\\/crm\\\/deals/);
  assert.match(http, /dealDocumentRegisterRepository\.list\(principal,dealId\)/);
  assert.match(http, /dealDocumentRegisterRepository\.detail\(principal,dealId,itemId\)/);
  assert.match(http, /dealLifecycleRepository\.list\(principal, dealLifecycleMatch\[1\]/);
  assert.match(http, /deal\.document_item\.read/);
  assert.match(authz, /'deal\.document_item\.read': Object\.freeze\(\['agent', 'manager'\]\)/);
  assert.match(runtime, /const dealDocumentRegisterRepository = createDealDocumentRegisterRepository\(pool\)/);
  assert.match(runtime, /const dealLifecycleRepository = createDealLifecycleRepository\(pool/);
  assert.match(proxy, /document-items/);
  assert.match(proxy, /lifecycle/);
});
\), methods: new Set\(\['GET',\s*'POST'\]\)/);

  const uiStart = ui.indexOf("const reassignSelect = event.target.closest('[data-crm-reassign]')");
  const uiEnd = ui.indexOf("const select = event.target.closest('[data-crm-assign]')", uiStart);
  const reassignmentUi = ui.slice(uiStart, uiEnd);
  assert.match(reassignmentUi, /expectedCurrentAssigneeId: currentAgentId/);
  assert.match(reassignmentUi, /taskHandoffs:/);
  assert.doesNotMatch(reassignmentUi, /bookingAgentId|booking_agent_id/);
});

test('document register and lifecycle reads follow the current lead assignee for lists and details', () => {
  const documents = read('../src/deal-document-register-repository.mjs');
  const lifecycle = read('../src/deal-lifecycle-repository.mjs');
  const attachments = read('../src/crm-attachment-repository.mjs');

  assert.match(documents, /SELECT d\.id,l\.responsible_user_id FROM key_deals d JOIN key_leads l/);
  assert.match(documents, /principal\.role==='agent'&&deal\.responsible_user_id!==principal\.userId/);
  assert.match(documents, /async list\(principal,dealId\)[\s\S]*?assertDealScope\(client,principal,dealId\)/);
  assert.match(documents, /async detail\(principal,dealId,itemId\)[\s\S]*?assertItemScope\(client,principal,dealId,itemId\)/);
  assert.match(documents, /async function assertItemScope[\s\S]*?await assertDealScope\(client,principal,dealId/);

  assert.match(lifecycle, /l\.responsible_user_id/);
  assert.match(lifecycle, /async list\(principal,dealId[\s\S]*?assertDealScope\(client,principal,dealId\)/);
  assert.match(lifecycle, /async transition\(principal,dealId[\s\S]*?assertDealScope\(client,principal,dealId,\{lock:true\}\)/);

  assert.match(attachments, /parentType==='deal'[\s\S]*?l\.responsible_user_id=\$2::uuid/);
  assert.match(attachments, /async list\(principal[\s\S]*?authorizeParent\(client,principal,parentType,parentId,false\)/);
  assert.match(attachments, /async createDownload\(principal,attachmentId\)[\s\S]*?authorizeParent\(client,principal,row\.parent_type,row\.parent_id,false\)/);
});

test('reassignment cannot rewrite signed lifecycle, document event or financial evidence history', () => {
  const lifecycleSchema = read('../sql/deferred/pr151/026_deal_lifecycle.sql');
  const documentSchema = read('../sql/066_deal_document_register.sql');
  const signedRetention = read('../sql/072_signed_contract_evidence_attachment_retention.sql');
  const signedValidation = read('../sql/073_signed_contract_evidence_database_validation.sql');
  const financeEvidence = read('../sql/067_commission_basis_attachment_evidence.sql');
  const financeRetention = read('../sql/068_commission_evidence_attachment_retention.sql');

  assert.match(lifecycleSchema, /key_deal_lifecycle_no_mutation[\s\S]*?BEFORE UPDATE OR DELETE ON key_deal_lifecycle_events/);
  assert.match(lifecycleSchema, /key_deal_lifecycle_no_truncate[\s\S]*?BEFORE TRUNCATE ON key_deal_lifecycle_events/);
  assert.match(documentSchema, /key_deal_document_item_events_no_update_delete[\s\S]*?BEFORE UPDATE OR DELETE ON key_deal_document_item_events/);
  assert.match(documentSchema, /key_deal_document_item_events_no_truncate[\s\S]*?BEFORE TRUNCATE ON key_deal_document_item_events/);
  assert.match(signedRetention, /signed_contract_evidence_attachment_retention_required/);
  assert.match(signedRetention, /signed_contract_evidence_attachment_is_locked/);
  assert.match(signedValidation, /signed_contract_confirmation_manager_required/);
  assert.match(financeEvidence, /key_finance_commission_basis_evidence_no_mutation_trigger[\s\S]*?BEFORE UPDATE OR DELETE/);
  assert.match(financeRetention, /commission_basis_evidence_attachment_retention_required/);
  assert.match(financeRetention, /commission_basis_evidence_attachment_is_locked/);
});

test('document and lifecycle read routes are wired through the scoped repositories and BFF', () => {
  const http = read('../src/crm-http.mjs');
  const authz = read('../src/authz.mjs');
  const runtime = read('../src/first-slice-crm-runtime.mjs');
  const proxy = read('../../../../apps/local-admin/src/event-core-auth-proxy.mjs');

  assert.match(http, /dealDocumentCollectionMatch = path\.match\(\/\^\\\/api\\\/crm\\\/deals/);
  assert.match(http, /dealDocumentRegisterRepository\.list\(principal,dealId\)/);
  assert.match(http, /dealDocumentRegisterRepository\.detail\(principal,dealId,itemId\)/);
  assert.match(http, /dealLifecycleRepository\.list\(principal, dealLifecycleMatch\[1\]/);
  assert.match(http, /deal\.document_item\.read/);
  assert.match(authz, /'deal\.document_item\.read': Object\.freeze\(\['agent', 'manager'\]\)/);
  assert.match(runtime, /const dealDocumentRegisterRepository = createDealDocumentRegisterRepository\(pool\)/);
  assert.match(runtime, /const dealLifecycleRepository = createDealLifecycleRepository\(pool/);
  assert.match(proxy, /document-items/);
  assert.match(proxy, /lifecycle/);
});
