// === KEY V45.5: SEMANTIC REQUIREMENT CHANGE HISTORY ===
// Tracks first mentions, explicit change requests, tentative ideas and explicit exclusions.
// This layer does not alter state, stage, nextAction or Event Core transitions.
const KEY_SEMANTIC_REQUIREMENT_HISTORY_VERSION = "45.5";
const KEY_SEMANTIC_REQUIREMENT_HISTORY_LIMIT = 100;

function keyV455ClassifyRequirementContext(text) {
  const normalized = keyNormalizeSemanticNeedsText(text);
  const tentative = /(?:\bесли\b|возможно|может быть|пока рассматриваем|пока думаем|на всякий случай|в качестве альтернативы|альтернатив\w*|допустим|предположим|теоретически|не уверены|еще не решили|ещё не решили|подумаем о|можно было бы|просто смотрим)/i.test(normalized);
  const explicitChange = /(?:передумал(?:а|и)?|изменились требования|новые требования|изменились планы|поменялись планы|решили иначе|теперь(?:\s+я)?\s+(?:хочу|нужен|нужна|нужно|нужны|ищу|предпочитаю|важнее)|вместо\s+.{1,45}\s+(?:хочу|нужен|нужна|нужно|нужны|ищу)|больше не (?:хочу|нужен|нужна|нужно|нужны|рассматриваю)|изменил(?:а|и)?\s+(?:бюджет|требован|план)|увеличил(?:а|и)?\s+бюджет|уменьшил(?:а|и)?\s+бюджет)/i.test(normalized);
  const explicitRejection = /(?:не рассматриваем|не хочу|не подходит|не нужен|не нужна|не нужно|не нужны|без первого этажа|не первый этаж|исключить из поиска)/i.test(normalized);
  let mode = "STATED_REQUIREMENT";
  if (tentative) mode = "TENTATIVE_DISCUSSION";
  else if (explicitChange) mode = "EXPLICIT_CHANGE";
  else if (explicitRejection) mode = "EXPLICIT_EXCLUSION";
  return { version: KEY_SEMANTIC_REQUIREMENT_HISTORY_VERSION, mode, tentative, explicitChange, explicitRejection, normalizedText: normalized };
}

function keyV455SplitRequirementTokens(value) {
  return [...new Set(String(value == null ? "" : value).split(/[;·,\n]+/).map((part) => part.trim()).filter(Boolean))];
}

