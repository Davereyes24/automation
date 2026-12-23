/**
 * Curriculum + gamification reference data (source: Doer GO programme workbook).
 * Static reference content — no network needed.
 */
import { workbookScheduleForLearner } from "@/lib/workbook";

export type LearningPath = "OB" | "DU";

export const PATH_LABELS: Record<LearningPath, string> = {
  OB: "Onboarding (OB)",
  DU: "Doers University (DU)",
};

export const PATH_BLURBS: Record<LearningPath, string> = {
  OB: "A guided 20-day onboarding programme inside the Learning Lab.",
  DU: "Named skill modules from Doers University, released week by week.",
};

export type DuModule = {
  order: number;
  title: string;
  description: string;
  series: string;
  week: number;
  durationDays: number;
  url: string;
};

export const DU_MODULES: DuModule[] = [
  {
    order: 1,
    title: "AI Prompt Engineering",
    description: "",
    series: "AI Training",
    week: 1,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ai-prompt-engineering&unit=6a74dcb96b79632b280c7969Unit",
  },
  {
    order: 2,
    title: "AI Prompt Engineering",
    description: "",
    series: "AI Training",
    week: 1,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ai-prompt-engineering&unit=6a74dcb96b79632b280c7969Unit",
  },
  {
    order: 3,
    title: "Social Media AI",
    description: "",
    series: "AI Training",
    week: 1,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=social-media-with-ai-du-2&unit=6a99a89c4651247ce0065f99Unit",
  },
  {
    order: 4,
    title: "Social Media AI",
    description: "",
    series: "AI Training",
    week: 2,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=social-media-with-ai-du-2&unit=6a99a89c4651247ce0065f99Unit",
  },
  {
    order: 5,
    title: "CRM & Sales Pipeline (GHL)",
    description:
      "Learn how to manage leads, pipelines, and customer relationships using GoHighLevel.",
    series: "GHL Series",
    week: 2,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ghl-a-crm-and-sales-pipeline&unit=69c5df0f5905a3da0303f29bUnit",
  },
  {
    order: 6,
    title: "Automations (GHL)",
    description: "Build automated workflows to streamline communication and business processes.",
    series: "GHL Series",
    week: 3,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ghl-b-automations&unit=69c5fb91ba4d6a4f8d072100Unit",
  },
  {
    order: 7,
    title: "Revenue & Reporting (GHL)",
    description: "Track business performance using dashboards, reports, and key metrics.",
    series: "GHL Series",
    week: 3,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ghl-c-revenue-reporting&unit=69c9c63a5c8ea7d9ea02f440Unit",
  },
  {
    order: 8,
    title: "Cyber Security Master Class",
    description:
      "Protect client data by applying cybersecurity best practices and safe online habits.",
    series: "Marketing Series",
    week: 3,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=cyber-security&unit=69e8012660d72360c005f518Unit",
  },
  {
    order: 9,
    title: "Ecommerce Foundations",
    description:
      "Understand the fundamentals of ecommerce businesses, products, and online operations.",
    series: "EC series",
    week: 4,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ecommerce-foundation-new&unit=6940eba8382bc80ad109958bUnit",
  },
  {
    order: 10,
    title: "LinkedIn+",
    description:
      "Build a professional LinkedIn presence that supports business growth and branding.",
    series: "Social Media series",
    week: 4,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=linkedin-posting-new&unit=6927e1bd3f3b5ee41404b2ebUnit",
  },
  {
    order: 11,
    title: "LinkedIn Outreach",
    description:
      "Create personalized outreach strategies to generate quality business connections.",
    series: "Social Media series",
    week: 5,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=linkedin-outreach-new&unit=693271661d46381d3d084ffaUnit",
  },
  {
    order: 12,
    title: "Facebook Group Conversational Marketing",
    description: "Grow and engage Facebook communities through meaningful conversations.",
    series: "Social Media series",
    week: 5,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=facebook-group-conversational-marketing-new&unit=693261914f8c8c9c6c09421aUnit",
  },
  {
    order: 13,
    title: "Tiktok+",
    description: "Create and optimize TikTok content to increase reach and audience engagement.",
    series: "Social Media series",
    week: 5,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=tiktok-new&unit=692d467bed553ac4fa067aaaUnit",
  },
  {
    order: 14,
    title: "Youtube+",
    description: "Learn YouTube content strategies, optimization, and channel growth fundamentals.",
    series: "Social Media series",
    week: 6,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=youtube-new&unit=692d47177d4c80d5360a951aUnit",
  },
  {
    order: 15,
    title: "Pinterest",
    description:
      "Use Pinterest to drive website traffic, brand visibility, and customer discovery.",
    series: "Social Media series",
    week: 6,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=pinterest-new&unit=692d46f818950a532702e1daUnit",
  },
  {
    order: 16,
    title: "Ecommerce Social Media",
    description: "Build effective social media strategies tailored for ecommerce businesses.",
    series: "EC series",
    week: 7,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ecommerce-social-media-new&unit=696efb38d51401e58a01d5eaUnit",
  },
  {
    order: 17,
    title: "Google Analytics",
    description: "Measure website performance and make data-driven marketing decisions.",
    series: "Website Series",
    week: 7,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=google-analytics-new&unit=692faaa479a14b38390be8bcUnit",
  },
  {
    order: 18,
    title: "Website+",
    description: "Manage and improve websites to deliver a better customer experience.",
    series: "Website Series",
    week: 7,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=wordpress-new&unit=693904964378ebf07004a9bbUnit",
  },
  {
    order: 19,
    title: "E-commerce Website",
    description: "Learn how ecommerce websites are structured, maintained, and optimized.",
    series: "EC series",
    week: 8,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=e-commerce-website&unit=68c4568c1344f2c9140a36e6Unit",
  },
  {
    order: 20,
    title: "Blogging",
    description: "Write valuable blog content that improves SEO and builds brand authority.",
    series: "Digital Marketing series",
    week: 8,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=blogging-new&unit=6938ef9caf695356280d4518Unit",
  },
  {
    order: 21,
    title: "General Customer Support",
    description:
      "Deliver professional customer support through effective communication and problem-solving.",
    series: "Business Operations Series",
    week: 9,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=customer-support-non-ecommerce-new&unit=6944cb4a682470d36200360aUnit",
  },
  {
    order: 22,
    title: "Project Management",
    description: "Organize projects, tasks, and deadlines to keep work running efficiently.",
    series: "Sales + Customer Support series",
    week: 9,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=project-management-fundamentals-highlevel&unit=693a2e7d550e7d240d0ea500Unit",
  },
  {
    order: 23,
    title: "Review & Reputation Management",
    description: "Strengthen brand reputation by managing online reviews and customer feedback.",
    series: "Testimonials + Reviews series",
    week: 9,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=review-reputation-management-new&unit=6940d22c47f95e3bfb02e0caUnit",
  },
  {
    order: 24,
    title: "Review Outreach",
    description: "Encourage customer reviews through ethical and effective outreach strategies.",
    series: "Testimonials + Reviews series",
    week: 10,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=review-outreach-new&unit=693a3a4d33e4af7321058be9Unit",
  },
  {
    order: 25,
    title: "SEO (Non-EC)",
    description: "Improve website visibility through search engine optimization best practices.",
    series: "Digital Marketing series",
    week: 10,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=seo-new&unit=6923e404836f5445ac0eb5e9Unit",
  },
  {
    order: 26,
    title: "Ecommerce Store & SEO",
    description: "Optimize ecommerce stores to improve customer experience and search rankings.",
    series: "EC series",
    week: 11,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ecommerce-store-seo-new&unit=6942049a464177042800cf2aUnit",
  },
  {
    order: 27,
    title: "Amazon Private Label",
    description:
      "Understand the fundamentals of launching and managing Amazon Private Label products.",
    series: "EC series",
    week: 11,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=amazon-private-label-new&unit=6948b0cd2d632354b30bfb49Unit",
  },
  {
    order: 28,
    title: "Sales Pipeline",
    description: "Manage sales opportunities through every stage of the customer journey.",
    series: "Sales + Customer Support series",
    week: 11,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=sales-pipeline-new&unit=692fc67c000b0583a50bdb3aUnit",
  },
  {
    order: 29,
    title: "Client Onboarding",
    description: "Create smooth onboarding experiences that set clients up for success.",
    series: "Sales + Client Support series",
    week: 12,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=client-onboarding&unit=68d44909cf29dd30ab0a5a96Unit",
  },
  {
    order: 30,
    title: "Forms + Surveys",
    description: "Build forms and surveys that collect accurate data and actionable feedback.",
    series: "Sales + Client Support series",
    week: 12,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=forms-surveys&unit=68d4495fd4b52dc64407299aUnit",
  },
  {
    order: 31,
    title: "Order Fulfillment",
    description: "Learn the order fulfillment process from purchase to successful delivery.",
    series: "EC series",
    week: 13,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=order-fulfilment&unit=68d438b9290a97db4c03a548Unit",
  },
  {
    order: 32,
    title: "Ecomm Email Marketing",
    description: "Create email campaigns that engage customers and increase conversions.",
    series: "EC series",
    week: 13,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ecomm-email-marketing-new&unit=694229a3397852488b02cf6aUnit",
  },
  {
    order: 33,
    title: "Create an AI Clone",
    description:
      "Build an AI assistant that reflects a business owner's knowledge and communication style.",
    series: "Digital Marketing series",
    week: 13,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=create-an-ai-clone&unit=6972cf704ad3be4aff059c29Unit",
  },
  {
    order: 34,
    title: "Referral Outreach",
    description:
      "Develop referral strategies that generate new business through trusted relationships.",
    series: "Testimonials + Reviews series",
    week: 14,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=referral-outreach-new&unit=6940de0bcbc0fdcdd00dc2a9Unit",
  },
  {
    order: 35,
    title: "Video Editing",
    description:
      "Produce professional videos using essential editing techniques and storytelling principles.",
    series: "Video Editing",
    week: 14,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=video-editing&unit=68d448c973b463f93905c4f6Unit",
  },
  {
    order: 36,
    title: "Websites Funnel & Nurtures (GHL)",
    description: "Build websites, funnels, and automated nurture sequences using GoHighLevel.",
    series: "Business Tool series",
    week: 15,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ghl-d-websites-funnels-nurtures&unit=69cb5fee915d619b0602b1d0Unit",
  },
  {
    order: 37,
    title: "Ecommerce Inventory Management",
    description: "Manage inventory efficiently to support healthy ecommerce operations.",
    series: "EC series",
    week: 15,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=ecommerce-inventory-management-new&unit=69438d1aa2950c7b1f03118bUnit",
  },
  {
    order: 38,
    title: "Med Spa Overview DU",
    description: "Understand the workflows, terminology, and operations of Med Spa businesses.",
    series: "Industries",
    week: 15,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=medspa-overview-du&unit=6a4befc77f7744e3be0549d0Unit",
  },
  {
    order: 39,
    title: "Chirotouch DU",
    description:
      "Learn the basics of using ChiroTouch to support chiropractic practice operations.",
    series: "Industries",
    week: 15,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=chirotouch-du&unit=6a48166cbc78d670c00c8670Unit",
  },
  {
    order: 40,
    title: "Community Management & ManyChat",
    description: "Manage online communities and automate customer conversations using ManyChat.",
    series: "Industries",
    week: 16,
    durationDays: 2,
    url: "https://learninglab.example.com/path-player?courseid=coaching-consulting-doers-university&unit=6a2b21a0bb03c1575b0640d0Unit",
  },
];

