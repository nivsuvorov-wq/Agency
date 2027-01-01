const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Verify the evidence row inside the caller's finance transaction.
 * The lock prevents a concurrent unlink/review-state change from racing receipt creation.
 * Database errors and incomplete input deliberately return false.
 */
export async function verifyCommissionBasisEvidence({ client, basis, deal } = {}) {
  if (!client || typeof client.query !== 'function' ||
      !UUID.test(basis?.id || '') || !UUID.test(deal?.id || '') ||
      !Array.isArray(basis?.evidence_refs) || basis.evidence_refs.length === 0) return false;
  try {
    // The caller serializes confirmation/receipt/revocation on the commission-basis row.
  // Evidence links are append-only and linked attachments are immutable, so this read takes no row locks.
  const result = await client.query(
      `SELECT e.attachment_id
       FROM public.key_finance_commission_basis_evidence e
       JOIN public.key_crm_attachments a ON a.id=e.attachment_id
       LEFT JOIN public.key_finance_commission_basis_evidence_revocations r
         ON r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id
       WHERE e.commission_basis_id=$1::uuid
         AND a.parent_type='deal' AND a.parent_id=$2::uuid
         AND a.state='available' AND a.scan_result='clean'
         AND a.sha256_hex IS NOT NULL AND a.scanned_at IS NOT NULL
         AND a.review_status='approved' AND a.reviewed_by IS NOT NULL AND a.reviewed_at IS NOT NULL
         AND ('attachment:' || e.attachment_id::text)=ANY($3::text[])
         AND r.attachment_id IS NULL
       ORDER BY e.linked_at DESC, e.attachment_id
       LIMIT 1`,
      [basis.id, deal.id, basis.evidence_refs]
    );
    return result.rows.length > 0;
  } catch {
    return false;
  }
}
