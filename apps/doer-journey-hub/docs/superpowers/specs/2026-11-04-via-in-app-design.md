# VIA in Doer GO — Design

Date: 2026-11-04
Source: *Values in Action (VIA) – Standard Operating Procedures (SOP)* v1.0 (rendered in-app at `src/components/via-sop.tsx`).

## 1. Goal

Run VIA inside Doer GO instead of a Google Form + Sheet: trainees submit Shoutouts, Speak Up items and Ideas; Administrators and Managers triage and work them in a tracker; trainees see status, replies and XP; Retention Risk shows up in EWS.

Success means: a trainee can submit in under 2 minutes, every identified submission has an acknowledgement deadline and a disposition path, Retention Risk is visible to reviewers within the 1-business-day SLA, and Speak Up content and identities are visible only to the people the SOP allows.

### Decisions (agreed)

| Topic | Decision |
|---|---|
| Submitters | Trainees (learners) in Doer GO, using the SOP's pathways, categories and three questions **as written**. |
| Reviewers | Administrators and Managers (the Coordinator / Committee). No new role. |
| HR | Administrators. "HR only" identity is visible to Administrators only. |
| DSL | The trainee's Training Facilitator — sees an EWS flag only, never submission content. |
| Retention Risk | Flag in tracker + EWS signal (no emails). |
| Trainee view | "My VIA" list with status, outcome, reply, plus XP. |
| Build approach | Supabase tables + `SECURITY DEFINER` functions + row-level security. |

## 2. Data model (one migration)

### Helpers
- `public.is_via_reviewer()` — current user has role `administrator` or `manager` in `user_roles`.
- `public.is_via_admin()` — current user has role `administrator`.
- Existing: `public.my_trainee_id()`, `public.is_staff()`.

### `via_submissions`
| Column | Type / values |
|---|---|
| `id` | uuid PK |
| `via_code` | text unique, `VIA-0001…` from a sequence |
| `created_at` | timestamptz |
| `pathway` | `shoutout` \| `speak_up` \| `idea` |
| `category` | text, must be in that pathway's list (§3) |
| `about` | text, required for Shoutout (who is recognised), null otherwise |
| `details` | text, 20–2000 chars |
| `intent` | `awareness` \| `consider` \| `look_into` |
| `visibility` | `reviewers` \| `hr_only` \| `anonymous` (anonymous only when pathway = speak_up) |
| `contact_ok` | `yes` \| `no` \| `prefer_hr`; null when anonymous |
| `recognition_consent` | boolean, default false (Shoutout / Idea only) |
| `triage_level` | `specialist` \| `retention_risk` \| `priority` \| `routine` |
| `due_at` | timestamptz — triage deadline |
| `ack_due_at` | timestamptz — acknowledgement deadline; null when anonymous |
| `status` | `new` \| `under_review` \| `referred` \| `action_in_progress` \| `completed` \| `closed` (default `new`) |
| `owner_id` | uuid → profiles, nullable |
| `summary`, `next_step`, `committee_decision` | text, internal |
| `target_date` | date |
| `disposition` | `implemented` \| `in_progress` \| `under_consideration` \| `referred` \| `not_pursued` \| `for_awareness`, nullable |
| `disposition_reason` | text; required when disposition = `not_pursued` |
| `reply` | text — message shown to the trainee |
| `acknowledged_at`, `last_update_at`, `xp_awarded_at`, `closed_at` | timestamptz |
| `ews_flag_id` | uuid → ews_flags, nullable |
| `queue_item_id` | uuid → action_queue_items, nullable |

### `via_identities` (restricted identity register)
`submission_id` uuid PK → via_submissions (cascade), `trainee_id` uuid → trainees. Name/email are read from `trainees`; nothing is copied. **Anonymous submissions get no row.**

### `via_learner_seen`
`trainee_id` uuid PK, `seen_at` timestamptz — drives the "updated since last visit" dot.

### Access (RLS)
- No direct INSERT/UPDATE/DELETE on any VIA table for `authenticated`; all writes go through the functions below.
- `via_submissions` SELECT: `is_via_reviewer()`. Trainees read their own items only through `via_my_submissions()` (below), which returns trainee-safe columns.
- `via_identities` SELECT: `is_via_admin()`, or `is_via_reviewer()` when the submission's visibility = `reviewers`.
- `via_learner_seen`: owner read/write via `via_mark_seen()`.
- Facilitators/LDAs: no access to VIA tables; they see only the `ews_flags` row.

