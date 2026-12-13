import { createCrmHttpHandler } from './crm-http.mjs';
import { createCrmRepository } from './crm-repository.mjs';
import { createCrmShowingFeedbackRepository } from './crm-showing-feedback-repository.mjs';
import { createLeadAssignmentRuntime } from './lead-assignment-repository.mjs';
import { createLeadScopeRepository } from './lead-scope-repository.mjs';
import { createTaskScopeRepository } from './task-scope-repository.mjs';
import { createContactScopeRepository } from './contact-scope-repository.mjs';
import { createManualLeadRepository } from './manual-lead-repository.mjs';
import { createLeadDetailsCommandRepository } from './lead-details-command-repository.mjs';
import { createEmployeeDirectoryRepository } from './employee-directory-repository.mjs';
import { createTimelineScopeRepository } from './timeline-scope-repository.mjs';
import { createDealScopeRepository } from './deal-scope-repository.mjs';
import { createLeadRelationsScopeRepository } from './lead-relations-scope-repository.mjs';
import { createObjectFieldMetadataRepository } from './object-field-metadata-repository.mjs';
import { createRecordPageLayoutRepository } from './record-page-layout-repository.mjs';
import { createRecordPageWidgetConfigRepository } from './record-page-widget-config-repository.mjs';
import { createObjectRelationMetadataRepository } from './object-relation-metadata-repository.mjs';
import { createRecordRelationRepository } from './record-relation-repository.mjs';
import { createCrmSavedViewRepository } from './crm-saved-view-repository.mjs';
import { createCrmCalendarRepository } from './crm-calendar-repository.mjs';
import { createCrmCalendarEventRepository } from './crm-calendar-event-repository.mjs';
import { createCrmGlobalSearchRepository } from './crm-global-search-repository.mjs';
import { createCrmRecordScopeRepository } from './crm-record-scope-repository.mjs';
import { createCrmRecordCommandRepository } from './crm-record-command-repository.mjs';
import { createDealRepository } from './deal-repository.mjs';
import { createDealLifecycleRepository } from './deal-lifecycle-repository.mjs';
import { createDealDocumentRegisterRepository } from './deal-document-register-repository.mjs';
import { createCrmSalesAnalyticsRepository } from './crm-sales-analytics-repository.mjs';
import { createAgentKpiRepository } from './agent-kpi-repository.mjs';
import { createCrmOperationsRepository } from './crm-operations-repository.mjs';
import { createCrmNotificationRepository } from './crm-notification-repository.mjs';
import { createCrmWorkflowAutomationRepository } from './crm-workflow-automation-repository.mjs';
import { createCrmWorkflowEngineRepository } from './crm-workflow-engine-repository.mjs';
import { createCrmMarketingAnalyticsRepository } from './crm-marketing-analytics-repository.mjs';
import { createCrmWidgetAggregationRepository } from './crm-widget-aggregation-repository.mjs';
import { createCrmMarketingSpendRepository } from './crm-marketing-spend-repository.mjs';
import { createCrmMarketingCampaignRepository } from './crm-marketing-campaign-repository.mjs';
import { createFinanceReadModel } from './finance-read-model.mjs';
import { createFinanceRepository } from './finance-repository.mjs';
import { createRealEstateCatalogRepository } from './real-estate-catalog-repository.mjs';
import { createBuyerMatchingRepository } from './buyer-matching-repository.mjs';
import { createCrmAttachmentRepository } from './crm-attachment-repository.mjs';
import { createS3CompatibleAttachmentStorage } from './s3-compatible-attachment-storage.mjs';
import { createTochkaBankStatementAdapter } from './tochka-bank-statement-adapter.mjs';
import { createTochkaStatementArchiveStorage } from './tochka-statement-archive-storage.mjs';
import { createTochkaStatementImportPipeline } from './tochka-statement-import-pipeline.mjs';
import { buildTochkaStatementRegistryDraft } from './tochka-statement-registry-contract.mjs';

