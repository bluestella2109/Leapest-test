import { WordItem, KOBUN_CHAPTERS } from '../types';
import { getPartOfSpeechInfo } from './pos';
import { getResolvedMeanings, hasBoldMeaning } from './meaning';
import { WordMemoryRecord } from './forgettingCurve';

const CODEX_DISCOVERED_KEY = 'kobuntimer_codex_discovered_v1';
export const CODEX_UPDATED_EVENT = 'kobuntimer:codex-updated';

export type CodexRarityId = 'mythic' | 'rare' | 'uncommon' | 'common';

export interface CodexRarityInfo {
  id: CodexRarityId;
  stars: number;
  label: string;
  badgeText: string;
  borderClass: string;
  badgeClass: string;
  glowClass: string;
}

export interface CodexElementInfo {
  kanji: string;
  label: string;
  badgeClass: string;
}

export function getDiscoveredWordIds(): Set<number> {
  try {
    const raw = localStorage.getItem(CODEX_DISCOVERED_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.map(Number).filter(n => Number.isInteger(n) && n > 0));
      }
    }
  } catch {
    // ignore
  }
  return new Set();
}

function saveDiscoveredWordIds(set: Set<number>): void {
  try {
    localStorage.setItem(CODEX_DISCOVERED_KEY, JSON.stringify(Array.from(set).sort((a, b) => a - b)));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(CODEX_UPDATED_EVENT));
    }
  } catch {
    // ignore
  }
}

/** 単語をRPG図鑑に「発見済み」として記録（新規発見時 true を返す） */
export function markWordDiscovered(wordId: number): boolean {
  if (!Number.isInteger(wordId) || wordId <= 0) return false;
  const current = getDiscoveredWordIds();
  if (current.has(wordId)) return false;
  current.add(wordId);
  saveDiscoveredWordIds(current);
  return true;
}

export function markWordsDiscovered(wordIds: number[]): number {
  const current = getDiscoveredWordIds();
  let added = 0;
  for (const id of wordIds) {
    if (Number.isInteger(id) && id > 0 && !current.has(id)) {
      current.add(id);
      added += 1;
    }
  }
  if (added > 0) {
    saveDiscoveredWordIds(current);
  }
  return added;
}

/**
 * 単語の充実度・多義性・派生語数に応じてRPGレアリティを算出
 */
export function getWordRarityInfo(word: WordItem): CodexRarityInfo {
  const meaningsCount = getResolvedMeanings(word).length;
  const relatedCount = word.relatedForms?.length || 0;
  const isBold = hasBoldMeaning(word);
  const hasNotes = Boolean(word.notes && word.notes.trim().length > 0);

  const score =
    meaningsCount * 2 +
    relatedCount * 3 +
    (isBold ? 2 : 0) +
    (hasNotes ? 1 : 0) +
    (word.id >= 290 ? 1 : 0);

  if (score >= 9 || (meaningsCount >= 3 && relatedCount >= 1)) {
    return {
      id: 'mythic',
      stars: 4,
      label: '神話・秘伝',
      badgeText: '秘伝（4級）',
      borderClass: 'border-[#C68B2C] dark:border-[#E5B85C]',
      badgeClass:
        'bg-gradient-to-r from-[#8C2A1C] via-[#B46914] to-[#C68B2C] text-[#FCF9F2] border border-[#F5E6B8]/60',
      glowClass: 'shadow-[0_4px_18px_-4px_rgba(198,139,44,0.35)]',
    };
  }
  if (score >= 6 || relatedCount >= 1 || meaningsCount >= 3) {
    return {
      id: 'rare',
      stars: 3,
      label: '名品・上',
      badgeText: '上（3級）',
      borderClass: 'border-[#B46914]/70 dark:border-[#E5B85C]/65',
      badgeClass: 'bg-[#FEF3C7] dark:bg-[#3A2B14] text-[#92400E] dark:text-[#FDE68A] border border-[#D97706]/50',
      glowClass: 'shadow-[0_3px_12px_-4px_rgba(180,105,20,0.22)]',
    };
  }
  if (score >= 4 || isBold) {
    return {
      id: 'uncommon',
      stars: 2,
      label: '精鋭・中',
      badgeText: '中（2級）',
      borderClass: 'border-[#1E3F5A]/45 dark:border-[#4D86AC]/55',
      badgeClass: 'bg-[#EEF4F8] dark:bg-[#192836] text-[#1E3F5A] dark:text-[#93C5FD] border border-[#1E3F5A]/35',
      glowClass: '',
    };
  }
  return {
    id: 'common',
    stars: 1,
    label: '入門・並',
    badgeText: '並（1級）',
    borderClass: 'border-[#D4CBB8] dark:border-[#3E362E]',
    badgeClass: 'bg-[#F5F0E6] dark:bg-[#25201C] text-[#5C544B] dark:text-[#C2B8AA] border border-[#D4CBB8]',
    glowClass: '',
  };
}

/**
 * 品詞からRPG図鑑の「属性紋章」を取得
 */
