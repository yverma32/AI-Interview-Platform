import { Link, Navigate, useParams } from 'react-router-dom';
import { Target, ArrowLeft, ArrowRight, Calendar } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import { pseoBySlug, pseoPages } from '../content/pseo/pages';
import './Blog.css';

const SITE = 'https://prepfinity.co';

export default function InterviewQuestionsPage() {
  const { slug } = useParams<{ slug: string }>();
  const page = slug ? pseoBySlug.get(slug) : undefined;
  if (!page) return <Navigate to="/interview-questions" replace />;

  const url = `${SITE}/interview-questions/${page.slug}`;
  const practiceHref = `/register?round=${page.roundType}&track=${page.track}`;
  const related = pseoPages.filter((p) => p.slug !== page.slug && p.company === page.company);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: page.questions.map((q) => ({
        '@type': 'Question',
        name: q.question,
        acceptedAnswer: { '@type': 'Answer', text: q.answer },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Interview Questions', item: `${SITE}/interview-questions` },
        { '@type': 'ListItem', position: 3, name: page.title, item: url },
      ],
    },
  ];

  const cta = (
    <Link to={practiceHref} className="btn btn-primary btn-lg pseo-cta">
      Practice the {page.company} {page.round} free <ArrowRight size={18} aria-hidden />
    </Link>
  );

  return (
    <div className="blog-page blog-post">
      <SeoHead
        title={page.title}
        description={page.description}
        canonical={`/interview-questions/${page.slug}`}
        type="article"
        noIndex={!page.reviewed}
        jsonLd={jsonLd}
      />

      <header className="blog-nav">
        <Link to="/" className="blog-brand">
          <Target size={22} aria-hidden />
          <span>PrepFinity</span>
        </Link>
        <nav className="blog-nav-links">
          <Link to="/interview-questions" className="nav-link">Questions</Link>
          <Link to="/blog" className="nav-link">Blog</Link>
          <Link to="/register" className="nav-cta">Get Started</Link>
        </nav>
      </header>

      <article className="blog-article">
        <Link to="/interview-questions" className="blog-back">
          <ArrowLeft size={16} aria-hidden /> All companies
        </Link>

        <h1 className="blog-article-title">{page.title}</h1>
        <div className="blog-article-meta">
          <span><Calendar size={14} aria-hidden /> Updated {page.updated}</span>
          <span>{page.questions.length} questions with model answers</span>
        </div>

        <div className="blog-article-body">
          <p>{page.intro}</p>
          {cta}

          <h2>How the {page.company} {page.round} works</h2>
          <ol>{page.process.map((s) => <li key={s}>{s}</li>)}</ol>

          <h2>{page.company} {page.round} questions and model answers</h2>
          {page.questions.map((q, i) => (
            <section key={q.question}>
              <h3>{i + 1}. {q.question}</h3>
              <p><em>Topic: {q.topic}</em></p>
              {q.answer.split('\n\n').map((para) => <p key={para}>{para}</p>)}
            </section>
          ))}

          <h2>Tips to clear this round</h2>
          <ul>{page.tips.map((t) => <li key={t}>{t}</li>)}</ul>

          <h2>Rehearse it out loud</h2>
          <p>
            Reading model answers is not the same as saying them under pressure. Run a mock {page.round.toLowerCase()} with
            an AI interviewer tuned to {page.company}-style questions, get scored on every answer, and see which topics you
            need to fix.
          </p>
          {cta}

          {related.length > 0 && (
            <>
              <h2>More {page.company} rounds</h2>
              <ul>
                {related.map((r) => (
                  <li key={r.slug}><Link to={`/interview-questions/${r.slug}`}>{r.title}</Link></li>
                ))}
              </ul>
            </>
          )}
        </div>
      </article>

      <footer className="blog-footer">
        <div className="footer-brand">
          <Target size={16} aria-hidden />
          <span>PrepFinity</span>
        </div>
        <div className="footer-links">
          <Link to="/">Home</Link>
          <Link to="/interview-questions">Interview Questions</Link>
          <Link to="/blog">Blog</Link>
          <Link to="/pricing">Pricing</Link>
        </div>
      </footer>
    </div>
  );
}
