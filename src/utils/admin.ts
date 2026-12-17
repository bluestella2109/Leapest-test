import { WordItem, LearningSessionRecord, MeaningEntry, RelatedWordEntry } from '../types';
import { getUserProfile, saveUserProfile, getTodayKey, formatDateNice } from './history';
import {
  parseMeaningEntries,
  formatMeaningsPlain,
  saveLocalBoldFlags,
  mergeLocalBoldFlags,
  stripMeaningMarkers,
} from './meaning';

export const ADMIN_PASSWORD = 'admin10406';
const ADMIN_AUTH_STORAGE_KEY = 'kobuntimer_admin_auth_v1';
export const WORD_OVERRIDES_STORAGE_KEY = 'kobuntimer_word_overrides_v2';
export const ADDED_WORDS_STORAGE_KEY = 'kobuntimer_added_words_v2';
export const DELETED_WORD_IDS_KEY = 'kobuntimer_deleted_word_ids_v2';
const SYSTEM_NOTICE_STORAGE_KEY = 'kobuntimer_system_notice_v1';

const LEGACY_WORD_KEYS = [
  'kobuntimer_word_overrides_v1',
  'kobuntimer_added_words_v1',
  'kobuntimer_deleted_word_ids_v1',
  'kobuntimer_word_bookmarks_v1',
  'kobuntimer_word_mastered_v1',
];

export interface WordOverride {
  word?: string;
  kanji?: string;
  partOfSpeech?: string;
  conjugation?: string;
  meaning?: string;
  meanings?: MeaningEntry[];
  notes?: string;
  relatedForms?: RelatedWordEntry[];
  updatedAt: number;
}

export type WordOverrideMap = Record<number, WordOverride>;

export function purgeLegacyPlaceholderData(): void {
  try {
    if (localStorage.getItem('kobuntimer_v2_migrated') === '1') return;
    for (const k of LEGACY_WORD_KEYS) {
      localStorage.removeItem(k);
    }
    localStorage.setItem('kobuntimer_v2_migrated', '1');
  } catch {
    // ignore
  }
}

const ADMIN_SESSION_KEY = 'kobuntimer_admin_session_v1';

