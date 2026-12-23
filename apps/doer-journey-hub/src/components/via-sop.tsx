import type { ReactNode } from "react";

/**
 * Values in Action (VIA) – Standard Operating Procedures, v1.0.
 * Static reference copy of the SOP document for admins.
 */

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="panel space-y-3 p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2 border-l-2 border-primary/40 pl-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="space-y-2 text-sm leading-relaxed text-foreground/90">{children}</div>
    </div>
  );
}

function SopTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r, i) => (
            <tr key={i} className="align-top">
              {r.map((c, j) => (
                <td key={j} className={`px-3 py-2 ${j === 0 ? "font-medium" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

function Checklist({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1">
      {items.map((it) => (
        <li key={it} className="flex gap-2">
          <span aria-hidden className="text-muted-foreground">
            ☐
          </span>
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}

const SUPPORTING_DOCS: [string, string][] = [
  [
    "Timeline",
    "https://docs.google.com/document/d/YOUR_GOOGLE_FILE_ID/edit",
  ],
  [
    "Launch Comms",
    "https://docs.google.com/document/d/YOUR_GOOGLE_FILE_ID/edit",
  ],
  [
    "Monthly Workflow",
    "https://docs.google.com/document/d/YOUR_GOOGLE_FILE_ID/edit",
  ],
  [
    "Recurring Comms Templates",
    "https://docs.google.com/document/d/YOUR_GOOGLE_FILE_ID/edit",
  ],
  [
    "Process Flow",
    "https://docs.google.com/document/d/YOUR_GOOGLE_FILE_ID/edit",
  ],
  [
    "Google Form",
    "https://docs.google.com/forms/d/YOUR_GOOGLE_FILE_ID/edit",
  ],
  [
    "Form Responses",
    "https://docs.google.com/spreadsheets/d/YOUR_GOOGLE_FILE_ID/edit",
  ],
  ["Responder View (Google Form)", "https://forms.gle/YOUR_FORM"],
];

const TOC: [string, string][] = [
  ["via-overview", "Overview"],
  ["via-purpose", "Purpose"],
  ["via-stakeholders", "Stakeholders"],
  ["via-definitions", "Definitions"],
  ["via-process", "Process"],
  ["via-governance", "Governance"],
  ["via-measures", "Success measures"],
  ["via-build", "What we need to build"],
  ["via-launch", "Launch plan"],
  ["via-docs", "Supporting documents"],
];

export function ViaSop() {
  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {TOC.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="hover:text-foreground hover:underline">
            {label}
          </a>
        ))}
      </nav>

      <Section id="via-overview" title="Values in Action (VIA) – Standard Operating Procedures">
        <SopTable
          head={["Field", "Detail"]}
          rows={[
            [
              "Process",
              "Values in Action (VIA) – Doer Voice, Recognition & Continuous Improvement",
            ],
            ["Version", "1.0"],
            ["Prepared by", "Naina del Rosario"],
            ["Reviewed by", "VIA Ad Hoc Committee"],
            ["Approved by", "—"],
            ["Effective date", "TBD"],
          ]}
        />
      </Section>

      <Section id="via-purpose" title="Purpose / Objectives">
        <p>
          Values in Action (VIA) exists so every Doer feels heard, recognised and able to shape how
          Example Co works. It supports our goal of reducing Doer voluntary attrition by giving Doers
          a fast, safe way to raise concerns before they become reasons to leave.
        </p>
        <p>
          Doers work one-on-one with a Founder, not in teams. VIA is built around that. The most
          common reasons Doers leave are their Founder relationship, workload, pay and rematch
          concerns, so VIA gives each of these a clear place to be raised and a fast response.
        </p>
        <p>
          <strong>Goal:</strong> VIA is working when Doers know where to find it, can use it in
          under 2 minutes, hear back on time, and stay longer. Every valid submission should answer
          one question: <em>"What happened because this was shared?"</em>
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="font-medium">For Example Co, VIA provides:</p>
            <List
              items={[
                "An early-warning signal for at-risk Doers, fed straight into Pulse Check and to DSLs.",
                "Recurring themes in the Doer experience, spotted early.",
                "Behaviours that reflect our Core Values, made visible.",
                "Practical ideas from the people who use our processes every day.",
              ]}
            />
          </div>
          <div>
            <p className="font-medium">For Doers, VIA provides:</p>
            <List
              items={[
                <>
                  <strong>Voice:</strong> a safe way to raise concerns about their placement,
                  workload, pay or support, including anonymously.
                </>,
                <>
                  <strong>Recognition:</strong> a way to thank a fellow Doer, DSL, trainer or
                  Founder, and to see Founder praise noticed by the company.
                </>,
                <>
                  <strong>Influence:</strong> a way to suggest ideas that improve processes,
                  training, tools and the Doer experience.
                </>,
                <>
                  <strong>Transparency:</strong> a published response time, a personal reply, and a
                  monthly update on what changed.
                </>,
              ]}
            />
          </div>
        </div>
        <p>
          VIA is intended to be a closed-loop initiative. Its value is not measured only by the
          number of submissions received, but by whether employees know where and how to
          participate, find the process easy to use, and see credible evidence that their input can
          lead to recognition, learning, discussion, or improvement.
        </p>
      </Section>

      <Section id="via-stakeholders" title="Stakeholders / Audience">
        <SopTable
          head={["Who", "Role"]}
          rows={[
            ["All Doers", "Submit shoutouts, Speak Up, and ideas."],
            [
              "DSLs",
              "Act on Retention Risk alerts within 1 business day; log Founder praise; promote VIA in check-ins.",
            ],
            [
              "HR Engagement Officer (VIA Coordinator)",
              "Owns intake, triage, tracking, follow-through and Doer-facing updates.",
            ],
            ["Backup Coordinator", "Covers the Coordinator during leave and peak volume."],
            [
              "VIA Ad Hoc Committee",
              "Reviews submissions fortnightly, scores awards, decides no-cost and non-policy improvements.",
            ],
            [
              "Relevant HR, Support Staff, Management, or Department Owners",
              "Own referred items within their scope.",
            ],
            [
              "Head of Operations, Head of HR, General Manager",
              "Approve only policy, budget, pay or company-wide process changes.",
            ],
          ]}
        />
      </Section>

      <Section id="via-definitions" title="Definitions">
        <SopTable
          head={["Term", "Meaning"]}
          rows={[
            ["VIA", "Values in Action."],
            ["Doer", "A Example Co team member placed with a Founder."],
            ["DSL", "The Doer's support lead and first point of contact for Doer concerns."],
            ["Shoutout", "Recognition of a fellow Doer, DSL, trainer or Founder."],
            [
              "Speak Up",
              "A concern or feedback about the Doer's Founder and placement, workload and hours, pay and benefits, growth and training, DSL support, tools and systems, or community and culture.",
            ],
            [
              "Idea",
              "A suggestion to improve processes, training, the Doer experience, community or tools.",
            ],
            [
              "Feedback intent",
              "How the Doer wants the submission handled: For awareness / Please consider it / I'd like this looked into.",
            ],
            [
              "Retention Risk",
              'Any Speak Up submission about the Founder, workload, pay or rematch, or any submission marked "I\'d like this looked into".',
            ],
            [
              "Pulse Check",
              "The Doer health tracker, where VIA signals sit alongside daily report data.",
            ],
            ["Disposition", "The outcome given to every valid submission (see Step 10)."],
            ["SLA", "The published response time Example Co commits to."],
          ]}
        />
      </Section>

      <Section id="via-process" title="Process / Procedure">
        <Step title="1. Doer Submission">
          <p>
            Doers open the VIA form and choose the pathway that best matches what they want to
            share:
          </p>
          <SopTable
            head={["Pathway", "Purpose", "Categories"]}
            rows={[
              [
                "Shoutout",
                "Recognise someone",
                "A fellow Doer, my DSL, a trainer, my Founder or any Support Staff.",
              ],
              [
                "Speak Up",
                "Raise a concern or feedback",
                "My Founder and placement, workload and hours, pay and benefits, growth and training, DSL support, tools and systems, community and culture",
              ],
              [
                "Ideas",
                "Suggest an improvement",
                "Processes, training, Doer experience, community, tools",
              ],
            ]}
          />
          <p>Every submission answers three questions:</p>
          <List
            items={[
              <>
                <strong>How should we handle this?</strong> For awareness / Please consider it / I'd
                like this looked into
              </>,
              <>
                <strong>Who can see my name?</strong> Reviewers (default) / HR only / Anonymous
                (Speak Up only)
              </>,
              <>
                <strong>Can your DSL reach out to you about this?</strong> Yes / No / Prefer HR
                instead
              </>,
            ]}
          />
          <p>
            The form states: <em>"You'll hear back within 2 business days."</em> It also notes that
            anonymous submissions can't receive a personal reply. Submissions should be truthful,
            respectful and made in good faith.
          </p>
        </Step>

        <Step title="2. Confirmation and Initial Screening">
          <p>
            The form sends an automatic confirmation the moment a Doer submits. The Coordinator
            screens new submissions every business day and checks:
          </p>
          <List
            items={[
              "Is it clear and specific enough to review?",
              "Is it respectful and within the scope of VIA?",
              "Which pathway, category and intent did the Doer choose?",
              "Does it meet the Retention Risk or Specialist definition?",
              "Does it contain sensitive or unnecessary identifying details?",
            ]}
          />
          <p>
            <strong>Confidential handling.</strong> The Coordinator honours the identity option the
            Doer chose. Names are shared only with people who need them to act. Good-faith criticism
            is never dismissed because it questions an existing practice. Alleged retaliation or
            sensitive allegations go to the confidential HR process.
          </p>
        </Step>

        <Step title="3. Classification & Logging">
          <p>Every valid submission is logged in the VIA Master Tracker.</p>
          <p>
            <strong>Tracker fields:</strong> VIA ID · Date received · Pathway · Category / Core
            Value · Feedback intent · Triage level · Summary · Assigned owner · DSL alerted (date) ·
            Status · Committee decision · Target date · Acknowledgement date · Last Doer update ·
            Recognition consent · Disposition · Closure date.
          </p>
          <p>
            Submitter names and emails sit in restricted fields, separate from shared summaries.
            Access to the Form Responses sheet is limited to authorised reviewers. Action owners get
            only the information they need.
          </p>
        </Step>

        <Step title="4. Triage and Routing">
          <p>Every submission gets one triage level and a deadline.</p>
          <SopTable
            head={["Triage level", "Trigger", "Action", "Timeframe"]}
            rows={[
              [
                "Specialist",
                "Misconduct, harassment, discrimination, threats, safety, legal, data or security concerns",
                "Refer to the existing HR process",
                "Same day",
              ],
              [
                "Retention Risk (DSL contact allowed)",
                'Speak Up about the Founder, workload, pay or rematch, or marked "I\'d like this looked into"',
                "Alert the DSL, set the Doer to Amber in Pulse Check, DSL checks in",
                "Within 1 business day",
              ],
              [
                "Retention Risk (concern is about the DSL, or Doer chose HR)",
                "As above",
                "Route to HR, not the DSL",
                "Within 1 business day",
              ],
              [
                "Priority",
                "Repeated concerns or significant Doer-experience issues",
                "Assign an owner, give a disposition",
                "Within 5 business days",
              ],
              [
                "Routine",
                "Recognition, general feedback, ideas with no immediate risk",
                "Fortnightly Committee review",
                "Within 14 days",
              ],
            ]}
          />
          <p>
            VIA is a direct input to Pulse Check, alongside daily report data. VIA does not replace
            formal grievance, whistleblowing, incident, security or emergency procedures.
          </p>
        </Step>

        <Step title="5. Acknowledgement">
          <p>
            Every identified submitter gets a personal acknowledgement within 2 business days.
            Retention Risk submitters hear from their DSL or HR within 1 business day.
          </p>
        </Step>

        <Step title="6. Ad Hoc Committee Review">
          <p>
            The Committee reviews eligible submissions and gives each one a disposition:
            Acknowledge, Recognise, Explore, Refer, Action, Monitor or Close. It records the reason,
            owner and next step.
          </p>
          <p>
            <strong>Fair review.</strong> Submissions are judged on relevance, context and impact,
            not on the submitter's role, popularity or whether the idea is approved. A useful
            observation without a ready-made solution is still eligible. Anyone who is the subject
            of a submission steps out of that decision.
          </p>
        </Step>

        <Step title="7. Assignment & Action">
          <p>
            When further action is required, the committee or appropriate decision-maker assigns:
          </p>
          <List
            items={[
              "One accountable Action Owner",
              "A clear next step",
              "A target review date",
              "A status",
            ]}
          />
          <p>
            <strong>Recommended statuses:</strong> New → Under Review → Referred → Action in
            Progress → Completed → Closed
          </p>
          <p>
            Changes to policy, budget, pay or company-wide processes go to exec approval (see
            Governance).
          </p>
        </Step>

        <Step title="8. Follow-Through">
          <p>
            The Coordinator tracks every open item until it closes. Each open item always shows its
            owner, status, next action and target date. No item stays open without a next step.
          </p>
          <p>
            Every submitter is thanked and updated personally, even when the answer is no. Every
            "Not Pursued" decision comes with a short reason. HR tracks overdue responses and routes
            suspected retaliation to the confidential HR process.
          </p>
        </Step>

        <Step title="9. Recognition and Rewards">
          <p>Recognition focuses on the specific behaviour, its impact and the Core Value shown.</p>
          <p>
            <strong>Points for every accepted contribution.</strong> Every valid Shoutout received
            and every accepted Idea earns 30 Doer Loyalty Program points.
          </p>
          <p className="font-medium">Monthly cash awards:</p>
          <SopTable
            head={["Award", "Amount", "When"]}
            rows={[
              ["Values Champion", "₱1,000 × 3 Doers", "Monthly"],
              ["Idea of the Month", "₱1,000 × 3 Doers", "Monthly"],
              ["Idea Implemented bonus", "₱1,000", "Each time an idea goes live"],
            ]}
          />
          <p>
            <strong>Scoring rubric.</strong> Awards are scored by the Committee, not by votes, on
            four criteria: a specific behaviour or problem, impact, alignment with Core Values, and
            practicality (for Ideas). The cycle runs from the 1st to the last day of each month.
          </p>
          <p>
            <strong>Founder shoutouts.</strong> DSLs log Founder praise from check-ins, emails and
            reviews into VIA as recognition. Founders don't fill in a form, and Doers see that their
            Founder's praise is noticed.
          </p>
          <p>
            <strong>Consent.</strong> Names, quotes and identifying details are published only with
            the Doer's permission. Declining public credit does not affect review or award
            eligibility.
          </p>
        </Step>

        <Step title="10. Improvement Loop">
          <p>Company feedback and ideas follow a simple improvement loop:</p>
          <p className="font-mono text-xs tracking-wide">LISTEN → REVIEW → DECIDE → ACT → SHARE</p>
          <p>
            <strong>Dispositions:</strong> Implemented · In Progress · Under Consideration ·
            Referred · Not Pursued (with a short reason) · For Awareness / Monitored.
          </p>
          <p>
            Not every idea will go ahead. Every valid submission still gets a clear disposition.
          </p>
        </Step>

        <Step title="11. Close the Loop">
          <p>A monthly email update goes out on a fixed date, in the same format every month:</p>
          <List
            items={[
              <>
                <strong>You Recognised:</strong> Doers, DSLs, trainers and Founders recognised.
              </>,
              <>
                <strong>You Raised:</strong> key themes from Speak Up.
              </>,
              <>
                <strong>You Suggested:</strong> ideas submitted.
              </>,
              <>
                <strong>We Did:</strong> changes made.
              </>,
              <>
                <strong>We're Working On It:</strong> items still under review.
              </>,
            ]}
          />
          <p>
            Each update ends with one VIA link. It never shares confidential feedback or implies an
            open item is done.
          </p>
          <p>
            <strong>Quick wins.</strong> In the first 30 days, implement at least 2 to 3 simple Doer
            ideas and feature them in the first update.
          </p>
        </Step>
      </Section>

      <Section id="via-governance" title="12. Governance and Review Cadence">
        <p className="font-medium">Decision rights</p>
        <SopTable
          head={["Decision", "Who decides"]}
          rows={[
            ["Recognition, awards and points", "VIA Committee"],
            ["No-cost, non-policy improvements", "VIA Committee"],
            [
              "Policy, budget, pay or company-wide process changes",
              "Head of Operations, Head of HR, General Manager",
            ],
            ["Specialist matters", "Existing HR process"],
          ]}
        />
        <p>
          <strong>Coverage.</strong> The Backup Coordinator covers leave and peak volume, so VIA
          never depends on one person.
        </p>
        <SopTable
          head={["When", "Who", "What"]}
          rows={[
            [
              "Every business day",
              "Coordinator",
              "Screen new submissions, route Retention Risk and Specialist items",
            ],
            [
              "Fortnightly (first 3 months)",
              "VIA Committee",
              "Review submissions, open actions and themes; score awards",
            ],
            ["Monthly (after month 3, if volume allows)", "VIA Committee", "Same as above"],
            ["Monthly, fixed date", "Coordinator", 'Publish "You Spoke. We Listened."'],
            [
              "Quarterly",
              "HR Engagement",
              "VIA Pulse Review: participation, themes, actions, retention results",
            ],
          ]}
        />
        <p>
          <strong>AI theme summaries:</strong> Each fortnight, AI clusters themes from the tracker
          so one Coordinator can handle volume across a few thousand Doers without extra headcount.
        </p>
      </Section>

      <Section id="via-measures" title="Success measures">
        <p>
          VIA is measured by whether Doers stay, not only by how many submit. These are starting
          targets, to be recalibrated after 90 days.
        </p>
        <SopTable
          head={["Area", "Metric", "Target"]}
          rows={[
            ["Reach", "Unique Doers participating per quarter", "20%+"],
            ["Speed", "Acknowledged within 2 business days", "95%"],
            ["Speed", "Retention Risk items actioned by the DSL within 1 business day", "100%"],
            ["Follow-through", "Items with a disposition within SLA", "90%"],
            ["Impact", "Doer ideas implemented or piloted per quarter", "3+"],
            [
              "Trust",
              '"Feedback I share through VIA is heard and considered" (agree), quarterly pulse survey',
              "70%+",
            ],
            [
              "Retention",
              "90/180-day voluntary attrition, participants vs non-participants",
              "Participants lower",
            ],
            ["Retention", "Retention Risk Doers still active 90 days after flagging", "70%+"],
            ["Founder impact", "Founder churn following a VIA-flagged issue", "Track and reduce"],
          ]}
        />
        <p>
          eNPS and overall voluntary attrition remain the long-term indicators of VIA's contribution
          to retention.
        </p>
      </Section>

      <Section id="via-build" title="What we need to build">
        <p>
          To hit the SLAs with one Coordinator and a few thousand Doers, VIA needs 8 platform
          pieces, 10 automations and 6 AI tools. Items marked Pre-launch are required to go live.
          The rest land in the first 90 days.
        </p>
        <figure className="space-y-1">
          <img
            src="/via/via-retention-flow.png"
            alt="VIA submission flow: Doer submits form, tracker logs and tags, Retention Risk check. If yes, alert DSL or HR within 1 business day and set Pulse Check to Amber; if no, Committee review. Both paths end with the Doer getting a status update."
            className="h-auto w-full max-w-[482px] rounded-md border border-border bg-white"
          />
          <figcaption className="text-xs text-muted-foreground">
            VIA submission flow · automated routing. Only Committee review and the status update
            need a human decision.
          </figcaption>
        </figure>

        <p className="font-medium">Platforms</p>
        <SopTable
          head={["What to build", "What it does", "When"]}
          rows={[
            [
              "VIA Form v2 (Google Form)",
              "Three pathways with branching, the three questions, anonymous option for Speak Up, SLA promise shown on the form",
              "Pre-launch",
            ],
            [
              "VIA Master Tracker (Google Sheet)",
              "One row per submission with all tracker fields, triage level, owner, SLA dates and disposition",
              "Pre-launch",
            ],
            [
              "Restricted identity register",
              "Separate, locked sheet or protected range for names and emails; Form Responses access limited to authorised reviewers",
              "Pre-launch",
            ],
            [
              "Pulse Check VIA field",
              "Shows VIA flags and Amber status next to daily report data",
              "Pre-launch",
            ],
            [
              "VIA link in the daily report",
              "One-click access for every Doer, every day",
              "Pre-launch",
            ],
            [
              '"You Spoke. We Listened." template',
              "Fixed five-part format with one VIA link",
              "Pre-launch",
            ],
            [
              "Founder Shoutout log",
              "Quick DSL-facing entry for Founder praise from check-ins, emails and reviews",
              "First 90 days",
            ],
            [
              "VIA dashboard",
              "Live view of SLA, reach, follow-through and retention metrics",
              "First 90 days",
            ],
          ]}
        />

        <p className="font-medium">Automations</p>
        <SopTable
          head={["Automation", "Trigger", "Result", "When"]}
          rows={[
            [
              "Instant confirmation",
              "Doer submits",
              "Built-in Google Form receipt with the 2-business-day promise",
              "Pre-launch",
            ],
            [
              "Identity split",
              "Doer submits",
              "Name and email move to the restricted register; anonymous Speak Up entries keep no identity",
              "Pre-launch",
            ],
            [
              "Auto-triage tag",
              "Doer submits",
              'Rules on category and intent tag Retention Risk (Founder, workload, pay, rematch, or "I\'d like this looked into")',
              "Pre-launch",
            ],
            [
              "DSL alert",
              "Retention Risk + DSL contact allowed",
              "DSL gets an alert with the Doer, category and 1-business-day deadline",
              "Pre-launch",
            ],
            [
              "HR route",
              "Retention Risk about the DSL, or Doer chose HR",
              "Alert goes to HR, not the DSL",
              "Pre-launch",
            ],
            [
              "Pulse Check Amber",
              "Retention Risk tagged",
              "Doer is set to Amber in Pulse Check",
              "Pre-launch",
            ],
            [
              "SLA reminders",
              "1 day before any deadline",
              "Reminder to the owner; overdue items escalate to the Coordinator and Backup Coordinator",
              "Pre-launch",
            ],
            [
              "Doer status update",
              "Status changes in the tracker",
              'Doer is told the new status and, for "Not Pursued", the reason',
              "Pre-launch",
            ],
            [
              "Loyalty points",
              "Shoutout validated or Idea accepted",
              "Points posted to the Doer's Loyalty Programme account",
              "First 90 days",
            ],
            [
              "Monthly calendar",
              "Fixed dates each month",
              "Reminders for Committee review, award scoring and the monthly update",
              "Pre-launch",
            ],
          ]}
        />

        <p className="font-medium">AI</p>
        <SopTable
          head={["AI tool", "What it does", "When"]}
          rows={[
            [
              "Risk check on free text",
              "Flags possible Retention Risk or Specialist issues the Doer did not pick, for the Coordinator to confirm",
              "Pre-launch",
            ],
            [
              "Theme clustering",
              "Groups submissions into themes each fortnight for the Committee",
              "First 90 days",
            ],
            [
              "Reply drafts",
              'Drafts personal acknowledgements and "Not Pursued" reasons for the Coordinator to edit and send',
              "First 90 days",
            ],
            [
              "Redaction",
              "Removes identifying details from summaries before they go to action owners",
              "First 90 days",
            ],
            [
              "Award briefs",
              "Summarises each nominee against the rubric so the Committee can score faster",
              "First 90 days",
            ],
            [
              "Monthly update draft",
              'Drafts "You Spoke. We Listened." from the tracker for HR to review',
              "First 90 days",
            ],
          ]}
        />
      </Section>

      <Section id="via-launch" title="Launch & Sustained Engagement Plan">
        <p className="font-medium">Part of the Doer journey</p>
        <List
          items={[
            <>
              <strong>Day 1:</strong> introduce VIA in Doer GO and training.
            </>,
            <>
              <strong>Every day:</strong> a VIA link in the daily report, one click away.
            </>,
            <>
              <strong>Check-ins:</strong> DSLs mention VIA and carry the link in their email
              signatures and Doer comms.
            </>,
            <>
              <strong>Events:</strong> feature recognised Doers and implemented ideas at the kickoff
              and regional Doer events.
            </>,
          ]}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <p className="font-medium">Must be done before launch</p>
            <Checklist
              items={[
                "Doer-focused pathways and categories live on the form",
                "Identity options and DSL contact question added",
                "Retention Risk routing to DSLs and Pulse Check set up",
                "Response SLAs published on the form",
                "Reward rubric and monthly cycle confirmed",
                "Decision rights signed off; Backup Coordinator named",
                "Approver and effective date filled in; Form Responses access restricted",
              ]}
            />
          </div>
          <div className="space-y-1">
            <p className="font-medium">First 90 days</p>
            <Checklist
              items={[
                "Loyalty Programme points integration",
                "Founder shoutout logging by DSLs",
                "Fortnightly AI theme summaries",
                "2 to 3 quick-win Doer ideas implemented in the first 30 days",
                "90-day review against the success targets",
              ]}
            />
          </div>
        </div>
      </Section>

      <Section id="via-docs" title="Supporting Documents">
        <ul className="grid gap-1 sm:grid-cols-2">
          {SUPPORTING_DOCS.map(([label, href]) => (
            <li key={label}>
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                {label} ↗
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
