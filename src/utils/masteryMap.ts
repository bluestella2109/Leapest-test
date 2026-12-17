import { KOBUN_CHAPTERS, KobunPartDefinition, WordItem } from '../types';
import { getWordMemoryMap, WordMemoryMap } from './forgettingCurve';

export type WordMasteryStatus = 'mastered' | 'weak' | 'review' | 'unstudied';

export interface WordMasteryEntry {
  word: WordItem;
  status: WordMasteryStatus;
  missCount: number;
  isBookmarked: boolean;
  isOverdue: boolean;
  reasonLabel: string;
}

export interface MasteryBlockSummary {
  blockId: string;
  chapterId: string;
  label: string;
  startNo: number;
  endNo: number;
  entries: WordMasteryEntry[];
  masteredCount: number;
  weakCount: number;
  reviewCount: number;
  unstudiedCount: number;
  dominantStatus: WordMasteryStatus;
  masteryPct: number;
  focusWordIds: number[];
}

export interface ChapterMasterySummary {
  chapter: KobunPartDefinition;
  landmarkName: string;
  landmarkDesc: string;
  entries: WordMasteryEntry[];
  blocks: MasteryBlockSummary[];
  totalCount: number;
  masteredCount: number;
  weakCount: number;
  reviewCount: number;
  unstudiedCount: number;
  /** 0: 墨絵(未着手), 1: 着手(淡彩), 2: 過半数(本彩), 3: 制覇(極彩・金箔) */
  growthTier: 0 | 1 | 2 | 3;
  masteryPct: number;
  focusWordIds: number[];
}

const CHAPTER_LANDMARKS: Record<string, { name: string; desc: string }> = {
  ch1: { name: '一ノ関所', desc: '基本語・旅の入口' },
  ch2: { name: '二ノ茶屋', desc: '心情・感覚の語' },
  ch3: { name: '三ノ寺子屋', desc: '敬語・宮廷の知' },
  ch4: { name: '四ノ五重塔', desc: '重要多義語の中枢' },
  ch5: { name: '五ノ商家蔵', desc: '文脈・推量・論理' },
  ch6: { name: '六ノ大手門', desc: '和歌・故事・風景' },
  ch7: { name: '七ノ天守閣', desc: '難関仕上げの頂' },
};

export function classifyWordMastery(
  word: WordItem,
  params: {
    mastered: Set<number>;
    bookmarks: Set<number>;
    missCounts: Record<number, number>;
    memoryMap: WordMemoryMap;
    now: number;
  }
): WordMasteryEntry {
  const { mastered, bookmarks, missCounts, memoryMap, now } = params;
  const rec = memoryMap[word.id];
  const missCount = Math.max(missCounts[word.id] || 0, rec?.missCount || 0);
  const isBookmarked = bookmarks.has(word.id);
  const isMastered = mastered.has(word.id);
  const isOverdue = Boolean(rec && rec.nextReviewAt <= now);

  let status: WordMasteryStatus = 'unstudied';
  let reasonLabel = '未着手';

  if (missCount > 0 && !isMastered) {
    status = 'weak';
    reasonLabel = `誤答 ${missCount}回`;
  } else if (isBookmarked && !isMastered) {
    status = 'review';
    reasonLabel = '苦手印';
  } else if (isOverdue) {
    status = missCount > 0 ? 'weak' : 'review';
    reasonLabel = missCount > 0 ? `期日到来・誤答${missCount}回` : '忘却曲線 要復習';
  } else if (isMastered || (rec && rec.hitStreak >= 2)) {
    status = 'mastered';
    reasonLabel = isMastered ? '習得済み' : `連続正解 ${rec?.hitStreak || 1}回`;
  } else if (rec) {
    status = 'review';
    reasonLabel = '学習中';
  }

  return {
    word,
    status,
    missCount,
    isBookmarked,
    isOverdue,
    reasonLabel,
  };
}

