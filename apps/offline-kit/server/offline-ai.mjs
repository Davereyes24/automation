// Fixed rules and templates that stand in for the AI services. Everything they write says it is an offline sample.
const RULES = [['none', /^\W*(n\/?a|none|nothing.*|ok(ay)?|good|fine|great)?\W*$/i], ['internet_power', /internet|power|laptop|electric|connection|wifi|brownout/i], ['founder_comms', /founder.*(repl|approv|feedback|chang|instruction)|waiting (on|for).*(founder|approval|feedback)|no reply/i], ['tools_access', /log ?in|access|password|permission|bug|error|software|not working/i], ['low_work', /idle|not many tasks|few tasks|no tasks|waiting for task/i], ['workload', /too many|too much|rush|deadline|overtime|urgent/i], ['health_personal', /sick|ill\b|tired|sleep|family|headache|personal/i], ['task_difficulty', /hard|difficult|first time|new tool|learning|complicated/i], ['went_well', /product|finished|great|good|smooth|supportive|early|happy/i]];
export const themeFor = (s) => (RULES.find(([, re]) => re.test(String(s || '').trim())) || ['other'])[0];

const day = (r) => String(r.shift_date).slice(0, 10); const cut = (s, n) => { const w = String(s || '').trim().split(/\s+/); return w.length > n ? w.slice(0, n).join(' ') + '…' : w.join(' '); };
export async function summaryFor({ kind, doer, current, previous, metrics: m, deltaMetrics: d }) {
  const tasks = current.flatMap((r) => (r.tasks || []).map((t) => ({ ...t, date: day(r) }))); const good = tasks.filter((t) => (t.answer || '').length >= 60), thin = tasks.filter((t) => t.answer && t.answer.length < 30);
  const low = current.filter((r) => r.day_rating <= 2); const blockers = [...new Set(current.filter((r) => r.day_rating <= 3 && r.day_hard_reason).map((r) => cut(r.day_hard_reason, 12)))].slice(0, 3);
  const change = d.total_hours == null || !previous.length ? 'There is no earlier period to compare with.' : `That is ${Math.abs(d.total_hours)} hours ${d.total_hours >= 0 ? 'more' : 'fewer'} than the period before.`;
  const s = {
    headline: `${m.days_reported} days and ${m.total_hours} hours reported, average rating ${m.rating_avg ?? 'not given'}.${thin.length ? ` ${thin.length} ${thin.length === 1 ? 'answer is' : 'answers are'} too short to assess.` : ''}`,
    work_done: good.slice(0, 4).map((t) => `${t.date}: ${cut(t.answer, 16)}`), volume_vs_time: `${m.task_entries} task entries over ${m.total_hours} hours, about ${m.avg_hours_per_day} hours a day. ${change}`,
    qa_pointers: thin.slice(0, 4).map((t) => ({ date: t.date, issue: 'vague', detail: `${t.task}: "${cut(t.answer, 8)}" does not say what was produced.` })),
    plan_vs_done: { summary: 'Not compared in the offline copy. Read the plans in the daily reports below.', followed_through: [], not_followed_through: [] }, blockers,
    wellbeing: low.length ? `${low.length} day${low.length > 1 ? 's' : ''} rated 1 or 2: ${low.map(day).slice(0, 3).join(', ')}.` : '',
    coaching_points: [thin.length ? 'Ask for the output and a number in every answer.' : 'Keep the level of detail in the answers.', ...(blockers.length ? ['Agree who to ask when an approval or access is missing.'] : [])],
    data_gaps: 'Offline sample: written from a fixed template, not by AI.',
  };
  if (kind === 'monthly') Object.assign(s, { month_trend: change, recommendations: { next_blueprint_step: { phase: 'Not enough information', why: 'The offline copy does not make recommendations.' }, playbooks: [], du_courses: [], unproductive_flag: { flag: false, reason: 'Not assessed offline.' }, second_doer_flag: { flag: false, reason: 'Not assessed offline.' } } });
  return { summary: s, model: 'offline-template', usage: null };
}

const ACT = { workload: ['Several tasks compete on the same day.', 'DSLs agree the top three tasks with each Founder at the start of the week.', 'DSL', 'This week'], low_work: ['Doers run out of tasks during the shift.', 'Keep a backlog of ready tasks for every doer.', 'DSL', 'This month'], founder_comms: ['Work stops while approvals are pending.', 'Set a one-day reply time for approvals and a fallback contact.', 'Founder', 'This week'], tools_access: ['Logins and access block the start of tasks.', 'Check every login during onboarding and keep one access list.', 'IT / Systems', 'This month'], internet_power: ['Connection or power problems cut shifts short.', 'Confirm each doer has a backup connection and a plan for outages.', 'Doer Success', 'This month'], task_difficulty: ['New tools and first-time tasks take longer.', 'Pair the doer with someone who has done the task before.', 'Training', 'This month'], health_personal: ['Some days are hard for personal reasons.', 'Offer a private check-in.', 'DSL', 'Ongoing'] };
export function anthropicReply(body) {
  const tool = body?.tools?.[0]; if (tool?.name !== 'save_actions') return { status: 503, json: { error: { message: 'AI is not available in the offline copy' } } };
  const themes = tool.input_schema.properties.actions.items.properties.theme.enum;
  return { status: 200, json: { model: 'offline-template', stop_reason: 'tool_use', usage: null, content: [{ type: 'tool_use', name: tool.name, input: { analysis: 'Offline sample: these are fixed suggestions for the most common reasons below, not an AI reading of the comments.', actions: themes.map((t) => { const [finding, action, owner, when] = ACT[t] || ACT.workload; return { theme: t, finding, action, owner, when }; }), keep_doing: 'Finished lists and good meetings with Founders come with the best ratings.' } }] } };
}
const weak = (s) => String(s || '').trim().split(/\s+/).length < 8;
export function makeReply(b) {
  if (b.feature === 'alfred_feedback') return { feedback: 'Good work, that is saved. (Offline sample reply)' };
  if (b.feature === 'answer_check') return { accepted: true, reason: 'Answer saved. (Checked by the offline copy, not by AI.)' };
  const v = (b.submissions || []).map((s) => ({ ref: s.ref, flag: weak(s.answer) ? 'amber' : 'green', concern: weak(s.answer) ? 'Short answer: ask for one specific detail. (Offline rule)' : '' }));
  return { verdicts: v, summary: `Offline sample review: ${v.length} submissions checked with a simple length rule, ${v.filter((x) => x.flag === 'amber').length} flagged.` };
}
export const graceReply = (msg) => ({ output: /brief|answers/i.test(msg || '') ? 'I\'m the offline stand-in for Coach Grace, so I can\'t read your brief. A good brief says who the customer is, the one result you want, and what you already have.' : 'I\'m the offline stand-in for Coach Grace. The real coach needs the internet, but your message worked and the chat screen is running.' });
