-- Revalidate confirmed commission evidence whenever its basis fields change.
-- The 043 guard originally fired only when expected_commission_confirmed was named
-- in UPDATE. A direct, versioned update of evidence_refs or terms could therefore
-- leave a confirmed basis pointing at evidence that had not been revalidated.
DROP TRIGGER IF EXISTS key_finance_commission_basis_confirmation_guard
  ON public.key_finance_commission_bases;

CREATE TRIGGER key_finance_commission_basis_confirmation_guard
  BEFORE INSERT OR UPDATE OF
    expected_commission_confirmed,
    expected_commission,
    evidence_refs,
    partner_terms_version_ref,
    updated_by
  ON public.key_finance_commission_bases
  FOR EACH ROW
  EXECUTE FUNCTION public.key_finance_commission_basis_confirmation_guard();
