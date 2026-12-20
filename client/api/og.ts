import { ImageResponse } from '@vercel/og';

// Vercel Edge Function: GET /api/og?score=8.2&round=System%20Design&persona=Priya → 1200x630 PNG.
// Used as og:image by the API's share page (ShareController) so LinkedIn shows the actual score.
// Inputs are validated/whitelisted so nobody can render arbitrary text on our domain.
export const config = { runtime: 'edge' };

const PERSONAS = new Set(['Alex', 'Priya', 'Rohan', 'Ananya', 'Vikram']);

type Node = { type: string; props: { style?: Record<string, unknown>; children?: unknown } };
const el = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });

export function parseParams(url: string) {
  const q = new URL(url).searchParams;
  const n = Number(q.get('score'));
  const score = Number.isFinite(n) && n >= 0 && n <= 10 ? n.toFixed(1) : null;
  const rawRound = q.get('round') ?? '';
  const round = /^[\w .#+/-]{1,30}$/.test(rawRound) ? rawRound : 'Mock';
  const rawPersona = q.get('persona') ?? '';
  const persona = PERSONAS.has(rawPersona) ? rawPersona : null;
  return { score, round, persona };
}

export default function handler(req: Request) {
  const { score, round, persona } = parseParams(req.url);
  const subtitle = `${round} mock interview${persona ? ` with ${persona}` : ''}`;

  const tree = el('div', {
    width: 1200, height: 630, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
    padding: '56px 72px', background: 'linear-gradient(135deg, #0B0F24 0%, #1a1040 100%)', color: '#e8e8f0',
    fontFamily: 'sans-serif',
  }, [
    el('div', { display: 'flex', fontSize: 34, color: '#00f0ff', letterSpacing: 2 }, 'PREPFINITY'),
    el('div', { display: 'flex', flexDirection: 'column' }, [
      el('div', { display: 'flex', alignItems: 'flex-end' }, [
        el('div', { display: 'flex', fontSize: 150, fontWeight: 800, color: '#ff2bd6', lineHeight: 1 }, score ?? '—'),
        el('div', { display: 'flex', fontSize: 72, marginLeft: 16, marginBottom: 14, color: '#9a9ab8' }, '/ 10'),
      ]),
      el('div', { display: 'flex', fontSize: 46, marginTop: 16 }, subtitle),
    ]),
    el('div', { display: 'flex', fontSize: 30, color: '#9a9ab8' }, 'AI mock interviews - try this round free at prepfinity.co'),
  ]);

  return new ImageResponse(tree as unknown as ConstructorParameters<typeof ImageResponse>[0], {
    width: 1200,
    height: 630,
    headers: { 'Cache-Control': 'public, max-age=86400, immutable' },
  });
}
