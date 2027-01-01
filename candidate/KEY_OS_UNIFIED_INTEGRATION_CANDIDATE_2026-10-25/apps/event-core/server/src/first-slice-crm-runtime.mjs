import { createCrmHttpHandler } from './crm-http.mjs';
import { createCrmRepository } from './crm-repository.mjs';
import { createLeadAssignmentRuntime } from './lead-assignment-repository.mjs';
import { createLeadScopeRepository } from './lead-scope-repository.mjs';
import { createTaskScopeRepository, isFirstSliceTaskStatusTransitionAllowed } from './task-scope-repository.mjs';
import { createContactScopeRepository } from './contact-scope-repository.mjs';
import { createManualLeadRepository } from './manual-lead-repository.mjs';
import { createEmployeeDirectoryRepository } from './employee-directory-repository.mjs';
import { createRealEstateCatalogRepository } from './real-estate-catalog-repository.mjs';
import { createBuyerMatchingRepository } from './buyer-matching-repository.mjs';
import { createContactIdentityReviewRepository } from './contact-identity-review-repository.mjs';
import { createCrmCalendarEventRepository } from './crm-calendar-event-repository.mjs';
import { createDealRepository } from './deal-repository.mjs';
import { createDealScopeRepository } from './deal-scope-repository.mjs';
import { createDealLifecycleRepository } from './deal-lifecycle-repository.mjs';
import { createFinanceRepository } from './finance-repository.mjs';
import { createFinanceReadModel } from './finance-read-model.mjs';
import { createCrmAttachmentRepository } from './crm-attachment-repository.mjs';

/**
 * Compose approved first-slice read scopes and task-status action over the
 * canonical Event Core pool and employee-auth runtime.
 *
 * Composes the first CRM vertical slice over the canonical Event Core pool.
 * The active server entrypoint mounts this handler only after the explicit employee
 * auth runtime has been configured. All record scopes and writes remain in repositories.
 */
