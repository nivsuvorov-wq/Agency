-- Preserve complete before/after business state for mutable finance records.
-- Existing audit triggers remain in place; this migration expands their payloads.
BEGIN;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES (
    NEW.updated_by,
    CASE WHEN TG_OP = 'INSERT'
      THEN 'finance.commission_basis.recorded'
      ELSE 'finance.commission_basis.updated' END,
    'finance_commission_basis',
    NEW.id,
    CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE jsonb_build_object(
      'dealId', OLD.deal_id,
      'dealType', OLD.deal_type,
      'currency', OLD.currency,
      'expectedCommission', OLD.expected_commission,
      'expectedCommissionConfirmed', OLD.expected_commission_confirmed,
      'evidenceRefs', OLD.evidence_refs,
      'partnerRef', OLD.partner_ref,
      'partnerTermsVersionRef', OLD.partner_terms_version_ref,
      'dduDate', OLD.ddu_date,
      'actDate', OLD.act_date,
      'updatedBy', OLD.updated_by,
      'lastChangeReason', OLD.last_change_reason,
      'version', OLD.version
    ) END,
    jsonb_build_object(
      'dealId', NEW.deal_id,
      'dealType', NEW.deal_type,
      'currency', NEW.currency,
      'expectedCommission', NEW.expected_commission,
      'expectedCommissionConfirmed', NEW.expected_commission_confirmed,
      'evidenceRefs', NEW.evidence_refs,
      'partnerRef', NEW.partner_ref,
      'partnerTermsVersionRef', NEW.partner_terms_version_ref,
      'dduDate', NEW.ddu_date,
      'actDate', NEW.act_date,
      'updatedBy', NEW.updated_by,
      'lastChangeReason', NEW.last_change_reason,
      'version', NEW.version
    ),
    NEW.last_request_id,
    NEW.updated_at
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_expense_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES (
    NEW.updated_by,
    CASE WHEN TG_OP = 'INSERT'
      THEN 'finance.expense.recorded'
      ELSE 'finance.expense.updated' END,
    'finance_expense',
    NEW.id,
    CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE jsonb_build_object(
      'status', OLD.status,
      'amount', OLD.amount,
      'currency', OLD.currency,
      'category', OLD.category,
      'incurredDate', OLD.incurred_date,
      'plannedDate', OLD.planned_date,
      'dueDate', OLD.due_date,
      'costType', OLD.cost_type,
      'costClass', OLD.cost_class,
      'dealId', OLD.deal_id,
      'counterpartyRef', OLD.counterparty_ref,
      'description', OLD.description,
      'approvedBy', OLD.approved_by,
      'evidenceRef', OLD.evidence_ref,
      'updatedBy', OLD.updated_by,
      'lastChangeReason', OLD.last_change_reason,
      'version', OLD.version
    ) END,
    jsonb_build_object(
      'status', NEW.status,
      'amount', NEW.amount,
      'currency', NEW.currency,
      'category', NEW.category,
      'incurredDate', NEW.incurred_date,
      'plannedDate', NEW.planned_date,
      'dueDate', NEW.due_date,
      'costType', NEW.cost_type,
      'costClass', NEW.cost_class,
      'dealId', NEW.deal_id,
      'counterpartyRef', NEW.counterparty_ref,
      'description', NEW.description,
      'approvedBy', NEW.approved_by,
      'evidenceRef', NEW.evidence_ref,
      'updatedBy', NEW.updated_by,
      'lastChangeReason', NEW.last_change_reason,
      'version', NEW.version
    ),
    NEW.last_request_id,
    NEW.updated_at
  );
  RETURN NEW;
END;
$$;

COMMIT;
