import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Swords, AlertTriangle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { interviewService } from '../services/interviewService';
import { shareService, type ChallengeInfo } from '../services/shareService';
import SeoHead from '../components/SeoHead';
import './Auth.css';

/** Public landing for a "challenge a friend" link: same questions as the friend's session, scores compared after. */
export default function ChallengePage() {
  const { token = '' } = useParams<{ token: string }>();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [info, setInfo] = useState<ChallengeInfo | null>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    shareService.getChallenge(token)
      .then(setInfo)
      .catch((err) => setError(err?.response?.data?.message || 'This challenge link is invalid.'));
  }, [token]);

  const start = async () => {
    setStarting(true);
    setError('');
    try {
      // Server replays the friend's questions; the other fields are overridden from their session.
      const session = await interviewService.startInterview({
        technology: '-', experienceLevel: 'Junior', totalQuestions: 3, interviewMode: 'basic', challengeToken: token,
      });
      navigate(`/interview/basic/${session.sessionId}`, { state: { firstResponse: session } });
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(apiMsg || 'Could not start the challenge. Please try again.');
      setStarting(false);
    }
  };

  const registerUrl = info
    ? `/register?ref=${encodeURIComponent(info.referralCode)}&challenge=${encodeURIComponent(token)}`
    : '/register';

  return (
    <div className="auth-container">
      <SeoHead title="You've been challenged" description="Same interview questions as your friend — can you beat their score?" noIndex />
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-logo"><Swords size={32} aria-hidden /></div>
          {info ? (
            <>
              <h1>{info.challengerName} scored {info.score.toFixed(1)}/10</h1>
              <p>
                {info.round} mock interview · {info.experienceLevel} · {info.totalQuestions} question{info.totalQuestions === 1 ? '' : 's'}.
                You get the exact same questions — can you beat them?
              </p>
            </>
          ) : (
            <h1>{error ? 'Challenge unavailable' : 'Loading challenge…'}</h1>
          )}
        </div>

        {error && (
          <div className="auth-error" role="alert"><AlertTriangle size={16} aria-hidden /> {error}</div>
        )}

        {info && !authLoading && (
          isAuthenticated ? (
            <button className="auth-btn" onClick={start} disabled={starting}>
              {starting ? 'Starting…' : 'Accept challenge (uses 1 Basic credit)'}
            </button>
          ) : (
            <>
              <Link className="auth-btn" to={registerUrl} style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}>
                Sign up free & accept
              </Link>
              <p className="auth-footer">
                New accounts get 2 free text interviews + 1 voice interview — and joining via
                {` ${info.challengerName.split(' ')[0]}`}'s link can earn you both a bonus voice interview.
                Already have an account?{' '}
                <Link to="/login" state={{ from: { pathname: `/challenge/${token}` } }}>Log in</Link>
              </p>
            </>
          )
        )}
      </div>
    </div>
  );
}
