// === KEY V45.4: SEMANTIC NEEDS → CLIENT CARD INTEGRATION ===
// Reads contact notes and voice/text input, adds safe facts to the existing client projection.
// Existing non-empty scalar fields are never silently overwritten.
// This layer never changes state, stage, nextAction, or Event Core rules.
const KEY_SEMANTIC_NEEDS_CARD_VERSION = "45.4";

function keyV454OriginalEvidence(text, evidence) {
  const raw = String(text == null ? "" : text);
  const term = String(evidence == null ? "" : evidence).trim();
  if (!term) return "";
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Expand pattern stems (e.g. "парковк") back to the complete word from the transcript.
  const found = raw.match(new RegExp(escaped + "[A-Za-zА-Яа-яЁё0-9-]*", "i"));
  return found ? found[0].trim() : term;
}

function keyV454IsNegatedFeature(text, evidence) {
  const raw = String(text == null ? "" : text).toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
  const needle = String(evidence == null ? "" : evidence).toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
  const index = raw.indexOf(needle);
  if (index < 0) return false;
  // Extractor evidence can be a word stem (e.g. "парковк"); extend it to the full token.
  const escapedNeedle = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const fullMatch = raw.slice(index).match(new RegExp("^" + escapedNeedle + "[A-Za-zА-Яа-яЁё0-9-]*", "i"));
  const evidenceLength = fullMatch ? fullMatch[0].length : needle.length;
  // Avoid Cyrillic \b boundaries: conjunctions are separated explicitly.
  const separators = /[,;.!?\n]|(?:^|\s)(?:но|однако|зато)(?=\s)/gi;
  let start = 0;
  let match;
  while ((match = separators.exec(raw)) !== null) {
    if (match.index + match[0].length <= index) start = match.index + match[0].length;
    else break;
  }
  separators.lastIndex = index + evidenceLength;
  let end = raw.length;
  const nextSeparator = separators.exec(raw);
  if (nextSeparator) end = nextSeparator.index;
  const clause = raw.slice(start, end);
  const localIndex = index - start;
  const before = clause.slice(0, localIndex).trim();
  const after = clause.slice(localIndex + evidenceLength).trim();
  const negativeBefore = /(?:не\s+(?:нужен|нужна|нужно|нужны|хочу|важен|важна|важно|важны)|без|не\s+подходит|не\s+рассматриваем|исключить)\s*$/i.test(before);
  // Avoid \b here: JavaScript word boundaries do not reliably recognize Cyrillic letters.
  const negativeAfter = /^(?:не\s+(?:нужен|нужна|нужно|нужны|подходит|хочу|рассматриваем|важен|важна|важно|важны)|не\s+обязателен|не\s+обязательна)(?:\s|$|[,.;!?])/i.test(after);
  return negativeBefore || negativeAfter;
}

function keyV454FilterSignals(text, extraction) {
  const signals = Array.isArray(extraction?.signals) ? extraction.signals : [];
  return signals.filter((signal) => {
    if (signal.type !== "MUST_HAVE") return true;
    const evidence = String(signal.evidence || "").toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
    if (/^(?:обязательн\w*|важно,?\s+чтобы)$/i.test(evidence)) return false;
    if (!/(?:балкон|парковк|паркинг|гардероб|отделк|лиф|закрыт|детск|сад|школ|метро)/i.test(evidence)) return false;
    return !keyV454IsNegatedFeature(text, evidence);
  });
}

