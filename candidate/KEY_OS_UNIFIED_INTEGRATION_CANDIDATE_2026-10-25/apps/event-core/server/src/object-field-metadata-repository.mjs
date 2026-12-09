const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { status: 403 });

function validateManager(principal) {
  if (!principal || principal.active !== true || principal.role !== 'manager' || !UUID.test(principal.userId || '')) {
    throw denied();
  }
}

function mapField(row) {
  return {
    id: row.id,
    key: row.field_key,
    columnName: row.column_name,
    label: row.label,
    description: row.description,
    type: row.field_type,
    nullable: row.is_nullable,
    defaultValue: row.default_value,
    options: row.options,
    settings: row.settings,
    system: row.is_system,
    active: row.is_active,
    uiEditable: row.is_ui_editable,
    position: row.position
  };
}

function mapObject(row) {
  return {
    id: row.id,
    key: row.object_key,
    tableName: row.table_name,
    labelSingular: row.label_singular,
    labelPlural: row.label_plural,
    description: row.description,
    icon: row.icon,
    system: row.is_system,
    active: row.is_active,
    searchable: row.is_searchable,
    fields: Array.isArray(row.fields) ? row.fields.map(mapField) : []
  };
}

export function createObjectFieldMetadataRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');

  return Object.freeze({
    async listObjects(principal) {
      validateManager(principal);
      const result = await pool.query(
        `SELECT o.id, o.object_key, o.table_name, o.label_singular, o.label_plural,
                o.description, o.icon, o.is_system, o.is_active, o.is_searchable,
                COALESCE(
                  jsonb_agg(to_jsonb(f) ORDER BY f.position, f.field_key)
                    FILTER (WHERE f.id IS NOT NULL),
                  '[]'::jsonb
                ) AS fields
         FROM key_object_metadata AS o
         LEFT JOIN key_field_metadata AS f
           ON f.object_metadata_id = o.id AND f.is_active = true
         WHERE o.is_active = true
         GROUP BY o.id
         ORDER BY o.label_plural, o.object_key`
      );
      return result.rows.map(mapObject);
    },

    async getObject(principal, objectKey) {
      validateManager(principal);
      if (typeof objectKey !== 'string' || !/^[a-z][a-z0-9_]{1,62}$/.test(objectKey)) {
        throw Object.assign(new Error('invalid_object_key'), { status: 400 });
      }
      const result = await pool.query(
        `SELECT o.id, o.object_key, o.table_name, o.label_singular, o.label_plural,
                o.description, o.icon, o.is_system, o.is_active, o.is_searchable,
                COALESCE(
                  jsonb_agg(to_jsonb(f) ORDER BY f.position, f.field_key)
                    FILTER (WHERE f.id IS NOT NULL),
                  '[]'::jsonb
                ) AS fields
         FROM key_object_metadata AS o
         LEFT JOIN key_field_metadata AS f
           ON f.object_metadata_id = o.id AND f.is_active = true
         WHERE o.object_key = $1 AND o.is_active = true
         GROUP BY o.id
         LIMIT 1`,
        [objectKey]
      );
      return result.rows[0] ? mapObject(result.rows[0]) : null;
    }
  });
}
