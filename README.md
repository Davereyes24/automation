# Automation Portfolio

Workflow automations I've designed, built and run in production across **n8n**, **Make.com** and **Zapier**: HR and workforce operations, AI-assisted reporting, ticketing, attendance monitoring, content generation and website builds.

**Rommel Reyes** · AI Automation Specialist, Sept 2025 – present

| Platform | Count | Folder |
|---|---|---|
| n8n | 82 workflows | [`n8n/`](n8n) |
| Make.com | 72 scenario blueprints | [`make/`](make) |
| Zapier | 1 code workflow | [`zapier/`](zapier) |
| Web apps | 3 apps + an offline kit | [`apps/`](apps) |

**Stack:** n8n · Make.com · Zapier (TypeScript) · Claude / OpenAI / Perplexity · BigQuery · Google Workspace (Sheets, Drive, Docs, Gmail) · Zoho Desk · Sprout HR API · Typeform · Apify · Slack · WordPress / cPanel · Supabase · Keap

---

## Featured projects

**HR Disciplinary pipeline (Make, 15 scenarios).** Incident report → AI-drafted Notice to Explain → rules check against the company disciplinary code (no AI) → HR review dashboard API → NTE sent as PDF from the HR mailbox → employee replies and PDF attachments captured and read by Claude → supervisor questions and a decision recommendation → Notice of Decision drafted from HR's templates. Includes test-mode switches, run cursors, retry-safe writes and a nightly watchdog.
→ [`make/HR-NOD-Disciplinary`](make/HR-NOD-Disciplinary)

**NOD offense calculators (Make).** Nightly tardiness and absence engines that read the HR log, group per employee, apply the escalation ladder, enrich with Master List data, and write triggers back for HR — with dedupe and a verification log.

**Doer Daily Report system (Make + BigQuery + Claude, 18 scenarios).** Form submissions → monthly Zoho Desk ticket per worker → AI vague-answer check timed to 2h after each shift end (Sprout schedule from BigQuery) → follow-up email + private ticket note → reply capture → missed-submission alerts by timezone cut-off → weekly compliance report, founder reports and supervisor digests.
→ [`make/Doer-Daily-Report`](make/Doer-Daily-Report)

**Bench Endorsement v2 (Make).** Pulls pending Zoho Desk tickets, validates the supervisor checklist, updates the worker's schedule in Sprout HR (3 attempts with confirmation), cancels conflicting leave, transitions the ticket, and alerts Slack via n8n when manual action is needed.
→ [`make/Bench-Endorsement`](make/Bench-Endorsement)

**Attendance / WER monitors (Make + BigQuery).** 30-minute absence checks from Sprout biologs to the workforce sheet, with holiday-duty handling, "running late" ticket exclusions and a circuit breaker that holds results when data looks stale or spikes.
→ [`make/Attendance-WER`](make/Attendance-WER)

**AI Social Media Content Bot (Make, 16 scenarios).** Form intake → keyword, business, competitor (Apify scraping) and trend research → 30-day content calendar → image generation (Leonardo) and regeneration flows, for Facebook, Instagram and LinkedIn.
→ [`make/Social-Media-Content`](make/Social-Media-Content)

**Website & course builders (Make).** Copy + SEO generation, lead magnets, and automated WordPress / LearnDash site builds via cPanel and SQL import.

**Leave / COA governor (n8n).** AI review of leave and certificate-of-attendance requests with image and PDF attachments.
→ [`n8n/HR & Internal`](n8n/HR%20%26%20Internal)

**Allocation Slack relay (Zapier, TypeScript).** Durable code workflow that relays platform events to allow-listed Slack channels, with thread lookup and a fallback DM when Slack refuses a post.
→ [`zapier/Allocation-Rematch-Slack-Relay`](zapier/Allocation-Rematch-Slack-Relay)

---

## Using these files

- **n8n:** Workflows → Import from file → pick the `.json`.
- **Make.com:** Create a new scenario → ⋯ menu → *Import Blueprint* → pick the `.blueprint.json`.
- **Zapier:** `workflow.ts` is the source of a code-based (durable) workflow; `workflow.json` lists its trigger, connections and dependencies.

All exports are **sanitized**: connection IDs, webhook URLs, spreadsheet/Drive IDs, emails, people's names, API keys and passwords are replaced with placeholders like `<GOOGLE_FILE_ID>`, `<SECRET>` and `user@example.com`. Reconnect your own accounts and fill these in after import.

