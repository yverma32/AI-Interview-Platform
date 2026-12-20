import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trophy, Share2 } from 'lucide-react';
import { shareService, linkedInShareUrl, type WeeklyLeaderboard } from '../services/shareService';
import './Leaderboard.css';

// The weekly "public challenge": every round has a board; System Design Sunday is the headline one.
const ROUNDS = [
  { id: 'system_design', label: 'System Design Sunday' },
  { id: 'dsa', label: 'DSA' },
  { id: 'tech', label: 'Tech' },
  { id: 'hr', label: 'HR' },
  { id: 'resume', label: 'Resume' },
];

export default function LeaderboardPage() {
  const navigate = useNavigate();
  const [round, setRound] = useState('system_design');
  const [board, setBoard] = useState<WeeklyLeaderboard | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setBoard(null);
    setError('');
    shareService.getLeaderboard(round).then(setBoard).catch(() => setError('Could not load the leaderboard.'));
  }, [round]);

  // "Share my rank" shares the scorecard of the user's best session on this board this week.
  const shareUrl = board?.myShareToken ? `${window.location.origin}/s/${board.myShareToken}` : null;

  const toggleVisibility = async () => {
    if (!board) return;
    await shareService.setLeaderboardVisibility(!board.showOnLeaderboard);
    setBoard(await shareService.getLeaderboard(round));
  };

  const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  return (
    <div className="leaderboard-page">
      <div className="leaderboard-container">
        <button className="btn btn-ghost btn-sm leaderboard-back" onClick={() => navigate('/dashboard')}>← Back to Dashboard</button>

        <header className="leaderboard-header">
          <Trophy size={28} aria-hidden />
          <div>
            <h1>Weekly Challenge</h1>
            {board && <p>{fmt(board.weekStart)} – {fmt(new Date(new Date(board.weekEnd).getTime() - 1).toISOString())} · resets Monday 00:00 IST · best score counts</p>}
          </div>
        </header>

        <div className="leaderboard-tabs" role="tablist">
          {ROUNDS.map((r) => (
            <button
              key={r.id}
              role="tab"
              aria-selected={round === r.id}
              className={`leaderboard-tab${round === r.id ? ' selected' : ''}`}
              onClick={() => setRound(r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>

        {error && <p className="leaderboard-empty">{error}</p>}
        {!board && !error && <p className="leaderboard-empty">Loading…</p>}

        {board && (
          <>
            <div className="leaderboard-me">
              {board.myRank ? (
                <span>You're <strong>#{board.myRank}</strong> of {board.participants} with {board.myScore?.toFixed(1)}/10</span>
              ) : board.myScore != null ? (
                <span>Your best this week: {board.myScore.toFixed(1)}/10 (hidden from the board)</span>
              ) : (
                <span>You haven't played this round this week.</span>
              )}
              <div className="leaderboard-me-actions">
                {shareUrl && board.myRank && (
                  <a className="btn btn-secondary btn-sm" href={linkedInShareUrl(shareUrl)} target="_blank" rel="noopener noreferrer">
                    <Share2 size={14} aria-hidden /> Share my rank
                  </a>
                )}
                <button className="btn btn-primary btn-sm" onClick={() => navigate(`/interview/setup?round=${round}`)}>
                  {board.myScore != null ? 'Beat your score' : 'Play this round'}
                </button>
              </div>
            </div>

            {board.entries.length === 0 ? (
              <p className="leaderboard-empty">No scores yet this week — be the first.</p>
            ) : (
              <ol className="leaderboard-list">
                {board.entries.map((e) => (
                  <li key={e.rank} className={e.isMe ? 'me' : undefined}>
                    <span className="lb-rank">#{e.rank}</span>
                    <span className="lb-name">{e.name}{e.isMe ? ' (you)' : ''}</span>
                    <span className="lb-score">{e.score.toFixed(1)}</span>
                  </li>
                ))}
              </ol>
            )}

            <label className="leaderboard-optout">
              <input type="checkbox" checked={board.showOnLeaderboard} onChange={toggleVisibility} />
              Show me on public leaderboards (first name + last initial only)
            </label>
          </>
        )}
      </div>
    </div>
  );
}
