import { createCrmHttpHandler } from './crm-http.mjs';
import { createCrmRepository } from './crm-repository.mjs';
import { createLeadAssignmentRuntime } from './lead-assignment-repository.mjs';
import { createLeadScopeRepository } from './lead-scope-repository.mjs';
import { createTaskScopeRepository } from './task-scope-repository.mjs';
import { createContactScopeRepository } from './contact-scope-repository.mjs';

/**
 * Compose approved first-slice read scopes and task-status action over the
 * canonical Event Core pool and employee-auth runtime.
 *
 * Returns an injectable handler only. It does not mount CRM routes in the
 * active server entrypoint. The agent interaction + follow-up command is exposed
 * through the protected handler and rechecks ownership transactionally. Manager
 * assignment/handoff remain absent until their contracts are separately accepted.
 */
export function createFirstSliceCrmRuntime({ pool, authRuntime } = {}) {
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
    // Lead and task recipients are active agents; the assignment repository
    // independently validates the target lead assignee and active user rows.
    isEligibleTaskRecipient: async ({ recipient }) => recipient.active === true && recipient.role === 'agent'
  });
  const taskRepository = createTaskScopeRepository(pool, {
    statusMutationPolicy: 'task_assignee',
    // The repository applies the immutable open -> completed/cancelled graph
    // under row lock. This remains a separate required integration seam.
    statusTransitionPolicy: async () => true
  });
  const contactRepository = createContactScopeRepository(pool);

  const handler = createCrmHttpHandler({
    resolvePrincipal: authRuntime.resolvePrincipal,
    authorizeAction: authRuntime.authorizeAction,
    verifyMutationRequest: authRuntime.verifyMutationRequest,
    leadRepository,
    taskRepository,
    contactRepository,
    crmRepository,
    assignmentRuntime
  });

  return Object.freeze({ handleCrmRequest: handler });
}
