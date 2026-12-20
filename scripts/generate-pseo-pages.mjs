#!/usr/bin/env node
/**
 * Programmatic SEO page generator.
 *
 * Walks content/pseo-matrix.json (company × round), and for every page that has no
 * JSON yet in client/src/content/pseo/, asks Claude for questions + model answers and
 * writes <slug>.json with `reviewed: false`. Unreviewed pages render but are noindex
 * and left out of the sitemap. Flip `reviewed` to true after a human fact-check.
 *
 *   node generate-pseo-pages.mjs                 # next 10 missing pages
 *   node generate-pseo-pages.mjs --limit 120     # all missing pages
 *   node generate-pseo-pages.mjs --only tcs-nqt-technical-interview
 *   node generate-pseo-pages.mjs --dry-run       # list what would be generated
 *
 * Auth: `ant auth login` or ANTHROPIC_API_KEY.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { BANNED_PHRASES } from './lib/banned-phrases.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MATRIX = path.join(ROOT, 'content/pseo-matrix.json');
const OUT_DIR = path.join(ROOT, 'client/src/content/pseo');
const STYLE_GUIDE = path.join(__dirname, 'lib/style-guide.md');
const MODEL = process.env.PSEO_MODEL ?? 'claude-opus-5-5';
const MIN_QUESTIONS = 8;

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const isDryRun = args.includes('--dry-run');

// DISABLED: all 102 pages are hand-written, so paid API runs are blocked. --dry-run stays free.
// To re-enable (e.g. to refresh pages later), run with PSEO_GENERATOR_ENABLED=1.
if (!isDryRun && process.env.PSEO_GENERATOR_ENABLED !== '1') {
  console.error('generate-pseo-pages is disabled (it calls the paid Claude API). Use --dry-run, or set PSEO_GENERATOR_ENABLED=1 to run it.');
  process.exit(1);
}

const limit = Number(flag('--limit') ?? 10);
const only = flag('--only');

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Fields the model writes; the rest (slug, company, round, track, dates) come from the matrix.
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'description', 'intro', 'process', 'questions', 'tips'],
  properties: {
    title: { type: 'string' },
    description: { type: 'string' },
    intro: { type: 'string' },
    process: { type: 'array', items: { type: 'string' } },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['question', 'topic', 'answer'],
        properties: {
          question: { type: 'string' },
          topic: { type: 'string' },
          answer: { type: 'string' },
        },
      },
    },
    tips: { type: 'array', items: { type: 'string' } },
  },
};

function expandMatrix(matrix) {
  return matrix.companies.flatMap((c) =>
    c.rounds.map((r) => {
      const round = c.labels?.[r] ?? matrix.rounds[r].label;
      return {
        slug: `${c.slug}-${slugify(round)}`,
        company: c.name,
        round,
        roundType: matrix.rounds[r].roundType,
        track: c.track,
      };
    }),
  );
}

function buildPrompt(page) {
  return `Write the content for a page targeting the search "${page.company} ${page.round} questions" for job seekers in India.

Return JSON matching the schema:
- title: under 65 characters, starts with "${page.company} ${page.round} Questions", may add a short qualifier such as "& Answers (2026)".
- description: 140–160 character meta description that names ${page.company} and the round.
- intro: 2–3 sentences on what this round tests at ${page.company} and who it is for. No hype.
- process: 3–6 short steps describing how this round typically runs at ${page.company} (format, duration, number of questions, who interviews). Say "typically" or "usually" where it varies.
- questions: ${MIN_QUESTIONS}–12 questions that candidates commonly report being asked in the ${page.company} ${page.round}. Each has:
  - question: the question as an interviewer would say it.
  - topic: 1–3 word topic label.
  - answer: a model answer of 120–250 words, written the way a strong candidate would answer out loud. For coding/DSA questions give the approach, the key insight and time/space complexity in prose — no code blocks. For HR/behavioral questions show a STAR-shaped answer. Separate paragraphs with a blank line.
- tips: 4–6 specific, actionable tips for clearing this round at ${page.company}.

Accuracy rules — this page will be fact-checked before publishing:
- Only include questions that are genuinely typical for this company and round. Do not attribute a question to a specific year, office or candidate.
- Do not state cutoffs, salaries, pass rates or test section timings as exact facts unless they are widely and consistently published; prefer "typically".
- Do not claim affiliation with ${page.company}.`;
}

function validate(content) {
  const issues = [];
  if (content.questions.length < MIN_QUESTIONS) issues.push(`only ${content.questions.length} questions`);
  if (content.title.length > 70) issues.push(`title is ${content.title.length} chars`);
  const text = JSON.stringify(content).toLowerCase();
  for (const phrase of BANNED_PHRASES) if (text.includes(phrase)) issues.push(`banned phrase "${phrase}"`);
  return issues;
}

async function generate(client, system, page) {
  const messages = [{ role: 'user', content: buildPrompt(page) }];
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client.beta.messages
      .stream({
        model: MODEL,
        max_tokens: 32000,
        thinking: { type: 'adaptive' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { format: { type: 'json_schema', schema: SCHEMA } },
        system,
        messages,
      })
      .finalMessage();

    if (response.stop_reason !== 'end_turn') throw new Error(`stop_reason ${response.stop_reason}`);
    const text = response.content.find((b) => b.type === 'text')?.text ?? '';
    const content = JSON.parse(text);
    const issues = validate(content);
    if (issues.length === 0) return content;

    console.log(`  validation failed: ${issues.join('; ')} — retrying once`);
    messages.push({ role: 'assistant', content: text });
    messages.push({ role: 'user', content: `Fix these issues and return the full JSON again: ${issues.join('; ')}` });
  }
  throw new Error('failed validation twice');
}

async function main() {
  const matrix = JSON.parse(await fs.readFile(MATRIX, 'utf8'));
  await fs.mkdir(OUT_DIR, { recursive: true });
  const existing = new Set((await fs.readdir(OUT_DIR)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)));

  const todo = expandMatrix(matrix)
    .filter((p) => (only ? p.slug === only : !existing.has(p.slug)))
    .slice(0, only ? 1 : limit);

  console.log(`${todo.length} page(s) to generate with ${MODEL}${isDryRun ? ' (dry run)' : ''}`);
  if (isDryRun) {
    for (const p of todo) console.log(`  ${p.slug}`);
    return;
  }

  const client = new Anthropic();
  const system = await fs.readFile(STYLE_GUIDE, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  let failed = 0;

  for (const page of todo) {
    console.log(`→ ${page.slug}`);
    try {
      const content = await generate(client, system, page);
      const out = { ...page, ...content, updated: today, reviewed: false };
      await fs.writeFile(path.join(OUT_DIR, `${page.slug}.json`), JSON.stringify(out, null, 2) + '\n');
    } catch (err) {
      failed++;
      console.error(`  ✗ ${err.message}`);
    }
  }
  console.log(`Done. ${todo.length - failed} written, ${failed} failed. Review each file, then set "reviewed": true.`);
  if (failed) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