Make blueprints marked **Full** include every module's settings and mappings. **Flow only** blueprints keep the module chain, routers, filters, error handlers and step labels, with module settings left empty.

---

## Make.com scenarios

### HR – NOD & Disciplinary

| Scenario | Modules | Apps | Export |
|---|---|---|---|
| [NOD Absence – Offense Calculator → FOR NOD ABSENT (Automation Trigger)](make/HR-NOD-Disciplinary/NOD_Absence_Offense_Calculator_FOR_NOD_ABSENT_Automation_Trigger.blueprint.json) | 20 | Code (JS), Data store, Google Sheets | Flow only |
| [NOD Tardiness – Offense Calculator → HR NOD Tardiness sheet](make/HR-NOD-Disciplinary/NOD_Tardiness_Offense_Calculator_HR_NOD_Tardiness_sheet.blueprint.json) | 21 | Code (JS), Data store, Google Sheets | Flow only |
| [NOD watchdog – alert if NOD Absence / Tardiness did not complete (nightly)](make/HR-NOD-Disciplinary/NOD_watchdog_alert_if_NOD_Absence_Tardiness_did_not_complete_nightly.blueprint.json) | 4 | Code (JS), Data store, Gmail | Flow only |
| [[HR Disciplinary] 0 - Dashboard API (NTE Review Desk)](make/HR-NOD-Disciplinary/HR_Disciplinary_0_-_Dashboard_API_NTE_Review_Desk.blueprint.json) | 62 | Code (JS), Webhooks, Google Docs, Google Drive, Gmail, Google Sheets, Subscenarios | Flow only |
| [[HR Disciplinary] 1 - IR to NTE draft (writes Case ID to tracker)](make/HR-NOD-Disciplinary/HR_Disciplinary_1_-_IR_to_NTE_draft_writes_Case_ID_to_tracker.blueprint.json) | 42 | Claude, Code (JS), Google Drive, Google Sheets, JSON, Tools | Flow only |
| [[HR Disciplinary] 1b - Rules check on new drafts (no AI, twice daily 8:10/17:10 PH, Mon-Fri)](make/HR-NOD-Disciplinary/HR_Disciplinary_1b_-_Rules_check_on_new_drafts_no_AI_twice_daily_8_10_17_10_PH_Mon-Fri.blueprint.json) | 6 | Code (JS), Google Sheets | Flow only |
| [[HR Disciplinary] 1c - Read IR attachments + flag inconsistencies (twice daily 8:15/17:15 PH, Mon-Fri)](make/HR-NOD-Disciplinary/HR_Disciplinary_1c_-_Read_IR_attachments_flag_inconsistencies_twice_daily_8_15_17_15_PH_Mo.blueprint.json) | 22 | Claude, Code (JS), Google Drive, Google Sheets | Flow only |
| [[HR Disciplinary] 1d - Prepare new drafts (twice daily 8:05/17:05 PH, Mon-Fri)](make/HR-NOD-Disciplinary/HR_Disciplinary_1d_-_Prepare_new_drafts_twice_daily_8_05_17_05_PH_Mon-Fri.blueprint.json) | 5 | Code (JS), Google Sheets | Flow only |
| [[HR Disciplinary] 2 - Auto-draft new IRs (every 15 min)](make/HR-NOD-Disciplinary/HR_Disciplinary_2_-_Auto-draft_new_IRs_every_15_min.blueprint.json) | 5 | Code (JS), Google Sheets, Subscenarios | Flow only |
| [[HR Disciplinary] 3 - Create Zoho ticket for a draft (OFF - owner not set)](make/HR-NOD-Disciplinary/HR_Disciplinary_3_-_Create_Zoho_ticket_for_a_draft_OFF_-_owner_not_set.blueprint.json) | 4 | Code (JS), Google Sheets, Zoho Desk | Flow only |
| [[HR Disciplinary] 4 - Capture NTE replies + PDFs from hr-mailbox@ (Watch emails, every 15 min 6am-3pm PH, Mon-Fri) -> runs 5](make/HR-NOD-Disciplinary/HR_Disciplinary_4_-_Capture_NTE_replies_PDFs_from_hr-mailbox_Watch_emails_every_15_min_6am.blueprint.json) | 27 | Claude, Code (JS), Gmail, Google Sheets, Subscenarios | Flow only |
| [[HR Disciplinary] 5 - DSL questions + decision recommendation (runs right after 4 captures a reply)](make/HR-NOD-Disciplinary/HR_Disciplinary_5_-_DSL_questions_decision_recommendation_runs_right_after_4_captures_a_re.blueprint.json) | 16 | Claude, Code (JS), Gmail, Google Sheets, JSON | Flow only |
| [[HR Disciplinary] 6 - NOD draft (webhook from dashboard)](make/HR-NOD-Disciplinary/HR_Disciplinary_6_-_NOD_draft_webhook_from_dashboard.blueprint.json) | 7 | Claude, Code (JS), Webhooks, Google Sheets, JSON | Flow only |
| [[HR Disciplinary] 7 - Failed training to NTE draft (Trainee Movement, twice daily)](make/HR-NOD-Disciplinary/HR_Disciplinary_7_-_Failed_training_to_NTE_draft_Trainee_Movement_twice_daily.blueprint.json) | 9 | Code (JS), Google Sheets, Subscenarios | Flow only |
| [[HR Disciplinary] 7 - Sweep NTE/NOD send copies into shared drive (hourly)](make/HR-NOD-Disciplinary/HR_Disciplinary_7_-_Sweep_NTE_NOD_send_copies_into_shared_drive_hourly.blueprint.json) | 4 | Google Drive | Flow only |

