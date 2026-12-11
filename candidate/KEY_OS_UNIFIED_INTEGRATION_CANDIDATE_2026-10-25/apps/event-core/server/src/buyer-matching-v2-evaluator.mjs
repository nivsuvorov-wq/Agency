const normalize = value => String(value ?? '')
  .normalize('NFKC')
  .trim()
  .toLocaleLowerCase('ru-RU')
  .replace(/[ё]/g, 'е')
  .replace(/\s+/g, ' ');

const IMPORTANCE = new Set(['required', 'preferred', 'informational']);
const DISPOSITION_ORDER = Object.freeze({ qualified: 0, needs_review: 1, near_match: 2 });

function importanceFor(policy, key, fallback = 'preferred') {
  const value = policy && typeof policy === 'object' && !Array.isArray(policy) ? policy[key] : null;
  return IMPORTANCE.has(value) ? value : fallback;
}

const EVIDENCE_FIELDS = Object.freeze({ city: 'city', districts: 'address', budget: 'price', rooms: 'rooms', area: 'area_sqm' });

function result({ key, label, importance, status, buyerValue = null, propertyValue = null, reasonCode, explanation, evidenceQuality = 'catalogue' }) {
  return { key, label, importance, status, buyerValue, propertyValue, reasonCode, explanation, evidence: { entity: 'property', field: EVIDENCE_FIELDS[key] || null, observedAt: null, quality: evidenceQuality } };
}

function rangeCriterion({ key, label, min, max, value, importance, unit = null }) {
  if (min == null && max == null) return null;
  const buyerValue = { min, max, ...(unit ? { unit } : {}) };
  if (value == null || !Number.isFinite(Number(value))) {
    return result({ key, label, importance, status: 'unknown', buyerValue, reasonCode: 'inventory_value_missing', explanation: 'В каталоге нет значения для проверки этого критерия.' });
  }
  const numeric = Number(value);
  const matches = (min == null || numeric >= Number(min)) && (max == null || numeric <= Number(max));
  return result({
    key, label, importance, status: matches ? 'match' : 'mismatch', buyerValue, propertyValue: numeric,
    reasonCode: matches ? 'within_requested_range' : 'outside_requested_range',
    explanation: matches ? 'Значение объекта находится в заданном диапазоне.' : 'Значение объекта выходит за заданный диапазон.'
  });
}

function addUnsupported(criteria, { key, label, buyerValue, importance = 'informational', reasonCode, explanation }) {
  criteria.push(result({ key, label, importance, status: 'unsupported', buyerValue, propertyValue: null, reasonCode, explanation, evidenceQuality: 'not_available' }));
}

