// === KEY V45.1: SEMANTIC OBJECT LINK ===
// Узкая задача: определить конкретный объект из результата разговора.
// На этом этапе не меняем state, objections, needs или stage.

const KEY_SEMANTIC_OBJECT_LINK_VERSION = "45.1";

function keyNormalizeSemanticObjectName(value) {
  return String(value == null ? "" : value)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function keySemanticObjectCandidate(value) {
  if (value == null) return null;

  if (typeof value === "string" || typeof value === "number") {
    const name = String(value).trim();
    return name ? { id: null, name, source: value } : null;
  }

  if (typeof value === "object") {
    const id = value.id ?? value.objectId ?? value.key ?? null;
    const name = value.name ?? value.title ?? value.objectName ?? value.label ?? "";
    const normalizedName = String(name).trim();
    return normalizedName ? { id, name: normalizedName, source: value } : null;
  }

  return null;
}

function keyExtractSemanticObject(text, client = {}) {
  const rawText = String(text == null ? "" : text).trim();
  const normalizedText = keyNormalizeSemanticObjectName(rawText);
  const objects = Array.isArray(client?.objects) ? client.objects : [];

  const candidates = objects.map(keySemanticObjectCandidate).filter(Boolean);

  if (!normalizedText || !candidates.length) {
    return { matched: false, object: null, candidates: [] };
  }

  const ranked = candidates
    .map((candidate, index) => {
      const normalizedName = keyNormalizeSemanticObjectName(candidate.name);
      return {
        ...candidate,
        normalizedName,
        position: normalizedName ? normalizedText.indexOf(normalizedName) : -1,
        length: normalizedName.length,
        index
      };
    })
    .filter(candidate => candidate.normalizedName && candidate.position !== -1)
    .sort((a, b) =>
      b.length - a.length ||
      a.position - b.position ||
      a.index - b.index
    );

  if (!ranked.length) {
    return { matched: false, object: null, candidates: [] };
  }

  const winner = ranked[0];

  return {
    matched: true,
    object: { id: winner.id, name: winner.name },
    candidates: ranked.map(item => ({ id: item.id, name: item.name }))
  };
}

function keySemanticObjectLinkResult({ text, client = {} } = {}) {
  const extraction = keyExtractSemanticObject(text, client);

  return {
    version: KEY_SEMANTIC_OBJECT_LINK_VERSION,
    success: extraction.matched,
    objectLinked: extraction.matched,
    object: extraction.object,
    candidates: extraction.candidates,
    text: String(text == null ? "" : text)
  };
}

const KEYSemanticObjectLink = {
  version: KEY_SEMANTIC_OBJECT_LINK_VERSION,
  normalize: keyNormalizeSemanticObjectName,
  extract: keyExtractSemanticObject,
  link: keySemanticObjectLinkResult
};

if (typeof window !== "undefined") {
  window.KEYSemanticObjectLinkV451 = KEYSemanticObjectLink;
}