### Doer Daily Report

| Scenario | Modules | Apps | Export |
|---|---|---|---|
| [Daily Report – AI vague-answer check (2h after shift end; email Doer + flag Zoho ticket)](make/Doer-Daily-Report/Daily_Report_AI_vague-answer_check_2h_after_shift_end_email_Doer_flag_Zoho_ticket.blueprint.json) | 22 | Claude, Code (JS), Data store, BigQuery, Gmail, Google Sheets, HTTP, Zoho Desk | Full |
| [Daily Report – Capture Doer replies to AI follow-ups → Zoho ticket](make/Doer-Daily-Report/Daily_Report_Capture_Doer_replies_to_AI_follow-ups_Zoho_ticket.blueprint.json) | 7 | Code (JS), Data store, Gmail, Zoho Desk | Flow only |
| [Daily Report – Email Doer a copy of their entry (webhook from form)](make/Doer-Daily-Report/Daily_Report_Email_Doer_a_copy_of_their_entry_webhook_from_form.blueprint.json) | 3 | Code (JS), Webhooks, Gmail | Flow only |
| [Daily Report – Missed submission alerts (DSL digests + Doer reminders)](make/Doer-Daily-Report/Daily_Report_Missed_submission_alerts_DSL_digests_Doer_reminders.blueprint.json) | 16 | Code (JS), BigQuery, Gmail, Google Sheets, HTTP, Typeform, Tools | Flow only |
| [Daily Report – Weekly compliance report](make/Doer-Daily-Report/Daily_Report_Weekly_compliance_report.blueprint.json) | 6 | Code (JS), Gmail, Google Sheets | Flow only |
| [Daily Report → Zoho Desk (DS) – monthly ticket per Doer](make/Doer-Daily-Report/Daily_Report_Zoho_Desk_DS_monthly_ticket_per_Doer.blueprint.json) | 18 | Code (JS), Data store, Google Sheets, HTTP, Zoho Desk | Flow only |
| [[Doer Report] 0 - BigQuery admin (run SQL)](make/Doer-Daily-Report/Doer_Report_0_-_BigQuery_admin_run_SQL.blueprint.json) | 3 | BigQuery, Subscenarios | Flow only |
| [[Doer Report] 1 - Daily report: Typeform > Claude > BigQuery](make/Doer-Daily-Report/Doer_Report_1_-_Daily_report_Typeform_Claude_BigQuery.blueprint.json) | 9 | Claude, Webhooks, BigQuery, Tools | Flow only |
| [[Doer Report] 10 - Capture Doer replies (Gmail)](make/Doer-Daily-Report/Doer_Report_10_-_Capture_Doer_replies_Gmail.blueprint.json) | 2 | BigQuery, Gmail | Flow only |
| [[Doer Report] 1a - Typeform daily report > scenario 1](make/Doer-Daily-Report/Doer_Report_1a_-_Typeform_daily_report_scenario_1.blueprint.json) | 4 | Webhooks, BigQuery, HTTP, JSON | Flow only |
| [[Doer Report] 2 - Emails: Doer follow-ups, DSL priority alerts (Gmail)](make/Doer-Daily-Report/Doer_Report_2_-_Emails_Doer_follow-ups_DSL_priority_alerts_Gmail.blueprint.json) | 4 | BigQuery, Gmail | Flow only |
| [[Doer Report] 3 - Daily Pulse Check (RAG + AI summary)](make/Doer-Daily-Report/Doer_Report_3_-_Daily_Pulse_Check_RAG_AI_summary.blueprint.json) | 5 | Claude, BigQuery | Flow only |
| [[Doer Report] 4 - Weekly Founder report (draft for DSL review)](make/Doer-Daily-Report/Doer_Report_4_-_Weekly_Founder_report_draft_for_DSL_review.blueprint.json) | 5 | Claude, BigQuery | Flow only |
| [[Doer Report] 5 - Monthly Founder report (draft for DSL review)](make/Doer-Daily-Report/Doer_Report_5_-_Monthly_Founder_report_draft_for_DSL_review.blueprint.json) | 5 | Claude, BigQuery | Flow only |
| [[Doer Report] 6 - Feedback links: DSL actions, Founder ratings, report approvals](make/Doer-Daily-Report/Doer_Report_6_-_Feedback_links_DSL_actions_Founder_ratings_report_approvals.blueprint.json) | 3 | Webhooks, BigQuery | Flow only |
| [[Doer Report] 7 - DSL digest email (daily new Reds, Monday Ambers)](make/Doer-Daily-Report/Doer_Report_7_-_DSL_digest_email_daily_new_Reds_Monday_Ambers.blueprint.json) | 4 | BigQuery, Gmail | Flow only |
| [[Doer Report] 8 - Deliver Founder reports (DSL review copy, then Founder)](make/Doer-Daily-Report/Doer_Report_8_-_Deliver_Founder_reports_DSL_review_copy_then_Founder.blueprint.json) | 4 | BigQuery, Gmail | Flow only |
| [[Doer Report] 9 - Missed report check (Sprout present, no report)](make/Doer-Daily-Report/Doer_Report_9_-_Missed_report_check_Sprout_present_no_report.blueprint.json) | 3 | BigQuery | Flow only |