function keyV454ExtractStructuredValues(text, signals) {
  const raw = String(text == null ? "" : text).trim();
  const values = {};
  const hasType = (type) => signals.some((signal) => signal.type === type);

  if (hasType("ROOMS")) {
    const match = raw.match(/студи\w*|однокомнатн\w*|двухкомнатн\w*|тр[её]хкомнатн\w*|четыр[её]хкомнатн\w*|однушк\w*|двушк\w*|трешк\w*|\d\s*[-–]?\s*комнат\w*/i);
    if (match) {
      const phrase = match[0].toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
      if (/студи/.test(phrase)) values.rooms = "Студия";
      else if (/однокомнатн|однушк/.test(phrase)) values.rooms = "1-комнатная";
      else if (/двухкомнатн|двушк/.test(phrase)) values.rooms = "2-комнатная";
      else if (/трехкомнатн|трешк/.test(phrase)) values.rooms = "3-комнатная";
      else if (/четырехкомнатн/.test(phrase)) values.rooms = "4-комнатная";
      else {
        const number = phrase.match(/\d/);
        if (number) values.rooms = `${number[0]}-комнатная`;
      }
    }
  }

  if (hasType("BUDGET")) {
    const match = raw.match(/(?:до|не более|максимум|в пределах)\s*\d+(?:[.,]\d+)?\s*(?:млн\w*|миллион\w*|тыс(?:яч)?|₽|руб(?:лей|ля)?|р\.?)/i);
    if (match) values.budgetMax = match[0].replace(/\s+/g, " ").trim();
  }

  if (hasType("DISTRICT")) {
    const explicit = raw.match(/(?:в районе|район)\s+([^,.;!?]+?)(?=\s+(?:но|а|однако|бюджет|до|нужен|нужна|нужно|нужны|хочу|ищу|важно|обязательно|квартира|студия|дом|срок|площадь)\s|[,.;!?]|$)/i);
    if (explicit && explicit[1].trim()) values.district = explicit[1].trim();
    else if (/в центре/i.test(raw)) values.district = "Центр";
    else if (/за городом/i.test(raw)) values.district = "За городом";
  }

  if (hasType("PROPERTY_TYPE")) {
    const match = raw.match(/апартамент[а-яё]*|таунхаус[а-яё]*|новостройк[а-яё]*|вторичк[а-яё]*|жилой комплекс|квартир[а-яё]*|дом[а-яё]*/i);
    if (match) {
      const phrase = match[0].toLocaleLowerCase("ru-RU").replace(/ё/g, "е");
      if (/апартамент/.test(phrase)) values.propertyType = "Апартаменты";
      else if (/таунхаус/.test(phrase)) values.propertyType = "Таунхаус";
      else if (/новостройк|жилой комплекс/.test(phrase)) values.propertyType = "Новостройка";
      else if (/вторичк/.test(phrase)) values.propertyType = "Вторичное жильё";
      else if (/квартир/.test(phrase)) values.propertyType = "Квартира";
      else if (/дом/.test(phrase)) values.propertyType = "Дом";
    }
  }

  if (hasType("AREA")) {
    const match = raw.match(/\d+(?:[.,]\d+)?\s*(?:м²|кв\.?\s*м|квадратн[а-яё]*\s+метр[а-яё]*)/i);
    if (match) values.area = match[0].replace(/кв\.?\s*м|квадратн\w*\s+метр\w*/i, "м²").replace(/\s+/g, " ").trim();
  }

  if (hasType("TIMING")) {
    const match = raw.match(/до конца года|в этом году|как можно скорее|срочно|(?:срок сдачи|ключи|заселиться)\s+(?:в|до|через|не позднее)\s+[^,.;!?]+/i);
    if (match) values.timeframe = match[0].replace(/\s+/g, " ").trim();
  }

  if (hasType("MUST_HAVE")) {
    const featureSignals = signals.filter((signal) => signal.type === "MUST_HAVE" && /(?:балкон|парковк|паркинг|гардероб|отделк|лиф|закрыт|детск|сад|школ|метро)/i.test(signal.evidence));
    const items = [];
    for (const signal of featureSignals) {
      if (keyV454IsNegatedFeature(raw, signal.evidence)) continue;
      const evidence = keyV454OriginalEvidence(raw, signal.evidence);
      if (evidence && !items.some((item) => item.toLowerCase() === evidence.toLowerCase())) items.push(evidence[0].toLocaleUpperCase("ru-RU") + evidence.slice(1));
    }
    if (items.length) values.mustHave = items.join("; ");
  }

  if (hasType("DEALBREAKER")) {
    const matches = raw.match(/без\s+(?:первого этажа|ипотеки|отделки|балкона|студии|парковки|паркинга)|не\s+(?:нужен|нужна|нужно|нужны)\s+(?:балкон[а-яё]*|парков[а-яё]*|паркинг|лиф[а-яё]*|гардероб[а-яё]*|отделк[а-яё]*|студи[а-яё]*|ипотек[а-яё]*)|(?:балкон[а-яё]*|парков[а-яё]*|паркинг|лиф[а-яё]*|гардероб[а-яё]*|отделк[а-яё]*|студи[а-яё]*|ипотек[а-яё]*)\s+не\s+(?:нужен|нужна|нужно|нужны)|не первый этаж|не хочу\s+(?:первый этаж|студию|вторичку|дом|апартаменты|ипотеку)|не рассматриваем\s+(?:первый этаж|студию|вторичку|дом|апартаменты|ипотеку)|не подходит\s+(?:первый этаж|студия|вторичка|дом|апартаменты)/gi);
    if (matches && matches.length) values.dealbreakers = [...new Set(matches.map((value) => value.trim()))].join("; ");
  }

  return values;
}