/**
 * Compose approved first-slice read scopes and task-status action over the
 * canonical Event Core pool and employee-auth runtime.
 *
 * Composes the first CRM vertical slice over the canonical Event Core pool.
 * This factory is source-present for isolated integration and acceptance work; the
 * active server entrypoint imports and mounts it only when employee authentication is explicitly enabled and its complete runtime configuration is validated; default startup leaves it unmounted pending the
 * documented security and release acceptance gates. All record scopes and writes remain
 * in repositories.
 */
export function createFirstSliceCrmRuntime({ pool, authRuntime, attachmentStorage = null, attachmentScanner = null, statementArchiveStorage = null, tochkaAccountId = null, tochkaTransport = null, tochkaIdentityLookup = null, tochkaMovementMatcher = null } = {}) {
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
  const showingFeedbackRepository = createCrmShowingFeedbackRepository(pool);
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
  const manualLeadRepository = createManualLeadRepository(pool);
  const leadDetailsCommandRepository = createLeadDetailsCommandRepository(pool);
  const employeeDirectoryRepository = createEmployeeDirectoryRepository(pool);
  const timelineRepository = createTimelineScopeRepository(pool);
  const dealScopeRepository = createDealScopeRepository(pool);
  const leadRelationsRepository = createLeadRelationsScopeRepository(pool);
  const objectFieldMetadataRepository = createObjectFieldMetadataRepository(pool);
  const recordPageLayoutRepository = createRecordPageLayoutRepository(pool);
  const recordPageWidgetConfigRepository = createRecordPageWidgetConfigRepository(pool);
  const objectRelationMetadataRepository = createObjectRelationMetadataRepository(pool);
  const recordRelationRepository = createRecordRelationRepository(pool);
  const crmSavedViewRepository = createCrmSavedViewRepository(pool);
  const calendarRepository = createCrmCalendarRepository(pool);
  const calendarEventRepository = createCrmCalendarEventRepository(pool);
  const globalSearchRepository = createCrmGlobalSearchRepository(pool);
  const crmRecordScopeRepository = createCrmRecordScopeRepository(pool);
  const crmRecordCommandRepository = createCrmRecordCommandRepository(pool);
  const realEstateCatalogRepository = createRealEstateCatalogRepository(pool);
  const buyerMatchingRepository = createBuyerMatchingRepository(pool);
  const resolvedAttachmentStorage = attachmentStorage || createS3CompatibleAttachmentStorage({ enabled: false });
  const attachmentRepository = createCrmAttachmentRepository(pool, { storage: resolvedAttachmentStorage, scanner: attachmentScanner });
  const dealDocumentRegisterRepository = createDealDocumentRegisterRepository(pool);
  const dealLifecycleRepository = createDealLifecycleRepository(pool, {
    authorizeConfirmSigned: async ({ principal, dealId }) =>
      principal.role === 'manager' &&
      await authRuntime.authorizeAction(
        principal,
        'deal.contract.confirm_signed',
        { resourceType: 'deal', resourceId: dealId }
      ) === true
  });
  const salesAnalyticsRepository = createCrmSalesAnalyticsRepository(pool);
  const agentKpiRepository = createAgentKpiRepository(pool);
  const operationsRepository = createCrmOperationsRepository(pool);
  const notificationRepository = createCrmNotificationRepository(pool, { agentKpiRepository, operationsRepository });
  const workflowAutomationRepository = createCrmWorkflowAutomationRepository(pool);
  const workflowEngineRepository = createCrmWorkflowEngineRepository(pool);
  const marketingAnalyticsRepository = createCrmMarketingAnalyticsRepository(pool);
  const widgetAggregationRepository = createCrmWidgetAggregationRepository({ salesAnalyticsRepository, marketingAnalyticsRepository });
  const marketingSpendRepository = createCrmMarketingSpendRepository(pool);
  const marketingCampaignRepository = createCrmMarketingCampaignRepository(pool);
  const financeReadModel = createFinanceReadModel(pool, {
    authorizeReadFinance: async ({ actor }) => {
      if (actor.role !== 'manager') return false;
      return await authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.read'
      ) === true;
    },
    authorizeReadDealFinance: async ({ actor }) => {
      if (actor.role !== 'manager') return false;
      return await authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.read'
      ) === true;
    }
  });
  const tochkaBankStatementAdapter = createTochkaBankStatementAdapter({ accountId: tochkaAccountId, transport: tochkaTransport });
  const resolvedTochkaStatementArchiveStorage = statementArchiveStorage || createTochkaStatementArchiveStorage({ enabled: false });
  const tochkaStatementImportPipeline = createTochkaStatementImportPipeline({
    adapter: tochkaBankStatementAdapter,
    archiveStorage: resolvedTochkaStatementArchiveStorage,
    identityLookup: tochkaIdentityLookup,
    movementMatcher: tochkaMovementMatcher
  });
  const financeRepository = createFinanceRepository(pool, {
    authorizeRecordAgentAllocation: async ({ actor }) =>
      actor.role === 'manager' && await authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.agent_compensation.configure'
      ) === true,
    authorizeRecordCommissionBasis: async ({ actor }) =>
      actor.role === 'manager' && await authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.commission_basis.record'
      ) === true,
    authorizeRecordExpense: async ({ actor }) =>
      actor.role === 'manager' && await authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.expense.record'
      ) === true,
    authorizeRecordMovement: async ({ actor, movementType, reversalOfId, purpose }) =>
      actor.role === 'manager' && await authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        reversalOfId ? 'finance.agent_compensation.refund' : movementType === 'agent_payout' ? 'finance.agent_compensation.pay' : 'finance.movement.record'
      ) === true,
    authorizeReconcileMovement: async ({ actor }) =>
      actor.role === 'manager' && await authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.movement.reconcile'
      ) === true,
    authorizeRevokeCommissionEvidence: async ({ actor }) =>
      actor.role === 'manager' && await authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.commission_basis.evidence.revoke'
      ) === true,
    authorizeAddCommissionEvidence: async ({ actor }) =>
      actor.role === 'manager' && await authRuntime.authorizeAction(
        { userId: actor.id, role: actor.role, active: true },
        'finance.commission_basis.evidence.add'
      ) === true
  });
  const dealCommandRepository = createDealRepository(pool, {
    // A manager records a booking already confirmed by the developer on behalf
    // of the agent responsible for the lead. KEY OS never reserves or mutates inventory.
    authorizeCreateDeal: ({ actor, lead, bookingAgent }) =>
      actor.role === 'manager' && lead.responsibleUserId === bookingAgent.id
  });

  const handler = createCrmHttpHandler({
    resolvePrincipal: authRuntime.resolvePrincipal,
    authorizeAction: authRuntime.authorizeAction,
    verifyMutationRequest: authRuntime.verifyMutationRequest,
    leadRepository,
    taskRepository,
    contactRepository,
    crmRepository,
    showingFeedbackRepository,
    assignmentRuntime,
    manualLeadRepository,
    leadDetailsCommandRepository,
    employeeDirectoryRepository,
    timelineRepository,
    dealScopeRepository,
    leadRelationsRepository,
    objectFieldMetadataRepository,
    recordPageLayoutRepository,
    recordPageWidgetConfigRepository,
    objectRelationMetadataRepository,
    recordRelationRepository,
    crmSavedViewRepository,
    calendarRepository,
    calendarEventRepository,
    globalSearchRepository,
    crmRecordScopeRepository,
    crmRecordCommandRepository,
    dealCommandRepository,
    dealLifecycleRepository,
    dealDocumentRegisterRepository,
    salesAnalyticsRepository,
    agentKpiRepository,
    operationsRepository,
    notificationRepository,
    workflowAutomationRepository,
    workflowEngineRepository,
    marketingAnalyticsRepository,
    widgetAggregationRepository,
    marketingSpendRepository,
    marketingCampaignRepository,
    financeReadModel,
    financeRepository,
    realEstateCatalogRepository,
    buyerMatchingRepository,
    attachmentRepository
  });

  return Object.freeze({
    handleCrmRequest: handler,
    bankIntegrations: Object.freeze({
      tochka: tochkaBankStatementAdapter,
      tochkaStatementArchive: resolvedTochkaStatementArchiveStorage,
      tochkaImportPipeline: tochkaStatementImportPipeline,
      tochkaStatementRegistry: Object.freeze({ buildDraft: buildTochkaStatementRegistryDraft })
    })
  });
}
