// === KEY V45.6: AGENT DECISIONS ON REQUIREMENT CHANGES ===
// Records accept/reject/defer decisions with reasons. Only an explicit ACCEPT may update needs.
// This layer never changes stage, state, nextAction, or Event Core transitions.
const KEY_SEMANTIC_REQUIREMENT_DECISIONS_VERSION = "45.6";
const KEY_SEMANTIC_REQUIREMENT_DECISIONS_LIMIT = 100;
const KEY_SEMANTIC_REQUIREMENT_DECISION_VALUES = Object.freeze(["ACCEPT", "REJECT", "DEFER"]);
const KEY_SEMANTIC_REQUIREMENT_DECISION_FIELDS = Object.freeze([
  "rooms", "district", "budgetMax", "propertyType", "area", "timeframe", "mustHave", "dealbreakers"
]);

function keyV456NormalizeDecisionText(value) {
  return String(value == null ? "" : value).toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

function keyV456SplitDecisionTokens(value) {
  return [...new Set(String(value == null ? "" : value).split(/[;·,\n]+/).map((part) => part.trim()).filter(Boolean))];
}

function keyV456ApplyAcceptedRequirement(needs, event) {
  const field = String(event && event.field || "");
  const proposed = String(event && event.proposedValue == null ? "" : event.proposedValue).trim();
  if (!KEY_SEMANTIC_REQUIREMENT_DECISION_FIELDS.includes(field) || !proposed) {
    return { needs, applied: false, reason: "NO_APPLICABLE_REQUIREMENT_VALUE" };
  }

  const nextNeeds = { ...needs };
  if (field === "mustHave" || field === "dealbreakers") {
    const current = keyV456SplitDecisionTokens(nextNeeds[field]);
    const existing = new Set(current.map(keyV456NormalizeDecisionText));
    for (const token of keyV456SplitDecisionTokens(proposed)) {
      const normalized = keyV456NormalizeDecisionText(token);
      if (normalized && !existing.has(normalized)) {
        current.push(token);
        existing.add(normalized);
      }
    }
    nextNeeds[field] = current.join("; ");
  } else {
    nextNeeds[field] = proposed;
  }
  return { needs: nextNeeds, applied: true, reason: null };
}

function keyV456RecordRequirementDecision(client, eventIdOrKey, decision, reason, options = {}) {
  if (!client || typeof client !== "object") {
    return { ok: false, error: "CLIENT_REQUIRED", client: client || null, decisionRecord: null, requirementApplied: false };
  }
  const normalizedDecision = String(decision || "").trim().toUpperCase();
  if (!KEY_SEMANTIC_REQUIREMENT_DECISION_VALUES.includes(normalizedDecision)) {
    return { ok: false, error: "INVALID_DECISION", client, decisionRecord: null, requirementApplied: false };
  }
  const normalizedReason = String(reason == null ? "" : reason).trim();
  if (!normalizedReason) {
    return { ok: false, error: "REASON_REQUIRED", client, decisionRecord: null, requirementApplied: false };
  }

  const oldNeeds = client.needs && typeof client.needs === "object" ? client.needs : {};
  const requirementEvents = Array.isArray(oldNeeds.semanticRequirementEvents) ? oldNeeds.semanticRequirementEvents : [];
  const target = requirementEvents.find((event) => event && (
    String(event.id || "") === String(eventIdOrKey || "") ||
    String(event.eventKey || "") === String(eventIdOrKey || "")
  ));
  if (!target) {
    return { ok: false, error: "REQUIREMENT_EVENT_NOT_FOUND", client, decisionRecord: null, requirementApplied: false };
  }

  const recordedAt = options.recordedAt || new Date().toISOString();
  const priorDecisions = Array.isArray(oldNeeds.semanticRequirementDecisions) ? oldNeeds.semanticRequirementDecisions : [];
  const id = `KEY-REQ-DECISION-${String(recordedAt).replace(/[^0-9A-Za-z_-]/g, "")}-${priorDecisions.length + 1}`;
  let nextNeeds = { ...oldNeeds };
  let requirementApplied = false;
  let applyResult = { applied: false, reason: null };
  if (normalizedDecision === "ACCEPT") {
    applyResult = keyV456ApplyAcceptedRequirement(nextNeeds, target);
    nextNeeds = applyResult.needs;
    requirementApplied = applyResult.applied;
  }

  const decisionRecord = {
    version: KEY_SEMANTIC_REQUIREMENT_DECISIONS_VERSION,
    id,
    requirementEventId: target.id || null,
    requirementEventKey: target.eventKey || null,
    field: String(target.field || ""),
    decision: normalizedDecision,
    reason: normalizedReason,
    previousValue: String(target.previousValue == null ? "" : target.previousValue),
    proposedValue: String(target.proposedValue == null ? "" : target.proposedValue),
    requirementApplied,
    applicationNote: applyResult.reason || null,
    decidedAt: recordedAt,
    actor: String(options.actor || "agent")
  };
  const decisions = priorDecisions.concat(decisionRecord).slice(-KEY_SEMANTIC_REQUIREMENT_DECISIONS_LIMIT);
  nextNeeds.semanticRequirementDecisions = decisions;
  const nextClient = { ...client, needs: nextNeeds };
  return { ok: true, client: nextClient, decisionRecord, requirementApplied, decisionCount: decisions.length };
}

const KEYSemanticRequirementDecisionsV456 = Object.freeze({
  version: KEY_SEMANTIC_REQUIREMENT_DECISIONS_VERSION,
  decisions: KEY_SEMANTIC_REQUIREMENT_DECISION_VALUES,
  historyLimit: KEY_SEMANTIC_REQUIREMENT_DECISIONS_LIMIT,
  record: keyV456RecordRequirementDecision,
  applyAcceptedRequirement: keyV456ApplyAcceptedRequirement
});

if (typeof window !== "undefined") {
  window.KEYSemanticRequirementDecisionsV456 = KEYSemanticRequirementDecisionsV456;
}