export type ObDay = { day: number; focus: string };

export const OB_TRACKS: Record<string, ObDay[]> = {
  VMA: [
    {
      day: 1,
      focus: "Getting Started & Orientation",
    },
    {
      day: 2,
      focus: "Administration & Project Management",
    },
    {
      day: 3,
      focus: "Customer Support",
    },
    {
      day: 4,
      focus: "Graphic Design",
    },
    {
      day: 5,
      focus: "Social Media Foundations & Content Creation",
    },
    {
      day: 6,
      focus: "Social Media Management & Analytics",
    },
    {
      day: 7,
      focus: "Website Content & Blogging",
    },
    {
      day: 8,
      focus: "SEO",
    },
    {
      day: 9,
      focus: "Email Marketing – Funnel Emails",
    },
    {
      day: 10,
      focus: "Email Marketing – Promotional Emails",
    },
    {
      day: 11,
      focus: "Marketing Funnels – Copywriting & Editing",
    },
    {
      day: 12,
      focus: "Marketing Funnels – Integrations & Video",
    },
    {
      day: 13,
      focus: "VA Foundations & Professional Readiness",
    },
    {
      day: 14,
      focus: "Founder Introduction & Business Alignment",
    },
    {
      day: 15,
      focus: "Learning Plan & Founder Task Alignment",
    },
    {
      day: 16,
      focus: "Founder Exams – Graphic Design & Social Media",
    },
    {
      day: 17,
      focus: "Founder Exams – Websites & SEO",
    },
    {
      day: 18,
      focus: "Founder Exams – Email Marketing",
    },
    {
      day: 19,
      focus: "Launching with Your Founder",
    },
    {
      day: 20,
      focus: "Graduation & Transition to Production",
    },
  ],
  EC: [
    {
      day: 1,
      focus: "Getting Started & Orientation",
    },
    {
      day: 2,
      focus: "Administration & Project Management",
    },
    {
      day: 3,
      focus: "Customer Support",
    },
    {
      day: 4,
      focus: "Graphic Design",
    },
    {
      day: 5,
      focus: "Social Media Foundations & Content Creation",
    },
    {
      day: 6,
      focus: "Social Media Management & Analytics",
    },
    {
      day: 7,
      focus: "Websites / Stores – Copy, Editing & Design Assets",
    },
    {
      day: 8,
      focus: "Websites / Stores – Products, Refunds & Meta Shop",
    },
    {
      day: 9,
      focus: "Inventory Management & Order Fulfilment",
    },
    {
      day: 10,
      focus: "Shipping",
    },
    {
      day: 11,
      focus: "Email Marketing – Setup & Design",
    },
    {
      day: 12,
      focus: "Email Marketing – Automated & Promotional Emails",
    },
    {
      day: 13,
      focus: "VA Foundations & Professional Readiness",
    },
    {
      day: 14,
      focus: "Founder Introduction & Business Alignment",
    },
    {
      day: 15,
      focus: "Learning Plan & Founder Task Alignment",
    },
    {
      day: 16,
      focus: "Founder Exams – Graphic Design & Social Media",
    },
    {
      day: 17,
      focus: "Founder Exams – Websites & SEO",
    },
    {
      day: 18,
      focus: "Founder Exams – Email Marketing",
    },
    {
      day: 19,
      focus: "Launching with Your Founder",
    },
    {
      day: 20,
      focus: "Graduation & Transition to Production",
    },
  ],
  Rematch: [
    {
      day: 1,
      focus: "Founder Research & Launch Preparation",
    },
    {
      day: 2,
      focus: "Founder Focus Training",
    },
  ],
  Refresher: [
    {
      day: 1,
      focus: "Founder Exams – Graphic Design & Social Media",
    },
    {
      day: 2,
      focus: "Founder Exams – Websites & SEO",
    },
    {
      day: 3,
      focus: "Founder Exams – Email Marketing",
    },
  ],
};

