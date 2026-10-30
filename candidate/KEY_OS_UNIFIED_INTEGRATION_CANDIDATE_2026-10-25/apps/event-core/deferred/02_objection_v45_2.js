// === KEY V45.2: SEMANTIC OBJECTION EXTRACTION ===
// Узкая задача: распознать возражение клиента и его тип.
// На этом этапе НЕ меняем state, stage, nextAction или Event Core.

const KEY_SEMANTIC_OBJECTION_VERSION = "45.2";

const KEY_SEMANTIC_OBJECTION_TYPES = Object.freeze({
  PRICE: "PRICE",
  LOCATION: "LOCATION",
  LAYOUT: "LAYOUT",
  TIMING: "TIMING",
  DOCUMENTS: "DOCUMENTS",
  OBJECT: "OBJECT",
  GENERAL: "GENERAL"
});

const KEY_SEMANTIC_OBJECTION_PATTERNS = Object.freeze([
  {
    type: KEY_SEMANTIC_OBJECTION_TYPES.PRICE,
    patterns: [/слишком дорог/i, /дорого/i, /цена.*высок/i, /дороже.*чем/i, /не укладыва/i, /не тяну/i, /дороговат/i]
  },
  {
    type: KEY_SEMANTIC_OBJECTION_TYPES.LOCATION,
    patterns: [/не нравится.*район/i, /не подходит.*район/i, /не устраивает.*район/i, /далеко/i, /локац/i, /транспорт/i, /инфраструктур/i, /школ/i, /садик/i]
  },
  {
    type: KEY_SEMANTIC_OBJECTION_TYPES.LAYOUT,
    patterns: [/планировк/i, /не нравится.*план/i, /маленьк.*комнат/i, /маленьк.*кухн/i, /неудобн.*план/i, /не подходит.*план/i, /нет.*гардероб/i]
  },
  {
    type: KEY_SEMANTIC_OBJECTION_TYPES.TIMING,
    patterns: [/поздн.*срок/i, /долго ждать/i, /не готов/i, /не подходит.*срок/i, /срок.*не подходит/i, /хочет.*раньше/i, /нужно.*раньше/i, /долго/i]
  },
  {
    type: KEY_SEMANTIC_OBJECTION_TYPES.DOCUMENTS,
    patterns: [/документ/i, /юридическ/i, /ипотек/i, /не одобр/i, /не нравится.*договор/i, /договор.*не устраива/i, /условия.*договора/i]
  },
  {
    type: KEY_SEMANTIC_OBJECTION_TYPES.OBJECT,
    patterns: [/не нравится.*объект/i, /не подходит.*объект/i, /сам объект/i, /не устраива.*дом/i, /не устраива.*жк/i, /не нравится.*жк/i, /не подходит.*жк/i]
  },
  {
    type: KEY_SEMANTIC_OBJECTION_TYPES.GENERAL,
    patterns: [/не подходит/i, /не устраива/i, /сомнева/i, /есть сомнени/i, /не уверен/i, /не уверена/i, /пока не готов/i, /не хочу/i]
  }
]);

function keyNormalizeSemanticObjectionText(value) {
  const text = String(value == null ? "" : value).trim().toLowerCase().replace(/\s+/g, " ");
  return typeof keyNormalizeVoiceActivityText === "function"
    ? keyNormalizeVoiceActivityText(text)
    : text;
}

function keyExtractSemanticObjection(text) {
  const rawText = String(text == null ? "" : text).trim();
  const normalizedText = keyNormalizeSemanticObjectionText(rawText);

  if (!normalizedText) {
    return {
      version: KEY_SEMANTIC_OBJECTION_VERSION,
      matched: false,
      type: null,
      evidence: null,
      text: rawText
    };
  }

  for (const group of KEY_SEMANTIC_OBJECTION_PATTERNS) {
    for (const pattern of group.patterns) {
      const match = normalizedText.match(pattern);
      if (match) {
        return {
          version: KEY_SEMANTIC_OBJECTION_VERSION,
          matched: true,
          type: group.type,
          evidence: match[0],
          text: rawText
        };
      }
    }
  }

  return {
    version: KEY_SEMANTIC_OBJECTION_VERSION,
    matched: false,
    type: null,
    evidence: null,
    text: rawText
  };
}

const KEYSemanticObjection = Object.freeze({
  version: KEY_SEMANTIC_OBJECTION_VERSION,
  types: KEY_SEMANTIC_OBJECTION_TYPES,
  extract: keyExtractSemanticObjection
});

if (typeof window !== "undefined") {
  window.KEYSemanticObjectionV452 = KEYSemanticObjection;
}