### Bench Endorsement

| Scenario | Modules | Apps | Export |
|---|---|---|---|
| [Bench Endorsement](make/Bench-Endorsement/Bench_Endorsement.blueprint.json) | 28 | Code (JS), Google Sheets, HTTP, Zoho Desk | Flow only |
| [Bench Endorsement v2 (LIVE)](make/Bench-Endorsement/Bench_Endorsement_v2_LIVE.blueprint.json) | 51 | Code (JS), Google Sheets, HTTP, Tools, Zoho Desk | Full |

### Attendance / WER

| Scenario | Modules | Apps | Export |
|---|---|---|---|
| [Sprout Biolog Attendance Monitor → Zoho WFM Ticket + Email](make/Attendance-WER/Sprout_Biolog_Attendance_Monitor_Zoho_WFM_Ticket_Email.blueprint.json) | 10 | Code (JS), BigQuery, HTTP, Zoho Desk | Flow only |
| [WER - Absence check every 30 min (Sprout to Google Sheet)](make/Attendance-WER/WER_-_Absence_check_every_30_min_Sprout_to_Google_Sheet.blueprint.json) | 10 | Code (JS), BigQuery, Google Sheets | Full |
| [WER - Present/Late Doers check every 30 min (Sprout to Google Sheet)](make/Attendance-WER/WER_-_Present_Late_Doers_check_every_30_min_Sprout_to_Google_Sheet.blueprint.json) | 5 | Code (JS), BigQuery, Google Sheets | Flow only |
| [WER - Support staff absence check every 30 min (Sprout to Google Sheet)](make/Attendance-WER/WER_-_Support_staff_absence_check_every_30_min_Sprout_to_Google_Sheet.blueprint.json) | 9 | Code (JS), BigQuery, Google Sheets | Flow only |

### Announcements

| Scenario | Modules | Apps | Export |
|---|---|---|---|
| [Announcements A – Typeform intake → Queue sheet → <Name> review email](make/Announcements/Announcements_A_Typeform_intake_Queue_sheet_Name_review_email.blueprint.json) | 13 | Webhooks, Google Drive, Gmail, Google Sheets, Typeform, Tools | Full |
| [Announcements B – Distribute approved rows (Slack via n8n; Learning Lab via confirm e-mail; Keap pending)](make/Announcements/Announcements_B_Distribute_approved_rows_Slack_via_n8n_Learning_Lab_via_confirm_e-mail_Kea.blueprint.json) | 7 | Gmail, Google Sheets, HTTP | Full |
| [Announcements C – Learning Lab one-click publish (preview → confirm → post)](make/Announcements/Announcements_C_Learning_Lab_one-click_publish_preview_confirm_post.blueprint.json) | 10 | Webhooks, Google Sheets, MCP client, Tools | Full |