function keyV454AppendUnique(existing, addition) {
  const current = String(existing == null ? "" : existing).trim();
  const incoming = String(addition == null ? "" : addition).trim();
  if (!incoming) return current;
  const tokens = current.split(/[;·,\n]+/).map((item) => item.trim()).filter(Boolean);
  if (tokens.some((item) => item.toLocaleLowerCase("ru-RU") === incoming.toLocaleLowerCase("ru-RU"))) return current;
  return current ? `${current}; ${incoming}` : incoming;
}

function keyV454BuildSemanticSummary(signals, values = {}) {
  const labels = {
    REQUIREMENT_CHANGE: "Изменились требования",
    MORE_OPTIONS: "Нужны дополнительные варианты",
    DISTRICT: "Район",
    ROOMS: "Комнаты",
    BUDGET: "Бюджет",
    PROPERTY_TYPE: "Тип недвижимости",
    AREA: "Площадь",
    TIMING: "Сроки",
    MUST_HAVE: "Важно",
    DEALBREAKER: "Не подходит"
  };
  const valueByType = {
    ROOMS: values.rooms,
    BUDGET: values.budgetMax,
    DISTRICT: values.district,
    PROPERTY_TYPE: values.propertyType,
    AREA: values.area,
    TIMING: values.timeframe,
    MUST_HAVE: values.mustHave,
    DEALBREAKER: values.dealbreakers
  };
  const parts = [];
  for (const signal of signals || []) {
    const label = labels[signal.type] || signal.type;
    const value = valueByType[signal.type];
    const displayValue = value || keyV454OriginalEvidence(signal.text || "", signal.evidence);
    const item = displayValue && !["Изменились требования", "Нужны дополнительные варианты"].includes(label)
      ? `${label}: ${displayValue}`
      : label;
    if (!parts.includes(item)) parts.push(item);
  }
  return parts.join(" · ");
}

function keySemanticNeedsCardAnalyze({ text, client = null, source = "interaction" } = {}) {
  const rawText = String(text == null ? "" : text).trim();
  const api = typeof window !== "undefined" ? window.KEYSemanticNeedsV453 : null;
  const extraction = api && typeof api.extract === "function"
    ? api.extract(rawText)
    : { version: "45.3", matched: false, signals: [], byType: {}, text: rawText };
  const signals = keyV454FilterSignals(rawText, extraction);
  const byType = {};
  signals.forEach((signal) => {
    if (!byType[signal.type]) byType[signal.type] = [];
    byType[signal.type].push(signal.evidence);
  });
  const values = signals.length ? keyV454ExtractStructuredValues(rawText, signals) : {};
  return {
    version: KEY_SEMANTIC_NEEDS_CARD_VERSION,
    matched: signals.length > 0,
    source,
    text: rawText,
    signals,
    byType,
    values,
    summary: keyV454BuildSemanticSummary(signals.map((signal) => ({ ...signal, text: rawText })), values),
    clientId: client && client.id != null ? client.id : null
  };
}

