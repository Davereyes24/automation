// Invented sample people and records. No live data is included.
import { graceReply } from './offline-ai.mjs';
const LEARNER = 'amara.11@trainee.door.org';
export const doerPicker = (dailyPort) => async (api, redirect) => {
  if (new URL(redirect).port === String(dailyPort)) return [{ name: 'Admin', email: 'admin@example.com', note: 'Admin, sees everything and can write suggestions' }, { name: 'Dana Reyes', email: 'dana.reyes@example.com', note: 'DSL, 3 doers' }, { name: 'Miguel Tan', email: 'miguel.tan@example.com', note: 'DSL, 4 doers' }];
  const staff = (await api.db.query(`select full_name name, email, replace(role::text,'_',' ') note from public.profiles where role<>'learner' and email like '%@door.org' order by role desc, full_name`)).rows;
  const learners = (await api.db.query(`select t.full_name name, t.email, 'learner, '||c.name note from public.trainees t join public.cohorts c on c.id=t.cohort_id where t.email in ('${LEARNER}','ben.12@trainee.door.org') order by 1`)).rows;
  return [...staff, ...learners];
};
export async function seedDoerGo({ db }) {
  // sample shift attendance, activity points and last-seen times, so the screens are not empty
  await db.exec(`
    insert into public.sprout_attendance_days(trainee_id,email,day,login_status,logout_status,attended,rest_day)
      select t.id, t.email, d::date, case when extract(dow from d) in (0,6) then 'REST DAY' when x<t.risk_score+12 then '10:5'||(x%10)||' PM' else 'NO LOGS' end, case when extract(dow from d) not in (0,6) and x<t.risk_score+12 then '7:0'||(x%10)||' AM' end, extract(dow from d) not in (0,6) and x<t.risk_score+12, extract(dow from d) in (0,6)
      from (select *, row_number() over (order by email) rn from public.trainees) t, generate_series(current_date-20,current_date-1,'1 day') d, lateral (select ((t.rn*37 + (d::date-date '2026-01-01')*53) % 100)::int x) r;
    insert into public.xp_events(trainee_id,action,xp,source_key,created_at)
      select t.id, 'daily_checkin', 5+(n*7%4)*5, 'offline-sample:'||n, now()-(n||' days')::interval from (select *, row_number() over (order by email) rn from public.trainees) t, generate_series(1,12) n where (t.rn+n)%5<>0;
    update public.trainees t set xp=(select coalesce(sum(xp),0) from public.xp_events e where e.trainee_id=t.id), streak_days=(risk_score/12), last_seen_at=now()-((100-risk_score)||' hours')::interval, username=lower(split_part(full_name,' ',1))||substr(id::text,1,3);`);
}
export async function seedPlaybook({ db, createUser }) {
  const u = {}; for (const [k, name, role] of [['admin', 'Alex Admin', 'admin'], ['founder', 'Fiona Founder', 'founder'], ['doer', 'Dario Doer', 'doer'], ['team', 'Tara Team', 'doing_team']]) u[k] = (await createUser({ email: `${k}@demo.local`, password: 'offline123', meta: { full_name: name, role } })).id;
  const step = `(select id from public.blueprint_steps where step_number=`;
  await db.exec(`
    update public.master_playbooks set recommended_categories='{C1,C2,C3}' where title in ('Organic Social Strategy','Paid Ads Mastery','Email Nurture Sequence');
    insert into public.master_playbooks(title,description,recommended_categories,suggested_build_order,default_blueprint_step) values
      ('Market Message','Say who you help and why they should choose you','{C1,C2,C3,E1,R1}',1,${step}1)),
      ('Appointment Funnel','A booking page and follow-up emails for discovery calls','{C1,C2,C3}',2,${step}2)),
      ('LinkedIn Profile Refresh','Rewrite the profile so it brings in enquiries','{C2,C3}',6,${step}1)),
      ('Client Onboarding Email Nurture','Welcome emails for the first 30 days','{C1,C2,C3}',7,${step}5));
    insert into public.playbook_brief_schemas(playbook_id,form_type,schema) select id,'founder','[{"id":"s1","type":"section","title":"About this playbook","description":"Sample brief for the offline copy"},{"id":"goal","question":"What result do you want?","field_type":"long_text","required":true},{"id":"audience","question":"Who is it for?","field_type":"short_text","required":true},{"id":"tone","question":"Which tone fits your brand?","field_type":"single_select","options":["Friendly","Professional","Bold"]}]' from public.master_playbooks;
    insert into public.playbook_brief_schemas(playbook_id,form_type,schema) select id,'doer','[{"id":"plan","question":"How will you build it?","field_type":"long_text"}]' from public.master_playbooks;
    insert into public.playbook_category_orders(category_code,playbook_id,display_order) select 'C2',id,row_number() over (order by suggested_build_order,title) from public.master_playbooks where 'C2'=any(recommended_categories);
    update public.profiles set assigned_doer='${u.doer}' where id='${u.founder}';
    update public.profiles set founder_category='C2' where id='${u.founder}';
    update public.user_playbooks set status='briefed_underway', brief_content='{"goal":"Book five calls a week","audience":"New coaches","tone":"Friendly"}' where playbook_id=(select id from public.master_playbooks where title='Appointment Funnel');
    update public.user_playbooks set status='completed', output_link='https://example.com/sample-output', brief_content='{"goal":"A clear one-line message","audience":"New coaches","tone":"Bold"}' where playbook_id=(select id from public.master_playbooks where title='Market Message');
    update public.doing_teams set briefing_questions='[{"id":"goal","question":"What do you need?","type":"textarea","required":true},{"id":"date","question":"When do you need it?","type":"text","required":false}]';
    update public.doing_teams set team_leader_id='${u.team}' where display_order in (1,3);
    insert into public.team_members(team_id,user_id) select id,'${u.team}' from public.doing_teams where display_order in (1,3);
    insert into public.doing_projects(title,assigned_team_id,founder_id,assigned_doer,brief_answers,status) select 'New website for the coaching offer',id,'${u.founder}','${u.team}','{"goal":"A five-page site with booking"}','active' from public.doing_teams where display_order=1;
    insert into public.direct_messages(sender_id,recipient_id,content,created_at) values ('${u.founder}','${u.doer}','Hi Dario, can you start with the appointment funnel this week?',now()-interval '2 hours'),('${u.doer}','${u.founder}','Yes. I will send the first draft tomorrow.',now()-interval '1 hour');`);
}
const admin = async ({ db, claims }, what) => { const r = claims.sub && (await db.query('select role from public.profiles where id=$1', [claims.sub])).rows[0]; if (r?.role !== 'admin') throw new Error(`Only admins can ${what} users`); };
export const playbookFunctions = (note) => ({
  'coach-grace-chat': async ({ body }) => graceReply(body.message),
  'send-completion-email': async ({ body }) => { note('NOT SENT (email)', body); return { message: 'Saved to the offline log' }; },
  'create-user': async (c) => { await admin(c, 'create'); const { email, password, full_name, role } = c.body; if (!email || !password) throw new Error('Email and password are required'); if (password.length < 6) throw new Error('Password must be at least 6 characters'); if (await c.find('email', email)) throw new Error('A user with this email address has already been registered'); const u = await c.createUser({ email, password, meta: { full_name: full_name || email.split('@')[0], role: role || 'founder' } }); return { success: true, message: 'User created successfully', user: { id: u.id, email: u.email } }; },
  'invite-user': async (c) => { await admin(c, 'invite'); const { email, full_name, role } = c.body; if (!email) throw new Error('Email is required'); if (await c.find('email', email)) throw new Error('A user with this email address has already been registered'); const u = await c.createUser({ email, password: 'offline123', meta: { full_name: full_name || email.split('@')[0], role: role || 'founder' } }); note('NOT SENT (invite email); password is offline123', { email }); return { success: true, user: { id: u.id, email: u.email } }; },
  'reset-user-password': async (c) => { await admin(c, 'reset passwords for'); const { userId, newPassword } = c.body; if (!newPassword || newPassword.length < 6) throw new Error('Password must be at least 6 characters'); await c.db.query('update auth.users set encrypted_password=$2 where id=$1', [userId, c.hashPw(newPassword)]); return { success: true }; },
  'delete-user': async (c) => { await admin(c, 'delete'); if (c.body.userId === c.claims.sub) throw new Error('Cannot delete your own account'); await c.db.query('delete from auth.users where id=$1', [c.body.userId]); return { success: true }; },
});
