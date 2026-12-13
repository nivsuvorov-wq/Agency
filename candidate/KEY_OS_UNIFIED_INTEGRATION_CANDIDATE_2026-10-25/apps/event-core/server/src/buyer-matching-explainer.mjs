const normalize = value => String(value ?? '')
  .normalize('NFKC')
  .trim()
  .toLocaleLowerCase('ru-RU')
  .replace(/[ё]/g, 'е')
  .replace(/\s+/g, ' ');

const hasRange = (min, max) => min != null || max != null;
const inRange = (value, min, max) =>
  value != null && (min == null || value >= Number(min)) && (max == null || value <= Number(max));

function criterion({ key, label, status, buyerValue, propertyValue, reasonCode, explanation, importance = 'preferred' }) {
  return { key, label, status, importance, buyerValue, propertyValue, reasonCode, explanation };
}

export function explainBuyerPropertyMatch(requirement, property) {
  const criteria = [];
  const addRange = (key, label, min, max, rawValue, unit) => {
    if (!hasRange(min, max)) return;
    if (rawValue == null || !Number.isFinite(Number(rawValue))) {
      criteria.push(criterion({
        key, label, status: 'unknown', buyerValue: { min, max }, propertyValue: rawValue ?? null,
        reasonCode: 'inventory_value_missing', explanation: 'В карточке объекта нет значения для проверки.'
      }));
      return;
    }
    const matched = inRange(Number(rawValue), min, max);
    criteria.push(criterion({
      key, label, status: matched ? 'match' : 'mismatch', buyerValue: { min, max },
      propertyValue: Number(rawValue), reasonCode: matched ? 'within_requested_range' : 'outside_requested_range',
      explanation: matched
        ? 'Значение объекта находится в заданном диапазоне.'
        : 'Значение объекта выходит за заданный диапазон.'
    }));
  };

  if (normalize(requirement.city)) {
    if (!normalize(property.city)) criteria.push(criterion({
      key: 'city', label: 'Город', status: 'unknown', buyerValue: requirement.city, propertyValue: property.city ?? null,
      reasonCode: 'inventory_city_missing', explanation: 'Город объекта не заполнен.'
    }));
    else {
      const matched = normalize(requirement.city) === normalize(property.city);
      criteria.push(criterion({
        key: 'city', label: 'Город', status: matched ? 'match' : 'mismatch', buyerValue: requirement.city,
        propertyValue: property.city, reasonCode: matched ? 'city_equal' : 'city_differs',
        explanation: matched ? 'Город совпадает.' : 'Город объекта отличается от запроса.'
      }));
    }
  }

  const districts = Array.isArray(requirement.districts) ? requirement.districts.filter(value => normalize(value)) : [];
  if (districts.length) {
    const address = normalize(property.address);
    if (!address) criteria.push(criterion({
      key: 'districts', label: 'Район', status: 'unknown', buyerValue: districts, propertyValue: property.address ?? null,
      reasonCode: 'inventory_address_missing', explanation: 'Адрес объекта не заполнен; район проверить нельзя.'
    }));
    else {
      const matchedDistricts = districts.filter(value => address.includes(normalize(value)));
      const matched = matchedDistricts.length > 0;
      criteria.push(criterion({
        key: 'districts', label: 'Район', status: matched ? 'match' : 'mismatch', buyerValue: districts,
        propertyValue: property.address, reasonCode: matched ? 'district_text_found' : 'district_text_not_found',
        explanation: matched ? 'В адресе найдено совпадение с одним из указанных районов.' : 'В адресе не найдено текстового совпадения с указанными районами.'
      }));
    }
  }

  if (hasRange(requirement.budget_min, requirement.budget_max)) {
    if (property.price == null || property.currency !== 'RUB') criteria.push(criterion({
      key: 'budget', label: 'Бюджет', status: 'unknown',
      buyerValue: { min: requirement.budget_min, max: requirement.budget_max, currency: 'RUB' },
      propertyValue: property.price == null ? null : { amount: property.price, currency: property.currency },
      reasonCode: property.price == null ? 'inventory_price_missing' : 'unsupported_currency',
      explanation: property.price == null ? 'Цена объекта не заполнена.' : 'Валюта объекта не RUB; сопоставление без конвертации не выполняется.'
    }));
    else {
      const matched = inRange(Number(property.price), requirement.budget_min, requirement.budget_max);
      criteria.push(criterion({
        key: 'budget', label: 'Бюджет', status: matched ? 'match' : 'mismatch',
        buyerValue: { min: requirement.budget_min, max: requirement.budget_max, currency: 'RUB' },
        propertyValue: { amount: Number(property.price), currency: property.currency },
        reasonCode: matched ? 'price_within_budget' : 'price_outside_budget',
        explanation: matched ? 'Цена находится в заданном бюджете.' : 'Цена выходит за заданный бюджет.'
      }));
    }
  }

  addRange('rooms', 'Комнаты', requirement.rooms_min, requirement.rooms_max, property.rooms, 'rooms');
  addRange('area', 'Площадь', requirement.area_min_sqm, requirement.area_max_sqm, property.area_sqm, 'sqm');

  if (requirement.property_type) criteria.push(criterion({
    key: 'propertyType', label: 'Тип недвижимости', status: 'unsupported', buyerValue: requirement.property_type,
    propertyValue: null, reasonCode: 'catalog_property_type_unavailable',
    explanation: 'В каталоге пока нет атрибута типа недвижимости для проверки.'
  }));
  if (Array.isArray(requirement.payment_methods) && requirement.payment_methods.length) criteria.push(criterion({
    key: 'paymentMethods', label: 'Способ оплаты', status: 'unsupported', buyerValue: requirement.payment_methods,
    propertyValue: null, reasonCode: 'catalog_payment_terms_unavailable',
    explanation: 'Условия оплаты объекта не структурированы в каталоге.'
  }));
  if (requirement.mortgage_preferred != null) criteria.push(criterion({
    key: 'mortgagePreferred', label: 'Ипотека', status: 'unsupported', buyerValue: requirement.mortgage_preferred,
    propertyValue: null, reasonCode: 'catalog_mortgage_data_unavailable',
    explanation: 'Данные об ипотечных программах объекта отсутствуют; одобрение банка не оценивается.'
  }));
  if (requirement.desired_move_in) criteria.push(criterion({
    key: 'desiredMoveIn', label: 'Срок переезда', status: 'unsupported', buyerValue: requirement.desired_move_in,
    propertyValue: null, reasonCode: 'catalog_availability_date_unavailable',
    explanation: 'Дата готовности/передачи объекта не структурирована в каталоге.'
  }));

  const matchedCount = criteria.filter(item => item.status === 'match').length;
  const mismatchedCount = criteria.filter(item => item.status === 'mismatch').length;
  const unknownCount = criteria.filter(item => item.status === 'unknown').length;
  const unsupportedCount = criteria.filter(item => item.status === 'unsupported').length;
  const evaluatedCount = matchedCount + mismatchedCount;
  const score = evaluatedCount ? Math.round(100 * matchedCount / evaluatedCount) : null;
  const coveragePercent = criteria.length ? Math.round(100 * evaluatedCount / criteria.length) : 0;
  return {
    criteria, matchedCount, mismatchedCount, unknownCount, unsupportedCount,
    evaluatedCount, coveragePercent, score, scoreVersion: 'buyer-fit-v1',
    dataQualityWarnings: criteria.filter(item => item.status === 'unknown').map(item => ({
      criterion: item.key, reasonCode: item.reasonCode, message: item.explanation
    }))
  };
}