function keySemanticNeedsCardMerge(client, analysis, options = {}) {
  if (!client || !analysis || !analysis.matched) return { client, matched: false, applied: {}, pending: [] };
  const oldNeeds = client.needs && typeof client.needs === "object" ? client.needs : {};
  const nextNeeds = { ...oldNeeds };
  const values = analysis.values || {};
  const applied = {};
  const pending = [];
  const scalarFields = ["rooms", "district", "budgetMax", "propertyType", "area", "timeframe"];

  for (const field of scalarFields) {
    const value = String(values[field] == null ? "" : values[field]).trim();
    if (!value) continue;
    const existing = field === "budgetMax" ? (oldNeeds.budgetMax || oldNeeds.budget) : oldNeeds[field];
    if (!String(existing == null ? "" : existing).trim()) {
      nextNeeds[field] = value;
      applied[field] = value;
    } else if (String(existing).toLocaleLowerCase("ru-RU") !== value.toLocaleLowerCase("ru-RU") && !String(existing).toLocaleLowerCase("ru-RU").includes(value.toLocaleLowerCase("ru-RU"))) {
      pending.push({ field, label: ({ rooms: "Комнаты", district: "Район", budgetMax: "Бюджет", propertyType: "Тип недвижимости", area: "Площадь", timeframe: "Сроки" })[field] || field, current: existing, value, reason: "existing_value_preserved" });
    }
  }

  for (const field of ["mustHave", "dealbreakers"]) {
    if (!values[field]) continue;
    const merged = keyV454AppendUnique(oldNeeds[field], values[field]);
    if (merged && merged !== String(oldNeeds[field] == null ? "" : oldNeeds[field])) {
      nextNeeds[field] = merged;
      applied[field] = merged;
    }
  }

  const context = {
    version: KEY_SEMANTIC_NEEDS_CARD_VERSION,
    source: analysis.source,
    text: analysis.text,
    summary: analysis.summary,
    signals: analysis.signals.map((signal) => ({ type: signal.type, evidence: signal.evidence })),
    applied,
    pending,
    recordedAt: options.recordedAt || new Date().toISOString()
  };
  const history = Array.isArray(oldNeeds.semanticHistory) ? oldNeeds.semanticHistory.slice() : [];
  const previous = history[history.length - 1];
  if (!previous || previous.text !== context.text || previous.summary !== context.summary) history.push(context);
  nextNeeds.semanticContext = context;
  nextNeeds.semanticHistory = history.slice(-20);

  return {
    client: { ...client, needs: nextNeeds },
    matched: true,
    applied,
    pending,
    signals: analysis.signals,
    summary: analysis.summary,
    changedFields: Object.keys(applied)
  };
}

function keySemanticNeedsCardApply({ client, text, source = "interaction", recordedAt } = {}) {
  const analysis = keySemanticNeedsCardAnalyze({ text, client, source });
  if (!analysis.matched || !client) return { ...analysis, client, applied: {}, pending: [], changedFields: [] };
  return { ...analysis, ...keySemanticNeedsCardMerge(client, analysis, { recordedAt }) };
}

// Connect the existing real-CRM interaction projection to the semantic needs card.
// The canonical Event Core projection runs first; this adapter only enriches needs.
if (typeof keyApplyInteractionResult === "function" && !keyApplyInteractionResult.__keySemanticNeedsCardV454) {
  const keyApplyInteractionResultV454Base = keyApplyInteractionResult;
  const keyApplyInteractionResultV454 = function(args = {}) {
    const baseClients = keyApplyInteractionResultV454Base(args);
    if (!Array.isArray(baseClients) || !args.clientId) return baseClients;
    const interaction = args.interaction || {};
    const result = args.result || {};
    const sourceText = [
      interaction.comment,
      result?.qualification?.raw,
      result?.showing?.raw,
      result?.showing?.changed,
      result?.payload?.text,
      result?.context
    ].filter((value) => typeof value === "string" && value.trim()).join(". ");
    if (!sourceText) return baseClients;
    const target = baseClients.find((client) => client && client.id === args.clientId);
    if (!target) return baseClients;
    const integrated = keySemanticNeedsCardApply({ client: target, text: sourceText, source: "interaction" });
    if (!integrated.matched) return baseClients;
    return baseClients.map((client) => client && client.id === args.clientId ? integrated.client : client);
  };
  keyApplyInteractionResultV454.__keySemanticNeedsCardV454 = true;
  keyApplyInteractionResult = keyApplyInteractionResultV454;
}

