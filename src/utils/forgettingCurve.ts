import { WordItem } from '../types';

const MEMORY_SRS_STORAGE_KEY = 'kobuntimer_memory_srs_v1';
const DAY_MS = 86_400_000;

export interface WordMemoryRecord {
  wordId: number;
  lastReviewedAt: number;
  intervalDays: number;
  nextReviewAt: number;
  hitStreak: number;
  missCount: number;
  reviewCount: number;
}

export type WordMemoryMap = Record<number, WordMemoryRecord>;

export type ReviewReasonKind = 'overdue' | 'missed' | 'bookmarked' | 'unstudied' | 'upcoming' | 'mastered';

export interface WordReviewPriority {
  word: WordItem;
  isDue: boolean;
  urgencyScore: number;
  reasonKind: ReviewReasonKind;
  reasonLabel: string;
  daysSinceLastReview: number | null;
  intervalDays: number;
  missCount: number;
}

export interface ForgettingCurveSummary {
  dueWords: WordItem[];
  overdueCount: number;
  weakCount: number;
  studiedCount: number;
  todayReview10: WordItem[];
  prioritiesById: Record<number, WordReviewPriority>;
  memoryMap: WordMemoryMap;
}

const SRS_INTERVAL_LADDER_DAYS = [1, 3, 7, 14, 30];

export function getWordMemoryMap(): WordMemoryMap {
  try {
    const raw = localStorage.getItem(MEMORY_SRS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};

    const clean: WordMemoryMap = {};
    for (const [k, val] of Object.entries(parsed)) {
      const id = Number(k);
      if (!Number.isInteger(id) || id <= 0 || !val || typeof val !== 'object') continue;
      const r = val as Partial<WordMemoryRecord>;
      clean[id] = {
        wordId: id,
        lastReviewedAt: Number(r.lastReviewedAt) || Date.now(),
        intervalDays: Math.max(0.25, Number(r.intervalDays) || 1),
        nextReviewAt: Number(r.nextReviewAt) || Date.now(),
        hitStreak: Math.max(0, Number(r.hitStreak) || 0),
        missCount: Math.max(0, Number(r.missCount) || 0),
        reviewCount: Math.max(0, Number(r.reviewCount) || 0),
      };
    }
    return clean;
  } catch {
    return {};
  }
}

