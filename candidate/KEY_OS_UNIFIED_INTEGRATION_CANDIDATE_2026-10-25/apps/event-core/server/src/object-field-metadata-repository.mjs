const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KEY = /^[a-z][a-z0-9_]{1,62}$/;
const PRIMARY_KEYS = Object.freeze({ contacts: 'id', leads: 'lead_id', tasks: 'id', interactions: 'id', deals: 'id' });
const FIELD_TYPES = new Set(['text','long_text','email','phone','number','currency','boolean','date','datetime','select','multi_select','url','json']);
const denied = () => Object.assign(new Error('forbidden'), { status: 403 });
const invalid = (code = 'invalid_field') => Object.assign(new Error(code), { status: 422 });

function validateActive(principal) {
  if (!principal || principal.active !== true || !['agent','manager'].includes(principal.role) || !UUID.test(principal.userId || '')) throw denied();
}
function validateManager(principal) {
  validateActive(principal);
  if (principal.role !== 'manager') throw denied();
}
function mapField(row, { includeSettings = true } = {}) {
  const field = { id: row.id, key: row.field_key, columnName: row.column_name, label: row.label,
    description: row.description, type: row.field_type, nullable: row.is_nullable,
    defaultValue: row.default_value, options: row.options,
    system: row.is_system, active: row.is_active, uiEditable: row.is_ui_editable, position: row.position };
  if (includeSettings) field.settings = row.settings;
  return field;
}
function mapObject(row, { role = 'manager', includeSettings = true } = {}) {
  const fields = Array.isArray(row.fields) ? row.fields.filter(field => {
    const visibilityKey = role === 'agent' ? 'agentVisible' : 'managerVisible';
    return field.settings?.[visibilityKey] !== false;
  }).map(field => mapField(field, { includeSettings })) : [];
  return { id: row.id, key: row.object_key, tableName: row.table_name, labelSingular: row.label_singular,
    labelPlural: row.label_plural, description: row.description, icon: row.icon, system: row.is_system,
    active: row.is_active, searchable: row.is_searchable, fields };
}
function validateFieldValue(field, value) {
  if (value === null) { if (!field.is_nullable) throw invalid('field_value_required'); return null; }
  const type = field.field_type;
  const isString = typeof value === 'string';
  if (['text','long_text','email','phone','date','datetime','url','select'].includes(type) && !isString) throw invalid('invalid_field_value');
  if (type === 'number' || type === 'currency') if (typeof value !== 'number' || !Number.isFinite(value)) throw invalid('invalid_field_value');
  if (type === 'boolean' && typeof value !== 'boolean') throw invalid('invalid_field_value');
  if (type === 'multi_select' && (!Array.isArray(value) || value.some(item => typeof item !== 'string'))) throw invalid('invalid_field_value');
  if (type === 'json' && (typeof value !== 'object' || value === null)) throw invalid('invalid_field_value');
  if (isString && value.length > (type === 'long_text' ? 10000 : 2000)) throw invalid('field_value_too_long');
  if (type === 'select' && !field.options.some(option => option.value === value)) throw invalid('invalid_field_option');
  if (type === 'multi_select' && value.some(item => !field.options.some(option => option.value === item))) throw invalid('invalid_field_option');
  return value;
}