// Connect the reusable voice/text card entry point. The caller receives the updated client
// projection and can persist it through its existing onResult callback.
if (typeof window !== "undefined" && window.KEYVoiceInput && typeof window.KEYVoiceInput.execute === "function" && !window.KEYVoiceInput.execute.__keySemanticNeedsCardV454) {
  const keyVoiceInputExecuteV454Base = window.KEYVoiceInput.execute;
  const keyVoiceInputExecuteV454 = function(input = {}) {
    const baseResult = keyVoiceInputExecuteV454Base(input);
    const attachNeeds = (result) => {
      const originalClient = result && result.client ? result.client : (input.client || null);
      const text = input.text || input.transcript || "";
      const source = input.source || "agent_input";
      const voiceApi = typeof window !== "undefined" ? window.KEYVoiceIntelligence : null;
      const voiceInterpretation = voiceApi && typeof voiceApi.interpret === "function"
        ? voiceApi.interpret({ text, client: originalClient, source })
        : null;
      // Conflicting or self-corrected speech is retained as evidence but must not silently
      // fill client fields until the agent reviews it. Event Core remains unchanged.
      if (voiceInterpretation && voiceInterpretation.needsReview) {
        const analysis = keySemanticNeedsCardAnalyze({ client: originalClient, text, source });
        return {
          ...(result || {}),
          client: originalClient,
          semanticNeeds: analysis,
          clientNeedsUpdated: false,
          semanticNeedsDeferred: Boolean(analysis.matched),
          voiceInterpretation
        };
      }
      const analysis = keySemanticNeedsCardApply({ client: originalClient, text, source });
      if (!analysis.matched) return voiceInterpretation ? { ...(result || {}), voiceInterpretation } : result;
      return {
        ...(result || {}),
        client: analysis.client || originalClient,
        semanticNeeds: analysis,
        clientNeedsUpdated: Boolean(analysis.client && analysis.changedFields && analysis.changedFields.length),
        ...(voiceInterpretation ? { voiceInterpretation } : {})
      };
    };
    return baseResult && typeof baseResult.then === "function"
      ? baseResult.then(attachNeeds)
      : attachNeeds(baseResult);
  };
  keyVoiceInputExecuteV454.__keySemanticNeedsCardV454 = true;
  keyVoiceInputExecuteV454.__baseExecute = keyVoiceInputExecuteV454Base;
  window.KEYVoiceInput.execute = keyVoiceInputExecuteV454;
}

const KEYSemanticNeedsCardV454 = Object.freeze({
  version: KEY_SEMANTIC_NEEDS_CARD_VERSION,
  analyze: keySemanticNeedsCardAnalyze,
  extractValues: keyV454ExtractStructuredValues,
  mergeClient: keySemanticNeedsCardMerge,
  apply: keySemanticNeedsCardApply,
  isNegatedFeature: keyV454IsNegatedFeature,
  principles: [
    "Existing non-empty client need fields are preserved when a conflicting new value is detected.",
    "New explicit values fill empty fields; amenities and dealbreakers are accumulated without duplicates.",
    "Recent recognized context is stored in needs.semanticContext and up to 20 entries in needs.semanticHistory.",
    "State, stage, nextAction and Event Core transitions are not changed by this layer."
  ]
});

if (typeof window !== "undefined") {
  window.KEYSemanticNeedsCardV454 = KEYSemanticNeedsCardV454;
}

