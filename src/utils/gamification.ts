import { WordItem } from '../types';
import { getTodayKey, recordDailyAccuracyEvent } from './history';
import { recordMemoryReview } from './forgettingCurve';
import { markWordDiscovered } from './codex';

const GAMIFICATION_STORAGE_KEY = 'kobuntimer_gamification_v1';

export interface GamificationStats {
  bestKarutaCombo: number;
  totalKarutaCorrect: number;
  karutaSessionsPlayed: number;
  totalFlashcardsReviewed: number;
  bestTimeAttackScore: number;
  bestMemorySeconds: number | null;
  memoryClears: number;
  bestSushidaPlates: number;
  bestSushidaProfit: number | null;
  wordMissCounts: Record<number, number>;
}

export function getGamificationStats(): GamificationStats {
  try {
    const raw = localStorage.getItem(GAMIFICATION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const rawMiss = parsed.wordMissCounts && typeof parsed.wordMissCounts === 'object'
        ? parsed.wordMissCounts
        : {};
      const cleanMiss: Record<number, number> = {};
      for (const [k, v] of Object.entries(rawMiss)) {
        const id = Number(k);
        const count = Number(v);
        if (Number.isInteger(id) && id > 0 && Number.isFinite(count) && count > 0) {
          cleanMiss[id] = count;
        }
      }
      return {
        bestKarutaCombo: Number(parsed.bestKarutaCombo) || 0,
        totalKarutaCorrect: Number(parsed.totalKarutaCorrect) || 0,
        karutaSessionsPlayed: Number(parsed.karutaSessionsPlayed) || 0,
        totalFlashcardsReviewed: Number(parsed.totalFlashcardsReviewed) || 0,
        bestTimeAttackScore: Number(parsed.bestTimeAttackScore) || 0,
        bestMemorySeconds:
          parsed.bestMemorySeconds !== null && parsed.bestMemorySeconds !== undefined && Number.isFinite(Number(parsed.bestMemorySeconds))
            ? Number(parsed.bestMemorySeconds)
            : null,
        memoryClears: Number(parsed.memoryClears) || 0,
        bestSushidaPlates: Number(parsed.bestSushidaPlates) || 0,
        bestSushidaProfit:
          parsed.bestSushidaProfit !== null &&
          parsed.bestSushidaProfit !== undefined &&
          Number.isFinite(Number(parsed.bestSushidaProfit))
            ? Number(parsed.bestSushidaProfit)
            : null,
        wordMissCounts: cleanMiss,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    bestKarutaCombo: 0,
    totalKarutaCorrect: 0,
    karutaSessionsPlayed: 0,
    totalFlashcardsReviewed: 0,
    bestTimeAttackScore: 0,
    bestMemorySeconds: null,
    memoryClears: 0,
    bestSushidaPlates: 0,
    bestSushidaProfit: null,
    wordMissCounts: {},
  };
}

function saveGamificationStats(stats: GamificationStats): void {
  try {
    localStorage.setItem(GAMIFICATION_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

export function recordWordMiss(wordId: number): GamificationStats {
  recordMemoryReview(wordId, 'miss');
  recordDailyAccuracyEvent(false);
  markWordDiscovered(wordId);
  const prev = getGamificationStats();
  const nextMiss = { ...prev.wordMissCounts };
  nextMiss[wordId] = (nextMiss[wordId] || 0) + 1;
  const next: GamificationStats = {
    ...prev,
    wordMissCounts: nextMiss,
  };
  saveGamificationStats(next);
  return next;
}

export function recordWordHit(wordId: number): GamificationStats {
  recordMemoryReview(wordId, 'hit');
  recordDailyAccuracyEvent(true);
  markWordDiscovered(wordId);
  const prev = getGamificationStats();
  if (!prev.wordMissCounts[wordId]) return prev;
  const nextMiss = { ...prev.wordMissCounts };
  if (nextMiss[wordId] <= 1) {
    delete nextMiss[wordId];
  } else {
    nextMiss[wordId] = nextMiss[wordId] - 1;
  }
  const next: GamificationStats = {
    ...prev,
    wordMissCounts: nextMiss,
  };
  saveGamificationStats(next);
  return next;
}

export function recordWordStudied(wordId: number): void {
  recordMemoryReview(wordId, 'studied');
  markWordDiscovered(wordId);
}

export function recordKarutaResult(correctCount: number, maxCombo: number): GamificationStats {
  const prev = getGamificationStats();
  const next: GamificationStats = {
    ...prev,
    bestKarutaCombo: Math.max(prev.bestKarutaCombo, maxCombo),
    totalKarutaCorrect: prev.totalKarutaCorrect + Math.max(0, correctCount),
    karutaSessionsPlayed: prev.karutaSessionsPlayed + 1,
  };
  saveGamificationStats(next);
  return next;
}

export function recordTimeAttackScore(score: number, bestCombo: number, correctCount: number): GamificationStats {
  const prev = getGamificationStats();
  const next: GamificationStats = {
    ...prev,
    bestTimeAttackScore: Math.max(prev.bestTimeAttackScore, score),
    bestKarutaCombo: Math.max(prev.bestKarutaCombo, bestCombo),
    totalKarutaCorrect: prev.totalKarutaCorrect + Math.max(0, correctCount),
    karutaSessionsPlayed: prev.karutaSessionsPlayed + 1,
  };
  saveGamificationStats(next);
  return next;
}

export function recordMemoryClear(seconds: number): GamificationStats {
  const prev = getGamificationStats();
  const validSec = Math.max(1, Math.round(seconds));
  const next: GamificationStats = {
    ...prev,
    memoryClears: prev.memoryClears + 1,
    bestMemorySeconds:
      prev.bestMemorySeconds === null ? validSec : Math.min(prev.bestMemorySeconds, validSec),
  };
  saveGamificationStats(next);
  return next;
}

export function recordFlashcardReviewed(count: number): GamificationStats {
  const prev = getGamificationStats();
  const next: GamificationStats = {
    ...prev,
    totalFlashcardsReviewed: prev.totalFlashcardsReviewed + Math.max(0, count),
  };
  saveGamificationStats(next);
  return next;
}

export function recordSushidaResult(
  platesEaten: number,
  netProfitYen: number,
  bestCombo: number
): GamificationStats {
  const prev = getGamificationStats();
  const next: GamificationStats = {
    ...prev,
    bestSushidaPlates: Math.max(prev.bestSushidaPlates, Math.max(0, platesEaten)),
    bestSushidaProfit:
      prev.bestSushidaProfit === null
        ? netProfitYen
        : Math.max(prev.bestSushidaProfit, netProfitYen),
    bestKarutaCombo: Math.max(prev.bestKarutaCombo, bestCombo),
    totalKarutaCorrect: prev.totalKarutaCorrect + Math.max(0, platesEaten),
    karutaSessionsPlayed: prev.karutaSessionsPlayed + 1,
  };
  saveGamificationStats(next);
  return next;
}

const CELEBRATED_RANK_KEY = 'kobuntimer_celebrated_rank_level_v1';

export interface JapaneseRankInfo {
  level: number;
  title: string;
  sealText: string;
  subtitle: string;
  nextRequirement: string;
  nextRankTitle: string | null;
  progressPct: number;
  score: number;
}

export const RANKS: Array<{
  level: number;
  title: string;
  sealText: string;
  subtitle: string;
  minScore: number;
}> = [
  { level: 1, title: '入門・門人', sealText: '門', subtitle: '古文の扉を開き、学び始めたばかり', minScore: 0 },
  { level: 2, title: '初段', sealText: '初', subtitle: '基礎の単語と韻律が身につき始める', minScore: 20 },
  { level: 3, title: '二段', sealText: '弐', subtitle: '多義語や品詞の見分けが安定する', minScore: 55 },
  { level: 4, title: '三段', sealText: '参', subtitle: '連勝を重ね古典の読解力が高まる', minScore: 110 },
  { level: 5, title: '師範代', sealText: '代', subtitle: '難解な古語も自在に読み解く実力者', minScore: 190 },
  { level: 6, title: '師範', sealText: '師', subtitle: '古典世界の教養を極めし伝承者', minScore: 300 },
  { level: 7, title: '奥義・大師範', sealText: '極', subtitle: '全古文単語を統べる最高位の達人', minScore: 450 },
];

export function getJapaneseRank(
  masteredCount: number,
  totalStudySeconds: number,
  streakDays: number,
  bestKarutaCombo = 0,
  totalWordsLearned = 0
): JapaneseRankInfo {
  const studyMinutes = Math.floor(totalStudySeconds / 60);
  const score =
    Math.max(0, totalWordsLearned) * 1 +
    Math.max(0, masteredCount) * 3 +
    Math.max(0, bestKarutaCombo) * 4 +
    Math.max(0, studyMinutes) +
    Math.max(0, streakDays) * 5;

  let current = RANKS[0];
  let nextRank: (typeof RANKS)[number] | null = RANKS[1];

  for (let i = 0; i < RANKS.length; i++) {
    if (score >= RANKS[i].minScore) {
      current = RANKS[i];
      nextRank = RANKS[i + 1] || null;
    }
  }

  if (!nextRank || current.level === RANKS[RANKS.length - 1].level) {
    return {
      ...current,
      nextRankTitle: null,
      nextRequirement: '最高位「奥義・大師範」に到達しました',
      progressPct: 100,
      score,
    };
  }

  const span = Math.max(1, nextRank.minScore - current.minScore);
  const gained = score - current.minScore;
  const progressPct = Math.min(99, Math.max(4, Math.round((gained / span) * 100)));

  return {
    ...current,
    nextRankTitle: nextRank.title,
    nextRequirement: `次の段位「${nextRank.title}」まであと ${Math.max(1, nextRank.minScore - score)} 精進`,
    progressPct,
    score,
  };
}

export function getLastCelebratedRankLevel(): number {
  try {
    const raw = localStorage.getItem(CELEBRATED_RANK_KEY);
    if (raw) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 1) return n;
    }
  } catch {
    // ignore
  }
  return 1;
}

export function setLastCelebratedRankLevel(level: number): void {
  try {
    localStorage.setItem(CELEBRATED_RANK_KEY, String(level));
  } catch {
    // ignore
  }
}

export interface StampBadge {
  id: string;
  seal: string;
  title: string;
  condition: string;
  unlocked: boolean;
}

export function getStampCollection(params: {
  masteredCount: number;
  totalStudySeconds: number;
  streakDays: number;
  sessionsCount: number;
  bestKarutaCombo: number;
  totalFlashcardsReviewed: number;
  bestTimeAttackScore?: number;
  memoryClears?: number;
  bestSushidaPlates?: number;
}): StampBadge[] {
  const {
    masteredCount,
    totalStudySeconds,
    streakDays,
    sessionsCount,
    bestKarutaCombo,
    totalFlashcardsReviewed,
    bestTimeAttackScore = 0,
    memoryClears = 0,
    bestSushidaPlates = 0,
  } = params;

  return [
    {
      id: 'first_session',
      seal: '初',
      title: '初稽古',
      condition: '初めて学習を完了する',
      unlocked: sessionsCount >= 1 || totalStudySeconds >= 5,
    },
    {
      id: 'streak_3',
      seal: '三',
      title: '三日精進',
      condition: '連続3日間学習する',
      unlocked: streakDays >= 3,
    },
    {
      id: 'master_10',
      seal: '拾',
      title: '十語習得',
      condition: '10語を「習得済み」にする',
      unlocked: masteredCount >= 10,
    },
    {
      id: 'master_50',
      seal: '伍',
      title: '五十語達成',
      condition: '50語を「習得済み」にする',
      unlocked: masteredCount >= 50,
    },
    {
      id: 'master_100',
      seal: '百',
      title: '百語制覇',
      condition: '100語を「習得済み」にする',
      unlocked: masteredCount >= 100,
    },
    {
      id: 'karuta_5',
      seal: '連',
      title: 'かるた五連勝',
      condition: '四択道場で5連続正解',
      unlocked: bestKarutaCombo >= 5,
    },
    {
      id: 'karuta_10',
      seal: '達',
      title: 'かるた達人',
      condition: '四択道場で10連続正解',
      unlocked: bestKarutaCombo >= 10,
    },
    {
      id: 'flashcard_30',
      seal: '札',
      title: 'めくり三十札',
      condition: 'めくり稽古で30枚復習する',
      unlocked: totalFlashcardsReviewed >= 30,
    },
    {
      id: 'timeattack_100',
      seal: '疾',
      title: '疾風百点',
      condition: '60秒タイムアタックで100点以上',
      unlocked: bestTimeAttackScore >= 100,
    },
    {
      id: 'memory_3',
      seal: '合',
      title: '札合達人',
      condition: '古文神経衰弱を3回制覇する',
      unlocked: memoryClears >= 3,
    },
    {
      id: 'sushida_profit',
      seal: '寿',
      title: '古文寿司打・黒字御礼',
      condition: '古文寿司打で31皿以上（お得！）を達成する',
      unlocked: bestSushidaPlates >= 31,
    },
  ];
}

/**
 * 日付ごとに固定で1語選ばれる「今日の一語（おみくじ）」
 */
export function getDailyOmikujiWord(words: WordItem[]): WordItem | null {
  if (!words || words.length === 0) return null;
  const key = getTodayKey();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 1000003;
  }
  const idx = Math.abs(hash) % words.length;
  return words[idx];
}