export function createObjectFieldMetadataRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async listObjects(principal) {
      validateActive(principal);
      const result = await pool.query(`SELECT o.id, o.object_key, o.table_name, o.label_singular, o.label_plural,
        o.description, o.icon, o.is_system, o.is_active, o.is_searchable,
        COALESCE(jsonb_agg(to_jsonb(f) ORDER BY f.position, f.field_key) FILTER (WHERE f.id IS NOT NULL),'[]'::jsonb) AS fields
        FROM key_object_metadata o LEFT JOIN key_field_metadata f
        ON f.object_metadata_id=o.id AND f.is_active=true
        WHERE o.is_active=true GROUP BY o.id ORDER BY o.label_plural,o.object_key`);
      return result.rows.map(row => mapObject(row, { role: principal.role, includeSettings: false }));
    },
    async getObject(principal, objectKey) {
      validateManager(principal);
      if (typeof objectKey !== 'string' || !KEY.test(objectKey)) throw Object.assign(new Error('invalid_object_key'), { status: 400 });
      const result = await pool.query(`SELECT o.id,o.object_key,o.table_name,o.label_singular,o.label_plural,o.description,o.icon,
        o.is_system,o.is_active,o.is_searchable,
        COALESCE(jsonb_agg(to_jsonb(f) ORDER BY f.position,f.field_key) FILTER (WHERE f.id IS NOT NULL),'[]'::jsonb) AS fields
        FROM key_object_metadata o LEFT JOIN key_field_metadata f
        ON f.object_metadata_id=o.id AND f.is_active=true
        WHERE o.object_key=$1 AND o.is_active=true GROUP BY o.id LIMIT 1`, [objectKey]);
      return result.rows[0] ? mapObject(result.rows[0]) : null;
    },
    async createCustomField(principal, objectKey, input) {
      validateManager(principal);
      if (!KEY.test(objectKey || '') || !input || !KEY.test(input.key || '') ||
          typeof input.label !== 'string' || !input.label.trim() || input.label.trim().length > 120 ||
          !FIELD_TYPES.has(input.type) || (input.description != null && typeof input.description !== 'string') ||
          (input.options != null && (!Array.isArray(input.options) || input.options.length > 100))) throw invalid();
      const options = input.options ?? [];
      if (options.some(option => !option || typeof option.value !== 'string' || !option.value.trim() ||
          typeof option.label !== 'string' || !option.label.trim() || option.value.length > 120 || option.label.length > 120) ||
          (['select','multi_select'].includes(input.type) && options.length < 1) ||
          (!['select','multi_select'].includes(input.type) && options.length > 0)) throw invalid('invalid_field_options');
      const object = await pool.query('SELECT id FROM key_object_metadata WHERE object_key=$1 AND is_active=true', [objectKey]);
      if (!object.rows[0]) return null;
      const result = await pool.query(`INSERT INTO key_field_metadata
        (object_metadata_id,field_key,label,description,field_type,is_nullable,options,is_system,is_active,is_ui_editable,position)
        VALUES ($1::uuid,$2,$3,$4,$5,$6,$7::jsonb,false,true,true,
          COALESCE((SELECT max(position)+10 FROM key_field_metadata WHERE object_metadata_id=$1::uuid),10))
        RETURNING *`, [object.rows[0].id,input.key,input.label.trim(),String(input.description || '').trim().slice(0,1000),
          input.type,input.nullable !== false,JSON.stringify(options)]);
      return mapField(result.rows[0]);
    },
    async updateFieldPresentation(principal, objectKey, fieldKey, input) {
      validateManager(principal);
      if (!KEY.test(objectKey || '') || !KEY.test(fieldKey || '') || !input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_field_presentation');
      const allowed = ['position','settings'];
      if (Object.keys(input).some(key => !allowed.includes(key))) throw invalid('invalid_field_presentation');
      const position = input.position;
      const settings = input.settings;
      if (!Number.isInteger(position) || position < 0 || position > 100000) throw invalid('invalid_field_position');
      if (!settings || typeof settings !== 'object' || Array.isArray(settings) ||
          Object.keys(settings).some(key => !['section','required','agentVisible','managerVisible'].includes(key)) ||
          (settings.section != null && (typeof settings.section !== 'string' || settings.section.trim().length > 80)) ||
          (settings.required != null && typeof settings.required !== 'boolean') ||
          (settings.agentVisible != null && typeof settings.agentVisible !== 'boolean') ||
          (settings.managerVisible != null && typeof settings.managerVisible !== 'boolean')) throw invalid('invalid_field_settings');
      const result = await pool.query(`UPDATE key_field_metadata f SET position=$3,settings=$4::jsonb,is_nullable=NOT ($4::jsonb->>'required')::boolean,updated_at=now()
        FROM key_object_metadata o
        WHERE f.object_metadata_id=o.id AND o.object_key=$1 AND o.is_active=true
          AND f.field_key=$2 AND f.is_active=true AND f.is_system=false
        RETURNING f.*`,[objectKey,fieldKey,position,JSON.stringify({
          section: String(settings.section || '').trim().slice(0,80),
          required: settings.required === true,
          agentVisible: settings.agentVisible !== false,
          managerVisible: settings.managerVisible !== false
        })]);
      return result.rows[0] ? mapField(result.rows[0]) : null;
    },
    async getRecordValues(principal, objectKey, recordId) {
      validateActive(principal);
      if (!KEY.test(objectKey || '') || !UUID.test(recordId || '')) throw invalid('invalid_record_reference');
      if (principal.role === 'agent' && objectKey !== 'leads') throw denied();
      const primaryKey = PRIMARY_KEYS[objectKey];
      if (!primaryKey) throw invalid('invalid_object_key');
      const object = await pool.query('SELECT id,table_name FROM key_object_metadata WHERE object_key=$1 AND is_active=true',[objectKey]);
      if (!object.rows[0] || object.rows[0].table_name !== 'key_' + objectKey) return null;
      const access = principal.role === 'agent'
        ? await pool.query(`SELECT 1 FROM key_leads WHERE lead_id=$1::uuid AND responsible_user_id=$2::uuid LIMIT 1`,[recordId,principal.userId])
        : await pool.query(`SELECT 1 FROM "${object.rows[0].table_name}" WHERE "${primaryKey}"=$1::uuid LIMIT 1`,[recordId]);
      if (!access.rows[0]) return null;
      const result = await pool.query(`SELECT f.field_key, f.label, f.field_type, f.options, v.value
        FROM key_object_metadata o
        JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false
        LEFT JOIN key_custom_field_values v ON v.field_metadata_id=f.id AND v.record_id=$2::uuid
          AND v.object_metadata_id=o.id
        WHERE o.object_key=$1 AND o.is_active=true AND ($3::text <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false')\n          AND ($3::text <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false') ORDER BY f.position,f.field_key`, [objectKey,recordId,principal.role]);
      return result.rows.map(row => ({ key: row.field_key,label:row.label,type:row.field_type,options:row.options,value:row.value }));
    },
    async getRecordsValues(principal, objectKey, recordIds) {
      validateActive(principal);
      if (!PRIMARY_KEYS[objectKey] || !Array.isArray(recordIds) || !recordIds.length ||
          recordIds.length > 100 || recordIds.some(id => !UUID.test(id || ''))) throw invalid('invalid_record_references');
      if (principal.role === 'agent' && objectKey !== 'leads') throw denied();
      const object = await pool.query('SELECT id,table_name FROM key_object_metadata WHERE object_key=$1 AND is_active=true',[objectKey]);
      if (!object.rows[0]) return null;
      const tableName = object.rows[0].table_name;
      const primaryKey = PRIMARY_KEYS[objectKey];
      if (tableName !== 'key_' + objectKey) throw new Error('invalid_metadata_record_mapping');
      const visibility = objectKey === 'leads'
        ? "AND ($3::text='manager' OR r.responsible_user_id=$4::uuid)"
        : '';
      const result = await pool.query(`SELECT r."${primaryKey}" AS record_id, f.field_key, f.label, f.field_type, f.options, v.value
        FROM "${tableName}" r
        JOIN key_object_metadata o ON o.id=$1::uuid AND o.is_active=true
        JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false
        LEFT JOIN key_custom_field_values v ON v.field_metadata_id=f.id AND v.object_metadata_id=o.id
          AND v.record_id=r."${primaryKey}"
        WHERE r."${primaryKey}"=ANY($2::uuid[]) ${visibility}
          AND ($5::text <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false')
          AND ($5::text <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false')
        ORDER BY r."${primaryKey}",f.position,f.field_key`,
        objectKey === 'leads' ? [object.rows[0].id,recordIds,principal.role,principal.userId,principal.role] : [object.rows[0].id,recordIds,principal.role,null,principal.role]);
      return result.rows.map(row => ({ recordId: row.record_id,key:row.field_key,label:row.label,
        type:row.field_type,options:row.options,value:row.value }));
    },
    async updateRecordValues(principal, objectKey, recordId, values) {
      validateActive(principal);
      if (principal.role === 'agent' && objectKey !== 'leads') throw denied();
      if (!KEY.test(objectKey || '') || !UUID.test(recordId || '') || !values || typeof values !== 'object' || Array.isArray(values) ||
          Object.keys(values).length > 50) throw invalid('invalid_custom_field_values');
      if (typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');

      const client = await pool.connect();
      let discardClientError = null;
      try {
        await client.query('BEGIN');
        const object = await client.query('SELECT id,table_name FROM key_object_metadata WHERE object_key=$1 AND is_active=true FOR SHARE', [objectKey]);
        if (!object.rows[0]) { await client.query('COMMIT'); return null; }
        const tableName = object.rows[0].table_name;
        const primaryKey = PRIMARY_KEYS[objectKey];
        if (!primaryKey || tableName !== 'key_' + objectKey) throw new Error('invalid_metadata_record_mapping');

        // Keep the current assignment stable until the custom-field write commits.
        // Reassignment updates the same lead row and must wait for this FOR SHARE lock.
        const record = principal.role === 'agent'
          ? await client.query(`SELECT 1 FROM "${tableName}" WHERE "${primaryKey}"=$1::uuid AND responsible_user_id=$2::uuid FOR SHARE`, [recordId,principal.userId])
          : await client.query(`SELECT 1 FROM "${tableName}" WHERE "${primaryKey}"=$1::uuid FOR SHARE`, [recordId]);
        if (!record.rows[0]) { await client.query('COMMIT'); return null; }

        const keys = Object.keys(values);
        const fields = keys.length ? await client.query(`SELECT * FROM key_field_metadata
          WHERE object_metadata_id=$1::uuid AND is_active=true AND is_system=false AND field_key=ANY($2::text[])
            AND ($3::text <> 'agent' OR settings->>'agentVisible' IS DISTINCT FROM 'false')
            AND ($3::text <> 'manager' OR settings->>'managerVisible' IS DISTINCT FROM 'false') FOR SHARE`,
          [object.rows[0].id,keys,principal.role]) : { rows: [] };
        if (fields.rows.length !== keys.length) throw invalid('unknown_custom_field');
        const fieldByKey = new Map(fields.rows.map(field => [field.field_key,field]));
        for (const key of keys) validateFieldValue(fieldByKey.get(key),values[key]);

        for (const key of keys) {
          const field = fieldByKey.get(key);
          const value = validateFieldValue(field,values[key]);
          if (value === null) {
            await client.query('DELETE FROM key_custom_field_values WHERE field_metadata_id=$1::uuid AND record_id=$2::uuid',[field.id,recordId]);
          } else {
            await client.query(`INSERT INTO key_custom_field_values(object_metadata_id,field_metadata_id,record_id,value)
              VALUES($1::uuid,$2::uuid,$3::uuid,$4::jsonb)
              ON CONFLICT(field_metadata_id,record_id) DO UPDATE SET value=EXCLUDED.value,updated_at=now()`,
              [object.rows[0].id,field.id,recordId,JSON.stringify(value)]);
          }
        }
        await client.query('COMMIT');
      } catch(error) {
        try { await client.query('ROLLBACK'); }
        catch(cleanupError) { discardClientError = cleanupError; }
        throw error;
      } finally { client.release(discardClientError); }
      return this.getRecordValues(principal,objectKey,recordId);
    }
  });
}
