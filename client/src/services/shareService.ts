import api from './api';

export interface ChallengeInfo {
  challengerName: string;
  score: number;
  round: string;
  experienceLevel: string;
  totalQuestions: number;
  referralCode: string;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  score: number;
  isMe: boolean;
}

export interface WeeklyLeaderboard {
  round: string;
  weekStart: string;
  weekEnd: string;
  participants: number;
  entries: LeaderboardEntry[];
  myRank?: number;
  myScore?: number;
  myShareToken?: string;
  showOnLeaderboard: boolean;
}

export interface ResumeRoast {
  score: number;
  headline: string;
  roasts: string[];
  fixes: string[];
}

export const shareService = {
  async getChallenge(token: string): Promise<ChallengeInfo> {
    const { data } = await api.get<ChallengeInfo>(`/share/challenge/${encodeURIComponent(token)}`);
    return data;
  },

  async getLeaderboard(round: string): Promise<WeeklyLeaderboard> {
    const { data } = await api.get<WeeklyLeaderboard>('/leaderboard', { params: { round } });
    return data;
  },

  async setLeaderboardVisibility(show: boolean): Promise<void> {
    await api.put('/leaderboard/visibility', { show });
  },

  /** Anonymous; pass either a PDF/DOCX file or pasted text. */
  async roastResume(input: { file?: File; text?: string }): Promise<ResumeRoast> {
    const form = new FormData();
    if (input.file) form.append('file', input.file);
    else form.append('text', input.text ?? '');
    const { data } = await api.post<Partial<ResumeRoast>>('/tools/resume-roast', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    // The body is the model's JSON verbatim — normalise so a missing field can't crash the page.
    const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
    return {
      score: Math.min(10, Math.max(1, Math.round(Number(data.score) || 1))),
      headline: typeof data.headline === 'string' ? data.headline : 'Roast complete.',
      roasts: list(data.roasts),
      fixes: list(data.fixes),
    };
  },
};

/** Shared helper: LinkedIn share URL for any public link. */
export const linkedInShareUrl = (url: string) =>
  `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;

/** Shared helper: WhatsApp share (the main channel for friend-to-friend links in India). */
export const whatsAppShareUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