function saveWordMemoryMap(map: WordMemoryMap): void {
  try {
    localStorage.setItem(MEMORY_SRS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function recordMemoryReview(
  wordId: number,
  outcome: 'hit' | 'miss' | 'studied'
): WordMemoryRecord | null {
  if (!Number.isInteger(wordId) || wordId <= 0) return null;
  const now = Date.now();
  const map = getWordMemoryMap();
  const prev = map[wordId];

  let nextRecord: WordMemoryRecord;

  if (outcome === 'miss') {
    const prevMiss = prev ? prev.missCount : 0;
    nextRecord = {
      wordId,
      lastReviewedAt: now,
      intervalDays: 0.25,
      nextReviewAt: now,
      hitStreak: 0,
      missCount: prevMiss + 1,
      reviewCount: (prev?.reviewCount || 0) + 1,
    };
  } else if (outcome === 'hit') {
    const nextStreak = (prev?.hitStreak || 0) + 1;
    const ladderIdx = Math.min(SRS_INTERVAL_LADDER_DAYS.length - 1, Math.max(0, nextStreak - 1));
    const nextInterval = SRS_INTERVAL_LADDER_DAYS[ladderIdx];
    nextRecord = {
      wordId,
      lastReviewedAt: now,
      intervalDays: nextInterval,
      nextReviewAt: now + nextInterval * DAY_MS,
      hitStreak: nextStreak,
      missCount: prev?.missCount || 0,
      reviewCount: (prev?.reviewCount || 0) + 1,
    };
  } else {
    // 'studied' (e.g. viewed in TimerScreen)
    if (!prev) {
      nextRecord = {
        wordId,
        lastReviewedAt: now,
        intervalDays: 1,
        nextReviewAt: now + DAY_MS,
        hitStreak: 1,
        missCount: 0,
        reviewCount: 1,
      };
    } else if (prev.nextReviewAt <= now) {
      const nextInterval = Math.min(30, Math.max(1, Math.round(prev.intervalDays * 1.5)));
      nextRecord = {
        ...prev,
        lastReviewedAt: now,
        intervalDays: nextInterval,
        nextReviewAt: now + nextInterval * DAY_MS,
        hitStreak: prev.hitStreak + 1,
        reviewCount: prev.reviewCount + 1,
      };
    } else {
      nextRecord = {
        ...prev,
        lastReviewedAt: now,
        reviewCount: prev.reviewCount + 1,
      };
    }
  }

  map[wordId] = nextRecord;
  saveWordMemoryMap(map);
  return nextRecord;
}

export function getForgettingCurveSummary(params: {
  words: WordItem[];
  bookmarks: Set<number>;
  mastered: Set<number>;
  missCounts: Record<number, number>;
}): ForgettingCurveSummary {
  const { words, bookmarks, mastered, missCounts } = params;
  const now = Date.now();
  const memoryMap = getWordMemoryMap();

  const priorities: WordReviewPriority[] = [];
  const prioritiesById: Record<number, WordReviewPriority> = {};

  let overdueCount = 0;
  let weakCount = 0;
  let studiedCount = 0;

  for (const word of words) {
    const rec = memoryMap[word.id];
    const missCount = Math.max(missCounts[word.id] || 0, rec?.missCount || 0);
    const isBookmarked = bookmarks.has(word.id);
    const isMastered = mastered.has(word.id);

    if (rec || isMastered || isBookmarked || missCount > 0) {
      studiedCount += 1;
    }
    if (missCount > 0 || isBookmarked) {
      weakCount += 1;
    }

    const daysSinceLastReview = rec
      ? Math.max(0, Math.floor((now - rec.lastReviewedAt) / DAY_MS))
      : null;

    let isDue = false;
    let urgencyScore = 0;
    let reasonKind: ReviewReasonKind = 'unstudied';
    let reasonLabel = '未学習';

    if (rec && rec.nextReviewAt <= now) {
      isDue = true;
      overdueCount += 1;
      const daysOverdue = Math.max(0, (now - rec.nextReviewAt) / DAY_MS);
      urgencyScore = 1000 + daysOverdue * 60 + missCount * 35 + (isBookmarked ? 45 : 0);
      if (missCount > 0) {
        reasonKind = 'missed';
        reasonLabel = daysSinceLastReview && daysSinceLastReview > 0
          ? `${daysSinceLastReview}日経過・誤答あり`
          : '復習期日到来・誤答';
      } else if (daysSinceLastReview !== null && daysSinceLastReview >= 1) {
        reasonKind = 'overdue';
        reasonLabel = `${daysSinceLastReview}日経過（復習期日）`;
      } else {
        reasonKind = 'overdue';
        reasonLabel = '復習タイミング到来';
      }
    } else if (missCount > 0 || isBookmarked) {
      isDue = true;
      urgencyScore = 900 + missCount * 40 + (isBookmarked ? 45 : 0);
      reasonKind = missCount > 0 ? 'missed' : 'bookmarked';
      reasonLabel = missCount > 0 ? `誤答 ${missCount}回` : '要復習';
    } else if (rec && rec.nextReviewAt > now) {
      const daysUntil = (rec.nextReviewAt - now) / DAY_MS;
      urgencyScore = isMastered ? 120 - daysUntil * 5 : 260 - daysUntil * 10;
      reasonKind = isMastered ? 'mastered' : 'upcoming';
      const nextDays = Math.max(1, Math.ceil(daysUntil));
      reasonLabel = `あと${nextDays}日で復習`;
    } else if (isMastered) {
      urgencyScore = 20;
      reasonKind = 'mastered';
      reasonLabel = '定着済み';
    } else {
      urgencyScore = 400 - word.id * 0.001;
      reasonKind = 'unstudied';
      reasonLabel = '新規・未復習';
    }

    const entry: WordReviewPriority = {
      word,
      isDue,
      urgencyScore,
      reasonKind,
      reasonLabel,
      daysSinceLastReview,
      intervalDays: rec?.intervalDays || 0,
      missCount,
    };

    priorities.push(entry);
    prioritiesById[word.id] = entry;
  }

  const sorted = [...priorities].sort(
    (a, b) => b.urgencyScore - a.urgencyScore || a.word.id - b.word.id
  );

  const dueWords = sorted.filter(p => p.isDue).map(p => p.word);
  const todayReview10 = sorted.slice(0, Math.min(10, sorted.length)).map(p => p.word);

  return {
    dueWords,
    overdueCount,
    weakCount,
    studiedCount,
    todayReview10,
    prioritiesById,
    memoryMap,
  };
}
