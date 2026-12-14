import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createCrmCalendarEventRepository } from '../src/crm-calendar-event-repository.mjs';
import { createMeetingReminderHandler } from '../src/meeting-reminder-handler.mjs';

export async function assertMeetingReminderEngine(client,pool){
  for(const file of ['020_background_job_queue.sql','035_crm_calendar_events.sql','036_calendar_reminder_notifications.sql']){
    const migration=await readFile(new URL('../sql/'+file,import.meta.url),'utf8');
    await client.query(migration);
    await client.query(migration);
  }

  const suffix=randomUUID();
  const manager=(await client.query(
    `INSERT INTO key_users(email,display_name,role) VALUES($1,'Reminder Manager','manager') RETURNING id`,
    ['reminder-manager-'+suffix+'@example.test']
  )).rows[0].id;
  const agent=(await client.query(
    `INSERT INTO key_users(email,display_name,role) VALUES($1,'Reminder Agent','agent') RETURNING id`,
    ['reminder-agent-'+suffix+'@example.test']
  )).rows[0].id;
  const contact=(await client.query(
    `INSERT INTO key_contacts(name,phone,email) VALUES('Reminder Contact',$1,$2) RETURNING id`,
    ['+7 999 '+String(Date.now()).slice(-7), 'reminder-contact-'+suffix+'@example.test']
  )).rows[0].id;
  const leadId=randomUUID();
  await client.query(
    `INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at,request_type)
     VALUES($1,$2,'meeting-reminder-test',$3,now(),'purchase')`,
    [leadId,contact,'meeting-reminder-'+suffix]
  );

  // This deferred reminder acceptance opts in explicitly; normal MVP runtime keeps reminders disabled.
  const repository=createCrmCalendarEventRepository(pool,{scheduleReminders:true});
  const principal={userId:manager,role:'manager',active:true};
  const attendeePrincipal={userId:agent,role:'agent',active:true};
  const startsAt=new Date(Date.now()+26*3600000);
  const endsAt=new Date(startsAt.getTime()+3600000);
  const event=await repository.create(principal,{
    leadId,startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString(),
    title:'Initial consultation',location:'Office',attendeeIds:[agent],
    requestId:'meeting-reminder-create-'+suffix
  });

  const initialJobs=await client.query(
    `SELECT id,payload,run_at,idempotency_key FROM key_background_jobs
     WHERE job_type='calendar.meeting_reminder.v1' AND payload->>'eventId'=$1
     ORDER BY (payload->>'reminderOffsetHours')::int DESC,payload->>'recipientId'`,
    [event.id]
  );
  assert.equal(initialJobs.rowCount,4,'creator and attendee each receive 24h and 1h jobs');
  assert.equal(new Set(initialJobs.rows.map(row=>row.idempotency_key)).size,4);
  const attendee24=initialJobs.rows.find(row=>row.payload.recipientId===agent&&row.payload.reminderOffsetHours===24);
  assert.ok(attendee24);
  assert.equal(Math.round((startsAt.getTime()-new Date(attendee24.run_at).getTime())/3600000),24);

  const handle=createMeetingReminderHandler(pool);
  const firstDelivery=await handle(attendee24.payload);
  assert.deepEqual(firstDelivery,{stale:false,created:true});
  assert.deepEqual(await handle(attendee24.payload),{stale:false,created:false});
  let delivered=await client.query(
    'SELECT count(*)::int AS n FROM key_calendar_reminder_notifications WHERE actor_id=$1 AND entity_id=$2',
    [agent,event.id]
  );
  assert.equal(delivered.rows[0].n,1,'handler delivery is idempotent');

  const movedStartsAt=new Date(startsAt.getTime()+2*3600000);
  const movedEndsAt=new Date(endsAt.getTime()+2*3600000);
  const moved=await repository.update(principal,event.id,{
    expectedVersion:1,startsAt:movedStartsAt.toISOString(),endsAt:movedEndsAt.toISOString(),
    requestId:'meeting-reminder-move-'+suffix
  });
  assert.equal(moved.version,2);
  assert.deepEqual(await handle(attendee24.payload),{stale:true,created:false},
    'old reminder job must become a no-op after meeting reschedule');

  const movedJobs=await client.query(
    `SELECT payload FROM key_background_jobs
     WHERE job_type='calendar.meeting_reminder.v1' AND payload->>'eventId'=$1
       AND payload->>'eventVersion'='2' AND payload->>'recipientId'=$2`,
    [event.id,agent]
  );
  assert.equal(movedJobs.rowCount,2,'reschedule creates fresh 24h and 1h jobs');
  const moved24=movedJobs.rows.find(row=>row.payload.reminderOffsetHours===24);
  assert.deepEqual(await handle(moved24.payload),{stale:false,created:true});

  await repository.respond(attendeePrincipal,event.id,{
    response:'declined',requestId:'meeting-reminder-decline-'+suffix
  });
  const moved1=movedJobs.rows.find(row=>row.payload.reminderOffsetHours===1);
  assert.deepEqual(await handle(moved1.payload),{stale:true,created:false},
    'declined attendee must not receive the reminder');

  const cancelled=await repository.update(principal,event.id,{
    expectedVersion:2,status:'cancelled',requestId:'meeting-reminder-cancel-'+suffix
  });
  assert.equal(cancelled.status,'cancelled');
  const cancelledJob=await client.query(
    `SELECT payload FROM key_background_jobs
     WHERE job_type='calendar.meeting_reminder.v1' AND payload->>'eventId'=$1
       AND payload->>'eventVersion'='3' AND payload->>'recipientId'=$2 LIMIT 1`,
    [event.id,manager]
  );
  assert.equal(cancelledJob.rowCount,0,'cancelled meeting must not schedule new reminders');

  const currentJobs=await client.query(
    `SELECT payload FROM key_background_jobs
     WHERE job_type='calendar.meeting_reminder.v1' AND payload->>'eventId'=$1
       AND payload->>'eventVersion'='2' AND payload->>'recipientId'=$2`,
    [event.id,manager]
  );
  assert.ok(currentJobs.rowCount>0);
  assert.deepEqual(await handle(currentJobs.rows[0].payload),{stale:true,created:false},
    'pending reminders for a cancelled event must become no-ops');

  const audit=await client.query(
    `SELECT count(*)::int AS n FROM key_calendar_reminder_notifications
     WHERE entity_id=$1 AND actor_id=$2`,[event.id,agent]
  );
  assert.equal(audit.rows[0].n,2,'only the delivered pre-move and post-move reminders are retained');
  console.log('PASS: meeting reminder enqueue on create/reschedule, 24h/1h timing, idempotent delivery, stale-version fencing, declined attendee suppression and cancellation');
}