export const OB_TRACK_KEYS = Object.keys(OB_TRACKS);

export const LEARNING_LAB_URL = "https://learninglab.example.com";

/** Modules shown on a given programme day for the learner's chosen path. */
export function modulesForDay(path: LearningPath, day: number, track = "VMA", journey = "onboarding", rematchPath?: string | null) {
  if (path === "OB") {
    const match = workbookScheduleForLearner(journey, track, day, rematchPath);
    return match
      ? [
          {
            title: match.focus,
            subtitle: `Day ${match.day} focus`,
            series: match.cohort,
            url: LEARNING_LAB_URL,
          },
        ]
      : [];
  }
  const session = Math.min(DU_MODULES.length, Math.max(1, Math.ceil(day / 2)));
  const rows = DU_MODULES.filter((m) => m.order === session);
  const fallback = DU_MODULES.slice(0, 2);
  return (rows.length ? rows : fallback).map((m) => ({
    title: m.title,
    subtitle: m.description || `${m.series} · Week ${m.week}`,
    series: m.series,
    url: m.url || LEARNING_LAB_URL,
    order: m.order,
    description: m.description,
    week: m.week,
    durationDays: m.durationDays,
  }));
}

/** Best-matching Learning Lab link for a lesson/module name. */
export function learningLabLink(title?: string | null) {
  if (!title) return LEARNING_LAB_URL;
  const t = title.trim().toLowerCase();
  const exact = DU_MODULES.find((m) => m.title.toLowerCase() === t);
  if (exact) return exact.url;
  const partial = DU_MODULES.find(
    (m) => t.includes(m.title.toLowerCase()) || m.title.toLowerCase().includes(t),
  );
  return partial?.url ?? LEARNING_LAB_URL;
}

