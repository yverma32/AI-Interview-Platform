import { Link } from 'react-router-dom';
import { Target } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import { pseoPages, type PseoPage } from '../content/pseo/pages';
import './Blog.css';

// Hub page: links every company × round page so crawlers find them and link equity flows.
export default function InterviewQuestionsIndexPage() {
  const byCompany = new Map<string, PseoPage[]>();
  for (const p of pseoPages) byCompany.set(p.company, [...(byCompany.get(p.company) ?? []), p]);

  return (
    <div className="blog-page">
      <SeoHead
        title="Company Interview Questions & Model Answers"
        description="Real interview questions with model answers for TCS, Infosys, Wipro, Accenture, Cognizant, Amazon, Google, Razorpay and more — round by round. Practice each round free with an AI interviewer."
        canonical="/interview-questions"
      />

      <header className="blog-nav">
        <Link to="/" className="blog-brand">
          <Target size={22} aria-hidden />
          <span>PrepFinity</span>
        </Link>
        <nav className="blog-nav-links">
          <Link to="/blog" className="nav-link">Blog</Link>
          <Link to="/pricing" className="nav-link">Pricing</Link>
          <Link to="/register" className="nav-cta">Get Started</Link>
        </nav>
      </header>

      <section className="blog-hero">
        <h1 className="blog-hero-title">Interview questions by company</h1>
        <p className="blog-hero-sub">Pick a company and round. Every page has the questions, model answers, and a free mock round.</p>
      </section>

      <section className="blog-list">
        {[...byCompany].map(([company, pages]) => (
          <div key={company} className="blog-card">
            <h2 className="blog-card-title">{company}</h2>
            <ul>
              {pages.map((p) => (
                <li key={p.slug}><Link to={`/interview-questions/${p.slug}`}>{p.round}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
