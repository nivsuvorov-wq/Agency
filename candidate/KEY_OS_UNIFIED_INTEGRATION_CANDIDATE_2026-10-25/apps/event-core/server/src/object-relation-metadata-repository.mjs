const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KEY = /^[a-z][a-z0-9_]{1,62}$/;
const RELATION_TYPES = new Set(['many_to_one','one_to_many','many_to_many']);
const denied = () => Object.assign(new Error('forbidden'), { status: 403 });
const invalid = code => { const reason = code || 'invalid_relation'; return Object.assign(new Error(reason), { status: 422, code: reason }); };

function validateManager(principal) {
  if (!principal || principal.active !== true || principal.role !== 'manager' || !UUID.test(principal.userId || '')) throw denied();
}
function mapRelation(row) {
  return {
    id: row.id,
    key: row.relation_key,
    sourceObject: row.source_object_key,
    targetObject: row.target_object_key,
    sourceField: row.source_field_key,
    inverseField: row.inverse_field_key,
    type: row.relation_type,
    label: row.label,
    inverseLabel: row.inverse_label,
    active: row.is_active,
    settings: row.settings
  };
}

export function createObjectRelationMetadataRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');

  return Object.freeze({
    async list(principal, objectKey = null) {
      validateManager(principal);
      if (objectKey !== null && !KEY.test(objectKey || '')) throw invalid('invalid_object_key');
      const result = await pool.query(`SELECT r.id,r.relation_key,r.relation_type,r.label,r.inverse_label,r.is_active,r.settings,
        so.object_key AS source_object_key,to2.object_key AS target_object_key,
        sf.field_key AS source_field_key,inf.field_key AS inverse_field_key
        FROM key_relation_metadata r
        JOIN key_object_metadata so ON so.id=r.source_object_metadata_id
        JOIN key_object_metadata to2 ON to2.id=r.target_object_metadata_id
        JOIN key_field_metadata sf ON sf.id=r.source_field_metadata_id
        LEFT JOIN key_field_metadata inf ON inf.id=r.inverse_field_metadata_id
        WHERE r.is_active=true AND ($1::text IS NULL OR so.object_key=$1 OR to2.object_key=$1)
        ORDER BY so.object_key,r.relation_key`, [objectKey]);
      return result.rows.map(mapRelation);
    },

    async create(principal, sourceObjectKey, input) {
      validateManager(principal);
      if (!KEY.test(sourceObjectKey || '') || !input || typeof input !== 'object' || Array.isArray(input) ||
          Object.keys(input).some(key => !['key','label','targetObjectKey','type','inverseKey','inverseLabel'].includes(key)) ||
          !KEY.test(input.key || '') || !KEY.test(input.targetObjectKey || '') ||
          !RELATION_TYPES.has(input.type) || typeof input.label !== 'string' || !input.label.trim() || input.label.trim().length > 120 ||
          (input.inverseKey != null && !KEY.test(input.inverseKey)) ||
          (input.inverseLabel != null && (typeof input.inverseLabel !== 'string' || !input.inverseLabel.trim() || input.inverseLabel.trim().length > 120)) ||
          ((input.inverseKey == null) !== (input.inverseLabel == null)) ||
          (input.type === 'many_to_many' && (!input.inverseKey || !input.inverseLabel?.trim()))) throw invalid('invalid_relation_definition');

      if (typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
      const client = await pool.connect();
      const db = client;
      try {
        if (client) await client.query('BEGIN');
        const objects = await db.query(`SELECT id,object_key FROM key_object_metadata
          WHERE object_key=ANY($1::text[]) AND is_active=true FOR SHARE`,
          [[sourceObjectKey,input.targetObjectKey]]);
        const objectByKey = new Map(objects.rows.map(row => [row.object_key,row.id]));
        const sourceId = objectByKey.get(sourceObjectKey), targetId = objectByKey.get(input.targetObjectKey);
        if (!sourceId || !targetId) { if (client) await client.query('ROLLBACK'); return null; }

        const sourceField = await db.query(`INSERT INTO key_field_metadata
          (object_metadata_id,field_key,label,field_type,is_nullable,options,is_system,is_active,is_ui_editable,position,settings)
          VALUES($1::uuid,$2,$3,'relation',true,'[]'::jsonb,false,true,true,
            COALESCE((SELECT max(position)+10 FROM key_field_metadata WHERE object_metadata_id=$1::uuid),10),
            jsonb_build_object('targetObject', $4::text, 'relationType', $5::text))
          RETURNING id`,[sourceId,input.key,input.label.trim(),input.targetObjectKey,input.type]);

        let inverseFieldId = null;
        if (input.inverseKey) {
          const inverse = await db.query(`INSERT INTO key_field_metadata
            (object_metadata_id,field_key,label,field_type,is_nullable,options,is_system,is_active,is_ui_editable,position,settings)
            VALUES($1::uuid,$2,$3,'relation',true,'[]'::jsonb,false,true,true,
              COALESCE((SELECT max(position)+10 FROM key_field_metadata WHERE object_metadata_id=$1::uuid),10),
              jsonb_build_object('targetObject', $4::text, 'relationType', $5::text))
            RETURNING id`,[targetId,input.inverseKey,input.inverseLabel.trim(),sourceObjectKey,input.type]);
          inverseFieldId = inverse.rows[0].id;
        }

        const inserted = await db.query(`INSERT INTO key_relation_metadata
          (relation_key,source_object_metadata_id,target_object_metadata_id,source_field_metadata_id,
           inverse_field_metadata_id,relation_type,label,inverse_label)
          VALUES($1,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6,$7,$8)
          RETURNING id`,[input.key,sourceId,targetId,sourceField.rows[0].id,inverseFieldId,input.type,
            input.label.trim(),String(input.inverseLabel || '').trim()]);
        const selected = await db.query(`SELECT r.id,r.relation_key,r.relation_type,r.label,r.inverse_label,r.is_active,r.settings,
          so.object_key AS source_object_key,to2.object_key AS target_object_key,
          sf.field_key AS source_field_key,inf.field_key AS inverse_field_key
          FROM key_relation_metadata r JOIN key_object_metadata so ON so.id=r.source_object_metadata_id
          JOIN key_object_metadata to2 ON to2.id=r.target_object_metadata_id
          JOIN key_field_metadata sf ON sf.id=r.source_field_metadata_id
          LEFT JOIN key_field_metadata inf ON inf.id=r.inverse_field_metadata_id WHERE r.id=$1::uuid`,
          [inserted.rows[0].id]);
        if (client) await client.query('COMMIT');
        return mapRelation(selected.rows[0]);
      } catch (error) {
        if (client) await client.query('ROLLBACK');
        if (error?.code === '23505') throw invalid('relation_key_or_field_already_exists');
        throw error;
      } finally {
        client?.release();
      }
    },

    async deactivate(principal, relationId) {
      validateManager(principal);
      if (!UUID.test(relationId || '')) throw invalid('invalid_relation_id');
      if (typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await client.query(`UPDATE key_relation_metadata SET is_active=false,updated_at=now()
          WHERE id=$1::uuid AND is_active=true RETURNING source_field_metadata_id,inverse_field_metadata_id`,[relationId]);
        if (!result.rowCount) { await client.query('COMMIT'); return false; }
        const fieldIds = [result.rows[0].source_field_metadata_id,result.rows[0].inverse_field_metadata_id].filter(Boolean);
        await client.query('UPDATE key_field_metadata SET is_active=false,updated_at=now() WHERE id=ANY($1::uuid[])',[fieldIds]);
        await client.query('COMMIT');
        return true;
      } catch(error) {
        await client.query('ROLLBACK');
        throw error;
      } finally { client.release(); }
    }
  });
}