### Doer GO

| Scenario | Modules | Apps | Export |
|---|---|---|---|
| [[Doer GO] AI checks: answer check, <Name> feedback, daily review](make/Doer-GO/Doer_GO_AI_checks_answer_check_Name_feedback_daily_review.blueprint.json) | 3 | Claude, Webhooks | Full |

### Social Media Content Bot

| Scenario | Modules | Apps | Export |
|---|---|---|---|
| [[5.1 - Social Media Posting Bot] - Calendar creation - Founder Copy](make/Social-Media-Content/5.1_-_Social_Media_Posting_Bot_-_Calendar_creation_-_Founder_Copy.blueprint.json) | 22 | Webhooks, Google Drive, Google Sheets, Tools | Full |
| [[6 - Social Media Posting Bot] Images creation ](make/Social-Media-Content/6_-_Social_Media_Posting_Bot_Images_creation.blueprint.json) | 49 | Webhooks, Google Docs, Google Drive, Google Sheets, Leonardo AI, OpenAI, Tools | Flow only |
| [[8 - Social Media Posting Bot] - Regenerate post](make/Social-Media-Content/8_-_Social_Media_Posting_Bot_-_Regenerate_post.blueprint.json) | 16 | Webhooks, Google Sheets, JSON, OpenAI | Flow only |
| [[9 - Social Media Posting Bot] Regenerate Image ](make/Social-Media-Content/9_-_Social_Media_Posting_Bot_Regenerate_Image.blueprint.json) | 57 | Webhooks, Google Docs, Google Drive, Google Sheets, Leonardo AI, OpenAI, Tools | Flow only |
| [[Facebook 1 - Social Media Posting Bot] Keywords research](make/Social-Media-Content/Facebook_1_-_Social_Media_Posting_Bot_Keywords_research.blueprint.json) | 10 | Webhooks, Google Sheets, HTTP, OpenAI, Perplexity, Tools | Flow only |
| [[Facebook 2 - Social Media Posting Bot] - Business research](make/Social-Media-Content/Facebook_2_-_Social_Media_Posting_Bot_-_Business_research.blueprint.json) | 14 | Apify, Webhooks, Google Sheets, JSON, OpenAI, Perplexity | Full |
| [[Facebook 3 - Social Media Posting Bot] - Competitor research](make/Social-Media-Content/Facebook_3_-_Social_Media_Posting_Bot_-_Competitor_research.blueprint.json) | 46 | Apify, Webhooks, Google Sheets, JSON, OpenAI, Perplexity | Flow only |
| [[Facebook 4 - Social Media Posting Bot] - Trend research and final Calendar Recommendations](make/Social-Media-Content/Facebook_4_-_Social_Media_Posting_Bot_-_Trend_research_and_final_Calendar_Recommendations.blueprint.json) | 16 | Webhooks, Google Sheets, JSON, OpenAI, Perplexity | Flow only |
| [[Facebook 5 - Social Media Posting Bot] - Calendar creation](make/Social-Media-Content/Facebook_5_-_Social_Media_Posting_Bot_-_Calendar_creation.blueprint.json) | 17 | Webhooks, Google Sheets, OpenAI | Full |
| [[Facebook MASTER 1.1 - Social Media Posting Bot] - research start](make/Social-Media-Content/Facebook_MASTER_1.1_-_Social_Media_Posting_Bot_-_research_start.blueprint.json) | 19 | Webhooks, Google Drive, Google Sheets, HTTP, Tools | Full |
| [[LinkedIn 1 - Social Media Posting Bot] Keywords research](make/Social-Media-Content/LinkedIn_1_-_Social_Media_Posting_Bot_Keywords_research.blueprint.json) | 10 | Webhooks, Google Sheets, HTTP, OpenAI, Perplexity, Tools | Flow only |
| [[LinkedIn 2 - Social Media Posting Bot] - Business research](make/Social-Media-Content/LinkedIn_2_-_Social_Media_Posting_Bot_-_Business_research.blueprint.json) | 13 | Apify, Webhooks, Google Sheets, JSON, OpenAI, Perplexity | Flow only |
| [[LinkedIn 3 - Social Media Posting Bot] - Competitor research](make/Social-Media-Content/LinkedIn_3_-_Social_Media_Posting_Bot_-_Competitor_research.blueprint.json) | 45 | Apify, Webhooks, Google Sheets, JSON, OpenAI, Perplexity | Flow only |
| [[LinkedIn 4 - Social Media Posting Bot] - Trend research and final Calendar Recommendations](make/Social-Media-Content/LinkedIn_4_-_Social_Media_Posting_Bot_-_Trend_research_and_final_Calendar_Recommendations.blueprint.json) | 15 | Claude, Webhooks, Google Sheets, JSON, OpenAI, Perplexity | Flow only |
| [[LinkedIn MASTER 1.1 - Social Media Posting Bot] - research start](make/Social-Media-Content/LinkedIn_MASTER_1.1_-_Social_Media_Posting_Bot_-_research_start.blueprint.json) | 15 | Webhooks, Google Drive, Google Sheets, HTTP, Tools | Flow only |
| [[MASTER 1 - Social Media Posting Bot] Form submission - Structure creation + research start](make/Social-Media-Content/MASTER_1_-_Social_Media_Posting_Bot_Form_submission_-_Structure_creation_research_start.blueprint.json) | 13 | Google Drive, Google Sheets, HTTP, Typeform, Tools | Full |

