import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Flame, AlertTriangle, Wrench, Share2, MessageCircle } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import { shareService, linkedInShareUrl, whatsAppShareUrl, type ResumeRoast } from '../services/shareService';
import './ResumeRoast.css';

/** Free, no-signup resume roast — the top-of-funnel tool people pass around. */
export default function ResumeRoastPage() {
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [roast, setRoast] = useState<ResumeRoast | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const pageUrl = 'https://prepfinity.co/roast'; // constant: this page is pre-rendered (no window at build time)

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!file && text.trim().length < 200) {
      setError('Upload your resume (PDF/DOCX) or paste the full text — at least a few lines.');
      return;
    }
    setLoading(true);
    try {
      setRoast(await shareService.roastResume(file ? { file } : { text }));
    } catch (err: unknown) {
      const res = (err as { response?: { status?: number; data?: { message?: string } } })?.response;
      setError(res?.status === 429
        ? 'You\'ve used your free roasts for this hour. Sign up for a full mock interview instead!'
        : res?.data?.message || 'The roaster jammed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="roast-page">
      <SeoHead
        title="Free Resume Roast — brutally honest AI feedback in 30 seconds"
        description="Upload your resume and get a funny, brutally honest roast plus concrete fixes from an AI recruiter. Free, no sign-up."
        canonical="/roast"
      />
      <div className="roast-container">
        <Link to="/" className="roast-brand">Prepfinity</Link>
        <header className="roast-header">
          <Flame size={36} aria-hidden />
          <h1>Resume Roast</h1>
          <p>Brutally honest, slightly funny, actually useful. Free — no sign-up. Your resume isn't stored.</p>
        </header>

        {!roast && (
          <form className="roast-form" onSubmit={submit}>
            <label className="roast-file">
              <span>Upload PDF or DOCX</span>
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
            {!file && (
              <>
                <div className="roast-or">or paste it</div>
                <textarea
                  className="textarea"
                  rows={10}
                  maxLength={15000}
                  placeholder="Paste your resume text here…"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </>
            )}
            {error && <div className="roast-error" role="alert"><AlertTriangle size={16} aria-hidden /> {error}</div>}
            <button className="btn btn-primary btn-lg" type="submit" disabled={loading}>
              {loading ? 'Roasting…' : 'Roast my resume 🔥'}
            </button>
          </form>
        )}

        {roast && (
          <section className="roast-result" aria-live="polite">
            <div className="roast-score"><span>{roast.score}</span>/10 shortlist odds</div>
            <h2>{roast.headline}</h2>

            <h3><Flame size={18} aria-hidden /> The roast</h3>
            <ul>{roast.roasts.map((r, i) => <li key={i}>{r}</li>)}</ul>

            <h3><Wrench size={18} aria-hidden /> How to fix it</h3>
            <ul>{roast.fixes.map((f, i) => <li key={i}>{f}</li>)}</ul>

            <div className="roast-share">
              <a className="btn btn-secondary" href={whatsAppShareUrl(`My resume got roasted: "${roast.headline}" 😭 Roast yours free: ${pageUrl}`)} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={16} aria-hidden /> Send to friends
              </a>
              <a className="btn btn-secondary" href={linkedInShareUrl(pageUrl)} target="_blank" rel="noopener noreferrer">
                <Share2 size={16} aria-hidden /> Share on LinkedIn
              </a>
              <button className="btn btn-ghost" onClick={() => { setRoast(null); setFile(null); setText(''); }}>
                Roast another
              </button>
            </div>

            <div className="roast-cta">
              <p>Resume fixed? Now practise the interview. Get 2 free text interviews + 1 voice interview with an AI interviewer.</p>
              <Link className="btn btn-primary btn-lg" to="/register">Start a free mock interview</Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