export function getWordElementInfo(word: WordItem): CodexElementInfo {
  const pos = getPartOfSpeechInfo(word.partOfSpeech, word.conjugation);
  switch (pos.id) {
    case 'verb':
      return {
        kanji: '火',
        label: '動・炎紋',
        badgeClass: 'bg-[#B83B2A] text-[#FCF9F2]',
      };
    case 'adj':
      return {
        kanji: '水',
        label: '形・水紋',
        badgeClass: 'bg-[#1E3F5A] text-[#FCF9F2]',
      };
    case 'adj_verb':
      return {
        kanji: '風',
        label: '形動・風紋',
        badgeClass: 'bg-[#2F5D46] text-[#FCF9F2]',
      };
    case 'noun':
      return {
        kanji: '地',
        label: '名・地紋',
        badgeClass: 'bg-[#7C5A32] text-[#FCF9F2]',
      };
    case 'adv':
      return {
        kanji: '雷',
        label: '副・雷紋',
        badgeClass: 'bg-[#B46914] text-[#FCF9F2]',
      };
    default:
      return {
        kanji: '星',
        label: '雅・星紋',
        badgeClass: 'bg-[#6D3B68] text-[#FCF9F2]',
      };
  }
}

export function isWordDiscoveredInCodex(params: {
  wordId: number;
  discoveredIds: Set<number>;
  mastered: Set<number>;
  bookmarks: Set<number>;
  memoryMap: Record<number, WordMemoryRecord>;
  missCounts: Record<number, number>;
}): boolean {
  const { wordId, discoveredIds, mastered, bookmarks, memoryMap, missCounts } = params;
  return (
    discoveredIds.has(wordId) ||
    mastered.has(wordId) ||
    bookmarks.has(wordId) ||
    Boolean(memoryMap[wordId]) ||
    (missCounts[wordId] || 0) > 0
  );
}

export interface CodexChapterProgress {
  chapterId: string;
  shortName: string;
  total: number;
  discovered: number;
  mastered: number;
  pct: number;
  isComplete: boolean;
}

export interface CodexSummary {
  totalWords: number;
  discoveredCount: number;
  masteredCount: number;
  mythicFoundCount: number;
  mythicTotalCount: number;
  completionPct: number;
  codexTitle: string;
  codexRankSeal: string;
  chapters: CodexChapterProgress[];
}

export function getCodexCollectionSummary(params: {
  words: WordItem[];
  discoveredIds: Set<number>;
  mastered: Set<number>;
  bookmarks: Set<number>;
  memoryMap: Record<number, WordMemoryRecord>;
  missCounts: Record<number, number>;
}): CodexSummary {
  const { words, discoveredIds, mastered, bookmarks, memoryMap, missCounts } = params;
  let discoveredCount = 0;
  let mythicFoundCount = 0;
  let mythicTotalCount = 0;

  for (const w of words) {
    const discovered = isWordDiscoveredInCodex({
      wordId: w.id,
      discoveredIds,
      mastered,
      bookmarks,
      memoryMap,
      missCounts,
    });
    const rarity = getWordRarityInfo(w);
    if (rarity.id === 'mythic') {
      mythicTotalCount += 1;
      if (discovered) mythicFoundCount += 1;
    }
    if (discovered) discoveredCount += 1;
  }

  const totalWords = words.length;
  const completionPct = totalWords > 0 ? Math.round((discoveredCount / totalWords) * 100) : 0;

  let codexTitle = '旅立ちの記録者';
  let codexRankSeal = '旅';
  if (completionPct >= 95 && mastered.size >= totalWords * 0.7) {
    codexTitle = '森羅万象・古語神';
    codexRankSeal = '神';
  } else if (completionPct >= 75) {
    codexTitle = '大図書館の賢者';
    codexRankSeal = '賢';
  } else if (completionPct >= 45) {
    codexTitle = '古語博物博士';
    codexRankSeal = '博';
  } else if (completionPct >= 15) {
    codexTitle = '秘録の蒐集家';
    codexRankSeal = '蒐';
  }

  const chapters: CodexChapterProgress[] = KOBUN_CHAPTERS.map(ch => {
    const slice = words.filter(w => w.id >= ch.start && w.id <= ch.end);
    let chDiscovered = 0;
    let chMastered = 0;
    for (const w of slice) {
      if (
        isWordDiscoveredInCodex({
          wordId: w.id,
          discoveredIds,
          mastered,
          bookmarks,
          memoryMap,
          missCounts,
        })
      ) {
        chDiscovered += 1;
      }
      if (mastered.has(w.id)) {
        chMastered += 1;
      }
    }
    const pct = slice.length > 0 ? Math.round((chDiscovered / slice.length) * 100) : 0;
    return {
      chapterId: ch.id,
      shortName: ch.shortName,
      total: slice.length,
      discovered: chDiscovered,
      mastered: chMastered,
      pct,
      isComplete: slice.length > 0 && chDiscovered === slice.length,
    };
  });

  return {
    totalWords,
    discoveredCount,
    masteredCount: mastered.size,
    mythicFoundCount,
    mythicTotalCount,
    completionPct,
    codexTitle,
    codexRankSeal,
    chapters,
  };
}
