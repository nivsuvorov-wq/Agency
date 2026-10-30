/* KEY OS V44 — free-form voice/text activity */
const KEY_VOICE_ACTIVITY_VERSION = "44.0";
const KEY_VOICE_ACTIVITY_TYPES = Object.freeze({
  CALL_RESULT: "CALL_RESULT",
  MEETING_RESULT: "MEETING_RESULT",
  SHOWING_RESULT: "SHOWING_RESULT",
  GENERAL_ACTIVITY: "GENERAL_ACTIVITY"
});

function keyNormalizeVoiceActivityText(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function keyDetectVoiceActivityType(text) {
  const value = keyNormalizeVoiceActivityText(text);
  if (/(звон|позвон|телефон|созвон)/i.test(value)) return KEY_VOICE_ACTIVITY_TYPES.CALL_RESULT;
  if (/(встреч|переговор)/i.test(value)) return KEY_VOICE_ACTIVITY_TYPES.MEETING_RESULT;
  if (/(показ|смотрел|смотрели|объект)/i.test(value)) return KEY_VOICE_ACTIVITY_TYPES.SHOWING_RESULT;
  return KEY_VOICE_ACTIVITY_TYPES.GENERAL_ACTIVITY;
}

function keyExtractVoiceActivitySignals(text) {
  const value = keyNormalizeVoiceActivityText(text);
  return {
    interest: /(понрав|интерес|готов|хочет|подходит)/i.test(value),
    rejection: /(не подходит|не понрав|отказ|не устраивает)/i.test(value),
    requirementChange: /(изменил|изменила|новые требования|теперь хочет|нужно другое)/i.test(value),
    booking: /(брон|забронировать|бронируем)/i.test(value),
    callback: /(перезвон|перезвонить|связаться|созвон)/i.test(value),
    think: /(подума|надо подумать|возьм[её]т паузу)/i.test(value),
    moreOptions: /(ещ[её]|другие варианты|подбор|вариант)/i.test(value)
  };
}

function keyStructureVoiceActivity({ text, client, source = "voice_activity" } = {}) {
  const normalizedText = keyNormalizeVoiceActivityText(text);
  if (!normalizedText) return { success: false, error: "EMPTY_ACTIVITY_TEXT" };

  const activityType = keyDetectVoiceActivityType(normalizedText);
  const signals = keyExtractVoiceActivitySignals(normalizedText);
  let eventType = "ACTIVITY_COMPLETED";
  let nextEvent = null;

  if (signals.booking) {
    eventType = "DECISION_READY";
    nextEvent = "BOOKING_CREATED";
  } else if (signals.rejection || signals.requirementChange || signals.moreOptions) {
    nextEvent = "SELECTION_CREATED";
  } else if (signals.think || signals.callback) {
    nextEvent = "CALL_STARTED";
  }

  return {
    success: true,
    version: KEY_VOICE_ACTIVITY_VERSION,
    source,
    clientId: client && (client.id || client.clientId) || null,
    activityType,
    text: normalizedText,
    signals,
    eventType,
    nextEvent
  };
}

function keyVoiceActivityToEvent({ text, client, source = "voice_activity" } = {}) {
  const structured = keyStructureVoiceActivity({ text, client, source });
  if (!structured.success) return structured;
  const event = {
    type: structured.eventType,
    source: structured.source,
    clientId: structured.clientId,
    payload: {
      activityType: structured.activityType,
      text: structured.text,
      signals: structured.signals
    }
  };
  if (structured.nextEvent) event.payload.nextEvent = structured.nextEvent;
  return { ...structured, event };
}

function keyExecuteVoiceActivity({ text, client, source = "voice_activity" } = {}) {
  const result = keyVoiceActivityToEvent({ text, client, source });
  if (!result.success) return result;
  const processed = typeof processKEYEvent === "function"
    ? processKEYEvent(result.event, client)
    : null;
  return { ...result, processed, executed: typeof processKEYEvent === "function" };
}

function keyVoiceActivityHumanResult(result) {
  if (!result || !result.success) {
    return { title: "Результат не сохранён", nextAction: null, raw: result || null };
  }
  return {
    title: "Результат разговора сохранён",
    activityType: result.activityType,
    eventType: result.eventType,
    nextAction: result.nextEvent || null,
    text: result.text,
    raw: result
  };
}

const KEYVoiceActivityApi = {
  version: KEY_VOICE_ACTIVITY_VERSION,
  TYPES: KEY_VOICE_ACTIVITY_TYPES,
  normalize: keyNormalizeVoiceActivityText,
  detectType: keyDetectVoiceActivityType,
  extractSignals: keyExtractVoiceActivitySignals,
  structure: keyStructureVoiceActivity,
  toEvent: keyVoiceActivityToEvent,
  execute: keyExecuteVoiceActivity,
  humanResult: keyVoiceActivityHumanResult
};

if (typeof window !== "undefined") {
  window.KEYVoiceActivity = KEYVoiceActivityApi;
  window.KEYClientCardVoiceActivity = keyExecuteVoiceActivity;
}

/* Flow:
client_card → free_form_voice_or_text → activity_type_detection
→ signal_extraction → automatic_structuring → event_core_mapping
→ event_core_execution → client_projection → human_readable_result
*/

