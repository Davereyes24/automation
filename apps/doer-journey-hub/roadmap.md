# Brief alignment roadmap

## Peak shift-start performance
- [x] Reduce repeated attendance reads and duplicate sign-in/profile checks; batch realtime bursts, reuse 10-minute snapshots, and evaluate attendance permissions once per statement
- [x] Verify existing indexes, saved permission rules, 14 regression tests, and signed-in trainer attendance plus learner navigation (app changes need publish; concurrent shift-start load remains unmeasured)

## Daily app-open XP
- [x] Award 5 XP once per Philippine calendar day through authenticated activity tracking; verified saved 5 XP event, Growth balance and four concurrent repeat opens awarding zero (needs publish)

## Sprout attendance verification
- [x] Verify sign-in opens without a split component download or runtime errors; harden visible recovery controls against restricted browser storage
- [x] Verify failed attendance requests retain trainer navigation and show Retry attendance; add visible workspace loading and attendance-route error recovery
- [x] Diagnose incorrect or missing Sprout attendance and refresh behavior
- [x] Fix truncated attendance reads and future-date counting; verify signed-in display against Sprout clock-in times (498 attended days restored)
- [x] Fall back to app-open activity when Sprout attendance is unavailable, so attendance views show whether learners opened Doer GO instead of blank days
- [ ] Verify manual refresh completion after bounded external-request timeouts; previous attempts did not finish within four minutes

## Desktop usability and access

- [x] Standardize Home text and compact navigation sizes; preserve Profile avatar proportions; verified signed-in desktop and phone rendering
- [x] Give the learner header breathing room and align Journey sections; verified signed-in laptop, wide desktop, and mobile layouts without clipping or page errors
- [x] Prevent learner header and navigation collisions at narrower desktop widths
- [x] Increase learner desktop text, icon, button, and content sizing
- [x] Align learner content and Quick Links widths across screens
- [x] Remove the unavailable Themes shortcut and misleading untracked community XP claim
- [ ] Verify every learner and trainer screen at desktop width after changes

- [x] Remove deferred avatar accessories and onboarding photo collection
- [x] Replace read-only learner path assignment with an owner-scoped dashboard selector
- [x] Add Doers University as a selectable option in the learner path drop-down (needs publish)
- [x] Move the learning path picker into the learner header on every screen and drop the repeated Home and Journey cards; verified header, wide desktop, and mobile rendering (needs publish)
- [x] Explain the disabled Save button for auto-assigned Doers University learners; verified save works after choosing another path (needs publish)
- [x] Correct homepage information hierarchy
- [x] Put CFU before journey continuation and award zero for incorrect answers
- [x] Unify configurable progression on learner screens and add Growth neighbors
- [x] Enforce quiz/report/XP rules at the server boundary
- [x] Tighten learner data permissions and leaderboard exposure
- [x] Expand Trainer Admin filters, reasons, progress, lateness, and links
- [x] Expand AI daily review context and trainer-review messaging
- [x] Verify routes, build diagnostics, and desktop/mobile flows

# Example Co branding

- [x] Add official logo and brand typography
- [x] Apply official color system and shared component styling
- [x] Brand public, authentication, learner, onboarding, and trainer shells
- [x] Verify metadata, build, and desktop/mobile rendering

# Workbook content import

- [x] Import 61 daily boosters and display the assigned day
- [x] Import 60 day-specific CFU and quiz prompts
- [x] Import 29 workbook mini-challenges
- [x] Apply confirmed workbook links and programme schedules
- [x] Align visible XP and EWS guidance
- [x] Verify learner and trainer screens

# Early Warning System framework

- [x] Replace additive risk points with weighted competency attainment
- [x] Add human-validated infraction and intent-to-resign records
- [x] Use validated workbook engagement in Evaluation
- [x] Apply 90/85 RAG thresholds and review-period weights
- [x] Align trainer dashboards, exports, snapshots, and interventions
- [x] Verify scoring and trainer screens

# Community mini-challenges

- [x] Schedule all 29 workbook challenges by programme day
- [x] Show workbook prompts, timing, destination, and response status
- [x] Enforce current-day access and server-side response validation
- [x] Award challenge XP once and publish accepted completions to the community feed
- [x] Verify desktop/mobile challenge flows and build diagnostics

# CFU, pop quizzes, boosters, and schedules

- [x] Show all three workbook questions for the current programme day
- [x] Keep question retries, validation, and one-time XP server-controlled
- [x] Keep exactly three workbook boosters assigned each day
- [x] Show the correct OB, Rematch, or Refresher daily schedule
- [x] Make Rematch Paths A, B and C real programmes (A founder research 2 days, B skills track 2 days, C extended 3 days)
- [x] Verify desktop/mobile flows and build diagnostics
# Alfred guide and feedback

- [x] Expand Alfred’s learner tour to 14 detailed steps with Back navigation and full Profile replay; verify signed-in completion, reload persistence and phone layout
- [x] Add section-specific Alfred help controls on learner screens and trainer guidance areas
- [x] Verify hover, click, keyboard dismissal, and narrow-screen guidance
- [ ] Match updated Figma node 139-5098 once a screenshot or desktop connection is supplied

