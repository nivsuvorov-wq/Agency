import {
  getObjectCapabilityV2,
  listObjectCapabilitiesV2
} from './object-capability-registry-v2.mjs';

const clone = value => value == null ? value : structuredClone(value);

function projectQuery(query) {
  const output = { status: query.status };
  for (const key of [
    'kind', 'metadataStatus', 'fields', 'params', 'filterModes',
    'flatFilterOperators', 'operators', 'nestedFilterGroups',
    'extensions', 'limits', 'fixedSort'
  ]) {
    if (Object.hasOwn(query, key)) output[key] = clone(query[key]);
  }
  return output;
}

function projectSavedViews(savedViews) {
  const output = { status: savedViews.status };
  if (savedViews.status === 'current') {
    for (const key of ['views', 'fields', 'filterModes', 'nestedFilterGroups', 'extensions', 'limits']) {
      if (Object.hasOwn(savedViews, key)) output[key] = clone(savedViews[key]);
    }
  }
  return output;
}

function projectRecordPage(recordPage) {
  return { status: recordPage.status };
}

function projectCommands(commands) {
  return {
    status: commands.status,
    metadataStatus: commands.metadataStatus
  };
}

function projectDefinition(definition) {
  const source = definition.capabilities;
  return {
    objectKey: definition.objectKey,
    domain: definition.domain,
    capabilities: {
      list: source.list,
      detail: source.detail,
      create: source.create,
      update: source.update,
      search: source.search,
      query: projectQuery(source.query),
      savedViews: projectSavedViews(source.savedViews),
      recordPage: projectRecordPage(source.recordPage),
      commands: projectCommands(source.commands)
    }
  };
}

/**
 * Return client-safe capability metadata. This projection intentionally omits
 * adapter identities and all authorization, role, and record-scope information.
 * It describes UI affordances only; server-side authorization remains mandatory.
 */
export function getClientObjectCapabilityMetadataV2(objectKey) {
  const definition = getObjectCapabilityV2(objectKey);
  return definition ? projectDefinition(definition) : null;
}

export function listClientObjectCapabilityMetadataV2() {
  return listObjectCapabilitiesV2().map(projectDefinition);
}