/** ---------- Canned coach responses (no live AI, zero cost) ---------- */

export const CANNED_RESPONSES: Record<string, string[]> = {
  energized: [
    "Love that energy! Keep that momentum going today.",
    "You're unstoppable! Tackle those modules.",
  ],
  ready: [
    "Steady wins the race. You've got this!",
    "A solid start! Let's build up some momentum today.",
  ],
  okay: [
    "Steady wins the race. You've got this!",
    "A solid start! Let's build up some momentum today.",
  ],
  tired: [
    "It's okay to feel tired. Take it one step at a time.",
    "Pace yourself today. Remember to take screen breaks!",
  ],
  overwhelmed: [
    "Take a deep breath. Just focus on the very next step, nothing else.",
    "We're here to support you. Don't hesitate to reach out if you need to clarify anything.",
  ],
};

export function cannedResponse(energy: string) {
  const pool = CANNED_RESPONSES[energy] ?? CANNED_RESPONSES["okay"]!;
  return pool[Math.floor(Math.random() * pool.length)]!;
}

/** ---------- Pop quizzes ---------- */

export type PopQuiz = { question: string; options: string[]; correctAnswer: number };

export const QUIZ_BANK: PopQuiz[] = [
  {
    question: "What is the primary goal of the Early Warning System?",
    options: [
      "To punish trainees",
      "To prompt trainer interventions and support",
      "To assign more homework",
      "To grade trainees",
    ],
    correctAnswer: 1,
  },
  {
    question: "What should you do first when a module feels unclear?",
    options: [
      "Skip it and move on",
      "Re-watch the lesson, then ask your trainer",
      "Wait until graduation day",
      "Ask another trainee to do it for you",
    ],
    correctAnswer: 1,
  },
  {
    question: "Why do we complete a daily energy check-in?",
    options: [
      "To score your mood",
      "So your team can support you at the right moment",
      "To decide your pay",
      "It is only for trainers",
    ],
    correctAnswer: 1,
  },
  {
    question: "What makes a Daily Booster valuable?",
    options: [
      "It replaces your modules",
      "It builds a small professional habit each day",
      "It is graded by your founder",
      "It ends your programme early",
    ],
    correctAnswer: 1,
  },
];

/** Deterministic quiz per module so learners see a consistent question. */
export function quizForModule(title: string): PopQuiz {
  let hash = 0;
  for (const ch of title) hash = (hash * 31 + ch.charCodeAt(0)) % 100000;
  return QUIZ_BANK[hash % QUIZ_BANK.length]!;
}

/** Deterministic Check for Understanding question per journey step. */
export function cfuForStep(step: string): PopQuiz {
  let hash = 7;
  for (const ch of step) hash = (hash * 17 + ch.charCodeAt(0)) % 99991;
  return QUIZ_BANK[hash % QUIZ_BANK.length]!;
}