- [x] Add Alfred to the Quick Tutorial
- [x] Generate concise Alfred feedback from the daily learner submission data dump
- [x] Show Alfred feedback for reflections, knowledge checks, pop quizzes, and mini-challenges
- [x] Verify feedback, XP rules, and learner screens


## Figma learner screens
- [x] Inspect connected Home and Journey mockups
- [x] Rebuild learner Home around Today’s missions
- [x] Rebuild programme schedule as staged journey
- [x] Validate source, build, and unauthenticated route behavior
- [x] Validate authenticated desktop and mobile layouts
- [x] Match the 1440px Home shell, navigation, two-column grid, and widget hierarchy
- [x] Align the desktop journey schedule styling with the Figma dashboard

## Live Learning Lab schedule
- [x] Read each learner's enrolled programme sessions and dates from Learning Labs
- [x] Show live session status, progress, enrolment date, and completion date in My Journey

## Trainer team Learning Lab dashboard
- [x] Add learner progress, attendance, and completed-module team view
- [x] Add search, cohort filters, and learner profile links
- [x] Verify desktop/mobile layout and build diagnostics

## Trainer journey screen
- [x] Add a cohort-level Days 1–20 learner progress matrix
- [x] Combine attendance, accepted activities, reflections, Learning Lab totals, and RAG status
- [x] Add learner search, RAG filtering, and selected-day review
- [x] Link the journey screen from each cohort overview
- [x] Verify build diagnostics and rendered desktop layout

## Learning Lab completion sync
- [x] Use real Learning Lab completion status for learner progress
- [x] Show completed modules and progress on the learner dashboard
- [x] Reflect completed modules in the programme schedule
- [x] Verify build diagnostics and authenticated learner screens

## Figma Journey alignment
- [x] Match the connected mobile My Journey frame
- [x] Match the same staged Journey hierarchy on desktop
- [x] Limit the active stage to completed, current, and next module states
- [x] Preserve real DU and onboarding programme data
- [x] Verify build diagnostics
- [x] Verify authenticated mobile and desktop rendering

## Figma learner mobile screen set
- [x] Match the shared learner mobile header and five-item navigation
- [x] Match Today mission states while preserving learner actions
- [x] Match Community mission, mini-challenge, and cohort-wins layouts
- [x] Match Profile avatar, XP, backdrop, pause, tutorial, and feedback layouts
- [x] Verify authenticated mobile rendering

## Figma learner desktop alignment
- [x] Match the 1440px learner shell and dashboard proportions
- [x] Consolidate module progress and CFU progression into Journey
- [x] Align Journey, Community, and Profile desktop presentation
- [x] Verify build diagnostics
- [x] Verify authenticated desktop rendering


## Figma learner home/dashboard

- [x] Match the Home mission sequence and compact card hierarchy
- [x] Use the same Figma mission flow and information hierarchy on mobile and desktop
- [x] Preserve check-in, reflection, booster, spot quiz, Journey, and XP actions
- [x] Verify authenticated desktop rendering with a learner session
- [x] Verify authenticated mobile rendering

## Latest mini challenges

- [x] Compare the uploaded workbook with the 29 active mini challenges
- [x] Surface each programme day's mini challenges on Home and Journey
- [x] Keep challenge responses, validation, Alfred feedback, and XP in Community

## Trainer attendance & progress dashboard
- [x] Trainer-only Attendance & Progress page with week, cohort, and search filters
- [x] Sprout shift logs mirrored into the app database so the page loads instantly and updates live
- [x] Admin tool to match learner emails to their Sprout record by name

## Figma avatar selection

- [x] Follow uploaded New/Edit Avatar references with a three-step first selection and editable Character/Hair/Outfit tabs; signed-in edit/save/reopen verified on desktop and mobile
- [ ] Match reference hair-color swatches once color-specific portrait artwork is supplied; current PNGs have fixed hair colors

- [x] Add a dedicated avatar picker from the learner Profile
- [x] Lock avatar looks by progression level
- [x] Save the selected avatar to the learner profile
- [x] Reuse the saved avatar on Profile and Growth
- [x] Use distinct PNG portraits for each hairstyle and separate male outfit art at every level
- [x] Expand the picker into a full learner avatar gallery page with face, hairstyle, and clothing choices saved to the learner record

## Figma accomplishment popups

- [x] Match the streak, badge, and level-up popup designs
- [x] Trigger each popup once from real learner progress
- [x] Connect badge navigation and unlocked outfit selection
- [x] Verify authenticated mobile and desktop rendering

# Day 2 tester feedback
- [x] Make answer checking lenient (meaning over exact wording) and faster
- [x] Align DU schedule with the Doer GO>DU sheet (2 days per session, 40 sessions)
- [ ] Fix unresponsive questions and Stage 1 Day 1 button
- [x] Fix booster progress, XP, daily login/streak updates
- [ ] Investigate login/community access and empty leaderboard
- [ ] UI: larger text, better icons, fill empty space

## Attached design system setup
- [x] Load the attached library theme and its Sora/Manrope fonts
- [x] Delegate compatible shared controls to the library and map legacy utilities to its tokens
- [x] Verify library typography and colors on signed-in learner/trainer screens, Profile tour controls, both themes, and clean build/runtime diagnostics