export function createFirstSliceCrmRuntime({ pool, authRuntime, attachmentStorage = null, attachmentScanner = null } = {}) {
  if (!pool || typeof pool.query !== 'function' || typeof pool.connect !== 'function') {
    throw new TypeError('canonical_event_core_postgres_pool_required');
  }
  if (!authRuntime ||
      typeof authRuntime.resolvePrincipal !== 'function' ||
      typeof authRuntime.authorizeAction !== 'function' ||
      typeof authRuntime.verifyMutationRequest !== 'function') {
    throw new TypeError('complete_employee_auth_runtime_required');
  }

  const leadRepository = createLeadScopeRepository(pool);
  const crmRepository = createCrmRepository(pool);
  const assignmentRuntime = createLeadAssignmentRuntime({
    pool,
    authRuntime,
    // Owner-approved Issue #48 Option A (2026-12-12): lead and task recipients
    // must be active agents. The repository locks/revalidates authoritative user rows.
    isEligibleTaskRecipient: async ({ recipient }) => recipient.active === true && recipient.role === 'agent'
  });
  const taskRepository = createTaskScopeRepository(pool, {
    statusMutationPolicy: 'task_assignee',
    // Wire the owner-approved transition policy as a second independent guard;
    // the repository also enforces the same graph under the locked task row.
    statusTransitionPolicy: isFirstSliceTaskStatusTransitionAllowed
  });
  const contactRepository = createContactScopeRepository(pool);
  const manualLeadRepository = createManualLeadRepository(pool);
  const employeeDirectoryRepository = createEmployeeDirectoryRepository(pool);
  const realEstateCatalogRepository = createRealEstateCatalogRepository(pool);
  const buyerMatchingRepository = createBuyerMatchingRepository(pool);
  const contactIdentityReviewRepository = createContactIdentityReviewRepository(pool);
  const calendarEventRepository = createCrmCalendarEventRepository(pool);
  const dealRepository = createDealRepository(pool, {
    authorizeCreateDeal: async ({ actor, lead, bookingAgent }) =>
      actor.role === 'manager' && lead.responsibleUserId === bookingAgent.id &&
      await authRuntime.authorizeAction({ userId: actor.id, role: actor.role, active: true }, 'deal.booking.confirm') === true
  });
  const dealScopeRepository = createDealScopeRepository(pool);
  const dealLifecycleRepository = createDealLifecycleRepository(pool, {
    authorizeConfirmSigned: ({ principal, dealId }) => authRuntime.authorizeAction(principal, 'deal.contract.confirm_signed', { resourceType: 'deal', resourceId: dealId })
  });

  async function verifyCommissionBasisEvidence({ client, deal }) {
    const result = await client.query(
      `SELECT e.commission_basis_id
       FROM key_finance_commission_bases b
       JOIN key_finance_commission_basis_evidence e ON e.commission_basis_id=b.id
       JOIN key_crm_attachments a ON a.id=e.attachment_id
       WHERE b.deal_id=$1::uuid
         AND a.parent_type='deal' AND a.parent_id=b.deal_id
         AND a.state='available' AND a.scan_result='clean'
         AND a.sha256_hex ~ '^[0-9a-f]{64}
    authorizeRecordCommissionBasis: ({ actor, deal }) =>
      actor.role === 'manager' && authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.commission_basis.record',
        { resourceType: 'deal', resourceId: deal.id }
      ),
    // No active attachment storage/scan verifier is registered; commission receipts fail closed.
    verifyCommissionBasisEvidence,
    authorizeRecordExpense: async () => false,
    authorizeRecordMovement: ({ actor, deal, movementType, direction }) =>
      actor.role === 'manager' && movementType === 'commission_receipt' && direction === 'inflow' && authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.movement.record',
        { resourceType: 'deal', resourceId: deal.id }
      ),
    authorizeReconcileMovement: ({ actor, movement }) =>
      actor.role === 'manager' && movement.movementType === 'commission_receipt' && Boolean(movement.dealId) && authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.movement.reconcile',
        { resourceType: 'deal', resourceId: movement.dealId }
      )
  });
  const financeReadModel = createFinanceReadModel(pool, {
    authorizeReadFinance: async () => false,
    authorizeReadDealFinance: ({ actor, deal }) =>
      actor.role === 'manager' && authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.deal.read',
        { resourceType: 'deal', resourceId: deal.id }
      )
  });

  const handler = createCrmHttpHandler({
    resolvePrincipal: authRuntime.resolvePrincipal,
    authorizeAction: authRuntime.authorizeAction,
    verifyMutationRequest: authRuntime.verifyMutationRequest,
    leadRepository,
    taskRepository,
    contactRepository,
    crmRepository,
    assignmentRuntime,
    manualLeadRepository,
    employeeDirectoryRepository,
    realEstateCatalogRepository,
    buyerMatchingRepository,
    contactIdentityReviewRepository,
    calendarEventRepository,
    dealRepository,
    dealScopeRepository,
    dealLifecycleRepository,
    financeRepository,
    financeReadModel,
    attachmentRepository
  });

  return Object.freeze({ handleCrmRequest: handler, attachmentRepository });
} AND a.scanned_at IS NOT NULL
         AND a.review_status='approved'
         AND a.reviewed_by IS NOT NULL AND a.reviewed_at IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM key_finance_commission_basis_evidence_revocations r
           WHERE r.commission_basis_id=e.commission_basis_id
             AND r.attachment_id=e.attachment_id
         )
       ORDER BY e.created_at DESC
       LIMIT 1
       FOR SHARE OF b,e,a`,
      [deal.id]
    );
    return result.rowCount > 0;
  }

  const attachmentRepository = attachmentStorage
    ? createCrmAttachmentRepository(pool, { storage: attachmentStorage, scanner: attachmentScanner })
    : null;

  const financeRepository = createFinanceRepository(pool, {
    authorizeRecordCommissionBasis: ({ actor, deal }) =>
      actor.role === 'manager' && authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.commission_basis.record',
        { resourceType: 'deal', resourceId: deal.id }
      ),
    // No active attachment storage/scan verifier is registered; commission receipts fail closed.
    verifyCommissionBasisEvidence: async () => false,
    authorizeRecordExpense: async () => false,
    authorizeRecordMovement: ({ actor, deal, movementType, direction }) =>
      actor.role === 'manager' && movementType === 'commission_receipt' && direction === 'inflow' && authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.movement.record',
        { resourceType: 'deal', resourceId: deal.id }
      ),
    authorizeReconcileMovement: ({ actor, movement }) =>
      actor.role === 'manager' && movement.movementType === 'commission_receipt' && Boolean(movement.dealId) && authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.movement.reconcile',
        { resourceType: 'deal', resourceId: movement.dealId }
      )
  });
  const financeReadModel = createFinanceReadModel(pool, {
    authorizeReadFinance: async () => false,
    authorizeReadDealFinance: ({ actor, deal }) =>
      actor.role === 'manager' && authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.deal.read',
        { resourceType: 'deal', resourceId: deal.id }
      )
  });

  const handler = createCrmHttpHandler({
    resolvePrincipal: authRuntime.resolvePrincipal,
    authorizeAction: authRuntime.authorizeAction,
    verifyMutationRequest: authRuntime.verifyMutationRequest,
    leadRepository,
    taskRepository,
    contactRepository,
    crmRepository,
    assignmentRuntime,
    manualLeadRepository,
    employeeDirectoryRepository,
    realEstateCatalogRepository,
    buyerMatchingRepository,
    contactIdentityReviewRepository,
    calendarEventRepository,
    dealRepository,
    dealScopeRepository,
    dealLifecycleRepository,
    financeRepository,
    financeReadModel
  });

  return Object.freeze({ handleCrmRequest: handler });
}