export function isAdminAuthenticated(): boolean {
  try {
    return localStorage.getItem(ADMIN_AUTH_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getSessionAdminPass(): string {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function loginAdmin(password: string): boolean {
  if (password === ADMIN_PASSWORD) {
    try {
      localStorage.setItem(ADMIN_AUTH_STORAGE_KEY, 'true');
      sessionStorage.setItem(ADMIN_SESSION_KEY, password);
    } catch {
      // ignore storage errors
    }
    return true;
  }
  return false;
}

export function logoutAdmin(): void {
  try {
    localStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // ignore
  }
}

/** 1単語ごとの個別オーバーライドを取得 */
export function getWordOverrides(): WordOverrideMap {
  purgeLegacyPlaceholderData();
  try {
    const raw = localStorage.getItem(WORD_OVERRIDES_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Failed to load word overrides:', e);
  }
  return {};
}

/** 1単語の修正を保存 */
export function saveWordOverride(
  id: number,
  patch: {
    word?: string;
    kanji?: string;
    partOfSpeech?: string;
    conjugation?: string;
    meaning?: string;
    meanings?: MeaningEntry[];
    notes?: string;
    relatedForms?: RelatedWordEntry[];
  }
): WordOverrideMap {
  const current = getWordOverrides();
  const existing = current[id] || { updatedAt: Date.now() };
  if (patch.meanings && patch.meanings.length > 0) {
    saveLocalBoldFlags(id, patch.meanings);
  }
  const derivedMeaning =
    patch.meanings && patch.meanings.length > 0
      ? formatMeaningsPlain(patch.meanings)
      : patch.meaning !== undefined
      ? stripMeaningMarkers(patch.meaning)
      : existing.meaning;

  const updated: WordOverrideMap = {
    ...current,
    [id]: {
      ...existing,
      ...(patch.word !== undefined ? { word: patch.word.trim() } : {}),
      ...(patch.kanji !== undefined ? { kanji: patch.kanji.trim() } : {}),
      ...(patch.partOfSpeech !== undefined ? { partOfSpeech: patch.partOfSpeech.trim() } : {}),
      ...(patch.conjugation !== undefined ? { conjugation: patch.conjugation.trim() } : {}),
      ...(derivedMeaning !== undefined ? { meaning: derivedMeaning } : {}),
      ...(patch.meanings !== undefined ? { meanings: patch.meanings } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes.trim() } : {}),
      ...(patch.relatedForms !== undefined ? { relatedForms: patch.relatedForms } : {}),
      updatedAt: Date.now(),
    },
  };
  try {
    localStorage.setItem(WORD_OVERRIDES_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Failed to save word override:', e);
  }
  return updated;
}

/** 1単語の個別修正を削除 */
export function removeWordOverride(id: number): WordOverrideMap {
  const current = getWordOverrides();
  const next = { ...current };
  delete next[id];
  try {
    localStorage.setItem(WORD_OVERRIDES_STORAGE_KEY, JSON.stringify(next));
  } catch (e) {
    console.warn('Failed to delete word override:', e);
  }
  return next;
}

/** 管理者・設定機能で追加された新規単語一覧を取得 */
export function getAddedWords(): WordItem[] {
  purgeLegacyPlaceholderData();
  try {
    const raw = localStorage.getItem(ADDED_WORDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(item => ({
          ...item,
          kanji: item.kanji || '',
          partOfSpeech: item.partOfSpeech || '',
          conjugation: item.conjugation || '',
          notes: item.notes || '',
          meanings:
            Array.isArray(item.meanings) && item.meanings.length > 0
              ? item.meanings
              : parseMeaningEntries(item.meaning || ''),
          relatedForms: Array.isArray(item.relatedForms) ? item.relatedForms : [],
        }));
      }
    }
  } catch (e) {
    console.warn('Failed to load added words:', e);
  }
  return [];
}

/** 新規単語を追加（同IDがあれば更新） */
export function saveAddedWord(newWord: Omit<WordItem, 'isCustomAdded'>): WordItem[] {
  const current = getAddedWords();
  const normalizedMeanings =
    newWord.meanings && newWord.meanings.length > 0
      ? newWord.meanings.filter(m => m.text.trim().length > 0)
      : parseMeaningEntries(newWord.meaning);
  saveLocalBoldFlags(newWord.id, normalizedMeanings);
  const plainMeaning =
    normalizedMeanings.length > 0
      ? formatMeaningsPlain(normalizedMeanings)
      : stripMeaningMarkers(newWord.meaning);

  const item: WordItem = {
    ...newWord,
    kanji: (newWord.kanji || '').trim(),
    partOfSpeech: (newWord.partOfSpeech || '').trim(),
    conjugation: (newWord.conjugation || '').trim(),
    meaning: plainMeaning,
    meanings: normalizedMeanings,
    notes: (newWord.notes || '').trim(),
    relatedForms: (newWord.relatedForms || []).filter(r => r.word.trim().length > 0),
    isCustomAdded: true,
  };
  const filtered = current.filter(w => w.id !== item.id);
  const updated = [...filtered, item].sort((a, b) => a.id - b.id);
  try {
    localStorage.setItem(ADDED_WORDS_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Failed to save added word:', e);
  }
  return updated;
}

/** 追加された単語を削除 */
export function removeAddedWord(id: number): WordItem[] {
  const current = getAddedWords();
  const updated = current.filter(w => w.id !== id);
  try {
    localStorage.setItem(ADDED_WORDS_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Failed to remove added word:', e);
  }
  return updated;
}

/** すべての個別単語修正・追加単語をリセット */
export function clearAllWordOverrides(): void {
  try {
    localStorage.removeItem(WORD_OVERRIDES_STORAGE_KEY);
    localStorage.removeItem(ADDED_WORDS_STORAGE_KEY);
    localStorage.removeItem(DELETED_WORD_IDS_KEY);
  } catch (e) {
    console.warn('Failed to clear word overrides:', e);
  }
}

/** ベース単語リストに追加単語と1単語ずつの修正を適用 */
export function applyWordOverrides(
  baseWords: WordItem[],
  overrides: WordOverrideMap = getWordOverrides(),
  addedWords: WordItem[] = getAddedWords()
): WordItem[] {
  const map = new Map<number, WordItem>();

  for (const item of baseWords) {
    const rawMeanings =
      item.meanings && item.meanings.length > 0
        ? item.meanings
        : parseMeaningEntries(item.meaning);
    const meanings = mergeLocalBoldFlags(item.id, rawMeanings);
    const cleanMeaning =
      formatMeaningsPlain(meanings) || stripMeaningMarkers(item.meaning || '');
    map.set(item.id, {
      ...item,
      kanji: item.kanji || '',
      partOfSpeech: item.partOfSpeech || '',
      conjugation: item.conjugation || '',
      meaning: cleanMeaning || '（意味未入力）',
      meanings,
      notes: item.notes || '',
      relatedForms: item.relatedForms || [],
    });
  }

  for (const added of addedWords) {
    const rawMeanings =
      added.meanings && added.meanings.length > 0
        ? added.meanings
        : parseMeaningEntries(added.meaning);
    const meanings = mergeLocalBoldFlags(added.id, rawMeanings);
    const cleanMeaning =
      formatMeaningsPlain(meanings) || stripMeaningMarkers(added.meaning || '');
    map.set(added.id, {
      ...added,
      kanji: added.kanji || '',
      partOfSpeech: added.partOfSpeech || '',
      conjugation: added.conjugation || '',
      meaning: cleanMeaning || '（意味未入力）',
      meanings,
      notes: added.notes || '',
      relatedForms: added.relatedForms || [],
      isCustomAdded: true,
    });
  }

  const merged = Array.from(map.values()).sort((a, b) => a.id - b.id);

  if (!overrides || Object.keys(overrides).length === 0) {
    return merged;
  }

  return merged.map(item => {
    const ov = overrides[item.id];
    if (!ov) return item;

    const nextWord = ov.word !== undefined ? ov.word : item.word;
    const rawNextMeanings =
      ov.meanings !== undefined
        ? ov.meanings
        : ov.meaning !== undefined
        ? parseMeaningEntries(ov.meaning)
        : item.meanings;
    const nextMeanings = mergeLocalBoldFlags(item.id, rawNextMeanings || []);
    const nextMeaning =
      nextMeanings.length > 0
        ? formatMeaningsPlain(nextMeanings)
        : stripMeaningMarkers(ov.meaning !== undefined ? ov.meaning : item.meaning);

    return {
      ...item,
      word: nextWord,
      kanji: ov.kanji !== undefined ? ov.kanji : item.kanji,
      partOfSpeech: ov.partOfSpeech !== undefined ? ov.partOfSpeech : item.partOfSpeech,
      conjugation: ov.conjugation !== undefined ? ov.conjugation : item.conjugation,
      meaning: nextMeaning || '（意味未入力）',
      meanings: nextMeanings,
      notes: ov.notes !== undefined ? ov.notes : item.notes,
      relatedForms: ov.relatedForms !== undefined ? ov.relatedForms : item.relatedForms,
      isCustomEdited: true,
    };
  });
}

export function getSystemNotice(): string {
  try {
    return localStorage.getItem(SYSTEM_NOTICE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveSystemNotice(notice: string): void {
  try {
    localStorage.setItem(SYSTEM_NOTICE_STORAGE_KEY, notice.trim());
  } catch (e) {
    console.warn(e);
  }
}

/** [管理者機能] テスト用学習履歴・実績サンプルデータをワンクリック注入 */
export function injectSampleLearningData(): void {
  const sessions: LearningSessionRecord[] = [];
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  let totalDuration = 0;
  let todayDuration = 0;
  let totalWords = 0;

  for (let dayOffset = 4; dayOffset >= 0; dayOffset--) {
    const sessionDate = new Date(now - dayOffset * dayMs);
    const year = sessionDate.getFullYear();
    const month = String(sessionDate.getMonth() + 1).padStart(2, '0');
    const day = String(sessionDate.getDate()).padStart(2, '0');
    const dateKey = `${year}-${month}-${day}`;

    const duration1 = 360 + Math.floor(Math.random() * 240);
    const duration2 = 280 + Math.floor(Math.random() * 180);
    const words1 = 10;
    const words2 = 10;

    totalDuration += duration1 + duration2;
    totalWords += words1 + words2;
    if (dayOffset === 0) {
      todayDuration += duration1 + duration2;
    }

    sessions.push({
      id: `sample_${sessionDate.getTime()}_1`,
      timestamp: sessionDate.getTime() - 3600000,
      dateFormatted: formatDateNice(sessionDate.getTime() - 3600000),
      dateKey,
      durationSeconds: duration1,
      wordsCount: words1,
      rangeStart: 1,
      rangeEnd: 10,
      displayMode: 'word_and_timer',
      completed: true,
    });

    sessions.push({
      id: `sample_${sessionDate.getTime()}_2`,
      timestamp: sessionDate.getTime(),
      dateFormatted: formatDateNice(sessionDate.getTime()),
      dateKey,
      durationSeconds: duration2,
      wordsCount: words2,
      rangeStart: 1,
      rangeEnd: 10,
      displayMode: 'word_and_timer',
      completed: true,
    });
  }

  try {
    localStorage.setItem('kobuntimer_sessions_history_v1', JSON.stringify(sessions));
  } catch (e) {
    console.warn(e);
  }

  const profile = getUserProfile();
  const updatedProfile = {
    ...profile,
    nickname: profile.nickname || '古文特進生',
    totalStudySeconds: profile.totalStudySeconds + totalDuration,
    todayStudySeconds: profile.todayStudySeconds + todayDuration,
    totalWordsLearned: profile.totalWordsLearned + totalWords,
    streakDays: 5,
    lastActiveTimestamp: now,
    lastStudyDate: getTodayKey(),
  };
  saveUserProfile(updatedProfile);
}

/** [管理者機能] 学習時間チート追加（秒数加算） */
export function addBonusStudyTime(bonusSeconds: number): void {
  const profile = getUserProfile();
  const updated = {
    ...profile,
    totalStudySeconds: Math.max(0, profile.totalStudySeconds + bonusSeconds),
    todayStudySeconds: Math.max(0, profile.todayStudySeconds + bonusSeconds),
  };
  saveUserProfile(updated);
}
