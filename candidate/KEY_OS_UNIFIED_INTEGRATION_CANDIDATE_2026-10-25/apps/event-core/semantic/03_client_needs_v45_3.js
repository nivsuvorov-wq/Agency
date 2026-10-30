// === KEY V45.3: SEMANTIC CLIENT NEEDS EXTRACTION ===
// Узкая задача: извлекать сигналы потребностей клиента из текста.
// Слой только читает текст и возвращает результат; он не меняет карточку клиента,
// состояние, этап, nextAction или Event Core.

const KEY_SEMANTIC_NEEDS_VERSION = "45.3";

const KEY_SEMANTIC_NEEDS_TYPES = Object.freeze({
  REQUIREMENT_CHANGE: "REQUIREMENT_CHANGE",
  MORE_OPTIONS: "MORE_OPTIONS",
  DISTRICT: "DISTRICT",
  ROOMS: "ROOMS",
  BUDGET: "BUDGET",
  PROPERTY_TYPE: "PROPERTY_TYPE",
  AREA: "AREA",
  TIMING: "TIMING",
  MUST_HAVE: "MUST_HAVE",
  DEALBREAKER: "DEALBREAKER"
});

const KEY_SEMANTIC_NEEDS_PATTERNS = Object.freeze([
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.REQUIREMENT_CHANGE,
    patterns: [
      /изменились требования/i,
      /новые требования/i,
      /теперь(?:\s+я)?\s+(?:хочу|нужен|нужна|нужно|нужны|ищу|рассматриваю)/i,
      /передумал(?:а|и)?/i,
      /изменились планы/i,
      /поменялись планы/i,
      /решили иначе/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.MORE_OPTIONS,
    patterns: [
      /ещ[eё]\s+вариант/i,
      /другие варианты/i,
      /больше вариантов/i,
      /покажите\s+ещ[eё]/i,
      /подобрать варианты/i,
      /сравнить с/i,
      /что[- ]нибудь ещё/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.DISTRICT,
    patterns: [
      /район\w*/i,
      /локаци\w*/i,
      /рядом с/i,
      /поближе к/i,
      /подальше от/i,
      /в районе/i,
      /в центре/i,
      /за городом/i,
      /около\s+(?:метро|парка|школы|работы)/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.ROOMS,
    patterns: [
      /однокомнатн\w*/i,
      /двухкомнатн\w*/i,
      /трехкомнатн\w*/i,
      /четырехкомнатн\w*/i,
      /студи\w*/i,
      /однушк\w*/i,
      /двушк\w*/i,
      /трешк\w*/i,
      /\d\s*[-–]?\s*комнат\w*/i,
      /количеств\w*\s+комнат/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.BUDGET,
    patterns: [
      /до\s*\d+(?:[.,]\d+)?\s*(?:млн\w*|миллион\w*|тыс(?:яч)?|₽|руб(?:лей|ля)?|р\.?)/i,
      /бюджет/i,
      /по цене/i,
      /стоимост\w*/i,
      /не дороже/i,
      /не более\s*\d+/i,
      /максимум\s*\d+/i,
      /в пределах\s*\d+/i,
      /подешевле/i,
      /дороже не рассматриваем/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.PROPERTY_TYPE,
    patterns: [
      /квартир\w*/i,
      /апартамент\w*/i,
      /таунхаус\w*/i,
      /дом\w*/i,
      /новостройк\w*/i,
      /вторичк\w*/i,
      /жилой комплекс/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.AREA,
    patterns: [
      /площад\w*/i,
      /квадратн\w*\s+метр\w*/i,
      /метраж/i,
      /м²/i,
      /кв\.?\s*м/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.TIMING,
    patterns: [
      /срок сдачи/i,
      /срок\w*/i,
      /получить ключи/i,
      /ключи\s+(?:в|до|как можно скорее)/i,
      /засел\w*/i,
      /до конца года/i,
      /в этом году/i,
      /как можно скорее/i,
      /срочно/i,
      /сдач\w*\s+(?:в|до|не позднее)/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.MUST_HAVE,
    allowMultiple: true,
    skipNegated: true,
    patterns: [
      /обязательн\w*/i,
      /важно,?\s+чтобы/i,
      /балкон\w*/i,
      /парковк\w*/i,
      /паркинг/i,
      /гардероб\w*/i,
      /отделк\w*/i,
      /лиф\w*/i,
      /закрыт\w*\s+территори\w*/i,
      /детск\w*\s+сад\w*/i,
      /школ\w*\s+рядом/i,
      /рядом\s+с\s+метро/i
    ]
  },
  {
    type: KEY_SEMANTIC_NEEDS_TYPES.DEALBREAKER,
    allowMultiple: true,
    patterns: [
      /не рассматриваем/i,
      /точно не/i,
      /ни в коем случае/i,
      /не хочу/i,
      /не подходит/i,
      /исключить из поиска/i,
      /без\s+(?:первого этажа|ипотеки|отделки|балкона|студии)/i,
      /не первый этаж/i,
      /не нужен\w*/i,
      /не нужна\w*/i,
      /не нужно\w*/i,
      /не нужны\w*/i,
      /не рассматриваю/i
    ]
  }
]);

function keyNormalizeSemanticNeedsText(value) {
  const raw = String(value == null ? "" : value);
  const normalized = typeof keyNormalizeVoiceActivityText === "function"
    ? keyNormalizeVoiceActivityText(raw)
    : raw.toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ").trim();
  return String(normalized).toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

function keySemanticNeedIsNegated(text, matchIndex) {
  // Ограничиваем отрицание текущей фразой: оно не должно переходить через
  // запятую/противительный союз и ошибочно скрывать следующее пожелание.
  const prefix = text.slice(Math.max(0, matchIndex - 80), matchIndex);
  const clauses = prefix.split(/[.!?;，,\n]+|\b(?:но|однако|зато)\b|,\s*а\s+/i);
  const clause = clauses[clauses.length - 1] || "";
  // Не используем \b для русских слов: в JavaScript граница слова работает в основном с ASCII.
  const negatives = [...clause.matchAll(/(?:^|\s)(не\s+(?:нужен|нужна|нужно|нужны|хочу|важен|важна|важно|важны)|без|не\s+подходит|не\s+рассматриваем|исключить)(?=\s|$)/gi)];
  if (!negatives.length) return false;

  const lastNegative = negatives[negatives.length - 1];
  const afterNegative = clause.slice(lastNegative.index + lastNegative[0].length);
  // Явный новый маркер предпочтения снимает область действия предыдущего отрицания.
  if (/(?:^|\s)(?:нужен|нужна|нужно|нужны|хочу|важно|желательно|требуется|обязательно)(?=\s|$)/i.test(afterNegative)) {
    return false;
  }
  return true;
}

function keyExtractSemanticNeeds(text) {
  const rawText = String(text == null ? "" : text).trim();
  const normalizedText = keyNormalizeSemanticNeedsText(rawText);
  const signals = [];
  const seen = new Set();

  if (!normalizedText) {
    return {
      version: KEY_SEMANTIC_NEEDS_VERSION,
      matched: false,
      signals: [],
      byType: {},
      text: rawText
    };
  }

  for (const group of KEY_SEMANTIC_NEEDS_PATTERNS) {
    let groupMatched = false;
    for (const pattern of group.patterns) {
      const flags = pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g";
      const matcher = new RegExp(pattern.source, flags);
      let match;
      while ((match = matcher.exec(normalizedText)) !== null) {
        if (group.skipNegated && keySemanticNeedIsNegated(normalizedText, match.index)) {
          continue;
        }
        const evidence = match[0].trim();
        const key = group.type + "::" + evidence;
        if (!seen.has(key)) {
          seen.add(key);
          signals.push({ type: group.type, evidence });
        }
        groupMatched = true;
        if (!group.allowMultiple) break;
        if (match[0].length === 0) matcher.lastIndex++;
      }
      if (groupMatched && !group.allowMultiple) break;
    }
  }

  const byType = {};
  for (const signal of signals) {
    if (!byType[signal.type]) byType[signal.type] = [];
    byType[signal.type].push(signal.evidence);
  }

  return {
    version: KEY_SEMANTIC_NEEDS_VERSION,
    matched: signals.length > 0,
    signals,
    byType,
    text: rawText
  };
}

const KEYSemanticNeeds = Object.freeze({
  version: KEY_SEMANTIC_NEEDS_VERSION,
  types: KEY_SEMANTIC_NEEDS_TYPES,
  normalize: keyNormalizeSemanticNeedsText,
  extract: keyExtractSemanticNeeds
});

if (typeof window !== "undefined") {
  window.KEYSemanticNeedsV453 = KEYSemanticNeeds;
}
