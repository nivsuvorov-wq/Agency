import { createCrmHttpHandler } from './crm-http.mjs';
import { createCrmRepository } from './crm-repository.mjs';
import { createLeadAssignmentRuntime } from './lead-assignment-repository.mjs';
import { createLeadScopeRepository } from './lead-scope-repository.mjs';
import { createTaskScopeRepository } from './task-scope-repository.mjs';
import { createContactScopeRepository } from './contact-scope-repository.mjs';
import { createManualLeadRepository } from './manual-lead-repository.mjs';
import { createEmployeeDirectoryRepository } from './employee-directory-repository.mjs';
import { createRealEstateCatalogRepository } from './real-estate-catalog-repository.mjs';
import { createBuyerMatchingRepository } from './buyer-matching-repository.mjs';
import { createCrmCalendarEventRepository } from './crm-calendar-event-repository.mjs';
import { createCrmShowingFeedbackRepository } from './crm-showing-feedback-repository.mjs';

/**
 * Compose approved first-slice read scopes and task-status action over the
 * canonical Event Core pool and employee-auth runtime.
 *
 * Composes the first CRM vertical slice over the canonical Event Core pool.
 * The active server entrypoint mounts this handler only after the explicit employee
 * auth runtime has been configured. All record scopes and writes remain in repositories.
 */
export function createFirstSliceCrmRuntime({ pool, authRuntime, enableAp01Calendar = false } = {}) {
  if (!pool || typeof pool.query !== 'function' || typeof pool.connect !== 'function') {
    throw new TypeError('canonical_event_core_postgres_pool_required');
  }
  if (!authRuntime ||
      typeof authRuntime.resolvePrincipal !== 'function' ||
      typeof authRuntime.authorizeAction !== 'function' ||
      typeof authRuntime.verifyMutationRequest !== 'function') {
    throw new TypeError('complete_employee_auth_runtime_required');
  }

  if (typeof enableAp01Calendar !== 'boolean') {
    throw new TypeError('enable_ap01_calendar_must_be_boolean');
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
    // The repository applies the immutable open -> completed/cancelled graph
    // under row lock. This remains a separate required integration seam.
    statusTransitionPolicy: async () => true
  });
  const contactRepository = createContactScopeRepository(pool);
  const manualLeadRepository = createManualLeadRepository(pool);
  const employeeDirectoryRepository = createEmployeeDirectoryRepository(pool);
  const realEstateCatalogRepository = createRealEstateCatalogRepository(pool);
  const buyerMatchingRepository = createBuyerMatchingRepository(pool);
  // AP-01 calendar/showing routes remain unavailable until all required deferred
  // migrations are owner-approved, registered and applied (028/029/030/032/033/035).
  const calendarEventRepository = enableAp01Calendar
    ? createCrmCalendarEventRepository(pool, { scheduleReminders: false })
    : null;
  const showingFeedbackRepository = enableAp01Calendar
    ? createCrmShowingFeedbackRepository(pool)
    : null;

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
    calendarEventRepository,
    showingFeedbackRepository
  });

  return Object.freeze({ handleCrmRequest: handler });
}