function keyV455NormalizeCompare(value) {
  return String(value == null ? "" : value).toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

function keyV455SignalForField(field, signals) {
  const typeByField = {
    rooms: "ROOMS",
    district: "DISTRICT",
    budgetMax: "BUDGET",
    propertyType: "PROPERTY_TYPE",
    area: "AREA",
    timeframe: "TIMING",
    mustHave: "MUST_HAVE",
    dealbreakers: "DEALBREAKER"
  };
  return (signals || []).find((signal) => signal.type === typeByField[field]) || null;
}

function keyV455BuildRequirementEvents(client, analysis, options = {}) {
  const needs = client && client.needs && typeof client.needs === "object" ? client.needs : {};
  const values = analysis && analysis.values && typeof analysis.values === "object" ? analysis.values : {};
  const fields = ["rooms", "district", "budgetMax", "propertyType", "area", "timeframe", "mustHave", "dealbreakers"];
  const events = [];
  const recordedAt = options.recordedAt || new Date().toISOString();
  const rawText = String(analysis && analysis.text || "");
  const context = keyV455ClassifyRequirementContext(rawText);
  const tentative = context.tentative;
  const changedPhrase = context.explicitChange;

  const pushEvent = ({ field, previousValue = "", proposedValue = "", eventType, evidence = "", reviewRequired = false }) => {
    const signal = keyV455SignalForField(field, analysis && analysis.signals);
    const sourceEvidence = evidence || (signal ? keyV454OriginalEvidence(rawText, signal.evidence) : "");
    const eventKey = [keyV455NormalizeCompare(rawText), field, keyV455NormalizeCompare(proposedValue || sourceEvidence)].join("::");
    events.push({
      version: KEY_SEMANTIC_REQUIREMENT_HISTORY_VERSION,
      field,
      eventType,
      previousValue: String(previousValue == null ? "" : previousValue),
      proposedValue: String(proposedValue == null ? "" : proposedValue),
      evidence: sourceEvidence,
      source: analysis && analysis.source || "interaction",
      recordedAt,
      reviewRequired,
      autoApplied: false,
      eventKey
    });
  };

  for (const field of fields) {
    const rawValue = values[field];
    if (rawValue == null || !String(rawValue).trim()) continue;
    const previous = field === "budgetMax" ? (needs.budgetMax || needs.budget || "") : (needs[field] || "");
    const collection = field === "mustHave" || field === "dealbreakers";
    const proposedValues = collection ? keyV455SplitRequirementTokens(rawValue) : [String(rawValue).trim()];
    const existingTokens = collection ? keyV455SplitRequirementTokens(previous).map(keyV455NormalizeCompare) : [];
    const signal = keyV455SignalForField(field, analysis && analysis.signals);
    const evidence = signal ? keyV454OriginalEvidence(rawText, signal.evidence) : String(rawValue);

    for (const proposed of proposedValues) {
      const previousValue = collection ? previous : previous;
      const same = collection
        ? existingTokens.includes(keyV455NormalizeCompare(proposed))
        : (keyV455NormalizeCompare(previous) === keyV455NormalizeCompare(proposed) || (previous && keyV455NormalizeCompare(previous).includes(keyV455NormalizeCompare(proposed))));
      let eventType;
      let reviewRequired = false;

      if (tentative) {
        eventType = "TENTATIVE_DISCUSSION";
        reviewRequired = true;
      } else if (field === "dealbreakers" && !same) {
        eventType = "EXPLICIT_EXCLUSION_ADDED";
      } else if (same) {
        eventType = "RECONFIRMED";
      } else if (collection) {
        eventType = previous ? "REQUIREMENT_ADDED" : "FIRST_MENTION";
      } else if (!previous) {
        eventType = "FIRST_MENTION";
      } else if (changedPhrase) {
        eventType = "EXPLICIT_CHANGE_PENDING_CONFIRMATION";
        reviewRequired = true;
      } else {
        eventType = "CONFLICT_REQUIRES_AGENT_REVIEW";
        reviewRequired = true;
      }

      pushEvent({ field, previousValue, proposedValue: proposed, eventType, evidence, reviewRequired });
    }
  }

  // Keep change/request context even when no concrete new field value can be extracted.
  const contextSignals = (analysis && analysis.signals || []).filter((signal) => signal.type === "REQUIREMENT_CHANGE" || signal.type === "MORE_OPTIONS");
  for (const signal of contextSignals) {
    const field = signal.type === "MORE_OPTIONS" ? "__more_options__" : "__requirement_change__";
    const eventType = tentative ? "TENTATIVE_DISCUSSION" : (signal.type === "MORE_OPTIONS" ? "REQUEST_MORE_OPTIONS" : "REQUIREMENT_CHANGE_SIGNAL");
    pushEvent({
      field,
      proposedValue: keyV454OriginalEvidence(rawText, signal.evidence),
      eventType,
      evidence: keyV454OriginalEvidence(rawText, signal.evidence),
      reviewRequired: tentative || signal.type === "REQUIREMENT_CHANGE"
    });
  }
  return { context, events };
}

function keyV455MakeTentativeSafeAnalysis(analysis, tentative) {
  if (!tentative || !analysis || !analysis.values) return analysis;
  // Hypothetical/uncertain statements are kept as context and history, but not auto-written to needs.
  return { ...analysis, values: {} };
}

if (typeof keySemanticNeedsCardMerge === "function" && !keySemanticNeedsCardMerge.__keySemanticRequirementHistoryV455) {
  const keySemanticNeedsCardMergeV455Base = keySemanticNeedsCardMerge;
  const keySemanticNeedsCardMergeV455 = function(client, analysis, options = {}) {
    if (!client || !analysis || !analysis.matched) return keySemanticNeedsCardMergeV455Base(client, analysis, options);

    const plan = keyV455BuildRequirementEvents(client, analysis, options);
    const safeAnalysis = keyV455MakeTentativeSafeAnalysis(analysis, plan.context.tentative);
    const merged = keySemanticNeedsCardMergeV455Base(client, safeAnalysis, options);
    if (!merged || !merged.client || !merged.client.needs) return { ...merged, requirementEvents: plan.events, requirementContext: plan.context };

    const oldNeeds = client.needs && typeof client.needs === "object" ? client.needs : {};
    const existingEvents = Array.isArray(oldNeeds.semanticRequirementEvents) ? oldNeeds.semanticRequirementEvents : [];
    const existingKeys = new Set(existingEvents.map((event) => event && event.eventKey).filter(Boolean));
    const newEvents = [];
    for (const event of plan.events) {
      if (existingKeys.has(event.eventKey)) continue;
      const fieldApplied = Boolean(merged.changedFields && merged.changedFields.includes(event.field));
      const alreadyPresent = event.eventType === "RECONFIRMED";
      newEvents.push({
        ...event,
        id: `KEY-REQ-${String(event.recordedAt).replace(/[^0-9A-Za-z_-]/g, "")}-${existingEvents.length + newEvents.length + 1}`,
        autoApplied: fieldApplied && !event.reviewRequired,
        alreadyPresent
      });
      existingKeys.add(event.eventKey);
    }

    const requirementHistory = existingEvents.concat(newEvents).slice(-KEY_SEMANTIC_REQUIREMENT_HISTORY_LIMIT);
    const nextNeeds = { ...merged.client.needs, semanticRequirementEvents: requirementHistory };
    const nextClient = { ...merged.client, needs: nextNeeds };
    return {
      ...merged,
      client: nextClient,
      requirementEvents: newEvents,
      requirementContext: plan.context,
      requirementHistoryCount: requirementHistory.length
    };
  };
  keySemanticNeedsCardMergeV455.__keySemanticRequirementHistoryV455 = true;
  keySemanticNeedsCardMergeV455.__baseMerge = keySemanticNeedsCardMergeV455Base;
  keySemanticNeedsCardMerge = keySemanticNeedsCardMergeV455;
}

const KEYSemanticRequirementHistoryV455 = Object.freeze({
  version: KEY_SEMANTIC_REQUIREMENT_HISTORY_VERSION,
  classifyContext: keyV455ClassifyRequirementContext,
  buildEvents: keyV455BuildRequirementEvents,
  mergeClient: keySemanticNeedsCardMerge,
  apply: keySemanticNeedsCardApply,
  historyLimit: KEY_SEMANTIC_REQUIREMENT_HISTORY_LIMIT,
  eventTypes: Object.freeze([
    "FIRST_MENTION",
    "RECONFIRMED",
    "REQUIREMENT_ADDED",
    "EXPLICIT_CHANGE_PENDING_CONFIRMATION",
    "CONFLICT_REQUIRES_AGENT_REVIEW",
    "TENTATIVE_DISCUSSION",
    "EXPLICIT_EXCLUSION_ADDED",
    "REQUIREMENT_CHANGE_SIGNAL",
    "REQUEST_MORE_OPTIONS"
  ])
});

if (typeof window !== "undefined") {
  window.KEYSemanticRequirementHistoryV455 = KEYSemanticRequirementHistoryV455;
}

