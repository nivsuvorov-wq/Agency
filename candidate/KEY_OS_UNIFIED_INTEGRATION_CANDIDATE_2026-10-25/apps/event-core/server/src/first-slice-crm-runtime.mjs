import { createCrmHttpHandler } from './crm-http.mjs';
import { createLeadScopeRepository } from './lead-scope-repository.mjs';
import { createTaskScopeRepository } from './task-scope-repository.mjs';
import { createContactScopeRepository } from './contact-scope-repository.mjs';

/**
 * Compose the approved read scopes and first-slice task-status action over the
 * canonical Event Core pool and employee-auth runtime.
 *
 * This returns an injectable handler only. It does not mount CRM routes in the
 * active server entrypoint. Interaction creation and manager assignment/handoff
 * are intentionally absent until their repository transaction contracts are
 * implemented and separately accepted.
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
  const taskRepository = createTaskScopeRepository(pool, {
    statusMutationPolicy: 'task_assignee',
    // The repository also applies the immutable open -> completed/cancelled graph
    // under row lock. The required callback is a separate mandatory integration seam.
    statusTransitionPolicy: async () => true
  });
  const contactRepository = createContactScopeRepository(pool);

  const handler = createCrmHttpHandler({
    resolvePrincipal: authRuntime.resolvePrincipal,
    authorizeAction: authRuntime.authorizeAction,
    verifyMutationRequest: authRuntime.verifyMutationRequest,
    leadRepository,
    taskRepository,
    contactRepository
  });

  return Object.freeze({ handleCrmRequest: handler });
}