### WordPress Website Builder

| Scenario | Modules | Apps | Export |
|---|---|---|---|
| [[Website Builder] Add Lead Magnets](make/WordPress-Website-Builder/Website_Builder_Add_Lead_Magnets.blueprint.json) | 4 | Webhooks, Google Sheets, Tools | Flow only |
| [[Website Builder] Approved Copy Generate Website](make/WordPress-Website-Builder/Website_Builder_Approved_Copy_Generate_Website.blueprint.json) | 13 | Webhooks, Google Drive, HTTP, Tools | Flow only |
| [[Website Builder] Copy & SEO Builder](make/WordPress-Website-Builder/Website_Builder_Copy_SEO_Builder.blueprint.json) | 41 | Claude, Apify, dataforseo, Webhooks, Google Docs, Google Drive, Google Sheets, HTTP, JSON, OpenAI, Perplexity, Tools | Flow only |
| [[Website Builder] Inject Database » Update Tags](make/WordPress-Website-Builder/Website_Builder_Inject_Database_Update_Tags.blueprint.json) | 25 | Webhooks, Google Docs, Google Drive, HTTP, JSON, onesaas, Text parser, Tools | Flow only |
| [[Website Builder] Lead Magnet Copy Generator](make/WordPress-Website-Builder/Website_Builder_Lead_Magnet_Copy_Generator.blueprint.json) | 6 | Claude, Webhooks, Google Docs, Google Sheets, Text parser | Flow only |
| [[Website Builder] Lead Magnet Copy Re-Generator](make/WordPress-Website-Builder/Website_Builder_Lead_Magnet_Copy_Re-Generator.blueprint.json) | 6 | Claude, Webhooks, Google Docs, Google Sheets, Text parser | Flow only |
| [[Website Builder] Receive Keyword Data](make/WordPress-Website-Builder/Website_Builder_Receive_Keyword_Data.blueprint.json) | 5 | Webhooks, Google Sheets, Tools | Flow only |
| [[Website Builder] Regenerate Website Copy](make/WordPress-Website-Builder/Website_Builder_Regenerate_Website_Copy.blueprint.json) | 16 | Claude, Webhooks, Google Docs, Google Sheets, Text parser | Flow only |
| [[Website Builder] SQL upload](make/WordPress-Website-Builder/Website_Builder_SQL_upload.blueprint.json) | 13 | Webhooks, Google Drive, HTTP, Tools | Flow only |
| [[Website Builder] Send Copies](make/WordPress-Website-Builder/Website_Builder_Send_Copies.blueprint.json) | 2 | Webhooks, Google Sheets | Flow only |

### LearnDash Course Builder

| Scenario | Modules | Apps | Export |
|---|---|---|---|
| [[Course Build Bot] LearnDash Wordpress Creation](make/LearnDash-Course-Builder/Course_Build_Bot_LearnDash_Wordpress_Creation.blueprint.json) | 90 | Google Docs, Google Drive, Google Sheets, HTTP, image, JSON, Leonardo AI, OpenAI, Text parser, Tools | Full |

### Coach Grace

| Scenario | Modules | Apps | Export |
|---|---|---|---|
| [Coach <Name> - Read History](make/Coach-Grace/Coach_Name_-_Read_History.blueprint.json) | 5 | Webhooks, Google Drive, Google Sheets | Full |
| [Typeform - Fill Brief](make/Coach-Grace/Typeform_-_Fill_Brief.blueprint.json) | 5 | Webhooks, Google Sheets, Tools | Full |

