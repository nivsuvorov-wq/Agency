const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { status: 403 });
const invalid = code => Object.assign(new Error(code || 'invalid_search_query'), { status: 400 });

function validatePrincipal(principal) {
  if (!principal || principal.active !== true ||
      !['agent', 'manager'].includes(principal.role) ||
      !UUID.test(principal.userId || '')) throw denied();
}
function normalizeQuery(value) {
  if (typeof value !== 'string') throw invalid();
  const query = value.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (query.length < 2 || query.length > 100 || /[\u0000-\u001f\u007f]/.test(query)) throw invalid();
  return query;
}

export function createCrmGlobalSearchRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async search(principal, rawQuery, { limit = 50 } = {}) {
      validatePrincipal(principal);
      const query = normalizeQuery(rawQuery);
      if (!Number.isInteger(limit) || limit < 1 || limit > 60) throw invalid();
      const agent = principal.role === 'agent';
      const result = await pool.query(
        `WITH matches AS (
          SELECT 'lead'::text AS kind, l.lead_id AS id, l.lead_id,
                 COALESCE(NULLIF(c.name,''), NULLIF(c.phone,''), 'Без имени') AS title,
                 concat_ws(' · ', 'Заявка', NULLIF(l.source,''), NULLIF(l.property,''), l.status) AS subtitle,
                 l.received_at AS sort_at
          FROM key_leads l
          JOIN key_contacts c ON c.id=l.contact_id
          WHERE ($2::boolean = false OR l.responsible_user_id=$3::uuid)
            AND position(lower($1) in lower(concat_ws(' ',c.name,c.phone,c.email,l.source,l.channel,l.property,l.interest,l.next_action,l.status))) > 0
          UNION ALL
          SELECT 'contact', c.id, NULL::uuid,
                 COALESCE(NULLIF(c.name,''), NULLIF(c.phone,''), 'Без имени'),
                 concat_ws(' · ', 'Контакт', NULLIF(c.phone,''), NULLIF(c.email,'')),
                 c.updated_at
          FROM key_contacts c
          WHERE EXISTS (
              SELECT 1 FROM key_leads visible_lead
              WHERE visible_lead.contact_id=c.id
                AND ($2::boolean = false OR visible_lead.responsible_user_id=$3::uuid)
          )
            AND position(lower($1) in lower(concat_ws(' ',c.name,c.phone,c.email))) > 0
          UNION ALL
          SELECT 'task', t.id, t.lead_id, t.title,
                 concat_ws(' · ', 'Задача', t.status, NULLIF(c.name,''), to_char(t.due_at AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI')),
                 t.updated_at
          FROM key_tasks t
          LEFT JOIN key_leads l ON l.lead_id=t.lead_id
          LEFT JOIN key_contacts c ON c.id=t.contact_id
          WHERE ($2::boolean = false OR t.assigned_to=$3::uuid OR l.responsible_user_id=$3::uuid)
            AND position(lower($1) in lower(concat_ws(' ',t.title,t.description,c.name,c.phone,c.email))) > 0
          UNION ALL
          SELECT 'interaction', i.id, i.lead_id,
                 COALESCE(NULLIF(c.name,''), 'Взаимодействие'),
                 concat_ws(' · ', 'Взаимодействие', i.channel, i.direction, NULLIF(i.outcome,''), NULLIF(i.notes,''), to_char(i.occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI')),
                 i.occurred_at
          FROM key_interactions i
          JOIN key_leads l ON l.lead_id=i.lead_id
          LEFT JOIN key_contacts c ON c.id=i.contact_id
          WHERE ($2::boolean = false OR l.responsible_user_id=$3::uuid)
            AND position(lower($1) in lower(concat_ws(' ',c.name,c.phone,c.email,i.channel,i.direction,i.outcome,i.notes))) > 0
          UNION ALL
          SELECT 'deal', d.id, d.lead_id,
                 COALESCE(NULLIF(c.name,''), 'Бронирование'),
                 concat_ws(' · ', 'Сделка', NULLIF(d.project_ref,''), NULLIF(d.property_ref,''), to_char(d.booked_at AT TIME ZONE 'UTC','YYYY-MM-DD')),
                 d.booked_at
          FROM key_deals d
          JOIN key_leads l ON l.lead_id=d.lead_id
          JOIN key_contacts c ON c.id=d.contact_id
          WHERE ($2::boolean = false OR l.responsible_user_id=$3::uuid)
            AND position(lower($1) in lower(concat_ws(' ',c.name,c.phone,c.email,d.project_ref,d.property_ref))) > 0
          UNION ALL
          SELECT 'developer', d.id, NULL::uuid, d.name,
                 concat_ws(' · ', 'Застройщик', NULLIF(d.legal_name,''), d.status),
                 d.updated_at
          FROM key_developers d
          WHERE position(lower($1) in lower(concat_ws(' ',d.name,d.legal_name,d.website,d.phone,d.email,d.description))) > 0
          UNION ALL
          SELECT 'project', p.id, NULL::uuid, p.name,
                 concat_ws(' · ', 'Жилой комплекс', NULLIF(p.city,''), NULLIF(d.name,''), p.status),
                 p.updated_at
          FROM key_projects p
          JOIN key_developers d ON d.id=p.developer_id
          WHERE position(lower($1) in lower(concat_ws(' ',p.name,p.city,p.address,p.description,d.name))) > 0
          UNION ALL
          SELECT 'property', p.id, NULL::uuid,
                 p.unit_number,
                 concat_ws(' · ', 'Объект', NULLIF(pr.name,''), NULLIF(p.rooms::text,''), NULLIF(p.area_sqm::text,''), NULLIF(p.price::text,''), p.currency, p.status),
                 p.updated_at
          FROM key_properties p
          JOIN key_projects pr ON pr.id=p.project_id
          JOIN key_developers d ON d.id=pr.developer_id
          WHERE position(lower($1) in lower(concat_ws(' ',p.unit_number,p.building,p.section,p.description,pr.name,pr.city,d.name))) > 0
        )
        SELECT kind,id,lead_id,title,subtitle,sort_at
        FROM matches
        ORDER BY sort_at DESC NULLS LAST, kind, id
        LIMIT $4`,
        [query, agent, principal.userId, limit]
      );
      return result.rows;
    }
  });
}
