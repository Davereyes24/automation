# Doer GO Workspace

Build a web application called Doer GO, the operational platform powering Project DOOR. It is a workspace for the Training Team (Training Facilitators, Learning Development Associates, Managers, Admins) to manage the entire 20-day "Dreamers to Doers" onboarding journey. It is NOT an LMS — it connects existing systems (Zoom, Learning Lab, Community) operationally and turns engagement signals into actions.

Core Principles (reflect these in UX):

Action over reporting — every screen tells facilitators what to DO, not just what happened

One source of truth — everything about a trainee in one place

Proactive first — surface risk before disengagement

Workflow driven — structured daily operations

Tech: Supabase for auth and database. Role-based access: Training Facilitator, LDA, Manager, Administrator. Desktop-first responsive design — clean, professional operations tool aesthetic with clear status colors (🟢🟡🔴).

MVP Modules:

1. Authentication & Roles

Login with role-based routing. TFs see only assigned cohorts; Managers see everything; Admins configure the system.

2. Dashboard (TF home)

Assigned cohorts with health indicators

At-risk trainee count (red/yellow) with quick links

Today's attendance summary, learning progress overview

Daily priorities preview (top 5 from Action Queue)

Upcoming milestones for the 20-day journey

3. Cohort Management

Cohort list and detail view: Day X of 20 progress bar, current phase, trainee roster with risk badges

Four phases: Phase 1 Welcome & Confidence (Days 1–5), Phase 2 Learn Together (Days 6–10), Phase 3 Build Resilience (Days 11–15), Phase 4 Launch Ready (Days 16–20)

Each phase shows daily objectives, facilitator activities, community activities, learning milestones

Cohort health metrics: attendance trend, learning completion %, engagement, graduation forecast

4. Trainee Workspace (profile)

Single view per trainee: attendance record, learning progress, community engagement score, project status, founder readiness, current risk level, intervention history timeline, coaching notes (add/edit)

5. Early Warning System (EWS)

Risk score computed from: attendance, Zoom engagement, Pop Quiz participation, Learning Lab progress, project completion, community participation, behavioral flags (manually entered for MVP; integrations later)

Auto-classify: 🟢 Green / 🟡 Yellow / 🔴 Red with the contributing reasons shown

Each classification displays recommended next actions per the intervention framework

Admin screen to configure EWS thresholds/rules

6. Daily Action Queue

Auto-generated prioritized task list per facilitator: at-risk trainees to contact, missing submissions, attendance concerns, scheduled follow-ups, founder-readiness checks

Each item follows the action loop: Identify → Reach Out → Support → Document → Reassess — completing an item prompts documentation and sets a reassess date

Mark complete / snooze / escalate

7. Intervention Center

Log coaching sessions, follow-ups, escalations, recovery plans

Track intervention outcomes (resolved, ongoing, escalated)

Link interventions to trainees and EWS flags

8. Analytics & Reporting

Manager view: graduation rate, attrition rate, attendance trends, learning/project completion, community participation, EWS trend over time, facilitator workload and intervention consistency

Filterable by cohort, phase, and date range

Data model (Supabase): users (role), cohorts, trainees, cohort_days (20-day journey template with phases/objectives), attendance_records, learning_progress, engagement_scores, ews_flags (score, level, reasons), ews_rules (configurable), action_queue_items, interventions, coaching_notes, project_submissions.

Seed data: 3 cohorts at different stages (Day 4, Day 12, Day 18), 15 trainees each with varied risk levels, 3 TFs, 1 LDA, 1 Manager, 1 Admin, sample interventions and action queue items — so every screen is demoable immediately.

Build order: auth + roles → dashboard → cohort management with 20-day journey → trainee workspace → EWS with rule engine → Daily Action Queue → Intervention Center → Analytics.

Recommended phased approach in Lovable:

PhasePrompts to sendOutcome1The prompt aboveWorking skeleton with seed data2Paste your EWS scoring rules & intervention frameworkAccurate risk logic3Paste screen specs / design systemPolished UI matching your blueprint4LDA workflows (submission review, assessment feedback)Complete role coverage5Reports refinement + CSV exportManager-ready

Two strategic notes:

Manual data entry first, integrations later — for MVP, TFs enter attendance and progress manually (or via CSV import — worth asking Lovable to add a CSV upload). Zoom/Learning Lab sync comes in future releases, exactly as your doc states.

The EWS rules should live in a config table, not code — the prompt asks for that, so Admins can tune thresholds without rebuilds.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://your-app.example.com

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f3baa8cd-8b36-4fc1-8357-e89652c43c51).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