export function buildChapterMasteryMap(params: {
  words: WordItem[];
  mastered: Set<number>;
  bookmarks: Set<number>;
  missCounts: Record<number, number>;
}): ChapterMasterySummary[] {
  const { words, mastered, bookmarks, missCounts } = params;
  const memoryMap = getWordMemoryMap();
  const now = Date.now();

  return KOBUN_CHAPTERS.map(chapter => {
    const slice = words
      .filter(w => w.id >= chapter.start && w.id <= chapter.end)
      .sort((a, b) => a.id - b.id);

    const entries = slice.map(w =>
      classifyWordMastery(w, { mastered, bookmarks, missCounts, memoryMap, now })
    );

    const masteredCount = entries.filter(e => e.status === 'mastered').length;
    const weakCount = entries.filter(e => e.status === 'weak').length;
    const reviewCount = entries.filter(e => e.status === 'review').length;
    const unstudiedCount = entries.filter(e => e.status === 'unstudied').length;
    const totalCount = entries.length;
    const touchedCount = totalCount - unstudiedCount;
    const masteryPct = totalCount > 0 ? Math.round((masteredCount / totalCount) * 100) : 0;

    let growthTier: 0 | 1 | 2 | 3 = 0;
    if (totalCount > 0) {
      if (masteryPct >= 80 || (masteredCount >= totalCount - 2 && totalCount > 0)) {
        growthTier = 3;
      } else if (masteredCount + reviewCount >= Math.ceil(totalCount * 0.45) || masteryPct >= 40) {
        growthTier = 2;
      } else if (touchedCount > 0) {
        growthTier = 1;
      }
    }

    // Group words into 12-word scroll blocks per chapter for comfortable touch targets
    const BLOCK_SIZE = 12;
    const blocks: MasteryBlockSummary[] = [];
    for (let i = 0; i < entries.length; i += BLOCK_SIZE) {
      const chunk = entries.slice(i, i + BLOCK_SIZE);
      if (chunk.length === 0) continue;
      const startNo = chunk[0].word.id;
      const endNo = chunk[chunk.length - 1].word.id;
      const bMastered = chunk.filter(e => e.status === 'mastered').length;
      const bWeak = chunk.filter(e => e.status === 'weak').length;
      const bReview = chunk.filter(e => e.status === 'review').length;
      const bUnstudied = chunk.filter(e => e.status === 'unstudied').length;

      let dominantStatus: WordMasteryStatus = 'unstudied';
      if (bWeak > 0) {
        dominantStatus = 'weak';
      } else if (bReview > 0) {
        dominantStatus = 'review';
      } else if (bMastered === chunk.length || (bMastered > 0 && bMastered >= bUnstudied)) {
        dominantStatus = 'mastered';
      }

      const focusIds = chunk
        .filter(e => e.status === 'weak' || e.status === 'review')
        .map(e => e.word.id);

      blocks.push({
        blockId: `${chapter.id}_${startNo}_${endNo}`,
        chapterId: chapter.id,
        label: `No.${startNo}〜${endNo}`,
        startNo,
        endNo,
        entries: chunk,
        masteredCount: bMastered,
        weakCount: bWeak,
        reviewCount: bReview,
        unstudiedCount: bUnstudied,
        dominantStatus,
        masteryPct: chunk.length > 0 ? Math.round((bMastered / chunk.length) * 100) : 0,
        focusWordIds: focusIds.length > 0 ? focusIds : chunk.map(e => e.word.id),
      });
    }

    const focusIds = entries
      .filter(e => e.status === 'weak' || e.status === 'review')
      .map(e => e.word.id);
    const meta = CHAPTER_LANDMARKS[chapter.id] || {
      name: chapter.shortName,
      desc: chapter.name,
    };

    return {
      chapter,
      landmarkName: meta.name,
      landmarkDesc: meta.desc,
      entries,
      blocks,
      totalCount,
      masteredCount,
      weakCount,
      reviewCount,
      unstudiedCount,
      growthTier,
      masteryPct,
      focusWordIds: focusIds.length > 0 ? focusIds : entries.map(e => e.word.id),
    };
  });
}
