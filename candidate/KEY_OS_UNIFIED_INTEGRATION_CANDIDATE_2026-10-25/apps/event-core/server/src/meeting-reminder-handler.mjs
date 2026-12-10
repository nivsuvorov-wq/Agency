const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function invalid(code){const error=new Error(code);error.code=code;error.permanent=true;return error;}

export function createMeetingReminderHandler(pool){
  if(!pool||typeof pool.query!=='function')throw new TypeError('query_capable_pool_required');
  return async function handleMeetingReminder(payload){
    if(!payload||typeof payload!=='object'||Array.isArray(payload)||
      Object.keys(payload).some(key=>!['eventId','eventVersion','recipientId','reminderOffsetHours'].includes(key))||
      !UUID.test(payload.eventId||'')||!UUID.test(payload.recipientId||'')||
      !Number.isSafeInteger(payload.eventVersion)||payload.eventVersion<1||
      ![1,24].includes(payload.reminderOffsetHours))throw invalid('invalid_meeting_reminder_payload');

    const result=await pool.query(
      \`SELECT e.id,e.version,e.status,e.starts_at,e.title,e.location,
              COALESCE(c.name,'') AS contact_name,x.response
       FROM key_calendar_events e
       JOIN key_calendar_event_attendees x ON x.event_id=e.id AND x.user_id=$3::uuid
       LEFT JOIN key_contacts c ON c.id=e.contact_id
       WHERE e.id=$1::uuid AND e.version=$2 AND e.status='scheduled'
         AND e.starts_at>now() AND x.response<>'declined'\`,
      [payload.eventId,payload.eventVersion,payload.recipientId]
    );
    if(!result.rowCount)return {stale:true,created:false};

    const event=result.rows[0];
    const kind=payload.reminderOffsetHours===24?'meeting_reminder_24h':'meeting_reminder_1h';
    const notificationKey=\`meeting-reminder:\${event.id}:v\${event.version}:\${payload.recipientId}:\${payload.reminderOffsetHours}h\`;
    const when=payload.reminderOffsetHours===24?'через 24 часа':'через 1 час';
    const title=payload.reminderOffsetHours===24?'Напоминание о встрече — за 24 часа':'Напоминание о встрече — за 1 час';
    const subject=[event.contact_name,event.title].filter(Boolean).join(' · ');
    const message='Встреча начнётся '+when+'.'+(event.location?' Место: '+event.location+'.':'');
    const inserted=await pool.query(
      \`INSERT INTO key_calendar_reminder_notifications
        (actor_id,notification_key,kind,title,subject,message,entity_id,event_version,reminder_offset_hours)
       VALUES($1::uuid,$2,$3,$4,$5,$6,$7::uuid,$8,$9)
       ON CONFLICT(actor_id,notification_key) DO NOTHING
       RETURNING id\`,
      [payload.recipientId,notificationKey,kind,title,subject,message,event.id,event.version,payload.reminderOffsetHours]
    );
    return {stale:false,created:inserted.rowCount===1};
  };
}