### Functions (all `SECURITY DEFINER`, `search_path = public`)

**`via_submit(pathway, category, about, details, intent, visibility, contact_ok, recognition_consent) → (id, via_code)`**
- Caller must be a trainee (`my_trainee_id()` not null).
- Validates every rule in §3 server-side.
- Auto-triage: `retention_risk` if (pathway = speak_up and category ∈ {founder_placement, workload_hours, pay_benefits}) or intent = look_into; else `routine`. Specialist and Priority are only set by reviewers.
- `due_at`: retention_risk → +1 business day; routine → +14 calendar days. `ack_due_at` = +2 business days (null if anonymous). Business days = Mon–Fri in `Asia/Manila`; holidays ignored.
- Inserts `via_identities` unless anonymous.
- If retention_risk, identified and contact_ok = yes, raises the **EWS signal** (§2a) and stores `ews_flag_id` / `queue_item_id`.

**§2a EWS signal** (shared by `via_submit` and `via_review`)
- `ews_flags` row: trainee_id, `score` = the trainee's current `risk_score`, `level = 'yellow'` (Amber), `reasons = {'VIA: Retention Risk'}`. No submission text.
- `action_queue_items` row so the facilitator actually acts (the SOP's "DSL checks in"): `assignee_id` = the cohort's facilitator, `item_type = 'via_check_in'`, `level = 'yellow'`, `title = 'VIA check-in: <trainee name>'`, `detail = 'Trainee raised a VIA item and is happy to be contacted. Check in within 1 business day.'`, `priority = 2`, `due_date` = the submission's `due_at` date.
- Both tables are already staff-only under RLS; trainees cannot see them.
- `src/lib/ews.functions.ts` recalculation: its "already has an open item at this level" check must ignore `item_type = 'via_check_in'`, so a VIA item never suppresses an attendance alert. The nightly recalculation may write a newer flag; the queue item remains the durable signal.

**`via_review(id, patch jsonb)`** — reviewers only.
- Editable: triage_level, status, owner_id, summary, next_step, target_date, committee_decision, disposition, disposition_reason, reply, acknowledged (bool).
- Rejects: `not_pursued` without reason; `closed` without disposition; owner who is not a reviewer.
- Sets `last_update_at` when status, reply or disposition changes; sets `acknowledged_at` on explicit acknowledge or first non-empty reply; sets `closed_at` when closed.
- Triage changed to retention_risk (identified, contact_ok = yes, no signal yet) → raises the EWS signal (§2a). Status → closed → resolves the linked flag and marks the linked queue item done.
- XP: if `xp_awarded_at` is null and (pathway = shoutout and disposition ≠ not_pursued) or (pathway = idea and disposition ∈ {implemented, in_progress}), and an identity row exists → insert `xp_events` (`via_shoutout` / `via_idea`, 30 XP, unique source `via:<id>`), add 30 to `trainees.xp`, set `xp_awarded_at`. Speak Up never earns XP. XP is never reversed.

**`via_my_submissions()`** — trainee's own items: id, via_code, created_at, pathway, category, details, status, disposition, disposition_reason, reply, last_update_at, xp_awarded_at. No internal fields.

**`via_mark_seen()`** — upserts `via_learner_seen` for the caller.

## 3. Trainee submission form — `/via` (learner route)

Tabs: **Share** and **My VIA**. Entry points: the Profile "Submit Feedback" button and the Community "VIA Feedback Form" quick link are re-enabled and point to `/via`.

Steps:
1. **Pathway** — Shoutout (recognise someone) · Speak Up (raise a concern or feedback) · Ideas (suggest an improvement).
2. **Details**
   - Category (SOP lists):
     - Shoutout: `fellow_doer` A fellow Doer · `dsl` My DSL · `trainer` A trainer · `founder` My Founder · `support_staff` Any Support Staff
     - Speak Up: `founder_placement` My Founder and placement · `workload_hours` Workload and hours · `pay_benefits` Pay and benefits · `growth_training` Growth and training · `dsl_support` DSL support · `tools_systems` Tools and systems · `community_culture` Community and culture
     - Ideas: `processes` · `training` · `doer_experience` · `community` · `tools`
   - Shoutout: "Who are you recognising?" (required).
   - Details 20–2000 chars, pathway-specific prompt.
3. **Three questions** — handling intent; who can see my name (Reviewers default / HR only / Anonymous — Speak Up only); can someone reach out (Yes / No / Prefer HR — hidden when anonymous). Shoutout/Idea: unchecked "You can share my name and words publicly if this is featured."

Good-faith line above Submit. Confirmation: "Thanks — VIA-0042 received. You'll hear back within 2 business days." Anonymous: notes that no personal reply is possible. Errors inline; inputs preserved.

## 4. Admin tracker — System Settings → **VIA** tab

Replaces the current "VIA SOP" tab (page already limited to Administrators and Managers). "View SOP" button opens the existing `ViaSop` component.

- **SLA strip** (clickable filters): Retention Risk open · Overdue (`due_at` passed, not closed) · Awaiting acknowledgement (`ack_due_at` passed, not acknowledged) · All open.
- **Queue**: VIA code, received, pathway, category, triage badge, status, owner, due (red when overdue). Order: specialist, retention_risk, then `due_at` ascending. Filters: pathway, status, triage; open-only by default.
- **Detail panel**: read-only details and three answers; submitter shown as name + email, "Anonymous", or "Hidden — HR only" (Managers on hr_only items). Editable fields per `via_review`; "Mark acknowledged" button; recognition consent shown read-only.
- **CSV export** of the filtered list (no identity columns for hr_only rows unless the viewer is an Administrator).

## 5. My VIA and XP

- My VIA lists `via_my_submissions()` newest first: code, pathway, category, first line of details, friendly status (Received / Being reviewed / Passed to the right team / In progress / Done / Closed), outcome + reason, reply, "Updated <date>", "+30 XP" chip.
- Opening My VIA calls `via_mark_seen()`; the learner navigation shows a dot on the Profile item (where the VIA button lives) when any item's `last_update_at` > `seen_at`.
- XP rules are in `via_review` (§2). The submitter earns Shoutout XP (the SOP credits the recipient; the recipient is free text, so that is out of scope).

## 6. Code layout

- `supabase/migrations/<timestamp>_via_in_app.sql` — tables, helpers, functions, RLS.
- `src/lib/via.ts` — category lists, labels, validation, business-day maths (pure, unit tested).
- `src/lib/via-data.ts` — query/mutation hooks calling the RPCs and reviewer reads.
- `src/routes/_learner/via.tsx` — Share + My VIA.
- `src/components/via/` — `via-form.tsx`, `via-my-list.tsx`, `via-tracker.tsx`, `via-detail-panel.tsx`.
- `src/routes/_authenticated/admin.tsx` — tab renamed to "VIA", renders the tracker.
- `src/lib/ews.functions.ts` — open-item check ignores `via_check_in` items.
- `src/integrations/supabase/types.ts` — regenerated / extended for new tables and RPCs.

## 7. Testing

- `node:test` unit tests for `src/lib/via.ts`: category lists, validation rules, status labels, business-day deadlines (Friday → Monday, Manila time).
- SQL test script run against a throwaway local Postgres 17 (from `../pgtools`) with minimal stub tables: auto-triage per category/intent; anonymous → no identity row; EWS flag + `via_check_in` queue item only when contact_ok = yes, both closed out when the submission closes; not_pursued without reason and closed without disposition rejected; XP awarded once (double save) and never for Speak Up; RLS — trainee cannot read others' items or internal fields, Manager cannot see hr_only identity, facilitator cannot read VIA tables.
- Manual browser walkthrough (needs localhost sign-in or a Lovable preview): one submission per pathway → work through tracker → check My VIA, XP chip, EWS flag.

## 8. Rollout

- Migration reaches the live database through Lovable/Supabase; it is not applied from this session. Applying it is the user's call.
- Re-enabled VIA entry points only work after the migration is live.

## 9. Out of scope

Email/Slack alerts, the SOP's AI tools (risk check, clustering, reply drafts, redaction, award briefs, monthly draft), Founder shoutout log, metrics dashboard beyond the SLA strip, monthly "You Spoke. We Listened." builder, crediting Shoutout recipients, enforced recusal, award scoring.