export function evaluateBuyerPropertyMatchV2(requirement = {}, property = {}) {
  const policy = requirement.criterion_importance || requirement.criterionImportance || {};
  const criteria = [];
  const add = item => { if (item) criteria.push(item); };

  if (normalize(requirement.city)) {
    const importance = importanceFor(policy, 'city');
    if (!normalize(property.city)) criteria.push(result({
      key: 'city', label: 'Город', importance, status: 'unknown', buyerValue: requirement.city, propertyValue: property.city ?? null,
      reasonCode: 'inventory_city_missing', explanation: 'Город объекта не заполнен.'
    }));
    else {
      const matched = normalize(requirement.city) === normalize(property.city);
      criteria.push(result({
        key: 'city', label: 'Город', importance, status: matched ? 'match' : 'mismatch', buyerValue: requirement.city,
        propertyValue: property.city, reasonCode: matched ? 'city_equal' : 'city_differs',
        explanation: matched ? 'Город совпадает.' : 'Город объекта отличается от запроса.'
      }));
    }
  }

  const districts = Array.isArray(requirement.districts) ? requirement.districts.filter(value => normalize(value)) : [];
  if (districts.length) {
    const address = normalize(property.address);
    const hint = address && districts.some(value => address.includes(normalize(value)));
    criteria.push(result({
      key: 'districts', label: 'Район', importance: importanceFor(policy, 'districts', 'informational'),
      status: 'unknown', buyerValue: districts, propertyValue: property.address || null,
      reasonCode: hint ? 'district_text_hint_found' : address ? 'district_identity_unavailable' : 'inventory_address_missing',
      explanation: hint
        ? 'В адресе найдено текстовое упоминание района, но принадлежность к району не подтверждена структурированными данными.'
        : address ? 'В каталоге нет структурированного идентификатора района; текст адреса не используется как подтверждение.' : 'Адрес объекта не заполнен.',
      evidenceQuality: hint ? 'text_hint' : 'not_available'
    }));
  }

  const budget = rangeCriterion({
    key: 'budget', label: 'Бюджет', min: requirement.budget_min, max: requirement.budget_max,
    value: property.currency === 'RUB' ? property.price : null,
    importance: importanceFor(policy, 'budget'), unit: 'RUB'
  });
  if (budget && property.price != null && property.currency !== 'RUB') {
    budget.reasonCode = 'unsupported_currency';
    budget.explanation = 'Валюта объекта отличается от RUB; конвертация не выполняется.';
    budget.propertyValue = { amount: property.price, currency: property.currency };
    budget.status = 'unknown';
    budget.evidence.quality = 'not_comparable';
  }
  add(budget);
  add(rangeCriterion({ key: 'rooms', label: 'Комнаты', min: requirement.rooms_min, max: requirement.rooms_max, value: property.rooms, importance: importanceFor(policy, 'rooms') }));
  add(rangeCriterion({ key: 'area', label: 'Площадь', min: requirement.area_min_sqm, max: requirement.area_max_sqm, value: property.area_sqm, importance: importanceFor(policy, 'area'), unit: 'sqm' }));

  const propertyTypeExplicit = requirement.property_type_explicit === true || requirement.propertyTypeExplicit === true;
  if (propertyTypeExplicit && requirement.property_type) {
    addUnsupported(criteria, {
      key: 'propertyType', label: 'Тип недвижимости', buyerValue: requirement.property_type,
      importance: importanceFor(policy, 'propertyType', 'informational'),
      reasonCode: 'catalog_property_type_unavailable',
      explanation: 'Тип объекта не структурирован в каталоге; выбранное требование нельзя подтвердить.'
    });
  }
  if (Array.isArray(requirement.payment_methods) && requirement.payment_methods.length) {
    addUnsupported(criteria, {
      key: 'paymentMethods', label: 'Способ оплаты', buyerValue: requirement.payment_methods,
      importance: importanceFor(policy, 'paymentMethods', 'informational'),
      reasonCode: 'catalog_payment_terms_unavailable',
      explanation: 'Условия оплаты объекта не структурированы в каталоге.'
    });
  }
  if (requirement.mortgage_preferred != null) {
    addUnsupported(criteria, {
      key: 'mortgagePreferred', label: 'Ипотека', buyerValue: requirement.mortgage_preferred,
      importance: importanceFor(policy, 'mortgagePreferred', 'informational'),
      reasonCode: 'catalog_mortgage_data_unavailable',
      explanation: 'Данные об ипотечных программах объекта отсутствуют; одобрение банка не оценивается.'
    });
  }
  if (requirement.desired_move_in) {
    addUnsupported(criteria, {
      key: 'desiredMoveIn', label: 'Срок переезда', buyerValue: requirement.desired_move_in,
      importance: importanceFor(policy, 'desiredMoveIn', 'informational'),
      reasonCode: 'catalog_availability_date_unavailable',
      explanation: 'Дата готовности/передачи объекта не структурирована в каталоге.'
    });
  }

  const count = status => criteria.filter(item => item.status === status).length;
  const matchedCount = count('match');
  const mismatchedCount = count('mismatch');
  const unknownCount = count('unknown');
  const unsupportedCount = count('unsupported');
  const applicableCount = criteria.length;
  const evaluatedCount = matchedCount + mismatchedCount;
  const required = criteria.filter(item => item.importance === 'required');
  const requiredMismatch = required.some(item => item.status === 'mismatch');
  const requiredUnknown = required.some(item => item.status === 'unknown' || item.status === 'unsupported');
  const requiredCriteriaPassed = required.length ? (!requiredMismatch && !requiredUnknown) : null;

  const preferredEvaluated = criteria.filter(item => item.importance === 'preferred' && (item.status === 'match' || item.status === 'mismatch'));
  const preferenceScore = preferredEvaluated.length
    ? Math.round(100 * preferredEvaluated.filter(item => item.status === 'match').length / preferredEvaluated.length)
    : null;
  const coveragePercent = applicableCount ? Math.round(100 * evaluatedCount / applicableCount) : 0;
  const dataConfidence = evaluatedCount === 0 ? 'insufficient'
    : coveragePercent >= 80 ? 'high'
      : coveragePercent >= 50 ? 'medium' : 'low';

  let disposition = 'qualified';
  if (!criteria.length || evaluatedCount === 0) disposition = 'needs_review';
  else if (requiredMismatch) disposition = 'near_match';
  else if (requiredUnknown) disposition = 'needs_review';

  return {
    contractVersion: 'buyer-matching-v2',
    scoreVersion: 'buyer-fit-v2',
    criteria,
    disposition,
    requiredCriteriaPassed,
    matchedCount,
    mismatchedCount,
    unknownCount,
    unsupportedCount,
    notApplicableCount: 0,
    evaluatedCount,
    applicableCount,
    coveragePercent,
    preferenceScore,
    dataConfidence,
    dataConfidenceBasis: 'coverage_only_no_inventory_freshness_metadata',
    dataQualityWarnings: criteria.filter(item => item.status === 'unknown' || item.status === 'unsupported').map(item => ({
      criterion: item.key, reasonCode: item.reasonCode, message: item.explanation
    }))
  };
}

export function compareBuyerMatchingV2(a, b) {
  const left = a.matchingV2 || a.evaluation || a;
  const right = b.matchingV2 || b.evaluation || b;
  const disposition = (DISPOSITION_ORDER[left.disposition] ?? 99) - (DISPOSITION_ORDER[right.disposition] ?? 99);
  if (disposition) return disposition;
  const required = Number(right.requiredCriteriaPassed === true) - Number(left.requiredCriteriaPassed === true);
  if (required) return required;
  const score = (right.preferenceScore ?? -1) - (left.preferenceScore ?? -1);
  if (score) return score;
  const coverage = (right.coveragePercent ?? 0) - (left.coveragePercent ?? 0);
  if (coverage) return coverage;
  const confidence = ({ high: 0, medium: 1, low: 2, insufficient: 3 }[left.dataConfidence] ?? 4)
    - ({ high: 0, medium: 1, low: 2, insufficient: 3 }[right.dataConfidence] ?? 4);
  if (confidence) return confidence;
  const price = (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER);
  if (price) return price;
  const updated = new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
  if (updated) return updated;
  return String(a.id || '').localeCompare(String(b.id || ''));
}