## n8n workflows

**Marketing & Social Media** (14): [Branding Extraction](n8n/Marketing%20%26%20Social%20Media/Branding_Extraction.json), [Calendar Generation GGmod](n8n/Marketing%20%26%20Social%20Media/Calendar_Generation_GGmod.json), [Facebook Competitor Research](n8n/Marketing%20%26%20Social%20Media/Facebook_Competitor_Research.json), [IG Keyword Research](n8n/Marketing%20%26%20Social%20Media/IG_Keyword_Research.json), [IG calendar add](n8n/Marketing%20%26%20Social%20Media/IG_calendar_add.json), [Marketing Data Refresh](n8n/Marketing%20%26%20Social%20Media/Marketing_Data_Refresh.json), [Marketing Data Refresh v2](n8n/Marketing%20%26%20Social%20Media/Marketing_Data_Refresh_v2.json), [Social Media Agent Calendar sub test](n8n/Marketing%20%26%20Social%20Media/Social_Media_Agent_Calendar_sub_test.json), [Sprout Retrieval](n8n/Marketing%20%26%20Social%20Media/Sprout_Retrieval.json), [Trend Research GGmod](n8n/Marketing%20%26%20Social%20Media/Trend_Research_GGmod.json), [Upsert Keap to Supabase](n8n/Marketing%20%26%20Social%20Media/Upsert_Keap_to_Supabase.json), [VSL -swarm](n8n/Marketing%20%26%20Social%20Media/VSL%20-swarm.json), [Website Injects Database client-a](n8n/Marketing%20%26%20Social%20Media/Website_Injects_Database_client_A.json), [Website Injects Database client-b](n8n/Marketing%20%26%20Social%20Media/Website_Injects_Database_client_B.json)

**Data & Sync** (12): [BackUp Matching](n8n/Data%20%26%20Sync/BackUp_Matching.json), [ClickUp Audit Log](n8n/Data%20%26%20Sync/ClickUp_Audit_Log.json), [Keap onboarding date sync production](n8n/Data%20%26%20Sync/Keap_onboarding_date_sync_production.json), [Page Extractor](n8n/Data%20%26%20Sync/Page_Extractor.json), [Refresh Data](n8n/Data%20%26%20Sync/Refresh%20Data.json), [Rematch Reporting](n8n/Data%20%26%20Sync/Rematch_Reporting.json), [Retrieve FD BB Data](n8n/Data%20%26%20Sync/Retrieve_FD_BB_Data.json), [Retrieve Keap Data](n8n/Data%20%26%20Sync/Retrieve_Keap_Data.json), [Template Extraction](n8n/Data%20%26%20Sync/Template_Extraction.json), [Upsert Keap to Supabase Bulk](n8n/Data%20%26%20Sync/Upsert_Keap_to_Supabase_Bulk.json), [new reporting (1)](n8n/Data%20%26%20Sync/new%20reporting%20%281%29.json), [reporting loop](n8n/Data%20%26%20Sync/reporting%20loop.json)

**HR & Internal** (17): [APPROVAL](n8n/HR%20%26%20Internal/APPROVAL.json), [APPROVAL copy](n8n/HR%20%26%20Internal/APPROVAL_copy.json), [COA IMG](n8n/HR%20%26%20Internal/COA_IMG.json), [COA Logic](n8n/HR%20%26%20Internal/COA_Logic.json), [COA PDF](n8n/HR%20%26%20Internal/COA_PDF.json), [COA no attachment](n8n/HR%20%26%20Internal/COA_no_attachment.json), [COA no attachments](n8n/HR%20%26%20Internal/COA_no_attachments.json), [IMG COA](n8n/HR%20%26%20Internal/IMG_COA.json), [Leave Governor](n8n/HR%20%26%20Internal/Leave_Governor.json), [Leave IMG](n8n/HR%20%26%20Internal/Leave_IMG.json), [Leave Logic](n8n/HR%20%26%20Internal/Leave_Logic.json), [Leave no Attachment](n8n/HR%20%26%20Internal/Leave_no_Attachment.json), [Onboarding (2)](n8n/HR%20%26%20Internal/Onboarding%20%282%29.json), [PDF COA](n8n/HR%20%26%20Internal/PDF_COA.json), [PDF LEaves](n8n/HR%20%26%20Internal/PDF_LEaves.json), [retro COA Logic copy](n8n/HR%20%26%20Internal/retro_COA_Logic_copy.json), [retro Leave Logic copy](n8n/HR%20%26%20Internal/retro_Leave_Logic_copy.json)

