// KEY OS V46.7 — voice interaction interpretation (safe, review-first projection).
// This module does not perform speech recognition itself and never mutates Event Core.
// It interprets the transcript already produced by the speech engine and exposes evidence
// plus review flags. A future authenticated server-side ASR/LLM provider can replace this
// rule-based layer without changing the voice UI contract.
const KEY_VOICE_INTELLIGENCE_VERSION = "46.7.0";

function keyVoiceNormalizeUtterance(value) {
  return String(value == null ? "" : value)
    .replace(/[\u00A0\t]+/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/([,;])(?=\S)/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

function keyVoiceDetectCorrection(text) {
  const raw = String(text || "");
  const matches = [...raw.matchAll(/(?:^|[,;.!?]\s*|\s+)(?:нет|точнее|вернее|я ошибся|я ошиблась|не так|поправка|исправление)(?:[,;:]?\s+)/ig)];
  if (!matches.length) return { detected: false, marker: null, correctedTail: null };
  const last = matches[matches.length - 1];
  const tailStart = last.index + last[0].length;
  const tail = raw.slice(tailStart).trim();
  return { detected: true, marker: last[0].trim().replace(/[,;:]$/, ""), correctedTail: tail || null };
}

function keyVoiceDetectIntent(text) {
  const raw = String(text || "").trim();
  // Avoid JavaScript \b: it does not treat Cyrillic letters as word characters reliably.
  const commandPattern = /^(?:поставь|переведи|закрой|открой|создай|добавь|удали|напомни|позвони|перезвони|назначь|перенеси|запланируй|отмени|измени|обнови|найди|покажи|свяжи|зафиксируй результат|выполни|отправь)(?=\s|$)/i;
  if (commandPattern.test(raw)) return { type: "agent_command", confidence: 0.86, reason: "explicit_imperative" };
  if (/^(?:клиент|покупатель|он|она|они|мы|я)\s+(?:сказал|сказала|сказали|хочет|хотят|думает|считает|попросил|попросила|попросили|отказал|отказалась|выбрал|выбрала|выбрали)\b/i.test(raw)) {
    return { type: "client_interaction_note", confidence: 0.82, reason: "interaction_narrative" };
  }
  return { type: "client_interaction_note", confidence: 0.62, reason: "default_note_requires_agent_review" };
}

function keyVoiceFindConflicts(text, values = {}) {
  const raw = String(text || "");
  const conflicts = [];
  const budgetMatches = [...raw.matchAll(/(?:до|не более|максимум|бюджет(?:\s+до)?|в пределах)\s*\d+(?:[.,]\d+)?\s*(?:млн\w*|миллион\w*|тыс(?:яч)?|₽|руб\w*|р\.?)/ig)];
  if (budgetMatches.length > 1) conflicts.push({ type: "multiple_budget_mentions", evidence: budgetMatches.map(x => x[0]) });
  const roomMatches = [...raw.matchAll(/студи\w*|однокомнатн\w*|двухкомнатн\w*|тр[её]хкомнатн\w*|четыр[её]хкомнатн\w*|однушк\w*|двушк\w*|трешк\w*|\d\s*[-–]?\s*комнат\w*/ig)];
  const roomKinds = [...new Set(roomMatches.map(x => x[0].toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ")))];
  if (roomKinds.length > 1 && !keyVoiceDetectCorrection(raw).detected) conflicts.push({ type: "multiple_room_mentions", evidence: roomKinds });
  if (values.budgetMax && /(?:не знаю|примерно|возможно|наверное|кажется|пока не решили)/i.test(raw)) conflicts.push({ type: "uncertain_budget", evidence: values.budgetMax });
  return conflicts;
}

function keyInterpretAgentUtterance(input = {}) {
  const text = keyVoiceNormalizeUtterance(input.text || input.transcript || input.command || "");
  const intent = keyVoiceDetectIntent(text);
  const correction = keyVoiceDetectCorrection(text);
  const semanticApi = typeof window !== "undefined" ? window.KEYSemanticNeedsCardV454 : null;
  const semantic = semanticApi && typeof semanticApi.analyze === "function"
    ? semanticApi.analyze({ text, client: input.client || null, source: input.source || "agent_voice" })
    : { matched: false, signals: [], values: {}, summary: "", text };
  const conflicts = keyVoiceFindConflicts(text, semantic.values || {});
  const reviewReasons = [];
  if (correction.detected) reviewReasons.push("self_correction_detected");
  if (conflicts.length) reviewReasons.push("conflicting_or_ambiguous_facts");
  if (intent.confidence < 0.7) reviewReasons.push("intent_needs_confirmation");
  return {
    version: KEY_VOICE_INTELLIGENCE_VERSION,
    text,
    intent,
    correction,
    facts: semantic.values || {},
    signals: Array.isArray(semantic.signals) ? semantic.signals : [],
    summary: semantic.summary || "",
    conflicts,
    needsReview: reviewReasons.length > 0,
    reviewReasons,
    safety: {
      eventCoreMutation: false,
      workflowTransition: false,
      sourceTextPreserved: true,
      requiresAgentConfirmationForAmbiguity: true
    }
  };
}

const KEYVoiceIntelligence = Object.freeze({
  version: KEY_VOICE_INTELLIGENCE_VERSION,
  normalize: keyVoiceNormalizeUtterance,
  interpret: keyInterpretAgentUtterance,
  detectCorrection: keyVoiceDetectCorrection,
  detectIntent: keyVoiceDetectIntent
});

if (typeof window !== "undefined") {
  window.KEYVoiceIntelligence = KEYVoiceIntelligence;
  if (window.KEYVoiceInput && typeof window.KEYVoiceInput.execute === "function" && !window.KEYVoiceInput.execute.__keyVoiceIntelligenceWrapped) {
    const baseExecute = window.KEYVoiceInput.execute;
    const attachInterpretation = (result, input) => {
      const interpretation = keyInterpretAgentUtterance(input || {});
      if (result && typeof result === "object") return { ...result, voiceInterpretation: interpretation };
      return { result, voiceInterpretation: interpretation };
    };
    const wrappedExecute = function(input = {}) {
      const result = baseExecute(input);
      return result && typeof result.then === "function"
        ? result.then(value => attachInterpretation(value, input))
        : attachInterpretation(result, input);
    };
    wrappedExecute.__keyVoiceIntelligenceWrapped = true;
    wrappedExecute.__baseExecute = baseExecute;
    window.KEYVoiceInput.execute = wrappedExecute;
  }
}
