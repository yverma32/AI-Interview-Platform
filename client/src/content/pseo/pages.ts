// Programmatic SEO pages: one JSON file per company × round, e.g. tcs-nqt-technical.json.
// Written by scripts/generate-pseo-pages.mjs (or by hand), served at /interview-questions/<slug>.
// `reviewed: false` pages render but stay noindex and out of the sitemap until a human checks them.

export type RoundType = 'tech' | 'dsa' | 'system_design' | 'hr' | 'resume';
export type Track = 'service' | 'startup' | 'faang';

export interface PseoQuestion {
  question: string;
  topic: string;
  answer: string;
}

export interface PseoPage {
  slug: string;
  company: string;
  round: string; // human label, e.g. "NQT Technical Interview"
  roundType: RoundType; // app round id for the practice CTA
  track: Track; // app company track for the practice CTA
  title: string;
  description: string;
  intro: string;
  process: string[];
  questions: PseoQuestion[];
  tips: string[];
  updated: string; // YYYY-MM-DD
  reviewed: boolean;
}

const modules = import.meta.glob<PseoPage>('./*.json', { eager: true, import: 'default' });

export const pseoPages: PseoPage[] = Object.values(modules).sort(
  (a, b) => a.company.localeCompare(b.company) || a.round.localeCompare(b.round),
);

export const pseoBySlug = new Map(pseoPages.map((p) => [p.slug, p]));