**Sales & Leads** (9): [Add leads to sheet](n8n/Sales%20%26%20Leads/Add%20leads%20to%20sheet.json), [Allocation Agent](n8n/Sales%20%26%20Leads/Allocation_Agent.json), [Allocation Request Sending](n8n/Sales%20%26%20Leads/Allocation_Request_Sending.json), [Estate Summary Generation](n8n/Sales%20%26%20Leads/Estate_Summary_Generation.json), [Estate Summary Generation ISSUE 32 fixed safe copy](n8n/Sales%20%26%20Leads/Estate_Summary_Generation_ISSUE_32_fixed_safe_copy.json), [GHL template contact.blueprint (2)](n8n/Sales%20%26%20Leads/GHL%20template%20contact.blueprint%20%282%29.json), [Proposal-Swarm](n8n/Sales%20%26%20Leads/Proposal-Swarm.json), [Request creation](n8n/Sales%20%26%20Leads/Request_creation.json), [Typeform Catcher](n8n/Sales%20%26%20Leads/Typeform_Catcher.json)

**Education & Courses** (4): [Course Builder Agent](n8n/Education%20%26%20Courses/Course_Builder_Agent.json), [Course Builder Draft](n8n/Education%20%26%20Courses/Course_Builder_Draft.json), [LearnWorlds Grades](n8n/Education%20%26%20Courses/LearnWorlds_Grades.json), [knowledge-base](n8n/Education%20%26%20Courses/knowledge-base.json)

**Workflows & Misc** (26): [AI agent](n8n/Workflows%20%26%20Misc/AI%20agent.json), [Add location name](n8n/Workflows%20%26%20Misc/Add%20location%20name.json), [Add location](n8n/Workflows%20%26%20Misc/Add%20location.json), [GTM swarm](n8n/Workflows%20%26%20Misc/GTM%20swarm.json), [Google search Keywords](n8n/Workflows%20%26%20Misc/Google_search_Keywords.json), [ISSUE 57 Staging Founder Retrieval Producer](n8n/Workflows%20%26%20Misc/ISSUE_57_Staging_Founder_Retrieval_Producer.json), [Keyword Research GGmod](n8n/Workflows%20%26%20Misc/Keyword_Research_GGmod.json), [Matching Workflow](n8n/Workflows%20%26%20Misc/Matching_Workflow.json), [My workflow](n8n/Workflows%20%26%20Misc/My_workflow.json), [My workflow 10](n8n/Workflows%20%26%20Misc/My_workflow_10.json), [My workflow 12](n8n/Workflows%20%26%20Misc/My_workflow_12.json), [My workflow 13](n8n/Workflows%20%26%20Misc/My_workflow_13.json), [My workflow 17](n8n/Workflows%20%26%20Misc/My_workflow_17.json), [My workflow 18](n8n/Workflows%20%26%20Misc/My_workflow_18.json), [My workflow 2](n8n/Workflows%20%26%20Misc/My_workflow_2.json), [My workflow 21](n8n/Workflows%20%26%20Misc/My_workflow_21.json), [My workflow 3](n8n/Workflows%20%26%20Misc/My_workflow_3.json), [My workflow 5](n8n/Workflows%20%26%20Misc/My_workflow_5.json), [My workflow 6](n8n/Workflows%20%26%20Misc/My_workflow_6.json), [My workflow 7](n8n/Workflows%20%26%20Misc/My_workflow_7.json), [Retro decision](n8n/Workflows%20%26%20Misc/Retro_decision.json), [STORE RESULT](n8n/Workflows%20%26%20Misc/STORE_RESULT.json), [Client One (2)](n8n/Workflows%20%26%20Misc/Client_Voice_Agent_2.json), [Client One](n8n/Workflows%20%26%20Misc/Client_Voice_Agent.json), [SurveyManagerState](n8n/Workflows%20%26%20Misc/SurveyManagerState.json), [Weekly Rematch Report Automation](n8n/Workflows%20%26%20Misc/Weekly_Rematch_Report_Automation.json)

## Zapier

- [Allocation #23 Rematch Request Process: Slack post](zapier/Allocation-Rematch-Slack-Relay) — webhook-triggered TypeScript workflow (Zapier SDK + zod) posting to Slack as a bot.
